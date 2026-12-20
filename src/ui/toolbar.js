import { state, COLORS, WIDTHS, MARKER_LEVELS, BOARDS, BOARD_INK } from '../core/state.js';
import { selected } from '../core/shapes.js';
import { dockX } from '../core/geometry.js';
import { commit } from '../core/history.js';
import { t } from '../i18n/index.js';
import { api } from './api.js';
import { render } from './canvas.js';
import { finishEdit } from './editor.js';
import { setMode, toggleMode, relabelMode, syncPassThrough } from './mode.js';
import { placePanels } from './dock.js';
import { undo, redo, clearAll, resetCanvas } from './actions.js';
import { icon, mountIcons } from '../brand/pa-icons.js';
import { takeScreenshot, clearBackdrop } from './screenshot.js';
import { copyImage, saveScene, openScene } from './export.js';
import { labelOf, firstKeyText } from './shortcuts.js';
import { showToast, hideToast } from './toast.js';
import { registerPop, initPopovers, toggleFromBar, closePops, openPop, isPopOpen } from './popovers.js';
import { isSettingsOpen, toggleSettings } from './settings.js';
import { resetArea, clearArea } from './area.js';

const FADE_KEY = 'inkglass.fade';
// Уровень прозрачности маркера помнится между запусками (как исчезающие рисунки).
const MARKER_KEY = 'inkglass.markerLevel';
const TOOLBAR_ICON = 14; // в кнопке 20 px; те же 14 стоят в data-icon-size кнопок разметки
const lineHeight = (w) => Math.max(1.5, w / 2); // образец толщины в узкой кнопке/поповере

const $ = (s) => document.querySelector(s);
const dock = $('#dock');
const bar = $('#toolbar');
// Кнопки панели и их действия в реестре клавиш (shortcuts.js).
const BUTTON_KEYS = {
  undo: 'undo', redo: 'redo', clear: 'clear', 'help-toggle': 'help', 'settings-toggle': 'settings',
  'shot-btn': 'shot', 'copy-btn': 'copy', 'save-btn': 'save', 'open-btn': 'open', 'fade-btn': 'fade',
};
let tools = [];

function button(className, onClick) {
  const b = document.createElement('button');
  if (className) b.className = className;
  b.addEventListener('click', onClick);
  return b;
}

export function selectTool(id) {
  finishEdit();
  state.tool = id;
  if (id !== 'select') state.sel = null;
  if (state.mode !== 'draw') setMode('draw');
  refreshToolbar();
  render();
}

export function applyStyle(patch) {
  Object.assign(state, patch);
  const s = selected();
  // У скриншота цвета и толщины нет — иначе каждый выбор цвета оставлял бы пустой шаг отмены.
  if (s && s.type !== 'image') {
    if (patch.color) s.color = patch.color;
    if (patch.width && s.type !== 'text') s.width = patch.width;
    commit();
  }
  refreshToolbar();
  render();
}

/** Прозрачность маркера для новых штрихов; выбор помнится между запусками. */
export function applyMarkerLevel(level) {
  if (!Object.hasOwn(MARKER_LEVELS, level)) return;
  state.markerLevel = level;
  try { localStorage.setItem(MARKER_KEY, level); } catch { /* без памяти — не страшно */ }
  refreshToolbar();
}

/** Исчезающие рисунки вкл/выкл; выбор помнится между запусками. */
export function toggleFade() {
  state.fade = !state.fade;
  try { localStorage.setItem(FADE_KEY, state.fade ? '1' : '0'); } catch { /* без памяти — не страшно */ }
  refreshToolbar();
  // Включили клавишей случайно — без подсказки непонятно, почему рисунки пропадают.
  showToast(state.fade ? t('toast.fadeOn', { key: firstKeyText('fade') }) : t('toast.fadeOff'));
}

/** Доска нужного цвета; та же ещё раз — убрать. Видна только в режиме рисования. */
export function toggleBoard(kind) {
  state.board = state.board === kind ? null : kind;
  if (state.board && state.mode !== 'draw') setMode('draw');
  refreshToolbar();
  render();
  // Доска закрывает экран целиком — сразу сказать, как вернуть его.
  if (state.board) {
    const board = t(state.board === 'white' ? 'toolbar.boardWhite' : 'toolbar.boardBlack');
    showToast(t('toast.board', { board, key: firstKeyText(`board.${state.board}`), esc: firstKeyText('pass') }));
  } else {
    hideToast(); // подсказка «как убрать доску» больше не нужна
  }
}

