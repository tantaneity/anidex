use std::path::Path;
use std::sync::Mutex;

use rusqlite::Connection;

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

pub struct Database {
    connection: Mutex<Connection>,
}

impl Database {
    pub fn open(path: &Path) -> AppResult<Self> {
        let connection = Connection::open(path)?;
        connection.execute_batch(SCHEMA)?;
        migrate(&connection)?;
        Ok(Self {
            connection: Mutex::new(connection),
        })
    }

    pub fn with_connection<T>(&self, action: impl FnOnce(&Connection) -> AppResult<T>) -> AppResult<T> {
        let guard = self.connection.lock().expect("database mutex poisoned");
        action(&guard)
    }
}
