// 小野和子 AI 内容研发中枢 · 桌面版（Tauri 2，Windows / macOS）
#![cfg_attr(not(debug_assertions), windows_subsystem = "windows")]

use std::{
    path::{Path, PathBuf},
    sync::Mutex,
    thread,
    time::{Duration, Instant},
};
use tauri::{
    menu::{AboutMetadata, Menu, MenuItem, PredefinedMenuItem, Submenu},
    webview::PageLoadEvent,
    AppHandle, Emitter, Manager, State, WebviewUrl, WebviewWindowBuilder, Wry,
};
use tauri_plugin_clipboard_manager::ClipboardExt;
use tauri_plugin_dialog::{DialogExt, MessageDialogButtons};
use tauri_plugin_opener::OpenerExt;
use tauri_plugin_updater::{Update, UpdaterExt};

const DESKTOP_JS: &str = include_str!("../desktop.js");
const SELFTEST_JS: &str = include_str!("../selftest.js");
const WORKBOOK: &[u8] = include_bytes!("../../preview/pilot.xlsx");
const WORKBOOK_NAME: &str = "小野和子_羊毛蚕丝袜_试点工作簿.xlsx";
const OFFLINE_NAME: &str = "小野和子_架构与试点手册.html";
#[cfg(target_os = "macos")]
const REVEAL: &str = "在访达中显示";
#[cfg(not(target_os = "macos"))]
const REVEAL: &str = "在文件夹中显示";

struct Zoom(Mutex<f64>);

// ---- 自动更新：从 GitHub Releases 的 latest.json 检查，签名校验后安装 ----

/// 检查到但尚未安装的更新
struct PendingUpdate(Mutex<Option<Update>>);

#[derive(serde::Serialize)]
struct UpdateInfo {
    version: String,
    notes: Option<String>,
}

#[derive(serde::Serialize)]
struct UpdateStatus {
    current: String,
    update: Option<UpdateInfo>,
}

#[tauri::command]
async fn check_update(app: AppHandle, pending: State<'_, PendingUpdate>) -> Result<UpdateStatus, String> {
    let current = app.package_info().version.to_string();
    if std::env::var_os("XIAOYE_SELFTEST").is_some() {
        return Ok(UpdateStatus { current, update: None });
    }
    let update = app
        .updater()
        .map_err(|e| e.to_string())?
        .check()
        .await
        .map_err(|e| format!("暂时无法检查更新：{e}"))?;
    let info = update.as_ref().map(|u| UpdateInfo { version: u.version.clone(), notes: u.body.clone() });
    *pending.0.lock().unwrap() = update;
    Ok(UpdateStatus { current, update: info })
}

/// 下载（向页面推送 update-progress 事件）、校验签名、安装，然后重启
#[tauri::command]
async fn install_update(app: AppHandle, pending: State<'_, PendingUpdate>) -> Result<(), String> {
    let update = pending.0.lock().unwrap().take().ok_or("没有待安装的更新，请重新检查")?;
    let progress = app.clone();
    let mut done: u64 = 0;
    update
        .download_and_install(
            move |chunk, total| {
                done += chunk as u64;
                let _ = progress.emit("update-progress", (done, total));
            },
            || {},
        )
        .await
        .map_err(|e| format!("更新失败：{e}"))?;
    app.restart();
}

/// 自动化检查时跳过保存对话框，直接写入该目录
fn auto_dir() -> Option<PathBuf> {
    std::env::var_os("XIAOYE_DOWNLOAD_DIR").map(PathBuf::from)
}

