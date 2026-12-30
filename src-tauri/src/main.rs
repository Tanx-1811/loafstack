// No console window behind the app on Windows.
#![cfg_attr(not(debug_assertions), windows_subsystem = "windows")]

mod link;
#[cfg(target_os = "macos")]
mod menu;
mod store;

use std::{path::PathBuf, sync::Mutex};
use tauri::{
    webview::{NewWindowResponse, PageLoadEvent},
    AppHandle, LogicalSize, Manager, Url, WebviewUrl, WebviewWindow, WebviewWindowBuilder,
};
use tauri_plugin_deep_link::DeepLinkExt;
use tauri_plugin_dialog::DialogExt;
use tauri_plugin_window_state::{StateFlags, WindowExt};

/// A link that arrived before the page was ready for it.
#[derive(Default)]
struct Waiting(Mutex<Option<String>>);

/// `LOAFSTACK_DATA` lets the tests use a folder of their own.
fn progress_file(app: &AppHandle) -> tauri::Result<PathBuf> {
    let dir = match std::env::var_os("LOAFSTACK_DATA") {
        Some(dir) => PathBuf::from(dir),
        None => app.path().app_data_dir()?,
    };
    Ok(dir.join("progress.json"))
}

/// Async so that writing never holds up the window.
#[tauri::command]
async fn save_progress(app: AppHandle, text: String) -> Result<(), String> {
    let file = progress_file(&app).map_err(|e| e.to_string())?;
    store::write(&file, &text).map_err(|e| e.to_string())
}

/// Asks where to put a file; false when the person changed their mind.
#[tauri::command]
async fn save_file(app: AppHandle, name: String, text: String) -> Result<bool, String> {
    let picked = app
        .dialog()
        .file()
        .set_file_name(store::plain_name(&name))
        .blocking_save_file();
    let Some(path) = picked.and_then(|p| p.into_path().ok()) else {
        return Ok(false);
    };
    std::fs::write(path, text)
        .map(|()| true)
        .map_err(|e| e.to_string())
}

/// How many times the page asked for another window and was told no.
#[cfg(feature = "selftest")]
static REFUSED: std::sync::atomic::AtomicUsize = std::sync::atomic::AtomicUsize::new(0);

#[cfg(feature = "selftest")]
#[tauri::command]
fn selftest_done(app: AppHandle, mut report: serde_json::Value) {
    report["refusedWindows"] = REFUSED.load(std::sync::atomic::Ordering::Relaxed).into();
    let report = report.to_string();
    if let Some(file) = std::env::var_os("LOAFSTACK_SELFTEST") {
        let _ = std::fs::write(file, report);
    }
    app.exit(0);
}

fn main_window(app: &AppHandle) -> Option<WebviewWindow> {
    app.get_webview_window("main")
}

fn show(win: &WebviewWindow) {
    let _ = win.show();
    let _ = win.unminimize();
    let _ = win.set_focus();
}

fn go(win: &WebviewWindow, route: &str) {
    let _ = win.eval(format!("location.hash = {}", serde_json::json!(route)));
}

/// Opens a link now, or as soon as the page has loaded.
fn open_links(app: &AppHandle, urls: &[Url]) {
    let Some(route) = urls.iter().find_map(|u| link::route_of(u.as_str())) else {
        return;
    };
    match main_window(app).filter(|w| w.is_visible().unwrap_or(false)) {
        Some(win) => {
            show(&win);
            go(&win, &route);
        }
        None => *app.state::<Waiting>().0.lock().unwrap() = Some(route),
    }
}

/// Runs before the page's own scripts: says that this is the app and hands over what was saved.
fn first_words(app: &AppHandle) -> String {
    let about = serde_json::json!({
        "platform": std::env::consts::OS,
        "version": app.package_info().version.to_string(),
    });
    let (saved, at) = progress_file(app)
        .ok()
        .and_then(|f| store::read(&f))
        .unzip();
    // The page keeps its own copy too. Closing the window right after a change can leave
    // the file behind, and the web view may drop its copy, so whichever is newer wins.
    format!(
        "Object.defineProperty(window, 'loafstackApp', {{ value: Object.freeze({about}) }});
         if (!sessionStorage.getItem('loafstack:opened')) {{
           sessionStorage.setItem('loafstack:opened', '1');
           const saved = {}, at = {};
           if (saved && at > Number(localStorage.getItem('loafstack:at'))) localStorage.setItem('loafstack:v1', saved);
         }}",
        serde_json::json!(saved),
        serde_json::json!(at)
    )
}

