use std::time::Duration;

use serde::{Deserialize, Serialize};
use tokio::sync::Mutex;
use tokio::time::{Instant, sleep};

use crate::error::AppResult;
use crate::models::MalLink;

const BASE_URL: &str = "https://api.jikan.moe/v4";
const SHIKIMORI_URL: &str = "https://shikimori.io/api";
const SHIKIMORI_USER_AGENT: &str = "anidex/0.1 (github.com/tantaneity/anidex)";
const TRANSLATE_URL: &str = "https://translate.googleapis.com/translate_a/single";
const MIN_REQUEST_INTERVAL: Duration = Duration::from_millis(1100);
const DEFAULT_SEARCH_LIMIT: u8 = 10;
const MATCH_SIMILARITY_FLOOR: f64 = 0.34;

#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct JikanSearchResult {
    pub mal_id: i64,
    pub title: String,
    pub title_english: Option<String>,
    pub score: Option<f64>,
    pub episodes: Option<i64>,
    pub image_url: Option<String>,
    pub year: Option<i64>,
    pub media_type: Option<String>,
    pub genres: Option<String>,
    pub synopsis: Option<String>,
}

impl JikanSearchResult {
    pub fn into_link(self) -> MalLink {
        MalLink {
            mal_id: self.mal_id,
            mal_title: self.title_english.unwrap_or(self.title),
            poster_url: self.image_url,
            global_rating: self.score,
            genres: self.genres,
            year: self.year,
            media_type: self.media_type,
            synopsis: self.synopsis,
        }
    }
}

#[derive(Debug, Deserialize)]
struct JikanListResponse {
    data: Vec<JikanAnimeNode>,
}

#[derive(Debug, Deserialize)]
struct JikanItemResponse {
    data: JikanAnimeNode,
}

#[derive(Debug, Deserialize)]
struct JikanAnimeNode {
    mal_id: i64,
    title: String,
    title_english: Option<String>,
    score: Option<f64>,
    episodes: Option<i64>,
    year: Option<i64>,
    #[serde(rename = "type")]
    media_type: Option<String>,
    synopsis: Option<String>,
    #[serde(default)]
    genres: Vec<JikanGenre>,
    images: JikanImages,
}

#[derive(Debug, Deserialize)]
struct JikanGenre {
    name: String,
}

#[derive(Debug, Deserialize)]
struct ShikimoriAnime {
    id: i64,
    name: String,
    russian: Option<String>,
}

#[derive(Debug, Deserialize)]
struct JikanImages {
    jpg: JikanImageUrls,
}

#[derive(Debug, Deserialize)]
struct JikanImageUrls {
    large_image_url: Option<String>,
    image_url: Option<String>,
}

impl From<JikanAnimeNode> for JikanSearchResult {
    fn from(node: JikanAnimeNode) -> Self {
        let image_url = node.images.jpg.large_image_url.or(node.images.jpg.image_url);
        let genres = if node.genres.is_empty() {
            None
        } else {
            Some(
                node.genres
                    .into_iter()
                    .map(|genre| genre.name)
                    .collect::<Vec<_>>()
                    .join(", "),
            )
        };
        Self {
            mal_id: node.mal_id,
            title: node.title,
            title_english: node.title_english,
            score: node.score,
            episodes: node.episodes,
            image_url,
            year: node.year,
            media_type: node.media_type,
            genres,
            synopsis: node.synopsis,
        }
    }
}

fn contains_cyrillic(text: &str) -> bool {
    text.chars().any(|character| matches!(character, '\u{0400}'..='\u{04FF}'))
}

fn normalize(text: &str) -> String {
    let mut out = String::with_capacity(text.len());
    let mut previous_space = false;
    for character in text.chars() {
        if character.is_alphanumeric() {
            out.extend(character.to_lowercase());
            previous_space = false;
        } else if !previous_space && !out.is_empty() {
            out.push(' ');
            previous_space = true;
        }
    }
    out.trim_end().to_string()
}

