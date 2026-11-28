use tauri::Manager;

/// Save an export (CSV) to the user's Downloads folder and return its full path.
/// Never overwrites: an existing name gets " (1)", " (2)", ... added.
#[tauri::command]
fn save_export(app: tauri::AppHandle, name: String, contents: String) -> Result<String, String> {
  let paths = app.path();
  let dir = paths
    .download_dir()
    .or_else(|_| paths.document_dir())
    .or_else(|_| paths.home_dir())
    .map_err(|e| e.to_string())?;

  let clean: String = name
    .chars()
    .map(|c| if c.is_alphanumeric() || "-_. ()".contains(c) { c } else { '_' })
    .collect();
  let clean = clean.trim().trim_start_matches('.').to_string();
  let clean = if clean.is_empty() { "sportscaster-export.csv".to_string() } else { clean };

  let p = std::path::Path::new(&clean);
  let stem = p.file_stem().and_then(|s| s.to_str()).unwrap_or("export").to_string();
  let ext = p.extension().and_then(|s| s.to_str()).unwrap_or("csv").to_string();

  std::fs::create_dir_all(&dir).map_err(|e| e.to_string())?;
  let mut path = dir.join(&clean);
  let mut n = 1;
  while path.exists() {
    path = dir.join(format!("{stem} ({n}).{ext}"));
    n += 1;
  }
  std::fs::write(&path, contents).map_err(|e| e.to_string())?;
  Ok(path.to_string_lossy().into_owned())
}

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
  tauri::Builder::default()
    .plugin(tauri_plugin_opener::init())
    .plugin(tauri_plugin_http::init())
    .invoke_handler(tauri::generate_handler![save_export])
    .setup(|app| {
      if cfg!(debug_assertions) {
        app.handle().plugin(
          tauri_plugin_log::Builder::default()
            .level(log::LevelFilter::Info)
            .build(),
        )?;
      }
      Ok(())
    })
    .run(tauri::generate_context!())
    .expect("error while building tauri application");
}