fn save_bytes(app: &AppHandle, name: &str, data: &[u8]) -> Result<bool, String> {
    let path = match auto_dir() {
        Some(dir) => dir.join(name),
        None => {
            let mut dialog = app.dialog().file().set_file_name(name);
            if let Ok(dir) = app.path().download_dir() {
                dialog = dialog.set_directory(dir);
            }
            dialog = match Path::new(name).extension().and_then(|e| e.to_str()) {
                Some("xlsx") => dialog.add_filter("Excel 工作簿", &["xlsx"]),
                Some("html") => dialog.add_filter("网页文件", &["html"]),
                _ => dialog,
            };
            if let Some(w) = app.get_webview_window("main") {
                dialog = dialog.set_parent(&w);
            }
            match dialog.blocking_save_file() {
                Some(p) => p.into_path().map_err(|e| e.to_string())?,
                None => return Ok(false),
            }
        }
    };
    std::fs::write(&path, data).map_err(|e| format!("{}：{e}", path.display()))?;
    if auto_dir().is_none() {
        let handle = app.clone();
        app.dialog()
            .message(path.display().to_string())
            .title("已保存")
            .buttons(MessageDialogButtons::OkCancelCustom("好".into(), REVEAL.into()))
            .show(move |ok| {
                if !ok {
                    let _ = handle.opener().reveal_item_in_dir(&path);
                }
            });
    }
    Ok(true)
}

fn report_error(app: &AppHandle, err: String) {
    app.dialog().message(err).title("保存失败").show(|_| {});
}

/// 页面下载（工作簿、离线手册）统一走这里
#[tauri::command]
async fn save_file(app: AppHandle, name: String, data: Vec<u8>) -> Result<bool, String> {
    let name = Path::new(&name)
        .file_name()
        .and_then(|s| s.to_str())
        .unwrap_or("download")
        .to_string();
    tauri::async_runtime::spawn_blocking(move || save_bytes(&app, &name, &data))
        .await
        .map_err(|e| e.to_string())?
}

#[tauri::command]
fn copy_text(app: AppHandle, text: String) -> Result<(), String> {
    app.clipboard().write_text(text).map_err(|e| e.to_string())
}

#[tauri::command]
fn open_external(app: AppHandle, url: String) -> Result<(), String> {
    let allowed = ["http://", "https://", "mailto:"];
    if !allowed.iter().any(|p| url.to_ascii_lowercase().starts_with(p)) {
        return Err("不支持的链接".into());
    }
    app.opener().open_url(url, None::<&str>).map_err(|e| e.to_string())
}

/// 等待文件写完（连续两次大小一致）
fn wait_file(path: &Path) -> Result<Vec<u8>, String> {
    let start = Instant::now();
    let mut last = None;
    while start.elapsed() < Duration::from_secs(20) {
        if let Ok(bytes) = std::fs::read(path) {
            if !bytes.is_empty() && last == Some(bytes.len()) {
                return Ok(bytes);
            }
            last = Some(bytes.len());
        }
        thread::sleep(Duration::from_millis(200));
    }
    Err(format!("未生成 {}", path.display()))
}

/// 自检（XIAOYE_SELFTEST=1）：页面脚本完成后回报，这里核对落盘文件后退出
#[tauri::command]
fn selftest_report(app: AppHandle, ok: bool, detail: String) {
    if std::env::var_os("XIAOYE_SELFTEST").is_none() {
        return;
    }
    thread::spawn(move || {
        let check = || -> Result<(), String> {
            if !ok {
                return Err(detail.clone());
            }
            let dir = auto_dir().ok_or("未设置 XIAOYE_DOWNLOAD_DIR")?;
            if wait_file(&dir.join(WORKBOOK_NAME))? != WORKBOOK {
                return Err("工作簿内容不一致".into());
            }
            if !wait_file(&dir.join(OFFLINE_NAME))?.starts_with(b"<!DOCTYPE html>") {
                return Err("离线手册格式错误".into());
            }
            if let Ok(text) = app.clipboard().read_text() {
                if text != detail {
                    return Err("剪贴板内容与当前指令不一致".into());
                }
            }
            Ok(())
        };
        let (code, msg) = match check() {
            Ok(()) => (0, "selftest ok".to_string()),
            Err(e) => (1, format!("selftest failed: {e}")),
        };
        println!("{msg}");
        if let Some(dir) = auto_dir() {
            let _ = std::fs::write(dir.join("selftest.txt"), &msg);
        }
        app.exit(code);
    });
}

