// Тур при первом запуске: приветствие и по точке на каждую часть панели. Затемнение с «окном»
// вокруг части панели перетекает от точки к точке; клавиши в текстах — текущие (свои назначения,
// хоткей, клавиша двойного тапа). Пропустить можно на любом шаге; снова — «Показать тур»
// в настройках. Общие строки кнопок тура (tour.*) лежат в brand/l10n, тексты шагов — свои.
import { t, isRtl } from '../i18n/index.js';
import { formatKeys, formatModifierKey, isMac } from './keys.js';
import { firstKeyText, groupKeysText } from './shortcuts.js';
import { icon } from '../brand/pa-icons.js';
import { closePops, openPop } from './popovers.js';

const $ = (s) => document.querySelector(s);
const dock = $('#dock');

// target — что подсветить (несколько — общей рамкой); пусто — шаг посреди экрана.
// text — ключи словаря: абзацы идут подряд одним текстом.
const STEPS = [
  { id: 'welcome', title: 'tour.welcome.title', text: ['tour.welcome.text'] },
  { id: 'tools', title: 'tour.tools.title', text: ['tour.tools.text'], target: ['#tools'] },
  { id: 'style', title: 'tour.style.title', text: ['tour.style.text'], target: ['#color-btn', '#width-btn'] },
  { id: 'mode', title: 'tour.mode.title', text: ['tour.mode.text'], target: ['#mode'] },
  { id: 'undo', title: 'tour.undo.title', text: ['tour.undo.text'], target: ['#undo', '#redo', '#clear'] },
  { id: 'modes', title: 'tour.modes.title', text: ['tour.modes.text'], target: ['#fade-btn', '#board-btn'] },
  { id: 'capture', title: 'tour.capture.title', text: ['tour.capture.text'], target: ['#shot-btn', '#save-btn', '#open-btn'] },
  { id: 'hide', title: 'tour.hide.title', text: ['tour.hide.text', 'tour.help.text'], target: ['#help-toggle', '#settings-toggle', '#hide'] },
];
const POINTS = STEPS.length - 1; // приветствие — не точка тура

let info = null;
let onDone = () => {};
let root = null;
let index = 0;

function el(tag, className, text) {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text != null) node.textContent = text;
  return node;
}

// Текст с клавишами: значения подставляются плашками <kbd> — так сочетание не рвётся на две строки
// и сразу видно, что нажимать. Значение-узел (иконка кнопки) встаёт в текст как есть.
function withKeys(key, keys) {
  const names = Object.keys(keys);
  const marks = Object.fromEntries(names.map((name, i) => [name, `\u0001${i}\u0001`]));
  const value = (v) => (v instanceof Node ? v : el('kbd', null, v));
  return t(key, marks)
    .split(/\u0001(\d+)\u0001/)
    .map((part, i) => (i % 2 ? value(keys[names[Number(part)]]) : document.createTextNode(part)));
}

// Текст шага с клавишами, которые сейчас действуют на этой системе.
function stepText(step) {
  const tap = info.holdSupported && info.tapKey !== 'off' ? formatModifierKey(info.tapKey) : null;
  const hold = info.holdSupported && info.holdKey !== 'off' ? formatModifierKey(info.holdKey) : null;
  const params = {
    tools: `${firstKeyText('tool.pen')} … ${firstKeyText('tool.eraser')}`,
    marker: firstKeyText('tool.marker'),
    colors: groupKeysText('colors'),
    widths: groupKeysText('widths'),
    pass: firstKeyText('pass'),
    undo: firstKeyText('undo'),
    redo: firstKeyText('redo'),
    fade: firstKeyText('fade'),
    white: firstKeyText('board.white'),
    black: firstKeyText('board.black'),
    esc: firstKeyText('pass'),
    shot: firstKeyText('shot'),
    copy: firstKeyText('copy'),
    save: firstKeyText('save'),
    help: firstKeyText('help'),
    hotkey: formatKeys(info.hotkey),
    // Кнопки панели названы их же иконками.
    close: icon('x', { size: 16 }),
    button: icon('circle-question-mark', { size: 16 }),
  };
  // На macOS нет трея — программа живёт в строке меню.
  const keys = step.text.map((key) => (key === 'tour.hide.text' && isMac() ? 'tour.hide.textMac' : key));
  const parts = keys.map((key) => withKeys(key, params));
  if (step.id === 'mode') {
    if (tap) parts.push(withKeys('tour.mode.tap', { tap: `${tap} ${tap}` }));
    if (hold) parts.push(withKeys('tour.mode.hold', { alt: hold }));
  }
  return parts.flatMap((nodes, i) => (i ? [document.createTextNode(' '), ...nodes] : nodes));
}

// Общая рамка видимых элементов шага, с запасом; null — подсвечивать нечего.
function targetRect(selectors = []) {
  const rects = selectors
    .map((s) => $(s))
    .filter((node) => node && !node.hidden && node.offsetParent !== null)
    .map((node) => node.getBoundingClientRect());
  if (rects.length === 0) return null;
  const pad = 6;
  const left = Math.min(...rects.map((r) => r.left)) - pad;
  const top = Math.min(...rects.map((r) => r.top)) - pad;
  const right = Math.max(...rects.map((r) => r.right)) + pad;
  const bottom = Math.max(...rects.map((r) => r.bottom)) + pad;
  return { left, top, width: right - left, height: bottom - top };
}

