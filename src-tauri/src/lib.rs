//! Процесс ОС: окно-оверлей, трей, глобальный хоткей, настройки, файлы холста.
//! О рисовании здесь ничего не знают — это целиком интерфейс в `src/`.

mod capture;
mod files;
mod hotkey;
mod keys;
mod overlay;
mod settings;
mod tray;

use std::collections::BTreeMap;

use serde::Serialize;
use tauri::{AppHandle, Manager, State, WebviewWindow};
use tauri_plugin_autostart::{MacosLauncher, ManagerExt};

use settings::Store;

/// Аргумент автозапуска вместе с системой: тогда стартуем тихо в трее.
/// Запуск вручную (меню «Пуск», ярлык, Launchpad) сразу открывает холст — иначе после
/// установки кажется, что ничего не произошло.
const HIDDEN_ARG: &str = "--hidden";

/// Глобальный хоткей для настроек: сочетание («» — нет) и встало ли оно.
#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
struct GlobalKey {
    accelerator: String,
    ok: bool,
}

#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
struct AppInfo {
    version: String,
    os: &'static str,
    /// `system` или код языка из набора.
    language: String,
    /// Главный глобальный хоткей — его показывают памятка и обучение.
    hotkey: String,
    hotkey_ok: bool,
    /// Все глобальные хоткеи по действиям: `show`, `mode`, `hide`.
    globals: BTreeMap<&'static str, GlobalKey>,
    autostart: bool,
    keys: BTreeMap<String, String>,
    hold_key: String,
    tap_key: String,
    onboarded: bool,
    /// Работают ли удержание и двойной тап на этой системе (опрос клавиш).
    hold_supported: bool,
    /// Холст уже показан: при ручном запуске окно появляется раньше, чем интерфейс
    /// подписался на `overlay:show`, — и интерфейс встречает показ сам.
    visible: bool,
}

#[tauri::command]
fn get_settings(app: AppHandle, store: State<Store>, hotkeys: State<hotkey::Hotkeys>) -> AppInfo {
    let s = store.get();
    let globals: BTreeMap<_, _> = hotkey::ACTIONS
        .into_iter()
        .map(|a| {
            let (accelerator, ok) = hotkeys.status(a);
            (a.name(), GlobalKey { accelerator, ok })
        })
        .collect();
    let (hotkey, hotkey_ok) = hotkeys.status(hotkey::Action::Show);
    AppInfo {
        version: app.package_info().version.to_string(),
        os: std::env::consts::OS,
        language: s.language,
        hotkey,
        hotkey_ok,
        globals,
        autostart: app.autolaunch().is_enabled().unwrap_or(false),
        keys: s.keys,
        hold_key: s.hold_key,
        tap_key: s.tap_key,
        onboarded: s.onboarded,
        hold_supported: keys::poll(keys::Modifier::Off, keys::Modifier::Off).is_some(),
        visible: app
            .get_webview_window(overlay::LABEL)
            .and_then(|w| w.is_visible().ok())
            .unwrap_or(false),
    }
}

#[tauri::command]
fn set_language(
    store: State<Store>,
    tray: State<tray::Tray>,
    language: String,
    labels: tray::Labels,
) -> Result<(), String> {
    if !settings::valid_language(&language) {
        return Err("invalid".into());
    }
    store.update(|s| s.language = language);
    tray.set_labels(&labels);
    Ok(())
}

/// Глобальный хоткей действия (`show`, `mode`, `hide`); «» — убрать (кроме `show`).
/// Ошибка — код для `settings.hotkey.<код>`: `invalid`, `used`, `taken`.
#[tauri::command]
fn set_global_hotkey(
    app: AppHandle,
    store: State<Store>,
    action: String,
    accelerator: String,
) -> Result<(), String> {
    let action = hotkey::Action::parse(&action).ok_or("invalid")?;
    hotkey::set(&app, action, &accelerator)?;
    store.update(|s| match action {
        hotkey::Action::Show => s.hotkey = accelerator,
        hotkey::Action::Mode => s.hotkey_mode = accelerator,
        hotkey::Action::Hide => s.hotkey_hide = accelerator,
        hotkey::Action::Shot => s.hotkey_shot = accelerator,
    });
    Ok(())
}