fn build_menu(app: &AppHandle) -> tauri::Result<Menu<Wry>> {
    let about = PredefinedMenuItem::about(
        app,
        Some("关于小野和子"),
        Some(AboutMetadata {
            name: Some("小野和子".into()),
            version: Some(app.package_info().version.to_string()),
            comments: Some("AI 内容研发中枢 · 羊毛蚕丝袜试点手册与工作簿".into()),
            ..Default::default()
        }),
    )?;
    let item = |id: &str, text: &str, key: Option<&str>| MenuItem::with_id(app, id, text, true, key);
    let sep = || PredefinedMenuItem::separator(app);

    #[cfg(target_os = "macos")]
    let app_menu = Submenu::with_items(
        app,
        "小野和子",
        true,
        &[
            &about,
            &item("check_update", "检查更新…", None)?,
            &sep()?,
            &PredefinedMenuItem::services(app, Some("服务"))?,
            &sep()?,
            &PredefinedMenuItem::hide(app, Some("隐藏小野和子"))?,
            &PredefinedMenuItem::hide_others(app, Some("隐藏其他"))?,
            &PredefinedMenuItem::show_all(app, Some("全部显示"))?,
            &sep()?,
            &PredefinedMenuItem::quit(app, Some("退出小野和子"))?,
        ],
    )?;

    let file = Submenu::with_items(
        app,
        "文件",
        true,
        &[
            &item("export_xlsx", "导出 Excel 工作簿…", Some("CmdOrCtrl+E"))?,
            &item("save_offline", "保存离线手册…", Some("CmdOrCtrl+S"))?,
            &item("print", "打印 / 存为 PDF…", Some("CmdOrCtrl+P"))?,
            &sep()?,
            &PredefinedMenuItem::close_window(app, Some("关闭窗口"))?,
            #[cfg(not(target_os = "macos"))]
            &PredefinedMenuItem::quit(app, Some("退出"))?,
        ],
    )?;
    let edit = Submenu::with_items(
        app,
        "编辑",
        true,
        &[
            &PredefinedMenuItem::undo(app, Some("撤销"))?,
            &PredefinedMenuItem::redo(app, Some("重做"))?,
            &sep()?,
            &PredefinedMenuItem::cut(app, Some("剪切"))?,
            &PredefinedMenuItem::copy(app, Some("复制"))?,
            &PredefinedMenuItem::paste(app, Some("粘贴"))?,
            &PredefinedMenuItem::select_all(app, Some("全选"))?,
            &sep()?,
            &item("copy_prompt", "复制当前 AI 指令", Some("CmdOrCtrl+Shift+C"))?,
        ],
    )?;
    let view = Submenu::with_items(
        app,
        "查看",
        true,
        &[
            &item("top", "回到开头", Some("CmdOrCtrl+Shift+H"))?,
            &item("reload", "重新载入", Some("CmdOrCtrl+R"))?,
            &sep()?,
            &item("zoom_reset", "实际大小", Some("CmdOrCtrl+0"))?,
            &item("zoom_in", "放大", Some("CmdOrCtrl+="))?,
            &item("zoom_out", "缩小", Some("CmdOrCtrl+-"))?,
            &sep()?,
            #[cfg(target_os = "macos")]
            &item("fullscreen", "全屏", Some("Ctrl+Cmd+F"))?,
            #[cfg(not(target_os = "macos"))]
            &item("fullscreen", "全屏", Some("F11"))?,
        ],
    )?;
    let window = Submenu::with_items(
        app,
        "窗口",
        true,
        &[
            &PredefinedMenuItem::minimize(app, Some("最小化"))?,
            &PredefinedMenuItem::maximize(app, Some("缩放"))?,
        ],
    )?;

    #[cfg(target_os = "macos")]
    return Menu::with_items(app, &[&app_menu, &file, &edit, &view, &window]);
    #[cfg(not(target_os = "macos"))]
    {
        let help = Submenu::with_items(app, "帮助", true, &[&item("check_update", "检查更新…", None)?, &sep()?, &about])?;
        Menu::with_items(app, &[&file, &edit, &view, &window, &help])
    }
}