fn levenshtein(a: &str, b: &str) -> usize {
    let b_chars: Vec<char> = b.chars().collect();
    let mut previous: Vec<usize> = (0..=b_chars.len()).collect();
    let mut current = vec![0usize; b_chars.len() + 1];
    for (i, a_char) in a.chars().enumerate() {
        current[0] = i + 1;
        for (j, &b_char) in b_chars.iter().enumerate() {
            let cost = if a_char == b_char { 0 } else { 1 };
            current[j + 1] = (previous[j + 1] + 1)
                .min(current[j] + 1)
                .min(previous[j] + cost);
        }
        std::mem::swap(&mut previous, &mut current);
    }
    previous[b_chars.len()]
}

fn similarity(query: &str, candidate: &str) -> f64 {
    let query = normalize(query);
    let candidate = normalize(candidate);
    let longest = query.chars().count().max(candidate.chars().count());
    if longest == 0 {
        return 0.0;
    }
    1.0 - levenshtein(&query, &candidate) as f64 / longest as f64
}

// Trust Shikimori's own relevance order (its #1 is reliably the right title); only gate the
// top hit with a similarity floor so an off-base match falls through to the translation path.
// Re-ranking by string distance backfires: a literal-word match ("Меч-разрушитель") can beat
// the correct entry ("Код: Крушитель") that differs by one letter from the sheet wording.
fn shikimori_pick(query: &str, candidates: Vec<ShikimoriAnime>) -> Option<i64> {
    let first = candidates.into_iter().next()?;
    let russian_score = first
        .russian
        .as_deref()
        .map(|russian| similarity(query, russian))
        .unwrap_or(0.0);
    let score = russian_score.max(similarity(query, &first.name));
    (score >= MATCH_SIMILARITY_FLOOR).then_some(first.id)
}

fn best_match(query: &str, candidates: Vec<JikanSearchResult>) -> Option<JikanSearchResult> {
    candidates
        .into_iter()
        .map(|candidate| {
            let title_score = similarity(query, &candidate.title);
            let english_score = candidate
                .title_english
                .as_deref()
                .map(|english| similarity(query, english))
                .unwrap_or(0.0);
            (title_score.max(english_score), candidate)
        })
        .filter(|(score, _)| *score >= MATCH_SIMILARITY_FLOOR)
        .max_by(|(left, _), (right, _)| left.total_cmp(right))
        .map(|(_, candidate)| candidate)
}

pub struct JikanClient {
    http: reqwest::Client,
    last_request: Mutex<Option<Instant>>,
}

impl JikanClient {
    pub fn new() -> Self {
        Self {
            http: reqwest::Client::new(),
            last_request: Mutex::new(None),
        }
    }

    async fn throttle(&self) {
        let mut last = self.last_request.lock().await;
        if let Some(previous) = *last {
            let elapsed = previous.elapsed();
            if elapsed < MIN_REQUEST_INTERVAL {
                sleep(MIN_REQUEST_INTERVAL - elapsed).await;
            }
        }
        *last = Some(Instant::now());
    }

    pub async fn search(&self, query: &str) -> AppResult<Vec<JikanSearchResult>> {
        self.throttle().await;
        let response = self
            .http
            .get(format!("{BASE_URL}/anime"))
            .query(&[
                ("q", query),
                ("limit", &DEFAULT_SEARCH_LIMIT.to_string()),
                ("sfw", "true"),
            ])
            .send()
            .await?
            .error_for_status()?
            .json::<JikanListResponse>()
            .await?;
        Ok(response.data.into_iter().map(Into::into).collect())
    }

    async fn translate(&self, text: &str, source: &str) -> AppResult<String> {
        let body = self
            .http
            .get(TRANSLATE_URL)
            .query(&[
                ("client", "gtx"),
                ("sl", source),
                ("tl", "en"),
                ("dt", "t"),
                ("q", text),
            ])
            .send()
            .await?
            .error_for_status()?
            .json::<serde_json::Value>()
            .await?;

        let translated = body
            .get(0)
            .and_then(|value| value.as_array())
            .map(|segments| {
                segments
                    .iter()
                    .filter_map(|segment| segment.get(0).and_then(|chunk| chunk.as_str()))
                    .collect::<String>()
            })
            .unwrap_or_default();
        Ok(translated)
    }