// Кнопка доски по кругу: нет → белая → тёмная → нет.
const cycleBoard = () => toggleBoard(state.board === null ? 'white' : state.board === 'white' ? 'black' : state.board);

// Включённое видно и экранному диктору: aria-pressed у инструмента, цвета, толщины и режимов.
function mark(button, on) {
  button.classList.toggle('active', on);
  button.setAttribute('aria-pressed', String(on));
}

function refreshToolbar() {
  mark($('#fade-btn'), state.fade);
  mark($('#board-btn'), state.board !== null);
  // Область рисования: подсвечена выбранная область, только когда идёт рисование.
  // На старте (режим сквозных кликов) не выбрано ничего — человек сам нажмёт кнопку области
  // (левый клик — выбрать прямоугольник, правый — сразу весь экран).
  const drawing = state.mode === 'draw';
  mark($('#area-btn'), drawing && Boolean(state.area));
  const boardBtn = $('#board-btn');
  boardBtn.dataset.board = state.board ?? '';
  // Кнопка показывает цвет самой доски теми же значениями BOARDS, что и холст.
  boardBtn.style.backgroundColor = state.board ? BOARDS[state.board] : '';
  boardBtn.style.color = state.board ? BOARD_INK[state.board] : '';
  // Триггеры показывают текущий выбор: кружок цвета и линию толщины.
  $('#color-btn i').style.backgroundColor = state.color;
  $('#width-btn i').style.height = `${lineHeight(state.width)}px`;
  document.querySelectorAll('[data-tool]').forEach((b) => mark(b, b.dataset.tool === state.tool));
  document.querySelectorAll('[data-color]').forEach((b) => mark(b, b.dataset.color === state.color));
  document.querySelectorAll('[data-width]').forEach((b) => mark(b, Number(b.dataset.width) === state.width));
  document.querySelectorAll('.marker-level').forEach((b) => mark(b, b.dataset.level === state.markerLevel));
}

// Имена кнопок для экранного диктора; всплывающих подсказок с названиями и клавишами нет.
export function relabelToolbar() {
  const name = (el, text) => { if (el) el.setAttribute('aria-label', text); };
  tools.forEach((tool) => name($(`[data-tool="${tool.id}"]`), t(tool.label)));
  COLORS.forEach((c, i) => name($(`[data-color="${c}"]`), t('toolbar.color', { n: i + 1 })));
  WIDTHS.forEach((w, i) => name($(`[data-width="${w}"]`), t('toolbar.width', { n: w })));
  document.querySelectorAll('.marker-level').forEach((b) => name(b, t(`marker.${b.dataset.level}`)));
  for (const [id, action] of Object.entries(BUTTON_KEYS)) name($(`#${id}`), labelOf(action));
  name($('#area-btn'), t('toolbar.area'));
  name($('#board-btn'), t('toolbar.board'));
  name($('#color-btn'), t('help.colors'));
  name($('#width-btn'), t('help.widths'));
  relabelMode();
}

function buildGroups() {
  const shown = tools.filter((tool) => tool.panel !== false);
  shown.forEach((tool, i) => {
    // Первая кнопка новой группы инструментов отодвинута — так панель читается кучками.
    const b = button(i > 0 && tool.group !== shown[i - 1].group ? 'cluster' : '', () => selectTool(tool.id));
    b.append(icon(tool.icon, { size: TOOLBAR_ICON }));
    b.dataset.tool = tool.id;
    $('#tools').append(b);
  });
  for (const c of COLORS) {
    const b = button('swatch', () => applyStyle({ color: c }));
    b.style.backgroundColor = c; // не shorthand: он сбросил бы background-clip из стилей
    b.dataset.color = c;
    $('#colors').append(b);
  }
  for (const w of WIDTHS) {
    const b = button('width', () => applyStyle({ width: w }));
    const line = document.createElement('i');
    line.style.height = `${lineHeight(w)}px`;
    b.append(line);
    b.dataset.width = String(w);
    $('#widths').append(b);
  }
  for (const level of Object.keys(MARKER_LEVELS)) {
    const b = button('marker-level', () => applyMarkerLevel(level));
    b.dataset.level = level;
    b.append(document.createElement('i'));
    $('#marker-levels').append(b);
  }
}

