//! Иконка в трее: показать холст и выйти. Подписи приходят из интерфейса на выбранном языке.
//! Знак InkGlass одинаков на тёмных и светлых системных панелях.

use serde::Deserialize;
use tauri::menu::{Menu, MenuItem};
use tauri::tray::{MouseButton, MouseButtonState, TrayIcon, TrayIconBuilder, TrayIconEvent};
use tauri::{AppHandle, Wry};

use crate::overlay;

#[derive(Deserialize)]
pub struct Labels {
    show: String,
    quit: String,
}

pub struct Tray {
    show: MenuItem<Wry>,
    quit: MenuItem<Wry>,
    _icon: TrayIcon<Wry>,
}

impl Tray {
    pub fn set_labels(&self, labels: &Labels) {
        let _ = self.show.set_text(&labels.show);
        let _ = self.quit.set_text(&labels.quit);
    }
}

pub fn create(app: &AppHandle) -> tauri::Result<Tray> {
    let show = MenuItem::with_id(app, "show", "Show", true, None::<&str>)?;
    let quit = MenuItem::with_id(app, "quit", "Quit", true, None::<&str>)?;
    let menu = Menu::with_items(app, &[&show, &quit])?;
    let icon = TrayIconBuilder::with_id("main")
        .icon(tauri::include_image!("./icons/32x32.png"))
        .tooltip("InkGlass")
        .menu(&menu)
        .show_menu_on_left_click(false)
        .on_menu_event(|app, event| match event.id().as_ref() {
            "show" => overlay::show(app),
            "quit" => app.exit(0),
            _ => {}
        })
        .on_tray_icon_event(|tray, event| {
            if let TrayIconEvent::Click {
                button: MouseButton::Left,
                button_state: MouseButtonState::Up,
                ..
            } = event
            {
                overlay::show(tray.app_handle());
            }
        })
        .build(app)?;
    Ok(Tray {
        show,
        quit,
        _icon: icon,
    })
}
