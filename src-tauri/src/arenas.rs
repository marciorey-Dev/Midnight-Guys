use std::fs;
use std::path::PathBuf;
use tauri::Manager;

fn resolve_arenas_dir(app: &tauri::AppHandle) -> Result<PathBuf, String> {
    let base = app
        .path()
        .app_data_dir()
        .map_err(|e| format!("Não foi possível localizar a pasta de dados: {e}"))?;
    let dir = base.join("arenas");
    fs::create_dir_all(&dir)
        .map_err(|e| format!("Não foi possível criar a pasta de arenas: {e}"))?;
    Ok(dir)
}

fn sanitize_arena_id(id: &str) -> Result<String, String> {
    let cleaned: String = id
        .chars()
        .filter(|c| c.is_ascii_alphanumeric() || *c == '_' || *c == '-')
        .take(96)
        .collect();
    if cleaned.is_empty() {
        return Err("Identificador de arena inválido.".to_string());
    }
    Ok(cleaned)
}

#[tauri::command]
pub fn get_arenas_folder(app: tauri::AppHandle) -> Result<String, String> {
    let dir = resolve_arenas_dir(&app)?;
    Ok(dir.to_string_lossy().to_string())
}

#[tauri::command]
pub fn open_arenas_folder(app: tauri::AppHandle) -> Result<String, String> {
    let dir = resolve_arenas_dir(&app)?;
    let path_str = dir.to_string_lossy().to_string();

    #[cfg(target_os = "windows")]
    {
        std::process::Command::new("explorer")
            .arg(&dir)
            .spawn()
            .map_err(|e| format!("Não foi possível abrir o Explorador: {e}"))?;
        return Ok(path_str);
    }

    #[cfg(target_os = "macos")]
    {
        std::process::Command::new("open")
            .arg(&dir)
            .spawn()
            .map_err(|e| format!("Não foi possível abrir o Finder: {e}"))?;
        return Ok(path_str);
    }

    #[cfg(all(unix, not(target_os = "macos"), not(target_os = "android")))]
    {
        std::process::Command::new("xdg-open")
            .arg(&dir)
            .spawn()
            .map_err(|e| format!("Não foi possível abrir a pasta: {e}"))?;
        return Ok(path_str);
    }

    #[cfg(target_os = "android")]
    {
        Err("Abertura direta de pasta disponível apenas na versão PC.".to_string())
    }
}

#[tauri::command]
pub fn save_arena_file(
    app: tauri::AppHandle,
    id: String,
    content: String,
) -> Result<String, String> {
    let dir = resolve_arenas_dir(&app)?;
    let safe_id = sanitize_arena_id(&id)?;
    let target = dir.join(format!("{safe_id}.json"));
    let tmp = dir.join(format!("{safe_id}.json.tmp"));

    fs::write(&tmp, content.as_bytes())
        .map_err(|e| format!("Falha ao gravar arquivo da arena: {e}"))?;
    fs::rename(&tmp, &target)
        .map_err(|e| {
            let _ = fs::remove_file(&tmp);
            format!("Falha ao finalizar arquivo da arena: {e}")
        })?;

    Ok(target.to_string_lossy().to_string())
}

#[tauri::command]
pub fn delete_arena_file(app: tauri::AppHandle, id: String) -> Result<(), String> {
    let dir = resolve_arenas_dir(&app)?;
    let safe_id = sanitize_arena_id(&id)?;
    let target = dir.join(format!("{safe_id}.json"));
    if target.exists() {
        fs::remove_file(&target)
            .map_err(|e| format!("Falha ao remover arquivo da arena: {e}"))?;
    }
    Ok(())
}

#[tauri::command]
pub fn list_arena_files(app: tauri::AppHandle) -> Result<Vec<String>, String> {
    let dir = resolve_arenas_dir(&app)?;
    let mut results = Vec::new();
    let entries = fs::read_dir(&dir)
        .map_err(|e| format!("Falha ao ler a pasta de arenas: {e}"))?;
    for entry in entries.flatten() {
        let path = entry.path();
        if path.extension().and_then(|s| s.to_str()) == Some("json") {
            if let Ok(text) = fs::read_to_string(&path) {
                results.push(text);
            }
        }
    }
    Ok(results)
}