fn on_menu(app: &AppHandle, id: &str) {
    let Some(w) = app.get_webview_window("main") else { return };
    match id {
        "export_xlsx" => {
            let app = app.clone();
            tauri::async_runtime::spawn_blocking(move || {
                if let Err(e) = save_bytes(&app, WORKBOOK_NAME, WORKBOOK) {
                    report_error(&app, e);
                }
            });
        }
        "save_offline" => drop(w.eval("save()")),
        "check_update" => drop(w.eval("window.__xiaoyeUpdate && window.__xiaoyeUpdate.check(true)")),
        "print" => drop(w.print()),
        "copy_prompt" => drop(w.eval("copyText()")),
        "top" => drop(w.eval("scrollTo({top:0,behavior:'smooth'})")),
        "reload" => drop(w.eval("location.reload()")),
        "zoom_in" | "zoom_out" | "zoom_reset" => {
            let state = app.state::<Zoom>();
            let mut z = state.0.lock().unwrap();
            *z = match id {
                "zoom_in" => (*z + 0.1).min(3.0),
                "zoom_out" => (*z - 0.1).max(0.5),
                _ => 1.0,
            };
            let _ = w.set_zoom(*z);
        }
        "fullscreen" => {
            let full = w.is_fullscreen().unwrap_or(false);
            let _ = w.set_fullscreen(!full);
        }
        _ => {}
    }
}

fn main() {
    tauri::Builder::default()
        .plugin(tauri_plugin_single_instance::init(|app, _args, _cwd| {
            if let Some(w) = app.get_webview_window("main") {
                let _ = w.unminimize();
                let _ = w.set_focus();
            }
        }))
        .plugin(tauri_plugin_window_state::Builder::default().build())
        .plugin(tauri_plugin_dialog::init())
        .plugin(tauri_plugin_opener::init())
        .plugin(tauri_plugin_clipboard_manager::init())
        .plugin(tauri_plugin_updater::Builder::new().build())
        .manage(Zoom(Mutex::new(1.0)))
        .manage(PendingUpdate(Mutex::new(None)))
        .invoke_handler(tauri::generate_handler![
            save_file,
            copy_text,
            open_external,
            selftest_report,
            check_update,
            install_update
        ])
        .on_menu_event(|app, event| on_menu(app, event.id().as_ref()))
        .setup(|app| {
            let handle = app.handle().clone();
            app.set_menu(build_menu(&handle)?)?;
            let selftest = std::env::var_os("XIAOYE_SELFTEST").is_some();
            WebviewWindowBuilder::new(app, "main", WebviewUrl::App("index.html".into()))
                .title("小野和子｜AI 内容研发中枢")
                .inner_size(1300.0, 890.0)
                .min_inner_size(380.0, 500.0)
                .center()
                .initialization_script(DESKTOP_JS)
                // 应用内只显示本地页面，外部网址交给系统浏览器
                .on_navigation(move |url| {
                    let local = matches!(url.scheme(), "tauri" | "asset")
                        || matches!(url.host_str(), Some("tauri.localhost" | "localhost"));
                    if !local && matches!(url.scheme(), "http" | "https" | "mailto") {
                        let _ = handle.opener().open_url(url.as_str(), None::<&str>);
                    }
                    local
                })
                .on_page_load(move |w, payload| {
                    if selftest && payload.event() == PageLoadEvent::Finished {
                        let _ = w.eval(SELFTEST_JS);
                    }
                })
                .build()?;
            Ok(())
        })
        .run(tauri::generate_context!())
        .expect("启动失败");
}
