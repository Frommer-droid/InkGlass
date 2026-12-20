import { render, resize } from './ui/canvas.js';
import { editText } from './ui/editor.js';
import { setMode, toggleMode } from './ui/mode.js';
import { initToolbar, relabelToolbar, dockForShot, followArea, selectTool } from './ui/toolbar.js';
import { initArea, applyArea, resetArea } from './ui/area.js';
import { initHelp, renderHelp } from './ui/help.js';
import { setPlatform, formatKeys } from './ui/keys.js';
import { initKeyboard } from './ui/keyboard.js';
import { initShortcuts, onShortcutsChange } from './ui/shortcuts.js';
import { initKeysSettings, renderKeys } from './ui/keys-settings.js';
import { initGlobalsSettings, renderGlobals } from './ui/globals-settings.js';
import { initPointer } from './ui/pointer.js';
import { initSettings } from './ui/settings.js';
import { initOnboarding, startTour, closeTour } from './ui/onboarding.js';
import { initScreenshot, cancelScreenshot, selectAreaForDraw } from './ui/screenshot.js';
import { state } from './core/state.js';
import { createTools } from './tools/index.js';
import { api } from './ui/api.js';
import { showToast, showError } from './ui/toast.js';
import { t } from './i18n/index.js';

const tools = createTools({ render, edit: editText });
const info = await api.getSettings();

setPlatform(info.os);
// Клавиши — до панели и памятки: их подписи показывают текущие назначения.
initShortcuts(tools, info.keys, { onSave: (keys) => api.setKeys(keys).catch((e) => showError(String(e))) });
initToolbar(tools, { selectArea: startAreaSelection });
initArea({ onMove: followArea });
initHelp(tools, info);
const relabel = () => { relabelToolbar(); renderHelp(); renderGlobals(); renderKeys(); };
initGlobalsSettings(info, { changed: relabel });
initKeysSettings();
onShortcutsChange(relabel);
// Пройти обучение — отмечаем сразу, и при пропуске тоже: показывать его снова решает человек.
// После обучения — подсказка к первому действию.
initOnboarding(info, {
  done: () => {
    info.onboarded = true;
    api.setOnboarded(true).catch((e) => showError(String(e)));
    showToast(t('tour.done.text'), { duration: 6000 });
  },
});
initSettings(info, { relabel, tour: () => { setMode('draw'); startTour(); } });
// Скриншот области картинкой на холст (S/камера): кусок экрана становится фигурой image,
// сразу выделен — можно двигать, тянуть за угол и вращать. Область рисования — та же область;
// панель встаёт слева от неё по центру высоты, а если слева места нет (область у левого края) —
// справа от неё; для всего экрана — к левому краю экрана.
initScreenshot({
  placed: (shape) => {
    const full = shape.x <= 0 && shape.y <= 0 && shape.w >= innerWidth - 1 && shape.h >= innerHeight - 1;
    if (full) resetArea();
    else applyArea({ x: shape.x, y: shape.y, w: shape.w, h: shape.h });
    selectTool('select');
    state.sel = shape.id;
    render();
    dockForShot(shape);
  },
});
initKeyboard({ selectArea: startAreaSelection });
initPointer(tools);
// Встроенное контекстное меню WebView2/Edge («Копировать изображение», «Сохранить изображение
// как…», «Проверить») в приложении не нужно: правый клик используется для своих действий.
// Гасим его везде — в том числе после правого клика в выделении области, когда обработчик
// #shot уже снят и меню иначе успевало всплыть поверх окна.
addEventListener('contextmenu', (e) => e.preventDefault());
addEventListener('resize', resize);
function onShow() {
  // Запуск, клик по трею и показ из трея всегда дают только панель поверх окон: холст сам
  // не активируется. Его включает человек — кнопкой области или глобальной клавишей снимка.
  setMode('pass');
  // Глобальный хоткей занят другой программой — без подсказки не понять, почему он не работает.
  if (!info.hotkeyOk) showToast(`${formatKeys(info.hotkey)} — ${t('settings.hotkey.taken')}`, { tone: 'warning', duration: 6000 });
  // Первый показ после установки — обучение; дальше его можно открыть из настроек.
  if (!info.onboarded) startTour();
}
api.on('overlay:show', onShow);
// Выделение области — одна функция для глобальной клавиши «Выделить область», кнопки области на
// панели и клавиши A: затемнение экрана с подсказкой у курсора → выбор области (или правый клик —
// весь экран). Скриншот при этом не делается: выделенная область становится областью рисования
// (рамка и клики только внутри неё), панель встаёт слева от области, а если слева места нет —
// справа от неё, по центру высоты; а кадр
// экрана под холстом остаётся фоном для кнопки «Копировать».
async function startAreaSelection() {
  const region = await selectAreaForDraw();
  if (!region) return;
  const full = region.x <= 0 && region.y <= 0 && region.w >= innerWidth - 1 && region.h >= innerHeight - 1;
  state.sel = null;
  if (full) resetArea();
  else applyArea({ x: region.x, y: region.y, w: region.w, h: region.h });
  dockForShot(region);
}
api.on('overlay:shot', () => { startAreaSelection(); });
api.on('overlay:toggle', () => {
  cancelScreenshot();
  // В сквозном режиме карточка обучения не кликается — закрываем, покажется в следующий раз.
  closeTour();
  toggleMode();
});
// Зажат Alt: мышь уходит окнам под холстом, рисунок полупрозрачный.
api.on('overlay:peek', (held) => document.body.classList.toggle('peek', held));
resize();
// При ручном запуске Rust показывает окно раньше, чем интерфейс подписался на overlay:show, —
// то событие теряется. Поэтому уже видимый холст встречаем сами (иначе нет обучения при первом
// запуске и подсказки о занятом хоткее). Спрятанный (автозапуск) дождётся события.
if (info.visible) onShow();
