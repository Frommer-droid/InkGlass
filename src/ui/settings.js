// Раскрываемая панель настроек: общие (язык, автозапуск, обучение), горячие клавиши
// (keys-settings, globals-settings), дополнительно, «О программе» (about.js).
// Изменения действуют сразу, без «Сохранить»; закрывается крестиком, Esc или повторным кликом.
import { LANGS, setLang, isRtl, t, translatePage } from '../i18n/index.js';
import { api } from './api.js';
import { initAbout, relabelAbout } from './about.js';
import { showError } from './toast.js';
import { actionFor } from './shortcuts.js';
import { comboFromEvent } from '../core/keymap.js';
import { isMac } from './keys.js';
import { closePops } from './popovers.js';
import { placePanels } from './dock.js';

const $ = (s) => document.querySelector(s);
const panel = $('#settings');
const toggle = $('#settings-toggle');

let info = null; // ответ get_settings
let onRelabel = () => {};

/* ---------- язык ---------- */
function applyLanguage() {
  translatePage();
  panel.dir = isRtl() ? 'rtl' : 'ltr';
  relabelAbout();
  onRelabel();
  api.setLanguage(info.language, { show: t('tray.show'), quit: t('tray.quit') });
}

function buildLanguageList() {
  const select = $('#lang');
  const system = document.createElement('option');
  system.value = 'system';
  system.dataset.i18n = 'settings.language.system';
  select.append(system);
  for (const { code, name } of LANGS) select.append(new Option(name, code));
  select.value = info.language;
  select.addEventListener('change', () => {
    info.language = select.value;
    setLang(info.language);
    applyLanguage();
  });
}

/* ---------- сброс ---------- */
// Сначала вопрос — что вернётся и что останется (Settings бренда: сброс с подтверждением).
function askReset(open) {
  $('#reset-confirm').hidden = !open;
  $('#reset-settings').hidden = open;
  $('#reset-settings').setAttribute('aria-expanded', String(open));
}

function initReset() {
  // Фокус — на безопасной кнопке (Dialog бренда).
  $('#reset-settings').addEventListener('click', () => { askReset(true); $('#reset-cancel').focus(); });
  $('#reset-cancel').addEventListener('click', () => { askReset(false); $('#reset-settings').focus(); });
  // Данные и ответы человека остаются (Settings::reset); интерфейс перечитывает настройки заново.
  $('#reset-apply').addEventListener('click', () => {
    api.resetSettings().then(() => location.reload(), (e) => showError(String(e)));
  });
}

/* ---------- панель ---------- */
function setOpen(open) {
  if (open) closePops();
  panel.hidden = !open;
  if (!open) askReset(false);
  // Памятка справа просвечивала бы сквозь настройки на небольших экранах.
  document.body.classList.toggle('settings-open', open);
  toggle.setAttribute('aria-expanded', String(open));
  placePanels();
}
export const isSettingsOpen = () => !panel.hidden;
/** Ctrl+, (Cmd+, на macOS) — открыть или свернуть настройки (set-shortcut). */
export const toggleSettings = () => setOpen(panel.hidden);

export function initSettings(appInfo, { relabel, tour }) {
  info = appInfo;
  onRelabel = relabel;
  $('#tour-again').addEventListener('click', () => { setOpen(false); tour(); });
  setLang(info.language);
  buildLanguageList();

  $('#autostart').checked = info.autostart;
  $('#autostart').addEventListener('change', (e) => {
    api.setAutostart(e.target.checked).catch(() => { e.target.checked = !e.target.checked; });
  });
  initReset();
  $('#quit').addEventListener('click', () => api.quit());
  initAbout(info);

  toggle.addEventListener('click', () => setOpen(panel.hidden));
  // Крестик в правом верхнем углу панели закрывает её и возвращает фокус на шестерёнку.
  $('#settings-close').addEventListener('click', () => {
    setOpen(false);
    toggle.focus();
  });
  // Клавиши внутри панели не должны переключать инструменты; Esc и клавиша настроек сворачивают панель.
  panel.addEventListener('keydown', (e) => {
    e.stopPropagation();
    const combo = comboFromEvent(e, isMac());
    if (e.key === 'Escape' || (combo && actionFor(combo) === 'settings')) {
      e.preventDefault();
      setOpen(false);
      toggle.focus();
    }
  });

  applyLanguage();
}
