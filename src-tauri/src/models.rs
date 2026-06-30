use serde::{Deserialize, Serialize};

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct Anime {
    pub id: i64,
    pub title_ru: String,
    pub status: Option<String>,
    pub episodes: Option<i64>,
    pub seasons_text: Option<String>,
    pub extra_content: Option<String>,
    pub my_rating: Option<f64>,
    pub mal_id: Option<i64>,
    pub mal_title: Option<String>,
    pub poster_url: Option<String>,
    pub global_rating: Option<f64>,
    pub genres: Option<String>,
    pub year: Option<i64>,
    pub media_type: Option<String>,
    pub synopsis: Option<String>,
    pub watch_status: String,
    pub watched_episodes: Option<i64>,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct NewAnime {
    pub title_ru: String,
    pub status: Option<String>,
    pub episodes: Option<i64>,
    pub seasons_text: Option<String>,
    pub extra_content: Option<String>,
    pub my_rating: Option<f64>,
    pub watch_status: String,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct MalLink {
    pub mal_id: i64,
    pub mal_title: String,
    pub poster_url: Option<String>,
    pub global_rating: Option<f64>,
    pub genres: Option<String>,
    pub year: Option<i64>,
    pub media_type: Option<String>,
    pub synopsis: Option<String>,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct WatchStatusDef {
    pub key: String,
    pub label: String,
    pub color: String,
    pub sort_order: i64,
    pub tracks_episodes: bool,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct Opening {
    pub id: i64,
    pub anime_title: String,
    pub number: Option<String>,
    pub name: String,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct Ending {
    pub id: i64,
    pub anime_title: String,
    pub number: Option<String>,
    pub name: String,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct Achievement {
    pub id: i64,
    pub anime_title: String,
    pub location: Option<String>,
    pub name: String,
    pub description: Option<String>,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct AnimeExtras {
    pub openings: Vec<Opening>,
    pub endings: Vec<Ending>,
    pub achievements: Vec<Achievement>,
}

#[derive(Debug, Clone, Default, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct ImportSummary {
    pub anime: usize,
    pub watchlist: usize,
    pub openings: usize,
    pub endings: usize,
    pub achievements: usize,
    pub linked: usize,
}
