use std::path::Path;

use calamine::{open_workbook_auto, Data, Range, Reader};

use crate::db::Database;
use crate::error::{AppError, AppResult};
use crate::models::{ImportSummary, NewAnime};
use crate::repository::{AnimeRepository, ImportRepository};

const SHEET_COLLECTION: &str = "Аниме";
const SHEET_WATCHLIST: &str = "Посмотреть после NarutoPlanet";
const SHEET_OPENINGS: &str = "Опенинги";
const SHEET_ENDINGS: &str = "Эндинги";
const SHEET_ACHIEVEMENTS: &str = "Достижение Jutsu";

const COL_TITLE: usize = 1;
const COL_STATUS: usize = 2;
const COL_EPISODES: usize = 3;
const COL_SEASONS: usize = 4;
const COL_EXTRA: usize = 5;
const COL_RATING: usize = 6;

const COL_TRACK_NUMBER: usize = 2;
const COL_TRACK_NAME: usize = 3;

const COL_ACH_LOCATION: usize = 2;
const COL_ACH_NAME: usize = 3;
const COL_ACH_DESCRIPTION: usize = 4;

#[derive(Default)]
pub struct ParsedWorkbook {
    pub anime: Vec<NewAnime>,
    pub watchlist: Vec<String>,
    pub openings: Vec<TrackRow>,
    pub endings: Vec<TrackRow>,
    pub achievements: Vec<AchievementRow>,
}

pub struct TrackRow {
    pub anime_title: String,
    pub number: Option<String>,
    pub name: String,
}

pub struct AchievementRow {
    pub anime_title: String,
    pub location: Option<String>,
    pub name: String,
    pub description: Option<String>,
}

pub struct XlsxImporter;

impl XlsxImporter {
    pub fn parse(path: &Path) -> AppResult<ParsedWorkbook> {
        let mut workbook =
            open_workbook_auto(path).map_err(|error| AppError::Spreadsheet(error.to_string()))?;
        let sheet_names = workbook.sheet_names().to_vec();
        let mut parsed = ParsedWorkbook::default();

        for name in &sheet_names {
            let trimmed = name.trim();
            let range = match workbook.worksheet_range(name) {
                Ok(range) => range,
                Err(error) => return Err(AppError::Spreadsheet(error.to_string())),
            };
            match trimmed {
                SHEET_COLLECTION => parsed.anime = parse_collection(&range),
                SHEET_WATCHLIST => parsed.watchlist = parse_watchlist(&range),
                SHEET_OPENINGS => parsed.openings = parse_tracks(&range),
                SHEET_ENDINGS => parsed.endings = parse_tracks(&range),
                SHEET_ACHIEVEMENTS => parsed.achievements = parse_achievements(&range),
                _ => {}
            }
        }

        Ok(parsed)
    }

    pub fn persist(database: &Database, parsed: ParsedWorkbook) -> AppResult<ImportSummary> {
        database.with_connection(|connection| {
            let transaction = connection.unchecked_transaction()?;

            ImportRepository::clear_children(&transaction)?;

            for anime in &parsed.anime {
                AnimeRepository::upsert(&transaction, anime)?;
            }
            for title in &parsed.watchlist {
                ImportRepository::insert_plan(&transaction, title)?;
            }
            for track in &parsed.openings {
                ImportRepository::insert_opening(
                    &transaction,
                    &track.anime_title,
                    track.number.as_deref(),
                    &track.name,
                )?;
            }
            for track in &parsed.endings {
                ImportRepository::insert_ending(
                    &transaction,
                    &track.anime_title,
                    track.number.as_deref(),
                    &track.name,
                )?;
            }
            for achievement in &parsed.achievements {
                ImportRepository::insert_achievement(
                    &transaction,
                    &achievement.anime_title,
                    achievement.location.as_deref(),
                    &achievement.name,
                    achievement.description.as_deref(),
                )?;
            }

            let summary = ImportSummary {
                anime: parsed.anime.len(),
                watchlist: parsed.watchlist.len(),
                openings: parsed.openings.len(),
                endings: parsed.endings.len(),
                achievements: parsed.achievements.len(),
                linked: 0,
            };
            transaction.commit()?;
            Ok(summary)
        })
    }
}

fn parse_collection(range: &Range<Data>) -> Vec<NewAnime> {
    range
        .rows()
        .skip(1)
        .filter_map(|row| {
            let title = cell_string(row, COL_TITLE)?;
            Some(NewAnime {
                title_ru: title,
                status: cell_string(row, COL_STATUS),
                episodes: cell_i64(row, COL_EPISODES),
                seasons_text: cell_string(row, COL_SEASONS),
                extra_content: cell_string(row, COL_EXTRA),
                my_rating: cell_f64(row, COL_RATING),
                watch_status: "completed".to_string(),
            })
        })
        .collect()
}

fn parse_watchlist(range: &Range<Data>) -> Vec<String> {
    range
        .rows()
        .skip(1)
        .filter_map(|row| cell_string(row, COL_TITLE))
        .collect()
}

fn parse_tracks(range: &Range<Data>) -> Vec<TrackRow> {
    range
        .rows()
        .skip(1)
        .filter_map(|row| {
            let anime_title = cell_string(row, COL_TITLE)?;
            let name = cell_string(row, COL_TRACK_NAME)?;
            Some(TrackRow {
                anime_title,
                number: cell_string(row, COL_TRACK_NUMBER),
                name,
            })
        })
        .collect()
}

fn parse_achievements(range: &Range<Data>) -> Vec<AchievementRow> {
    range
        .rows()
        .skip(1)
        .filter_map(|row| {
            let anime_title = cell_string(row, COL_TITLE)?;
            let name = cell_string(row, COL_ACH_NAME)?;
            Some(AchievementRow {
                anime_title,
                location: cell_string(row, COL_ACH_LOCATION),
                name,
                description: cell_string(row, COL_ACH_DESCRIPTION),
            })
        })
        .collect()
}

fn cell_string(row: &[Data], index: usize) -> Option<String> {
    let value = match row.get(index)? {
        Data::String(text) => text.trim().to_string(),
        Data::Int(number) => number.to_string(),
        Data::Float(number) => format_number(*number),
        Data::Bool(flag) => flag.to_string(),
        _ => return None,
    };
    if value.is_empty() {
        None
    } else {
        Some(value)
    }
}

fn cell_i64(row: &[Data], index: usize) -> Option<i64> {
    match row.get(index)? {
        Data::Int(number) => Some(*number),
        Data::Float(number) => Some(*number as i64),
        Data::String(text) => text.trim().parse().ok(),
        _ => None,
    }
}

fn cell_f64(row: &[Data], index: usize) -> Option<f64> {
    match row.get(index)? {
        Data::Float(number) => Some(*number),
        Data::Int(number) => Some(*number as f64),
        Data::String(text) => text.trim().replace(',', ".").parse().ok(),
        _ => None,
    }
}

fn format_number(value: f64) -> String {
    if value.fract() == 0.0 {
        (value as i64).to_string()
    } else {
        value.to_string()
    }
}
