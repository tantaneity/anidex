use rusqlite::{params, Connection, OptionalExtension, Row};

use crate::error::{AppError, AppResult};
use crate::models::{
    Achievement, Anime, AnimeExtras, Ending, MalLink, NewAnime, Opening, WatchStatusDef,
};

const ANIME_COLUMNS: &str =
    "id, title_ru, status, episodes, seasons_text, extra_content, my_rating, \
     mal_id, mal_title, poster_url, global_rating, genres, year, media_type, \
     synopsis, watch_status, watched_episodes";

fn map_anime(row: &Row) -> rusqlite::Result<Anime> {
    Ok(Anime {
        id: row.get(0)?,
        title_ru: row.get(1)?,
        status: row.get(2)?,
        episodes: row.get(3)?,
        seasons_text: row.get(4)?,
        extra_content: row.get(5)?,
        my_rating: row.get(6)?,
        mal_id: row.get(7)?,
        mal_title: row.get(8)?,
        poster_url: row.get(9)?,
        global_rating: row.get(10)?,
        genres: row.get(11)?,
        year: row.get(12)?,
        media_type: row.get(13)?,
        synopsis: row.get(14)?,
        watch_status: row.get(15)?,
        watched_episodes: row.get(16)?,
    })
}

pub struct AnimeRepository;

impl AnimeRepository {
    pub fn list(connection: &Connection) -> AppResult<Vec<Anime>> {
        let sql = format!("SELECT {ANIME_COLUMNS} FROM anime ORDER BY title_ru COLLATE NOCASE");
        let mut statement = connection.prepare(&sql)?;
        let rows = statement.query_map([], map_anime)?;
        Ok(rows.collect::<rusqlite::Result<Vec<_>>>()?)
    }

    pub fn list_pending_links(connection: &Connection) -> AppResult<Vec<Anime>> {
        let sql = format!(
            "SELECT {ANIME_COLUMNS} FROM anime
             WHERE mal_id IS NULL AND link_attempted = 0
             ORDER BY id"
        );
        let mut statement = connection.prepare(&sql)?;
        let rows = statement.query_map([], map_anime)?;
        Ok(rows.collect::<rusqlite::Result<Vec<_>>>()?)
    }

    pub fn mark_link_attempted(connection: &Connection, id: i64) -> AppResult<()> {
        connection.execute("UPDATE anime SET link_attempted = 1 WHERE id = ?1", params![id])?;
        Ok(())
    }

    pub fn reset_links(connection: &Connection) -> AppResult<()> {
        connection.execute(
            "UPDATE anime SET
                mal_id = NULL, mal_title = NULL, poster_url = NULL, global_rating = NULL,
                genres = NULL, year = NULL, media_type = NULL, synopsis = NULL,
                link_attempted = 0",
            [],
        )?;
        Ok(())
    }

    pub fn get(connection: &Connection, id: i64) -> AppResult<Anime> {
        let sql = format!("SELECT {ANIME_COLUMNS} FROM anime WHERE id = ?1");
        connection
            .query_row(&sql, params![id], map_anime)
            .optional()?
            .ok_or_else(|| AppError::NotFound(format!("anime {id}")))
    }

    pub fn find_by_mal_id(connection: &Connection, mal_id: i64) -> AppResult<Option<Anime>> {
        let sql = format!("SELECT {ANIME_COLUMNS} FROM anime WHERE mal_id = ?1");
        connection
            .query_row(&sql, params![mal_id], map_anime)
            .optional()
            .map_err(AppError::from)
    }

