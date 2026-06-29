use std::time::Duration;

use serde::{Deserialize, Serialize};
use tokio::sync::Mutex;
use tokio::time::{Instant, sleep};

use crate::error::AppResult;
use crate::models::MalLink;

const BASE_URL: &str = "https://api.jikan.moe/v4";
const TRANSLATE_URL: &str = "https://translate.googleapis.com/translate_a/single";
const MIN_REQUEST_INTERVAL: Duration = Duration::from_millis(1100);
const DEFAULT_SEARCH_LIMIT: u8 = 10;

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

    pub async fn match_title(&self, russian_title: &str) -> AppResult<Option<JikanSearchResult>> {
        let english = self.translate(russian_title, "ru").await?;
        let query = english.trim();
        if query.is_empty() || contains_cyrillic(query) {
            return Ok(None);
        }
        self.top_match(query).await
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

    pub async fn top_match(&self, query: &str) -> AppResult<Option<JikanSearchResult>> {
        self.throttle().await;
        let response = self
            .http
            .get(format!("{BASE_URL}/anime"))
            .query(&[("q", query), ("limit", "1"), ("sfw", "true")])
            .send()
            .await?
            .error_for_status()?
            .json::<JikanListResponse>()
            .await?;
        Ok(response.data.into_iter().next().map(Into::into))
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
