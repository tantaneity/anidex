use std::path::Path;
use std::sync::Mutex;

use rusqlite::{params, Connection};

use crate::error::AppResult;

const SCHEMA: &str = "
CREATE TABLE IF NOT EXISTS anime (
    id               INTEGER PRIMARY KEY AUTOINCREMENT,
    title_ru         TEXT NOT NULL UNIQUE,
    status           TEXT,
    episodes         INTEGER,
    seasons_text     TEXT,
    extra_content    TEXT,
    my_rating        REAL,
    mal_id           INTEGER,
    mal_title        TEXT,
    poster_url       TEXT,
    global_rating    REAL,
    genres           TEXT,
    year             INTEGER,
    media_type       TEXT,
    synopsis         TEXT,
    watch_status     TEXT NOT NULL DEFAULT 'completed',
    watched_episodes INTEGER,
    link_attempted   INTEGER NOT NULL DEFAULT 0
);

CREATE TABLE IF NOT EXISTS opening (
    id          INTEGER PRIMARY KEY AUTOINCREMENT,
    anime_title TEXT NOT NULL,
    number      TEXT,
    name        TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS ending (
    id          INTEGER PRIMARY KEY AUTOINCREMENT,
    anime_title TEXT NOT NULL,
    number      TEXT,
    name        TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS achievement (
    id          INTEGER PRIMARY KEY AUTOINCREMENT,
    anime_title TEXT NOT NULL,
    location    TEXT,
    name        TEXT NOT NULL,
    description TEXT
);

CREATE TABLE IF NOT EXISTS watch_status (
    key             TEXT PRIMARY KEY,
    label           TEXT NOT NULL,
    color           TEXT NOT NULL,
    sort_order      INTEGER NOT NULL,
    tracks_episodes INTEGER NOT NULL DEFAULT 0
);

CREATE INDEX IF NOT EXISTS idx_opening_title ON opening(anime_title);
CREATE INDEX IF NOT EXISTS idx_ending_title ON ending(anime_title);
CREATE INDEX IF NOT EXISTS idx_achievement_title ON achievement(anime_title);
";

const ADDED_COLUMNS: [&str; 7] = [
    "ALTER TABLE anime ADD COLUMN genres TEXT",
    "ALTER TABLE anime ADD COLUMN year INTEGER",
    "ALTER TABLE anime ADD COLUMN media_type TEXT",
    "ALTER TABLE anime ADD COLUMN synopsis TEXT",
    "ALTER TABLE anime ADD COLUMN watch_status TEXT NOT NULL DEFAULT 'completed'",
    "ALTER TABLE anime ADD COLUMN watched_episodes INTEGER",
    "ALTER TABLE anime ADD COLUMN link_attempted INTEGER NOT NULL DEFAULT 0",
];

fn migrate(connection: &Connection) -> AppResult<()> {
    for statement in ADDED_COLUMNS {
        match connection.execute(statement, []) {
            Ok(_) => {}
            Err(error) if is_duplicate_column(&error) => {}
            Err(error) => return Err(error.into()),
        }
    }
    Ok(())
}

fn is_duplicate_column(error: &rusqlite::Error) -> bool {
    error.to_string().contains("duplicate column name")
}

const BUILTIN_STATUSES: [(&str, &str, &str, i64, i64); 4] = [
    ("watching", "Watching", "#e8402a", 0, 1),
    ("completed", "Completed", "#59b07a", 1, 0),
    ("plan", "Plan", "#4a90d9", 2, 0),
    ("dropped", "Dropped", "#8a8f99", 3, 0),
];

fn seed_statuses(connection: &Connection) -> AppResult<()> {
    let existing: i64 = connection.query_row("SELECT COUNT(*) FROM watch_status", [], |row| row.get(0))?;
    if existing > 0 {
        return Ok(());
    }
    for (key, label, color, sort_order, tracks_episodes) in BUILTIN_STATUSES {
        connection.execute(
            "INSERT INTO watch_status (key, label, color, sort_order, tracks_episodes)
             VALUES (?1, ?2, ?3, ?4, ?5)",
            params![key, label, color, sort_order, tracks_episodes],
        )?;
    }
    Ok(())
}

pub struct Database {
    connection: Mutex<Connection>,
}

impl Database {
    pub fn open(path: &Path) -> AppResult<Self> {
        let connection = Connection::open(path)?;
        connection.execute_batch(SCHEMA)?;
        migrate(&connection)?;
        seed_statuses(&connection)?;
        Ok(Self {
            connection: Mutex::new(connection),
        })
    }

    pub fn with_connection<T>(&self, action: impl FnOnce(&Connection) -> AppResult<T>) -> AppResult<T> {
        let guard = self.connection.lock().expect("database mutex poisoned");
        action(&guard)
    }
}
