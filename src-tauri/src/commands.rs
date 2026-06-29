use std::path::PathBuf;

use serde::Serialize;
use tauri::{AppHandle, Emitter, State};

use crate::db::Database;
use crate::error::AppResult;
use crate::import::XlsxImporter;
use crate::jikan::{JikanClient, JikanSearchResult};
use crate::models::{Anime, AnimeExtras, ImportSummary, Opening};
use crate::repository::AnimeRepository;

const LINK_PROGRESS_EVENT: &str = "link-progress";

#[derive(Clone, Serialize)]
#[serde(rename_all = "camelCase")]
struct LinkProgress {
    done: usize,
    total: usize,
    linked: usize,
    title: String,
}

#[tauri::command]
pub fn list_anime(database: State<Database>) -> AppResult<Vec<Anime>> {
    database.with_connection(AnimeRepository::list)
}

#[tauri::command]
pub fn get_anime(database: State<Database>, id: i64) -> AppResult<Anime> {
    database.with_connection(|connection| AnimeRepository::get(connection, id))
}

#[tauri::command]
pub fn get_extras(database: State<Database>, title: String) -> AppResult<AnimeExtras> {
    database.with_connection(|connection| AnimeRepository::extras_for_title(connection, &title))
}

#[tauri::command]
pub fn list_openings(database: State<Database>) -> AppResult<Vec<Opening>> {
    database.with_connection(AnimeRepository::list_openings)
}

#[tauri::command]
pub fn set_my_rating(database: State<Database>, id: i64, rating: Option<f64>) -> AppResult<()> {
    database.with_connection(|connection| AnimeRepository::set_my_rating(connection, id, rating))
}

#[tauri::command]
pub fn set_watch_status(database: State<Database>, id: i64, status: String) -> AppResult<()> {
    database.with_connection(|connection| AnimeRepository::set_watch_status(connection, id, &status))
}

#[tauri::command]
pub fn set_watched_episodes(
    database: State<Database>,
    id: i64,
    watched: Option<i64>,
) -> AppResult<()> {
    database.with_connection(|connection| {
        AnimeRepository::set_watched_episodes(connection, id, watched)
    })
}

#[tauri::command]
pub fn delete_anime(database: State<Database>, id: i64) -> AppResult<()> {
    database.with_connection(|connection| AnimeRepository::delete(connection, id))
}

#[tauri::command]
pub async fn search_jikan(
    jikan: State<'_, JikanClient>,
    query: String,
) -> AppResult<Vec<JikanSearchResult>> {
    jikan.search(&query).await
}

#[tauri::command]
pub async fn add_from_jikan(
    database: State<'_, Database>,
    jikan: State<'_, JikanClient>,
    mal_id: i64,
) -> AppResult<Anime> {
    let result = jikan.get(mal_id).await?;
    let title = result.title_english.clone().unwrap_or_else(|| result.title.clone());
    let link = result.into_link();
    database.with_connection(|connection| {
        let id = AnimeRepository::upsert(
            connection,
            &crate::models::NewAnime {
                title_ru: title,
                status: None,
                episodes: None,
                seasons_text: None,
                extra_content: None,
                my_rating: None,
                watch_status: "plan".to_string(),
            },
        )?;
        AnimeRepository::set_mal_link(connection, id, &link)?;
        AnimeRepository::get(connection, id)
    })
}

#[tauri::command]
pub async fn link_anime(
    database: State<'_, Database>,
    jikan: State<'_, JikanClient>,
    id: i64,
    mal_id: i64,
) -> AppResult<Anime> {
    let link = jikan.get(mal_id).await?.into_link();
    database.with_connection(|connection| {
        AnimeRepository::set_mal_link(connection, id, &link)?;
        AnimeRepository::get(connection, id)
    })
}

#[tauri::command]
pub async fn import_xlsx(
    database: State<'_, Database>,
    path: String,
) -> AppResult<ImportSummary> {
    let parsed = XlsxImporter::parse(&PathBuf::from(path))?;
    XlsxImporter::persist(&database, parsed)
}

#[tauri::command]
pub async fn auto_link_all(
    app: AppHandle,
    database: State<'_, Database>,
    jikan: State<'_, JikanClient>,
) -> AppResult<usize> {
    let unlinked: Vec<Anime> = database
        .with_connection(AnimeRepository::list)?
        .into_iter()
        .filter(|anime| anime.mal_id.is_none())
        .collect();

    let total = unlinked.len();
    let mut linked = 0;

    for (index, anime) in unlinked.into_iter().enumerate() {
        if let Some(result) = jikan.top_match(&anime.title_ru).await? {
            let link = result.into_link();
            database.with_connection(|connection| {
                AnimeRepository::set_mal_link(connection, anime.id, &link)
            })?;
            linked += 1;
        }
        let _ = app.emit(
            LINK_PROGRESS_EVENT,
            LinkProgress {
                done: index + 1,
                total,
                linked,
                title: anime.title_ru,
            },
        );
    }

    Ok(linked)
}
