mod commands;
mod db;
mod error;
mod import;
mod jikan;
mod models;
mod repository;

use tauri::Manager;

use db::Database;
use jikan::JikanClient;

const DATABASE_FILE: &str = "anidex.db";

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    tauri::Builder::default()
        .plugin(tauri_plugin_opener::init())
        .plugin(tauri_plugin_dialog::init())
        .setup(|app| {
            #[cfg(desktop)]
            {
                app.handle().plugin(tauri_plugin_updater::Builder::new().build())?;
                app.handle().plugin(tauri_plugin_process::init())?;
            }
            let data_dir = app.path().app_data_dir()?;
            std::fs::create_dir_all(&data_dir)?;
            let database = Database::open(&data_dir.join(DATABASE_FILE))?;
            app.manage(database);
            app.manage(JikanClient::new());
            Ok(())
        })
        .invoke_handler(tauri::generate_handler![
            commands::list_anime,
            commands::get_anime,
            commands::get_extras,
            commands::list_openings,
            commands::set_my_rating,
            commands::set_watch_status,
            commands::set_watched_episodes,
            commands::delete_anime,
            commands::reset_links,
            commands::list_watch_statuses,
            commands::save_watch_status,
            commands::delete_watch_status,
            commands::list_achievements,
            commands::add_achievement,
            commands::delete_achievement,
            commands::add_track,
            commands::delete_track,
            commands::search_jikan,
            commands::add_from_jikan,
            commands::link_anime,
            commands::import_xlsx,
            commands::auto_link_all,
        ])
        .run(tauri::generate_context!())
        .expect("error while running tauri application");
}
