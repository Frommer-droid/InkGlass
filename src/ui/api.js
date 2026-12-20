// Единственная точка доступа к ОС из интерфейса: команды Rust-стороны (src-tauri) и её события.
const { invoke } = window.__TAURI__.core;
const { listen } = window.__TAURI__.event;

export const api = {
  getSettings: () => invoke('get_settings'),
  setLanguage: (language, labels) => invoke('set_language', { language, labels }),
  setGlobalHotkey: (action, accelerator) => invoke('set_global_hotkey', { action, accelerator }),
  setAutostart: (enabled) => invoke('set_autostart', { enabled }),
  resetSettings: () => invoke('reset_settings'),
  setKeys: (keys) => invoke('set_keys', { keys }),
  setTapKey: (key) => invoke('set_tap_key', { key }),
  setHoldKey: (key) => invoke('set_hold_key', { key }),
  setOnboarded: (done) => invoke('set_onboarded', { done }),
  setPassThrough: (enabled, panel, area, help) => invoke('set_pass_through', { enabled, panel, area, help }),
  focus: () => invoke('focus_window'),
  reveal: () => invoke('reveal_overlay'),
  hide: () => invoke('hide_overlay'),
  quit: () => invoke('quit'),
  // show=false — оставить окно скрытым: интерфейс покажет его сам с затемнённым кадром (reveal).
  captureScreen: (show = true) => invoke('capture_screen', { show }),
  // Байты PNG — телом запроса (без JSON); имя — подсказка для диалога, в заголовке только ASCII.
  savePng: (bytes, name) => invoke('save_png', bytes, { headers: { 'x-file-name': encodeURIComponent(name) } }),
  openPng: () => invoke('open_png'),
  copyImage: (rgba, width, height) => invoke('copy_image', rgba, { headers: { 'x-width': String(width), 'x-height': String(height) } }),
  // Временный PNG-файл в буфере (CF_HDROP) — чтобы Проводник и рабочий стол вставляли его как файл.
  copyPngFile: (bytes, name) => invoke('copy_png_file', bytes, { headers: { 'x-file-name': encodeURIComponent(name) } }),
  on: (event, handler) => listen(event, (e) => handler(e.payload)),
};
