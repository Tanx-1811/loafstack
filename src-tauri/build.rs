fn main() {
    // Naming the commands means the page can call these and nothing else.
    let commands: &[&str] = if std::env::var_os("CARGO_FEATURE_SELFTEST").is_some() {
        &["save_progress", "save_file", "selftest_done"]
    } else {
        &["save_progress", "save_file"]
    };
    tauri_build::try_build(
        tauri_build::Attributes::new()
            .app_manifest(tauri_build::AppManifest::new().commands(commands)),
    )
    .expect("không dựng được cấu hình của app");
}