    async fn shikimori_search(&self, query: &str) -> AppResult<Vec<ShikimoriAnime>> {
        self.throttle().await;
        let response = self
            .http
            .get(format!("{SHIKIMORI_URL}/animes"))
            .header(reqwest::header::USER_AGENT, SHIKIMORI_USER_AGENT)
            .query(&[("search", query), ("limit", "5")])
            .send()
            .await?
            .error_for_status()?
            .json::<Vec<ShikimoriAnime>>()
            .await?;
        Ok(response)
    }

    pub async fn match_title(&self, russian_title: &str) -> AppResult<Option<JikanSearchResult>> {
        // Shikimori indexes by Russian title and shares MAL ids, so no translation is needed.
        if let Ok(candidates) = self.shikimori_search(russian_title).await {
            if let Some(mal_id) = shikimori_pick(russian_title, candidates) {
                if let Ok(result) = self.get(mal_id).await {
                    return Ok(Some(result));
                }
            }
        }

        let english = self.translate(russian_title, "ru").await?;
        let query = english.trim();
        if query.is_empty() || contains_cyrillic(query) {
            return Ok(None);
        }
        let candidates = self.search(query).await?;
        Ok(best_match(query, candidates))
    }

    pub async fn search_translated(
        &self,
        query: &str,
        source: Option<&str>,
    ) -> AppResult<Vec<JikanSearchResult>> {
        let effective = match source {
            Some(language) => {
                let translated = self.translate(query, language).await?;
                let translated = translated.trim();
                if translated.is_empty() || contains_cyrillic(translated) {
                    query.to_string()
                } else {
                    translated.to_string()
                }
            }
            None => query.to_string(),
        };
        self.search(&effective).await
    }

    pub async fn get(&self, mal_id: i64) -> AppResult<JikanSearchResult> {
        self.throttle().await;
        let response = self
            .http
            .get(format!("{BASE_URL}/anime/{mal_id}"))
            .send()
            .await?
            .error_for_status()?
            .json::<JikanItemResponse>()
            .await?;
        Ok(response.data.into())
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    fn candidate(mal_id: i64, title: &str, english: Option<&str>) -> JikanSearchResult {
        JikanSearchResult {
            mal_id,
            title: title.to_string(),
            title_english: english.map(str::to_string),
            score: None,
            episodes: None,
            image_url: None,
            year: None,
            media_type: None,
            genres: None,
            synopsis: None,
        }
    }

    #[test]
    fn prefers_closest_title_over_jikans_first_hit() {
        let candidates = vec![
            candidate(1, "Gekijouban Spy x Family Code: White", Some("Spy x Family Code: White")),
            candidate(2, "Code:Breaker", Some("Code:Breaker")),
        ];
        let picked = best_match("Code Breaker", candidates).expect("a match");
        assert_eq!(picked.mal_id, 2);
    }

    #[test]
    fn drops_unrelated_candidates() {
        let candidates = vec![candidate(1, "Bleach", Some("Bleach"))];
        assert!(best_match("Naruto", candidates).is_none());
    }

    fn shikimori(id: i64, name: &str, russian: &str) -> ShikimoriAnime {
        ShikimoriAnime {
            id,
            name: name.to_string(),
            russian: Some(russian.to_string()),
        }
    }

    #[test]
    fn shikimori_trusts_relevance_order_not_string_distance() {
        // Real Shikimori top-5 for "Код: Разрушитель": Code:Breaker is #1, but Hayou (#4) has
        // the literal word "разрушитель". Picking #1 must win over the closer-by-letters #4.
        let candidates = vec![
            shikimori(11703, "Code:Breaker", "Код: Крушитель"),
            shikimori(3869, "Sakura Momoko Gekijou: Coji-Coji", "Кодзи-Кодзи"),
            shikimori(31769, "Kojiki: Hyuuga-hen", "Кодзики"),
            shikimori(5930, "Hayou no Tsurugi: Shikkoku no Mashou", "Меч-разрушитель"),
            shikimori(1465, "Hakaima Sadamitsu", "Разрушитель Садамицу"),
        ];
        assert_eq!(shikimori_pick("Код: Разрушитель", candidates), Some(11703));
    }

    #[test]
    fn shikimori_rejects_off_base_top_hit() {
        let candidates = vec![shikimori(1, "One Piece", "Ван-Пис")];
        assert!(shikimori_pick("Код: Разрушитель", candidates).is_none());
    }
}