fn open_window(app: &AppHandle) -> tauri::Result<()> {
    let mut size = LogicalSize::new(1360.0_f64, 860.0_f64);
    if let Some(screen) = app.primary_monitor()? {
        let room = screen
            .work_area()
            .size
            .to_logical::<f64>(screen.scale_factor());
        // Some of the height goes to the title bar.
        size = LogicalSize::new(
            size.width.min(room.width),
            size.height.min(room.height - 32.0),
        );
    }
    let win = WebviewWindowBuilder::new(app, "main", WebviewUrl::App("index.html".into()))
        .title("Loafstack")
        .inner_size(size.width, size.height)
        .min_inner_size(380.0, 540.0)
        .center()
        .visible(false)
        .initialization_script(first_words(app))
        // Only our own page is ever shown.
        .on_navigation(|url| {
            url.scheme() == "tauri"
                || url.host_str() == Some("tauri.localhost")
                || (cfg!(debug_assertions) && url.host_str() == Some("localhost"))
        })
        // Left alone, Windows would open a second, bare browser window.
        .on_new_window(|_url, _features| {
            #[cfg(feature = "selftest")]
            REFUSED.fetch_add(1, std::sync::atomic::Ordering::Relaxed);
            NewWindowResponse::Deny
        })
        .on_page_load(|win, load| {
            if load.event() != PageLoadEvent::Finished {
                return;
            }
            if !win.is_visible().unwrap_or(false) {
                show(&win);
            }
            if let Some(route) = win.state::<Waiting>().0.lock().unwrap().take() {
                go(&win, &route);
            }
            #[cfg(feature = "selftest")]
            let _ = win.eval(include_str!("../selftest/check.js"));
        })
        .build()?;
    let _ = win.restore_state(StateFlags::SIZE | StateFlags::POSITION | StateFlags::MAXIMIZED);
    Ok(())
}

fn main() {
    let app = tauri::Builder::default()
        // Has to come first: a second start only passes its link on to the first.
        .plugin(tauri_plugin_single_instance::init(|app, _args, _dir| {
            if let Some(win) = main_window(app) {
                show(&win);
            }
        }))
        .plugin(tauri_plugin_deep_link::init())
        .plugin(tauri_plugin_dialog::init())
        .plugin(tauri_plugin_window_state::Builder::new().skip_initial_state("main").build())
        .manage(Waiting::default())
        .setup(|app| {
            let handle = app.handle().clone();
            if let Ok(Some(urls)) = app.deep_link().get_current() {
                open_links(&handle, &urls);
            }
            app.deep_link().on_open_url(move |event| open_links(&handle, &event.urls()));
            #[cfg(target_os = "macos")]
            {
                app.set_menu(menu::build(app.handle())?)?;
                app.on_menu_event(|app, event| {
                    let Some(win) = main_window(app) else { return };
                    let id = event.id().as_ref();
                    if id.starts_with('#') {
                        go(&win, id);
                    } else {
                        let detail = serde_json::json!(id);
                        let _ = win.eval(format!(
                            "dispatchEvent(new CustomEvent('loafstack-menu', {{ detail: {detail} }}))"
                        ));
                    }
                });
            }
            open_window(app.handle())?;
            Ok(())
        });
    #[cfg(feature = "selftest")]
    let app = app.invoke_handler(tauri::generate_handler![
        save_progress,
        save_file,
        selftest_done
    ]);
    #[cfg(not(feature = "selftest"))]
    let app = app.invoke_handler(tauri::generate_handler![save_progress, save_file]);
    app.run(tauri::generate_context!())
        .expect("không mở được Loafstack");
}
