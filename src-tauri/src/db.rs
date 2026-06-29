use std::path::Path;
use std::sync::Mutex;

use rusqlite::Connection;

use crate::error::AppResult;

const SCHEMA: &str = "
CREATE TABLE IF NOT EXISTS anime (
    id            INTEGER PRIMARY KEY AUTOINCREMENT,
    title_ru      TEXT NOT NULL UNIQUE,
    status        TEXT,
    episodes      INTEGER,
    seasons_text  TEXT,
    extra_content TEXT,
    my_rating     REAL,
    mal_id        INTEGER,
    mal_title     TEXT,
    poster_url    TEXT,
    global_rating REAL
);

CREATE TABLE IF NOT EXISTS watchlist (
    id       INTEGER PRIMARY KEY AUTOINCREMENT,
    title_ru TEXT NOT NULL UNIQUE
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

CREATE INDEX IF NOT EXISTS idx_opening_title ON opening(anime_title);
CREATE INDEX IF NOT EXISTS idx_ending_title ON ending(anime_title);
CREATE INDEX IF NOT EXISTS idx_achievement_title ON achievement(anime_title);
";

pub struct Database {
    connection: Mutex<Connection>,
}

impl Database {
    pub fn open(path: &Path) -> AppResult<Self> {
        let connection = Connection::open(path)?;
        connection.execute_batch(SCHEMA)?;
        Ok(Self {
            connection: Mutex::new(connection),
        })
    }

    pub fn with_connection<T>(&self, action: impl FnOnce(&Connection) -> AppResult<T>) -> AppResult<T> {
        let guard = self.connection.lock().expect("database mutex poisoned");
        action(&guard)
    }
}
