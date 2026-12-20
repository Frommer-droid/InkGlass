//! Настройки пользователя: JSON в каталоге конфигурации приложения.

use std::collections::BTreeMap;
use std::fs;
use std::io::ErrorKind;
use std::path::{Path, PathBuf};
use std::sync::Mutex;

use serde::{Deserialize, Serialize};
use tauri::{AppHandle, Manager};

use crate::hotkey;
use crate::keys::Modifier;

/// Две клавиши, слева сверху, рядом с Esc (на русской раскладке — Ё).
pub const DEFAULT_HOTKEY: &str = "Alt+Backquote";
/// Глобальный вызов выделения области — как Print Screen в Lightshot (если клавишу не заняла система).
pub const DEFAULT_HOTKEY_SHOT: &str = "PrintScreen";
/// Прежнее значение по умолчанию — переводим на новое, пользователь его не выбирал.
const LEGACY_HOTKEY: &str = "CommandOrControl+Alt+D";
/// Языки интерфейса, коды BCP 47, как в `src/i18n`.
pub const LANGS: [&str; 11] = [
    "ru", "en", "de", "fr", "es", "pt-BR", "zh-Hans", "ja", "ko", "hi", "ar",
];
/// Настройка языка: `system` — язык системы.
pub const SYSTEM_LANGUAGE: &str = "system";

/// Допустимое значение настройки `language`.
pub fn valid_language(language: &str) -> bool {
    language == SYSTEM_LANGUAGE || LANGS.contains(&language)
}

/// Выбор из прежнего поля `lang` (до 0.6): коды `pt` и `zh` стали `pt-BR` и `zh-Hans`.
fn migrate_lang(old: &str) -> &str {
    match old {
        "pt" => "pt-BR",
        "zh" => "zh-Hans",
        other => other,
    }
}
/// Переназначенных клавиш холста не больше — действий в интерфейсе меньше.
const MAX_KEYS: usize = 64;
/// Сочетаний у одного действия не больше.
const MAX_COMBOS: usize = 4;
const MODIFIERS: [&str; 4] = ["Mod", "Ctrl", "Alt", "Shift"];

/// Сочетание из `src/core/keymap.js`: «Mod+Shift+KeyC» — модификаторы без повторов и
/// физическая клавиша (`e.code`).
fn valid_combo(combo: &str) -> bool {
    let mut parts: Vec<&str> = combo.split('+').collect();
    let Some(code) = parts.pop() else {
        return false;
    };
    let code_ok = (1..=24).contains(&code.len()) && code.bytes().all(|b| b.is_ascii_alphanumeric());
    let mut seen = Vec::new();
    let mods_ok = parts.iter().all(|m| {
        let fresh = MODIFIERS.contains(m) && !seen.contains(m);
        seen.push(*m);
        fresh
    });
    code_ok && mods_ok
}

/// Действие (`undo`, `tool.pen`, `color.3`) и его сочетания через запятую; «» — без клавиши.
/// Какие действия есть, знает интерфейс; здесь — только форма, чтобы в файл не попал мусор.
pub fn valid_key(action: &str, combos: &str) -> bool {
    let action_ok = (1..=32).contains(&action.len())
        && action
            .bytes()
            .all(|b| b.is_ascii_lowercase() || b.is_ascii_digit() || b == b'.');
    let list: Vec<&str> = combos.split(',').filter(|c| !c.is_empty()).collect();
    action_ok && list.len() <= MAX_COMBOS && list.iter().all(|c| valid_combo(c))
}

pub fn valid_keys(keys: &BTreeMap<String, String>) -> bool {
    keys.len() <= MAX_KEYS && keys.iter().all(|(a, c)| valid_key(a, c))
}

#[derive(Clone, Debug, PartialEq, Serialize, Deserialize)]
#[serde(default, rename_all = "camelCase")]
pub struct Settings {
    /// `system` или код из `LANGS`.
    pub language: String,
    /// Прежнее поле выбора языка (до 0.6, `None` — язык системы) — только читаем, чтобы перенести.
    #[serde(skip_serializing)]
    pub lang: Option<String>,
    /// Главный глобальный хоткей: показать холст / переключить режим.
    pub hotkey: String,
    /// Необязательные глобальные хоткеи: «» — без клавиши.
    pub hotkey_mode: String,
    pub hotkey_hide: String,
    /// Глобальный вызов снимка области (как Print Screen в Lightshot): «» — без клавиши.
    pub hotkey_shot: String,
    /// Автозапуск по умолчанию уже включали. Дальше решает пользователь: выключил — не включаем снова.
    pub autostart_default_applied: bool,
    /// Переназначенные клавиши холста — только отличия от значений по умолчанию.
    pub keys: BTreeMap<String, String>,
    /// Клавиши удержания и двойного тапа — `keys::Modifier` по имени (`off`, `alt`, `ctrl`, `shift`, `cmd`).
    pub hold_key: String,
    pub tap_key: String,
    /// Обучение пройдено или пропущено. Нет поля в файле — значит, программа стояла до
    /// обучения: им показывать его не навязываем, а новой установке (файла нет) — показываем.
    #[serde(default = "already_onboarded")]
    pub onboarded: bool,
}

