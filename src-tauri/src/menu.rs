use tauri::{
    menu::{AboutMetadata, Menu, MenuItem, PredefinedMenuItem as Ready, Submenu},
    AppHandle, Wry,
};

/// Ids that start with `#` are pages; the others are handled in src/ui/app-menu.ts.
const PLACES: [(&str, &str); 4] = [
    ("#/", "Bài học"),
    ("#/thuc-hanh", "Thực hành"),
    ("#/on-tap", "Ôn tập"),
    ("#/so-tay", "Sổ tay"),
];

/// macOS only: an app without this menu cannot even copy and paste there.
pub fn build(app: &AppHandle) -> tauri::Result<Menu<Wry>> {
    let line = || Ready::separator(app);
    let item =
        |id: &str, label: &str, key: Option<&str>| MenuItem::with_id(app, id, label, true, key);
    let about = AboutMetadata {
        name: Some("Loafstack".into()),
        version: Some(app.package_info().version.to_string()),
        credits: Some("Học System Design, CI/CD và bảo mật API qua một xe bánh mì.".into()),
        ..Default::default()
    };
    let go = Submenu::new(app, "Đi tới", true)?;
    go.append(&item("find", "Tìm nhanh…", Some("CmdOrCtrl+K"))?)?;
    go.append(&line()?)?;
    for (i, (route, label)) in PLACES.iter().enumerate() {
        go.append(&item(route, label, Some(&format!("CmdOrCtrl+{}", i + 1)))?)?;
    }
    Menu::with_items(
        app,
        &[
            &Submenu::with_items(
                app,
                "Loafstack",
                true,
                &[
                    &Ready::about(app, Some("Giới thiệu Loafstack"), Some(about))?,
                    &item("#/gioi-thieu", "Mã nguồn và giấy phép", None)?,
                    &line()?,
                    &item("settings", "Tuỳ chọn…", Some("CmdOrCtrl+,"))?,
                    &line()?,
                    &Ready::hide(app, Some("Ẩn Loafstack"))?,
                    &Ready::hide_others(app, Some("Ẩn ứng dụng khác"))?,
                    &Ready::show_all(app, Some("Hiện tất cả"))?,
                    &line()?,
                    &Ready::quit(app, Some("Thoát Loafstack"))?,
                ],
            )?,
            &Submenu::with_items(
                app,
                "Sửa",
                true,
                &[
                    &Ready::undo(app, Some("Hoàn tác"))?,
                    &Ready::redo(app, Some("Làm lại"))?,
                    &line()?,
                    &Ready::cut(app, Some("Cắt"))?,
                    &Ready::copy(app, Some("Sao chép"))?,
                    &Ready::paste(app, Some("Dán"))?,
                    &Ready::select_all(app, Some("Chọn tất cả"))?,
                ],
            )?,
            &go,
            &Submenu::with_items(
                app,
                "Xem",
                true,
                &[
                    &item("bigger", "Chữ to hơn", Some("CmdOrCtrl+="))?,
                    &item("smaller", "Chữ nhỏ hơn", Some("CmdOrCtrl+-"))?,
                    &line()?,
                    &item("wide", "Chỉ xem cảnh phố", None)?,
                    &Ready::fullscreen(app, Some("Toàn màn hình"))?,
                ],
            )?,
            &Submenu::with_items(
                app,
                "Cửa sổ",
                true,
                &[
                    &Ready::minimize(app, Some("Thu xuống"))?,
                    &Ready::close_window(app, Some("Đóng cửa sổ"))?,
                ],
            )?,
        ],
    )
}