#[tauri::command]
fn set_autostart(app: AppHandle, enabled: bool) -> Result<(), String> {
    let launcher = app.autolaunch();
    let result = if enabled {
        launcher.enable()
    } else {
        launcher.disable()
    };
    result.map_err(|e| e.to_string())
}

/// «Сбросить настройки»: значения по умолчанию, данные и ответы человека остаются
/// (`Settings::reset`). Глобальные хоткеи и клавиши удержания встают сразу; интерфейс
/// после этого перечитывает настройки.
#[tauri::command]
fn reset_settings(app: AppHandle, store: State<Store>, clicks: State<overlay::ClickThrough>) {
    let fresh = store.get().reset();
    // Сначала необязательные: на них может стоять сочетание главного по умолчанию.
    for (action, accelerator) in [
        (hotkey::Action::Mode, &fresh.hotkey_mode),
        (hotkey::Action::Hide, &fresh.hotkey_hide),
        (hotkey::Action::Shot, &fresh.hotkey_shot),
        (hotkey::Action::Show, &fresh.hotkey),
    ] {
        if let Err(code) = hotkey::set(&app, action, accelerator) {
            eprintln!("Сброс: хоткей {} не встал ({code})", action.name());
        }
    }
    clicks.set_hold(keys::Modifier::HOLD_DEFAULT);
    clicks.set_tap(keys::Modifier::TAP_DEFAULT);
    store.update(|s| *s = fresh);
}

/// Переназначенные клавиши холста целиком; интерфейсу не доверяем — проверяем форму.
#[tauri::command]
fn set_keys(store: State<Store>, keys: BTreeMap<String, String>) -> Result<(), String> {
    if !settings::valid_keys(&keys) {
        return Err("invalid".into());
    }
    store.update(|s| s.keys = keys);
    Ok(())
}

#[tauri::command]
fn set_onboarded(store: State<Store>, done: bool) {
    store.update(|s| s.onboarded = done);
}

#[tauri::command]
fn set_tap_key(
    store: State<Store>,
    clicks: State<overlay::ClickThrough>,
    key: String,
) -> Result<(), String> {
    let tap = keys::Modifier::parse(&key).ok_or("invalid")?;
    clicks.set_tap(tap);
    store.update(|s| s.tap_key = key);
    Ok(())
}

#[tauri::command]
fn set_hold_key(
    store: State<Store>,
    clicks: State<overlay::ClickThrough>,
    key: String,
) -> Result<(), String> {
    let hold = keys::Modifier::parse(&key).ok_or("invalid")?;
    clicks.set_hold(hold);
    store.update(|s| s.hold_key = key);
    Ok(())
}

#[tauri::command]
fn set_pass_through(
    app: AppHandle,
    clicks: State<overlay::ClickThrough>,
    enabled: bool,
    panel: overlay::Rect,
    area: Option<overlay::Rect>,
    help: Option<overlay::Rect>,
) -> Result<(), String> {
    if !panel.is_valid() {
        return Err("invalid".into());
    }
    if let Some(area) = area {
        if !area.is_valid() {
            return Err("invalid".into());
        }
    }
    if let Some(help) = help {
        if !help.is_valid() {
            return Err("invalid".into());
        }
    }
    clicks.set_pass(&app, enabled, panel, area, help);
    Ok(())
}

#[tauri::command]
fn focus_window(win: WebviewWindow) {
    overlay::focus(&win);
}

/// Показать окно после отрисовки затемнения (выделение области) и вернуть фокус.
#[tauri::command]
fn reveal_overlay(app: AppHandle) {
    overlay::reveal(&app);
}

#[tauri::command]
fn hide_overlay(app: AppHandle) {
    overlay::hide(&app);
}

#[tauri::command]
fn quit(app: AppHandle) {
    app.exit(0);
}