fn already_onboarded() -> bool {
    true
}

impl Default for Settings {
    fn default() -> Self {
        Self {
            language: SYSTEM_LANGUAGE.into(),
            lang: None,
            hotkey: DEFAULT_HOTKEY.into(),
            hotkey_mode: String::new(),
            hotkey_hide: String::new(),
            hotkey_shot: DEFAULT_HOTKEY_SHOT.into(),
            autostart_default_applied: false,
            keys: BTreeMap::new(),
            hold_key: Modifier::HOLD_DEFAULT.name().into(),
            tap_key: Modifier::TAP_DEFAULT.name().into(),
            onboarded: false,
        }
    }
}

impl Settings {
    /// Битые или чужие значения заменяем значениями по умолчанию, а не падаем.
    pub(crate) fn sanitize(mut self) -> Self {
        if let Some(old) = self.lang.take() {
            if self.language == SYSTEM_LANGUAGE {
                self.language = migrate_lang(&old).into();
            }
        }
        if !valid_language(&self.language) {
            self.language = SYSTEM_LANGUAGE.into();
        }
        if self.hotkey.trim().is_empty() || self.hotkey == LEGACY_HOTKEY {
            self.hotkey = DEFAULT_HOTKEY.into();
        }
        if Modifier::parse(&self.tap_key).is_none() {
            self.tap_key = Modifier::TAP_DEFAULT.name().into();
        }
        if Modifier::parse(&self.hold_key).is_none() {
            self.hold_key = Modifier::HOLD_DEFAULT.name().into();
        }
        for optional in [
            &mut self.hotkey_mode,
            &mut self.hotkey_hide,
            &mut self.hotkey_shot,
        ] {
            if !optional.is_empty() && hotkey::parse(optional).is_err() {
                optional.clear();
            }
        }
        if !valid_keys(&self.keys) {
            self.keys.retain(|a, c| valid_key(a, c));
            if self.keys.len() > MAX_KEYS {
                self.keys.clear();
            }
        }
        self
    }

    /// «Сбросить настройки»: всё по умолчанию, кроме пройденного обучения и решения об автозапуске.
    pub fn reset(&self) -> Settings {
        Settings {
            onboarded: self.onboarded,
            autostart_default_applied: self.autostart_default_applied,
            ..Settings::default()
        }
    }
}

pub struct Store {
    path: Option<PathBuf>,
    data: Mutex<Settings>,
}

fn read_settings(path: &Path) -> (Option<Settings>, bool) {
    let parse = |text: String| serde_json::from_str::<Settings>(&text).ok();
    match fs::read_to_string(path) {
        Err(e) if e.kind() == ErrorKind::NotFound => {
            let Some(config_dir) = path.parent() else {
                return (None, false);
            };
            let previous = config_dir
                .with_file_name("app.sketchover")
                .join("settings.json");
            let settings = fs::read_to_string(previous).ok().and_then(parse);
            let imported = settings.is_some();
            (settings, imported)
        }
        result => (result.ok().and_then(parse), false),
    }
}

impl Store {
    pub fn load(app: &AppHandle) -> Self {
        let path = app
            .path()
            .app_config_dir()
            .ok()
            .map(|d| d.join("settings.json"));
        let (loaded, imported) = path.as_deref().map(read_settings).unwrap_or_default();
        let settings = loaded.clone().unwrap_or_default().sanitize();
        // Сохраняем и новый файл, и исправленный при чтении — чтобы битые значения заменились.
        let changed = imported || loaded.as_ref() != Some(&settings);
        let store = Self {
            path,
            data: Mutex::new(settings),
        };
        if changed {
            store.save();
        }
        store
    }

    pub fn get(&self) -> Settings {
        self.data.lock().unwrap_or_else(|e| e.into_inner()).clone()
    }

    pub fn update(&self, change: impl FnOnce(&mut Settings)) {
        change(&mut self.data.lock().unwrap_or_else(|e| e.into_inner()));
        self.save();
    }