const clamp = (value, min, max) => Math.max(min, Math.min(max, value));
const DOCK_EDGE = 12;
const DOCK_GAP = 8;
// Панель приклеена к области, пока её не перенесли вручную за ручку (или не сбросили двойным кликом).
let attached = false;

// Панель стоит там, куда её перетащили (left, top — верхний левый угол вертикальной панели);
// края экрана — с отступом 12 px. Поповеры и настройки сами встают с той стороны, где есть место.
function moveDock(left, top) {
  const r = bar.getBoundingClientRect();
  const x = clamp(left, DOCK_EDGE, Math.max(DOCK_EDGE, innerWidth - r.width - DOCK_EDGE));
  const y = clamp(top, DOCK_EDGE, Math.max(DOCK_EDGE, innerHeight - r.height - DOCK_EDGE));
  dock.classList.add('moved');
  dock.style.left = `${x}px`;
  dock.style.top = `${y}px`;
  placePanels({ sync: false });
}

function resetDock() {
  dock.classList.remove('moved');
  for (const name of ['left', 'top', 'right', 'bottom']) dock.style.removeProperty(name);
  placePanels();
}

// Панель у грани области: слева или справа (dockX), по центру её высоты.
function dockToArea(shape) {
  const r = bar.getBoundingClientRect();
  moveDock(dockX(shape, r.width, DOCK_GAP, DOCK_EDGE), shape.y + shape.h / 2 - r.height / 2);
}

/**
 * Панель после выбора области: слева от неё с небольшим отступом, по центру высоты, если там
 * есть место (область не у самого левого края). Если слева панель не помещается, она встаёт
 * справа от области, а не внутри неё; у правого края moveDock прижимает её к экрану.
 * С этого момента панель приклеена к области: followArea двигает её при переносе и ресайзе,
 * пока её не перетащат вручную за ручку. Скриншот всего экрана возвращает панель к левому
 * краю экрана по центру, как обычно, и снимает привязку.
 */
export function dockForShot(shape) {
  const full = shape.x <= 0 && shape.y <= 0 && shape.w >= innerWidth - 1 && shape.h >= innerHeight - 1;
  if (full) { attached = false; resetDock(); return; }
  attached = true;
  dockToArea(shape);
  syncPassThrough();
}

/** Панель следует за областью при переносе и ресайзе, пока её не отвязали вручную. */
export function followArea(shape) {
  if (!attached || !shape) return;
  dockToArea(shape);
}

// Перетаскивание панели за верхнюю ручку; двойной клик возвращает её на место.
function enableDrag() {
  const grip = $('#grip');
  grip.addEventListener('pointerdown', (e) => {
    if (e.button !== 0) return;
    const r = bar.getBoundingClientRect();
    const dx = e.clientX - r.left;
    const dy = e.clientY - r.top;
    // Захват указателя: быстрый рывок мыши не «роняет» панель, когда курсор обгоняет ручку.
    grip.setPointerCapture(e.pointerId);
    grip.classList.add('dragging');
    const onMove = (ev) => {
      attached = false; // ручной перенос отвязывает панель от области
      moveDock(ev.clientX - dx, ev.clientY - dy);
    };
    grip.addEventListener('pointermove', onMove);
    grip.addEventListener('lostpointercapture', () => {
      grip.removeEventListener('pointermove', onMove);
      grip.classList.remove('dragging');
      placePanels();
    }, { once: true });
  });
  grip.addEventListener('dblclick', () => { attached = false; resetDock(); });
  // Другой монитор или разрешение: привязанная панель остаётся у области, перетащенная — на экране.
  addEventListener('resize', () => {
    if (attached && state.area) followArea(state.area);
    else if (dock.classList.contains('moved')) {
      const r = bar.getBoundingClientRect();
      moveDock(r.left, r.top);
    }
    placePanels();
  });
}