    pub fn upsert(connection: &Connection, anime: &NewAnime) -> AppResult<i64> {
        connection.query_row(
            "INSERT INTO anime
                (title_ru, status, episodes, seasons_text, extra_content, my_rating, watch_status)
             VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7)
             ON CONFLICT(title_ru) DO UPDATE SET
                status = excluded.status,
                episodes = excluded.episodes,
                seasons_text = excluded.seasons_text,
                extra_content = excluded.extra_content,
                my_rating = excluded.my_rating
             RETURNING id",
            params![
                anime.title_ru.trim(),
                anime.status,
                anime.episodes,
                anime.seasons_text,
                anime.extra_content,
                anime.my_rating,
                anime.watch_status,
            ],
            |row| row.get(0),
        )
        .map_err(AppError::from)
    }

    pub fn set_mal_link(connection: &Connection, id: i64, link: &MalLink) -> AppResult<()> {
        connection.execute(
            "UPDATE anime SET
                mal_id = ?2, mal_title = ?3, poster_url = ?4, global_rating = ?5,
                genres = ?6, year = ?7, media_type = ?8, synopsis = ?9
             WHERE id = ?1",
            params![
                id,
                link.mal_id,
                link.mal_title,
                link.poster_url,
                link.global_rating,
                link.genres,
                link.year,
                link.media_type,
                link.synopsis,
            ],
        )?;
        Ok(())
    }

    pub fn set_my_rating(connection: &Connection, id: i64, rating: Option<f64>) -> AppResult<()> {
        connection.execute(
            "UPDATE anime SET my_rating = ?2 WHERE id = ?1",
            params![id, rating],
        )?;
        Ok(())
    }

    pub fn set_watch_status(connection: &Connection, id: i64, status: &str) -> AppResult<()> {
        connection.execute(
            "UPDATE anime SET watch_status = ?2 WHERE id = ?1",
            params![id, status],
        )?;
        Ok(())
    }

    pub fn set_watched_episodes(
        connection: &Connection,
        id: i64,
        watched: Option<i64>,
    ) -> AppResult<()> {
        connection.execute(
            "UPDATE anime SET watched_episodes = ?2 WHERE id = ?1",
            params![id, watched],
        )?;
        Ok(())
    }

    pub fn delete(connection: &Connection, id: i64) -> AppResult<()> {
        connection.execute("DELETE FROM anime WHERE id = ?1", params![id])?;
        Ok(())
    }

    pub fn extras_for_title(connection: &Connection, title: &str) -> AppResult<AnimeExtras> {
        let key = title.trim();
        Ok(AnimeExtras {
            openings: Self::query_openings(connection, key)?,
            endings: Self::query_endings(connection, key)?,
            achievements: Self::query_achievements(connection, key)?,
        })
    }

    fn query_openings(connection: &Connection, key: &str) -> AppResult<Vec<Opening>> {
        let mut statement = connection.prepare(
            "SELECT id, anime_title, number, name FROM opening
             WHERE TRIM(anime_title) = ?1 OR TRIM(anime_title) LIKE ?1 || ' %'
             ORDER BY id",
        )?;
        let rows = statement.query_map(params![key], |row| {
            Ok(Opening {
                id: row.get(0)?,
                anime_title: row.get(1)?,
                number: row.get(2)?,
                name: row.get(3)?,
            })
        })?;
        Ok(rows.collect::<rusqlite::Result<Vec<_>>>()?)
    }

    fn query_endings(connection: &Connection, key: &str) -> AppResult<Vec<Ending>> {
        let mut statement = connection.prepare(
            "SELECT id, anime_title, number, name FROM ending
             WHERE TRIM(anime_title) = ?1 OR TRIM(anime_title) LIKE ?1 || ' %'
             ORDER BY id",
        )?;
        let rows = statement.query_map(params![key], |row| {
            Ok(Ending {
                id: row.get(0)?,
                anime_title: row.get(1)?,
                number: row.get(2)?,
                name: row.get(3)?,
            })
        })?;
        Ok(rows.collect::<rusqlite::Result<Vec<_>>>()?)
    }

    fn query_achievements(connection: &Connection, key: &str) -> AppResult<Vec<Achievement>> {
        let mut statement = connection.prepare(
            "SELECT id, anime_title, location, name, description FROM achievement
             WHERE TRIM(anime_title) = ?1 OR TRIM(anime_title) LIKE ?1 || ' %'
             ORDER BY id",
        )?;
        let rows = statement.query_map(params![key], |row| {
            Ok(Achievement {
                id: row.get(0)?,
                anime_title: row.get(1)?,
                location: row.get(2)?,
                name: row.get(3)?,
                description: row.get(4)?,
            })
        })?;
        Ok(rows.collect::<rusqlite::Result<Vec<_>>>()?)
    }

    pub fn list_openings(connection: &Connection) -> AppResult<Vec<Opening>> {
        let mut statement = connection.prepare(
            "SELECT id, anime_title, number, name FROM opening
             ORDER BY anime_title COLLATE NOCASE, id",
        )?;
        let rows = statement.query_map([], |row| {
            Ok(Opening {
                id: row.get(0)?,
                anime_title: row.get(1)?,
                number: row.get(2)?,
                name: row.get(3)?,
            })
        })?;
        Ok(rows.collect::<rusqlite::Result<Vec<_>>>()?)
    }

    pub fn list_achievements(connection: &Connection) -> AppResult<Vec<Achievement>> {
        let mut statement = connection.prepare(
            "SELECT id, anime_title, location, name, description FROM achievement
             ORDER BY anime_title COLLATE NOCASE, id",
        )?;
        let rows = statement.query_map([], |row| {
            Ok(Achievement {
                id: row.get(0)?,
                anime_title: row.get(1)?,
                location: row.get(2)?,
                name: row.get(3)?,
                description: row.get(4)?,
            })
        })?;
        Ok(rows.collect::<rusqlite::Result<Vec<_>>>()?)
    }

    // ponytail: `table` is an allowlisted constant (opening/ending), never user input — safe to interpolate
    pub fn add_track(
        connection: &Connection,
        table: &str,
        anime_title: &str,
        number: Option<&str>,
        name: &str,
    ) -> AppResult<i64> {
        let sql = format!(
            "INSERT INTO {table} (anime_title, number, name) VALUES (?1, ?2, ?3) RETURNING id"
        );
        connection
            .query_row(&sql, params![anime_title.trim(), number, name.trim()], |row| {
                row.get(0)
            })
            .map_err(AppError::from)
    }

    pub fn delete_track(connection: &Connection, table: &str, id: i64) -> AppResult<()> {
        let sql = format!("DELETE FROM {table} WHERE id = ?1");
        connection.execute(&sql, params![id])?;
        Ok(())
    }

    pub fn add_achievement(
        connection: &Connection,
        anime_title: &str,
        location: Option<&str>,
        name: &str,
        description: Option<&str>,
    ) -> AppResult<i64> {
        connection.query_row(
            "INSERT INTO achievement (anime_title, location, name, description)
             VALUES (?1, ?2, ?3, ?4) RETURNING id",
            params![anime_title.trim(), location, name.trim(), description],
            |row| row.get(0),
        )
        .map_err(AppError::from)
    }

    pub fn delete_achievement(connection: &Connection, id: i64) -> AppResult<()> {
        connection.execute("DELETE FROM achievement WHERE id = ?1", params![id])?;
        Ok(())
    }
}