    fn save(&self) {
        let Some(path) = &self.path else { return };
        let json = serde_json::to_string_pretty(&self.get()).unwrap_or_default();
        let written = path
            .parent()
            .map_or(Ok(()), fs::create_dir_all)
            .and_then(|()| fs::write(path, json));
        if let Err(e) = written {
            eprintln!("Не удалось сохранить настройки: {e}");
        }
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn missing_or_broken_values_get_defaults() {
        let s: Settings = serde_json::from_str(r#"{"language":"xx","hotkey":"  "}"#).unwrap();
        let s = s.sanitize();
        assert_eq!(s.language, SYSTEM_LANGUAGE);
        assert_eq!(s.hotkey, DEFAULT_HOTKEY);
        assert!(!s.autostart_default_applied);
        assert!(s.keys.is_empty());
        assert_eq!(s.tap_key, Modifier::TAP_DEFAULT.name());
        assert_eq!(s.hold_key, "alt");
        assert!(s.hotkey_mode.is_empty() && s.hotkey_hide.is_empty());
        assert_eq!(s.hotkey_shot, "PrintScreen");
    }

    #[test]
    fn old_language_choice_is_migrated() {
        assert_eq!(load(r#"{"lang":"pt"}"#).language, "pt-BR");
        assert_eq!(load(r#"{"lang":"zh"}"#).language, "zh-Hans");
        assert_eq!(load(r#"{"lang":"de"}"#).language, "de");
        assert_eq!(load(r#"{"lang":null}"#).language, SYSTEM_LANGUAGE);
        assert_eq!(load(r#"{"lang":"xx"}"#).language, SYSTEM_LANGUAGE);
        assert_eq!(load(r#"{}"#).language, SYSTEM_LANGUAGE);
        let migrated = load(r#"{"lang":"zh"}"#);
        let saved = serde_json::to_string(&migrated).unwrap();
        assert!(!saved.contains(r#""lang""#), "старое поле не пишется");
        assert_eq!(load(&saved), migrated, "после переноса файл стабилен");
        assert!(valid_language("ar") && valid_language("system"));
        assert!(!valid_language("pt") && !valid_language("zh"));
    }

    #[test]
    fn reset_keeps_onboarding_and_autostart_choice() {
        let mut s = load(r#"{"language":"de","hotkeyHide":"Alt+KeyH"}"#);
        s.onboarded = true;
        s.autostart_default_applied = true;
        s.keys.insert("shot".into(), "KeyP".into());
        let r = s.reset();
        assert_eq!(r.language, SYSTEM_LANGUAGE);
        assert!(r.keys.is_empty() && r.hotkey_hide.is_empty());
        assert!(r.onboarded && r.autostart_default_applied);
    }

    #[test]
    fn broken_optional_hotkeys_and_modifiers_fall_back() {
        let s: Settings = serde_json::from_str(
            r#"{"hotkeyMode":"NoSuchKey","hotkeyHide":"Alt+KeyQ","hotkeyShot":"NoSuchKey","holdKey":"hyper"}"#,
        )
        .unwrap();
        let s = s.sanitize();
        assert_eq!(s.hotkey_mode, "", "битое — без клавиши");
        assert_eq!(s.hotkey_shot, "", "неизвестная клавиша — без клавиши");
        assert_eq!(s.hold_key, "alt");
        let ok: Settings = serde_json::from_str(
            r#"{"hotkeyHide":"CommandOrControl+Shift+H","hotkeyShot":"PrintScreen"}"#,
        )
        .unwrap();
        let ok = ok.sanitize();
        assert_eq!(ok.hotkey_hide, "CommandOrControl+Shift+H");
        assert_eq!(ok.hotkey_shot, "PrintScreen");
        assert_eq!(
            load(r#"{"hotkeyShot":"D"}"#).hotkey_shot,
            "D",
            "любая клавиша может быть глобальной"
        );
    }

    #[test]
    fn onboarding_is_for_new_installs_only() {
        assert!(!Settings::default().onboarded, "новая установка — обучение");
        let old: Settings = serde_json::from_str(r#"{"hotkey":"Alt+Backquote"}"#).unwrap();
        assert!(old.onboarded, "настройки до обучения — не навязываем");
    }

    fn load(json: &str) -> Settings {
        serde_json::from_str::<Settings>(json).unwrap().sanitize()
    }

    #[test]
    fn canvas_keys_keep_only_valid_entries() {
        assert!(valid_key("redo", "Mod+KeyY,Mod+Shift+KeyZ"));
        assert!(valid_key("tool.pen", "Digit2"));
        assert!(valid_key("delete", ""), "без клавиши");
        assert!(!valid_key("Undo", "Mod+KeyZ"), "имя действия — строчными");
        assert!(!valid_key("undo", "Mod+Mod+KeyZ"), "модификатор дважды");
        assert!(!valid_key("undo", "Hyper+KeyZ"));
        assert!(!valid_key("undo", "Mod+"));
        assert!(!valid_key("undo", "Mod+Key Z"));
        assert!(!valid_key("undo", "A,B,C,D,E"), "больше четырёх сочетаний");
        let s: Settings = serde_json::from_str(
            r#"{"keys":{"shot":"KeyP","bad action":"KeyQ","undo":"<script>"}}"#,
        )
        .unwrap();
        let s = s.sanitize();
        assert_eq!(s.keys.len(), 1);
        assert_eq!(s.keys["shot"], "KeyP");
    }

    #[test]
    fn legacy_default_hotkey_is_migrated_but_custom_kept() {
        let legacy = Settings {
            hotkey: LEGACY_HOTKEY.into(),
            ..Settings::default()
        }
        .sanitize();
        assert_eq!(legacy.hotkey, DEFAULT_HOTKEY);
        let custom = Settings {
            hotkey: "Control+Shift+K".into(),
            ..Settings::default()
        }
        .sanitize();
        assert_eq!(custom.hotkey, "Control+Shift+K");
    }

    #[test]
    fn valid_settings_stay_unchanged() {
        let s = Settings::default().sanitize();
        assert_eq!(
            s.clone().sanitize(),
            s,
            "повторная проверка ничего не меняет — файл не перезаписывается зря"
        );
    }
}
