mod arenas;
mod lan;

use tauri::Manager;

#[tauri::command]
fn quit_app(app: tauri::AppHandle) {
    #[cfg(not(any(target_os = "android", target_os = "ios")))]
    for (_, window) in app.webview_windows() {
        let _ = window.close();
    }
    app.exit(0);
}

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    tauri::Builder::default()
        .manage(lan::LanManager::new())
        .on_window_event(|window, event| {
            if let tauri::WindowEvent::CloseRequested { .. } = event {
                window.app_handle().exit(0);
            }
        })
        .invoke_handler(tauri::generate_handler![
            quit_app,
            arenas::get_arenas_folder,
            arenas::open_arenas_folder,
            arenas::save_arena_file,
            arenas::delete_arena_file,
            arenas::list_arena_files,
            lan::get_local_lan_ips,
            lan::start_lan_host,
            lan::update_lan_host_meta,
            lan::stop_lan_host,
            lan::discover_lan_hosts
        ])
        .run(tauri::generate_context!())
        .expect("error while running Midnight Guys");
}