function placeSpot(spot, rect) {
  // Без цели «окно» схлопывается в центр экрана — остаётся ровное затемнение.
  const r = rect ?? { left: innerWidth / 2, top: innerHeight / 2, width: 0, height: 0 };
  spot.classList.toggle('empty', !rect);
  spot.style.left = `${r.left}px`;
  spot.style.top = `${r.top}px`;
  spot.style.width = `${r.width}px`;
  spot.style.height = `${r.height}px`;
}

// Карточка — под целью, если там есть место, иначе над ней; по горизонтали — в пределах экрана.
function placeCard(card, rect) {
  const gap = 14;
  const margin = 12;
  const { width, height } = card.getBoundingClientRect();
  if (!rect) {
    card.style.left = `${(innerWidth - width) / 2}px`;
    card.style.top = `${(innerHeight - height) / 2}px`;
    return;
  }
  const below = rect.top + rect.height + gap;
  const top = below + height + margin <= innerHeight ? below : Math.max(margin, rect.top - gap - height);
  const centered = rect.left + rect.width / 2 - width / 2;
  const left = Math.min(Math.max(margin, centered), innerWidth - width - margin);
  card.style.left = `${left}px`;
  card.style.top = `${top}px`;
}

function button(className, text, onClick) {
  const b = el('button', className, text);
  b.addEventListener('click', onClick);
  return b;
}

// Точки-ядра: пройденные и текущая залиты акцентом (Onboarding бренда).
function dots() {
  const box = el('span', 'tour-dots');
  box.setAttribute('role', 'img');
  box.setAttribute('aria-label', t('tour.step', { n: index, total: POINTS }));
  for (let i = 1; i <= POINTS; i++) box.append(el('i', i <= index ? 'done' : null));
  return box;
}

function render() {
  const step = STEPS[index];
  const first = index === 0;
  const last = index === STEPS.length - 1;
  const card = root.querySelector('.tour-card');

  const actions = el('div', 'card-actions');
  // На приветствии «Пропустить» — словами; дальше — крестик в углу карточки.
  actions.append(first ? button('text tour-skip', t('tour.skip'), finish) : dots());
  if (index > 1) actions.append(button('text', t('tour.back'), () => go(index - 1)));
  const nextLabel = first ? t('tour.start') : last ? t('tour.finish') : t('tour.next');
  const next = button('primary', nextLabel, () => (last ? finish() : go(index + 1)));
  actions.append(next);

  const title = el('h3', null, t(step.title));
  title.id = 'tour-title';
  const text = el('p');
  text.append(...stepText(step));
  const nodes = [title, text, actions];
  if (first) {
    const logo = el('img', 'tour-logo');
    logo.src = 'brand/inkglass.png';
    logo.alt = '';
    nodes.unshift(logo);
  } else {
    const close = button('tour-close', null, finish);
    close.append(icon('x', { size: 16 }));
    close.setAttribute('aria-label', t('tour.skip'));
    nodes.push(close);
  }
  card.dir = isRtl() ? 'rtl' : 'ltr';
  card.replaceChildren(...nodes);
  // Перезапуск анимации появления карточки на каждом шаге.
  card.classList.remove('show');
  void card.offsetWidth;
  card.classList.add('show');

  // Шаги про кнопки, спрятанные в «Ещё», показывают их: поповер раскрыт, рамка — по его кнопкам.
  const targets = STEPS[index].target ?? [];
  closePops();
  if (targets.some((s) => $(s)?.closest('#more-pop'))) openPop('more-pop');
  place();
  next.focus();
}

// Рамка и карточка — по текущему положению панели. При изменении размера окна только это:
// без повторной анимации и без перехвата фокуса.
function place() {
  const rect = targetRect(STEPS[index].target);
  placeSpot(root.querySelector('.tour-spot'), rect);
  placeCard(root.querySelector('.tour-card'), rect);
}

function go(i) {
  index = Math.max(0, Math.min(STEPS.length - 1, i));
  render();
}

// Пока идёт обучение, клавиши холста не срабатывают: обработчик стоит раньше (capture).
function onKey(e) {
  e.stopImmediatePropagation();
  if (e.key === 'Escape') { e.preventDefault(); finish(); return; }
  // Enter на кнопке карточки («Назад», «Пропустить», крестик) нажимает её, а не листает вперёд.
  if (e.key === 'Enter' && e.target instanceof HTMLButtonElement) return;
  if (e.key === 'ArrowRight' || e.key === 'Enter') {
    e.preventDefault();
    if (index === STEPS.length - 1) finish(); else go(index + 1);
    return;
  }
  if (e.key === 'ArrowLeft') { e.preventDefault(); go(index - 1); }
}

const onResize = () => place();

export function startTour() {
  if (root) return;
  root = el('div', null);
  root.id = 'tour';
  const card = el('div', 'tour-card');
  card.setAttribute('role', 'dialog');
  card.setAttribute('aria-labelledby', 'tour-title');
  root.append(el('div', 'tour-spot empty'), card);
  document.body.append(root);
  // Панель видна в «окне» затемнения, но не нажимается и не берёт фокус, пока идёт обучение.
  dock.inert = true;
  index = 0;
  addEventListener('keydown', onKey, true);
  addEventListener('resize', onResize);
  render();
}

/** Закрыть, не отмечая пройденным: покажется при следующем показе холста. */
export function closeTour() {
  if (!root) return;
  removeEventListener('keydown', onKey, true);
  removeEventListener('resize', onResize);
  closePops();
  dock.inert = false;
  root.remove();
  root = null;
}

function finish() {
  closeTour();
  onDone();
}

export function initOnboarding(appInfo, { done }) {
  info = appInfo;
  onDone = done;
}
