import { state } from '../core/state.js';
import { t } from '../i18n/index.js';
import { api } from './api.js';
import { finishEdit } from './editor.js';
import { render } from './canvas.js';
import { icon } from '../brand/pa-icons.js';

const dock = document.querySelector('#dock');
const bar = document.querySelector('#toolbar');
const panels = document.querySelector('#panels');
let areaPaused = false; // выбор области скриншота идёт по всему экрану

/** Временно снять ограничение области (на время выбора области скриншота). */
export function pauseArea(paused) {
  areaPaused = paused;
  syncPassThrough();
}

// В сквозном режиме клики уходят в окна под холстом, кроме области панели и открытой рядом
// панели (поповера или настроек) — Rust-сторона сама следит за курсором, ей нужны прямоугольники.
// В рисовании с выбранной областью (state.area) мышь вне области и панели тоже уходит окнам,
// поэтому Rust получает и её (null — весь экран, как раньше). Отдельно передаём крестик
// памятки: она стоит сбоку и может оказаться вне области, а закрыть её нужно с первого клика.
// Курсор и окно в Rust — в физических пикселях; CSS-пиксели WebView масштабирует ещё и
// системным размером текста (Windows «Размер текста»), поэтому переводим CSS → физические
// через devicePixelRatio, а не через DPI окна (scale_factor).
export function syncPassThrough() {
  const els = [bar, ...panels.querySelectorAll(':scope > :not([hidden])')];
  const rects = els.map((el) => el.getBoundingClientRect());
  const left = Math.min(...rects.map((r) => r.left));
  const top = Math.min(...rects.map((r) => r.top));
  const right = Math.max(...rects.map((r) => r.right));
  const bottom = Math.max(...rects.map((r) => r.bottom));
  const dpr = window.devicePixelRatio || 1;
  const a = areaPaused ? null : state.area;
  const area = a ? { x: a.x * dpr, y: a.y * dpr, w: a.w * dpr, h: a.h * dpr } : null;
  api.setPassThrough(state.mode === 'pass', {
    x: left * dpr, y: top * dpr, w: (right - left) * dpr, h: (bottom - top) * dpr,
  }, area, helpCloseRect(dpr));
}

// Крестик памятки, пока он видим: в сквозном режиме, при удержании клавиши, в настройках и во
// время выбора области памятка скрыта — тогда и зоны нет, клики идут как обычно.
function helpCloseRect(dpr) {
  const close = document.querySelector('#help-close');
  if (!close || !close.getClientRects().length || getComputedStyle(close).visibility === 'hidden') return null;
  const r = close.getBoundingClientRect();
  if (!r.width || !r.height) return null;
  return { x: r.left * dpr, y: r.top * dpr, w: r.width * dpr, h: r.height * dpr };
}
new ResizeObserver(syncPassThrough).observe(dock);
new ResizeObserver(syncPassThrough).observe(panels);

export function relabelMode() {
  const draw = state.mode === 'draw';
  const button = document.querySelector('#mode');
  // В узкой вертикальной панели кнопка — значок без слова: карандаш на красном (клики берёт
  // холст, плюс красная рамка по краю экрана) или клик на зелёном (окна под холстом).
  button.replaceChildren(icon(draw ? 'pencil' : 'mouse-pointer-click', { size: 14 }));
  button.setAttribute('aria-label', t(draw ? 'mode.draw' : 'mode.pass'));
}

export function setMode(mode) {
  finishEdit();
  state.mode = mode;
  // Не затираем остальные классы body (открытые настройки, выбор области, удержание Alt).
  document.body.classList.toggle('mode-draw', mode === 'draw');
  document.body.classList.toggle('mode-pass', mode === 'pass');
  relabelMode();
  document.dispatchEvent(new CustomEvent('mode:change'));
  if (mode === 'draw') api.focus();
  syncPassThrough();
  render(); // доска видна только в режиме рисования
}

export const toggleMode = () => setMode(state.mode === 'draw' ? 'pass' : 'draw');