pub struct StatusRepository;

impl StatusRepository {
    pub fn list(connection: &Connection) -> AppResult<Vec<WatchStatusDef>> {
        let mut statement = connection.prepare(
            "SELECT key, label, color, sort_order, tracks_episodes FROM watch_status
             ORDER BY sort_order, key",
        )?;
        let rows = statement.query_map([], |row| {
            Ok(WatchStatusDef {
                key: row.get(0)?,
                label: row.get(1)?,
                color: row.get(2)?,
                sort_order: row.get(3)?,
                tracks_episodes: row.get::<_, i64>(4)? != 0,
            })
        })?;
        Ok(rows.collect::<rusqlite::Result<Vec<_>>>()?)
    }

    pub fn save(connection: &Connection, status: &WatchStatusDef) -> AppResult<()> {
        connection.execute(
            "INSERT INTO watch_status (key, label, color, sort_order, tracks_episodes)
             VALUES (?1, ?2, ?3, ?4, ?5)
             ON CONFLICT(key) DO UPDATE SET
                label = excluded.label,
                color = excluded.color,
                sort_order = excluded.sort_order,
                tracks_episodes = excluded.tracks_episodes",
            params![
                status.key,
                status.label.trim(),
                status.color,
                status.sort_order,
                status.tracks_episodes as i64,
            ],
        )?;
        Ok(())
    }

    pub fn delete(connection: &Connection, key: &str) -> AppResult<()> {
        let remaining: i64 =
            connection.query_row("SELECT COUNT(*) FROM watch_status", [], |row| row.get(0))?;
        if remaining <= 1 {
            return Err(AppError::Invalid("cannot delete the last status".into()));
        }
        let fallback: String = connection.query_row(
            "SELECT key FROM watch_status WHERE key != ?1 ORDER BY sort_order, key LIMIT 1",
            params![key],
            |row| row.get(0),
        )?;
        connection.execute(
            "UPDATE anime SET watch_status = ?2 WHERE watch_status = ?1",
            params![key, fallback],
        )?;
        connection.execute("DELETE FROM watch_status WHERE key = ?1", params![key])?;
        Ok(())
    }
}

pub struct ImportRepository;

impl ImportRepository {
    pub fn clear_children(connection: &Connection) -> AppResult<()> {
        connection.execute_batch(
            "DELETE FROM opening;
             DELETE FROM ending;
             DELETE FROM achievement;",
        )?;
        Ok(())
    }

    pub fn insert_plan(connection: &Connection, title: &str) -> AppResult<()> {
        connection.execute(
            "INSERT OR IGNORE INTO anime (title_ru, watch_status) VALUES (?1, 'plan')",
            params![title.trim()],
        )?;
        Ok(())
    }

    pub fn insert_opening(
        connection: &Connection,
        anime_title: &str,
        number: Option<&str>,
        name: &str,
    ) -> AppResult<()> {
        connection.execute(
            "INSERT INTO opening (anime_title, number, name) VALUES (?1, ?2, ?3)",
            params![anime_title, number, name],
        )?;
        Ok(())
    }

    pub fn insert_ending(
        connection: &Connection,
        anime_title: &str,
        number: Option<&str>,
        name: &str,
    ) -> AppResult<()> {
        connection.execute(
            "INSERT INTO ending (anime_title, number, name) VALUES (?1, ?2, ?3)",
            params![anime_title, number, name],
        )?;
        Ok(())
    }

    pub fn insert_achievement(
        connection: &Connection,
        anime_title: &str,
        location: Option<&str>,
        name: &str,
        description: Option<&str>,
    ) -> AppResult<()> {
        connection.execute(
            "INSERT INTO achievement (anime_title, location, name, description)
             VALUES (?1, ?2, ?3, ?4)",
            params![anime_title, location, name, description],
        )?;
        Ok(())
    }
}
