// Область рисования: прямоугольник в CSS-пикселях экрана. Пока она выбрана, холст рисует только
// внутри неё; вне области мышь проходит в окна под холстом даже в режиме рисования (Rust получает
// область через syncPassThrough). Выбор области (кнопка на панели, `A`, `Print Screen`) идёт одним
// потоком `selectAreaForDraw()`: затемнённый экран, подсказка у курсора, ЛКМ — протяжка, ПКМ — весь
// экран, Esc — отмена. Весь экран сразу — правый клик по кнопке области или Shift+A.
// Границы области (полосы вдоль рёбер) можно взять рукой и перетащить область целиком.
import { state } from '../core/state.js';
import { isLine } from '../core/shapes.js';
import { resizeRect } from '../core/geometry.js';
import { commit } from '../core/history.js';
import { api } from './api.js';
import { render } from './canvas.js';
import { finishEdit } from './editor.js';
import { setMode, syncPassThrough } from './mode.js';

let moving = null; // { id, strip, x, y, orig, dx, dy }
let movedContent = false;
let onAreaMove = () => {}; // панель, привязанная к области, едет за ней (followArea из toolbar.js)

// Полосы вдоль четырёх границ выбранной области: курсор-рука и перетаскивание всей области.
// Уголки (поверх полос) — курсор-стрелка по диагонали и изменение размера области.
const mover = document.createElement('div');
mover.id = 'area-move';
for (const edge of ['top', 'bottom', 'left', 'right']) {
  const strip = document.createElement('div');
  strip.className = `edge edge-${edge}`;
  strip.dataset.edge = edge;
  mover.append(strip);
}
for (const corner of ['nw', 'ne', 'sw', 'se']) {
  const handle = document.createElement('div');
  handle.className = `corner corner-${corner}`;
  handle.dataset.corner = corner;
  mover.append(handle);
}
document.body.append(mover);

function refreshMover() {
  const a = state.area;
  mover.classList.toggle('on', Boolean(a));
  if (!a) return;
  mover.style.left = `${a.x}px`;
  mover.style.top = `${a.y}px`;
  mover.style.width = `${a.w}px`;
  mover.style.height = `${a.h}px`;
}

// Рамка режима рисования (body.mode-draw::after) повторяет выбранную область, а не весь экран.
export function applyAreaFrame(notify = true) {
  const a = state.area;
  const s = document.body.style;
  if (a) {
    s.setProperty('--draw-x', `${a.x}px`);
    s.setProperty('--draw-y', `${a.y}px`);
    s.setProperty('--draw-w', `${a.w}px`);
    s.setProperty('--draw-h', `${a.h}px`);
  } else {
    for (const name of ['--draw-x', '--draw-y', '--draw-w', '--draw-h']) s.removeProperty(name);
  }
  refreshMover();
  if (notify) document.dispatchEvent(new CustomEvent('area:change'));
}

/** Сделать область рисования указанной (или `null` — весь экран); снимок области ставит её сам. */
export function applyArea(area) {
  state.area = area;
  applyAreaFrame();
  syncPassThrough();
  render();
  if (area) api.focus();
}

/** Снять область (снова весь экран), не меняя режим. */
export function clearArea() {
  finishEdit();
  if (state.area) applyArea(null);
}

/** Весь экран: включает рисование (если были сквозные клики) и снимает область. */
export function resetArea() {
  finishEdit();
  if (state.mode !== 'draw') setMode('draw');
  if (state.area) applyArea(null);
}

/* ---------- перетаскивание области за границы ---------- */
// Сдвиг всего нарисованного вместе с областью: штрихи, фигуры, текст и картинки
// переезжают на ту же дельту. Концы стрелок, привязанные к блокам, идут за блоками сами.
function shiftScene(dx, dy) {
  if (!dx && !dy) return;
  const shift = (s) => {
    if (s.type === 'pen' || s.type === 'marker') s.points.forEach((p) => { p.x += dx; p.y += dy; });
    else if (isLine(s)) {
      if (s.from == null) { s.x1 += dx; s.y1 += dy; }
      if (s.to == null) { s.x2 += dx; s.y2 += dy; }
    } else { s.x += dx; s.y += dy; }
  };
  for (const s of state.shapes) shift(s);
  for (const f of state.fading) shift(f.shape);
}

mover.addEventListener('pointerdown', (e) => {
  if (e.button !== 0 || !state.area || moving) return;
  if (!(e.target instanceof Element)) return;
  const corner = e.target.closest('.corner');
  const strip = corner ? null : e.target.closest('.edge');
  if (!corner && !strip) return;
  e.preventDefault();
  finishEdit();
  state.laser.points = [];
  state.laser.active = false;
  const target = corner || strip;
  target.setPointerCapture(e.pointerId);
  moving = {
    id: e.pointerId, target, corner: corner?.dataset.corner ?? null,
    x: e.clientX, y: e.clientY, orig: { ...state.area }, dx: 0, dy: 0,
  };
  movedContent = false;
  mover.classList.add('moving');
});

addEventListener('pointermove', (e) => {
  if (!moving || e.pointerId !== moving.id) return;
  if (moving.corner) {
    // Размер за уголок: содержимое холста остаётся на месте, двигается только граница области.
    const next = resizeRect(moving.orig, moving.corner, e.clientX, e.clientY, innerWidth, innerHeight);
    const a = state.area;
    if (a && next.x === a.x && next.y === a.y && next.w === a.w && next.h === a.h) return;
    state.area = next;
    applyAreaFrame(false);
    onAreaMove(next);
    syncPassThrough();
    render();
    return;
  }
  const o = moving.orig;
  const x = Math.max(0, Math.min(innerWidth - o.w, o.x + e.clientX - moving.x));
  const y = Math.max(0, Math.min(innerHeight - o.h, o.y + e.clientY - moving.y));
  if (!state.area || (x === state.area.x && y === state.area.y)) return;
  const stepX = x - o.x - moving.dx;
  const stepY = y - o.y - moving.dy;
  state.area = { ...o, x, y };
  moving.dx = x - o.x;
  moving.dy = y - o.y;
  shiftScene(stepX, stepY);
  if (stepX || stepY) movedContent = true;
  applyAreaFrame(false);
  onAreaMove(state.area);
  syncPassThrough();
  render();
});

function endAreaMove(e) {
  if (!moving || (e && e.pointerId !== moving.id)) return;
  const { target, id } = moving;
  moving = null;
  mover.classList.remove('moving');
  try { if (target.hasPointerCapture(id)) target.releasePointerCapture(id); } catch { /* уже отпущен */ }
  if (movedContent) {
    movedContent = false;
    commit();
  }
  api.focus();
  syncPassThrough();
  render();
}
addEventListener('pointerup', endAreaMove);
addEventListener('pointercancel', endAreaMove);

export function initArea({ onMove = () => {} } = {}) {
  onAreaMove = onMove;
  applyAreaFrame();
  addEventListener('resize', () => {
    const a = state.area;
    if (!a) { syncPassThrough(); return; }
    if (a.x < 0 || a.y < 0 || a.x + a.w > innerWidth || a.y + a.h > innerHeight) applyArea(null);
    else syncPassThrough();
  });
}