export function initToolbar(toolList, { selectArea = () => {} } = {}) {
  tools = toolList;
  try { state.fade = localStorage.getItem(FADE_KEY) === '1'; } catch { /* приватный режим и т. п. */ }
  try {
    const saved = localStorage.getItem(MARKER_KEY);
    if (saved && Object.hasOwn(MARKER_LEVELS, saved)) state.markerLevel = saved;
  } catch { /* без памяти — обычная прозрачность */ }
  buildGroups();
  relabelToolbar();
  refreshToolbar();
  enableDrag();
  for (const [trigger, pop] of [['#color-btn', '#color-pop'], ['#width-btn', '#width-pop'], ['#more-btn', '#more-pop']]) {
    registerPop($(trigger), $(pop));
  }
  // Прозрачность маркера: панель справа появляется при наведении на «Маркер»; уход мыши
  // с кнопки или панели закрывает её с короткой задержкой — чтобы успеть перевести курсор.
  const markerBtn = $('[data-tool="marker"]');
  const markerPop = $('#marker-pop');
  registerPop(markerBtn, markerPop);
  let markerTimer = 0;
  const openMarkerPop = () => {
    clearTimeout(markerTimer);
    if (isSettingsOpen()) toggleSettings();
    openPop('marker-pop');
  };
  const closeMarkerPop = () => {
    clearTimeout(markerTimer);
    markerTimer = setTimeout(() => { if (isPopOpen('marker-pop')) closePops(); }, 250);
  };
  markerBtn.addEventListener('pointerenter', openMarkerPop);
  markerBtn.addEventListener('pointerleave', closeMarkerPop);
  markerPop.addEventListener('pointerenter', () => clearTimeout(markerTimer));
  markerPop.addEventListener('pointerleave', closeMarkerPop);
  initPopovers();
  const swap = () => { if (isSettingsOpen()) toggleSettings(); };
  $('#color-btn').addEventListener('click', () => toggleFromBar('color-pop', swap));
  $('#width-btn').addEventListener('click', () => toggleFromBar('width-pop', swap));
  $('#more-btn').addEventListener('click', () => toggleFromBar('more-pop', swap));
  mountIcons(); // кнопки из разметки: имя иконки — в data-icon, размер — в data-icon-size
  $('#shot-btn').addEventListener('click', takeScreenshot);
  $('#copy-btn').addEventListener('click', () => copyImage());
  // Полный сброс холста (фигуры, доска, история, область, фон) и уход окна в трей.
  const clearAndHide = () => {
    resetCanvas();
    clearArea();
    clearBackdrop();
    refreshToolbar();
    api.hide();
  };
  // Правый клик по «Копировать» — скопировать картинку, полностью очистить холст и спрятать окно;
  // при ошибке копирования окно остаётся, чтобы было видно сообщение.
  $('#copy-btn').addEventListener('contextmenu', async (e) => {
    e.preventDefault();
    closePops();
    if (!(await copyImage({ quiet: true, leaveHidden: true }))) return;
    clearAndHide();
  });
  $('#save-btn').addEventListener('click', saveScene);
  $('#open-btn').addEventListener('click', openScene);
  $('#fade-btn').addEventListener('click', toggleFade);
  $('#board-btn').addEventListener('click', cycleBoard);
  $('#undo').addEventListener('click', undo);
  $('#redo').addEventListener('click', redo);
  $('#clear').addEventListener('click', clearAll);
  $('#mode').addEventListener('click', toggleMode);
  $('#hide').addEventListener('click', () => api.hide());
  // Правый клик по «Ещё» прячет холст в трей и полностью сбрасывает его — как правый клик
  // по «Копировать», но без копирования в буфер обмена.
  $('#more-btn').addEventListener('contextmenu', (e) => {
    e.preventDefault();
    closePops();
    clearAndHide();
  });
  // Правый клик по корзине — полный выход из программы, как «Выход» в трее и настройках.
  $('#clear').addEventListener('contextmenu', (e) => {
    e.preventDefault();
    api.quit();
  });
  // Левый клик — то же выделение области, что и по глобальной клавише: затемнение экрана,
  // подсказка у курсора, протяжка мышью; после выбора панель встаёт слева от области,
  // а если слева места нет — справа от неё.
  $('#area-btn').addEventListener('click', () => { selectArea(); });
  // Правый клик по кнопке области — сразу весь экран, как прежняя отдельная кнопка «Весь экран».
  $('#area-btn').addEventListener('contextmenu', (e) => {
    e.preventDefault();
    closePops();
    resetArea();
  });
  document.addEventListener('area:change', () => {
    refreshToolbar();
    if (!state.area) attached = false; // область снята — привязка больше не к чему
  });
  document.addEventListener('mode:change', refreshToolbar);
  placePanels();
}