/// Программа нужна во время созвона — значит, должна уже ждать в трее. Поэтому автозапуск
/// включаем сами, один раз; выключил в настройках — больше не трогаем. В отладочной сборке —
/// нет, иначе в автозагрузку попал бы exe из target/debug.
fn enable_autostart_once(app: &AppHandle) {
    let store = app.state::<Store>();
    if cfg!(debug_assertions) {
        return;
    }
    match migrate_autostart(app) {
        Ok(true) => {
            store.update(|s| s.autostart_default_applied = true);
            return;
        }
        Ok(false) => {}
        Err(error) => {
            eprintln!("Не удалось перенести автозапуск: {error}");
            return;
        }
    }
    if store.get().autostart_default_applied {
        return;
    }
    match app.autolaunch().enable() {
        Ok(()) => store.update(|s| s.autostart_default_applied = true),
        Err(e) => eprintln!("Не удалось включить автозапуск: {e}"),
    }
}

fn migrate_autostart(app: &AppHandle) -> Result<bool, Box<dyn std::error::Error>> {
    // Проверка и удаление старой записи используют её имя, а не путь к исполняемому файлу.
    let executable = std::env::current_exe()?;
    let mut builder = auto_launch::AutoLaunchBuilder::new();
    builder
        .set_app_name("Sketchover")
        .set_app_path(&executable.to_string_lossy());
    #[cfg(target_os = "macos")]
    builder.set_macos_launch_mode(auto_launch::MacOSLaunchMode::LaunchAgent);
    let previous = builder.build()?;
    if !previous.is_enabled()? {
        return Ok(false);
    }
    app.autolaunch().enable()?;
    previous.disable()?;
    Ok(true)
}

pub fn run() {
    tauri::Builder::default()
        // Повторный запуск не плодит копии, а показывает холст.
        .plugin(tauri_plugin_single_instance::init(|app, _args, _cwd| {
            overlay::show(app)
        }))
        .plugin(hotkey::plugin())
        .plugin(tauri_plugin_autostart::init(
            MacosLauncher::LaunchAgent,
            Some(vec![HIDDEN_ARG]),
        ))
        .plugin(tauri_plugin_dialog::init())
        .plugin(tauri_plugin_clipboard_manager::init())
        .manage(overlay::ClickThrough::default())
        .manage(hotkey::Hotkeys::default())
        .setup(|app| {
            // macOS: приложение трея — без иконки в Dock и без меню приложения.
            #[cfg(target_os = "macos")]
            app.set_activation_policy(tauri::ActivationPolicy::Accessory);
            let handle = app.handle();
            let store = Store::load(handle);
            let saved = store.get();
            let clicks = app.state::<overlay::ClickThrough>();
            clicks.set_hold(
                keys::Modifier::parse(&saved.hold_key).unwrap_or(keys::Modifier::HOLD_DEFAULT),
            );
            clicks.set_tap(
                keys::Modifier::parse(&saved.tap_key).unwrap_or(keys::Modifier::TAP_DEFAULT),
            );
            app.manage(store);
            overlay::create(handle)?;
            app.manage(tray::create(handle)?);
            // Занятый хоткей не мешает запуску, но без него холст не открыть ничем, кроме трея —
            // поэтому тогда показываем холст и при автозапуске: интерфейс скажет, что делать.
            let hotkey_ok = hotkey::init(
                handle,
                [
                    &saved.hotkey,
                    &saved.hotkey_mode,
                    &saved.hotkey_hide,
                    &saved.hotkey_shot,
                ],
            );
            enable_autostart_once(handle);
            if !hotkey_ok || !std::env::args().any(|a| a == HIDDEN_ARG) {
                overlay::show(handle);
            }
            Ok(())
        })
        .invoke_handler(tauri::generate_handler![
            get_settings,
            set_language,
            set_global_hotkey,
            set_autostart,
            reset_settings,
            set_keys,
            set_tap_key,
            set_hold_key,
            set_onboarded,
            set_pass_through,
            focus_window,
            reveal_overlay,
            hide_overlay,
            quit,
            capture::capture_screen,
            files::copy_image,
            files::copy_png_file,
            files::save_png,
            files::open_png,
        ])
        .run(tauri::generate_context!())
        .expect("не удалось запустить InkGlass");
}
