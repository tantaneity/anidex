use std::path::PathBuf;

use serde::Serialize;
use tauri::{AppHandle, Emitter, State};

use crate::db::Database;
use crate::error::{AppError, AppResult};
use crate::import::XlsxImporter;
use crate::jikan::{JikanClient, JikanSearchResult};
use crate::models::{Achievement, Anime, AnimeExtras, ImportSummary, Opening, WatchStatusDef};
use crate::repository::{AnimeRepository, StatusRepository};

const LINK_PROGRESS_EVENT: &str = "link-progress";

#[derive(Clone, Serialize)]
#[serde(rename_all = "camelCase")]
struct LinkProgress {
    done: usize,
    total: usize,
    linked: usize,
    title: String,
    anime: Option<Anime>,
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
pub fn reset_links(database: State<Database>) -> AppResult<()> {
    database.with_connection(AnimeRepository::reset_links)
}

#[tauri::command]
pub fn list_watch_statuses(database: State<Database>) -> AppResult<Vec<WatchStatusDef>> {
    database.with_connection(StatusRepository::list)
}

#[tauri::command]
pub fn save_watch_status(database: State<Database>, status: WatchStatusDef) -> AppResult<()> {
    database.with_connection(|connection| StatusRepository::save(connection, &status))
}

#[tauri::command]
pub fn delete_watch_status(database: State<Database>, key: String) -> AppResult<()> {
    database.with_connection(|connection| StatusRepository::delete(connection, &key))
}

#[tauri::command]
pub fn list_achievements(database: State<Database>) -> AppResult<Vec<Achievement>> {
    database.with_connection(AnimeRepository::list_achievements)
}

#[tauri::command]
pub fn add_achievement(
    database: State<Database>,
    anime_title: String,
    location: Option<String>,
    name: String,
    description: Option<String>,
) -> AppResult<Achievement> {
    database.with_connection(|connection| {
        let id = AnimeRepository::add_achievement(
            connection,
            &anime_title,
            location.as_deref(),
            &name,
            description.as_deref(),
        )?;
        Ok(Achievement {
            id,
            anime_title: anime_title.trim().to_string(),
            location,
            name: name.trim().to_string(),
            description,
        })
    })
}

#[tauri::command]
pub fn delete_achievement(database: State<Database>, id: i64) -> AppResult<()> {
    database.with_connection(|connection| AnimeRepository::delete_achievement(connection, id))
}

fn track_table(kind: &str) -> AppResult<&'static str> {
    match kind {
        "opening" => Ok("opening"),
        "ending" => Ok("ending"),
        other => Err(AppError::Invalid(format!("unknown track kind: {other}"))),
    }
}

#[tauri::command]
pub fn add_track(
    database: State<Database>,
    kind: String,
    anime_title: String,
    number: Option<String>,
    name: String,
) -> AppResult<Opening> {
    let table = track_table(&kind)?;
    database.with_connection(|connection| {
        let id = AnimeRepository::add_track(
            connection,
            table,
            &anime_title,
            number.as_deref(),
            &name,
        )?;
        Ok(Opening {
            id,
            anime_title: anime_title.trim().to_string(),
            number,
            name: name.trim().to_string(),
        })
    })
}

#[tauri::command]
pub fn delete_track(database: State<Database>, kind: String, id: i64) -> AppResult<()> {
    let table = track_table(&kind)?;
    database.with_connection(|connection| AnimeRepository::delete_track(connection, table, id))
}

#[tauri::command]
pub async fn search_jikan(
    jikan: State<'_, JikanClient>,
    query: String,
    source_lang: Option<String>,
) -> AppResult<Vec<JikanSearchResult>> {
    jikan.search_translated(&query, source_lang.as_deref()).await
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
        if let Some(existing) = AnimeRepository::find_by_mal_id(connection, mal_id)? {
            return Ok(existing);
        }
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
    let pending = database.with_connection(AnimeRepository::list_pending_links)?;

    let total = pending.len();
    let mut linked = 0;

    for (index, anime) in pending.into_iter().enumerate() {
        let mut updated = None;
        match jikan.match_title(&anime.title_ru).await {
            Ok(Some(result)) => {
                let link = result.into_link();
                let taken = database.with_connection(|connection| {
                    Ok(AnimeRepository::find_by_mal_id(connection, link.mal_id)?
                        .is_some_and(|other| other.id != anime.id))
                })?;
                if taken {
                    database.with_connection(|connection| {
                        AnimeRepository::mark_link_attempted(connection, anime.id)
                    })?;
                } else {
                    updated = Some(database.with_connection(|connection| {
                        AnimeRepository::set_mal_link(connection, anime.id, &link)?;
                        AnimeRepository::mark_link_attempted(connection, anime.id)?;
                        AnimeRepository::get(connection, anime.id)
                    })?);
                    linked += 1;
                }
            }
            Ok(None) => {
                database.with_connection(|connection| {
                    AnimeRepository::mark_link_attempted(connection, anime.id)
                })?;
            }
            Err(error) => {
                eprintln!("auto-link skipped '{}': {error}", anime.title_ru);
                continue;
            }
        }
        let _ = app.emit(
            LINK_PROGRESS_EVENT,
            LinkProgress {
                done: index + 1,
                total,
                linked,
                title: anime.title_ru,
                anime: updated,
            },
        );
    }

    Ok(linked)
}
