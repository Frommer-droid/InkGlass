// Выделение области: снимок экрана под холстом → затемнение и выбор области мышью.
// Два режима: скриншот области картинкой на холст (S/камера) и просто область рисования
// по глобальной клавише — без скриншота, с кадром экрана в памяти для кнопки «Копировать».
import { state } from '../core/state.js';
import { addImage, imageCount, pruneImages } from '../core/images.js';
import { createImageShape } from '../core/shapes.js';
import { commit, referencedImageIds } from '../core/history.js';
import { t } from '../i18n/index.js';
import { api } from './api.js';
import { finishEdit } from './editor.js';
import { setMode, pauseArea } from './mode.js';
import { showError } from './toast.js';
import { token } from './theme.js';
import { closePops } from './popovers.js';

const layer = document.querySelector('#shot');
const ctx = layer.getContext('2d');
const tip = document.querySelector('#shot-tip');
const MIN_SIZE = 8;

// Даём WebView перерисовать скрытое содержимое (класс selecting-area) до захвата экрана: иначе
// в кадр может попасть ещё не перерисованная панель или прошлый холст. В скрытом окне кадры
// могут не запрашиваться — тогда просто короткая пауза.
function nextPaint() {
  return new Promise((resolve) => {
    let done = false;
    const finish = () => { if (done) return; done = true; resolve(); };
    requestAnimationFrame(() => requestAnimationFrame(() => setTimeout(finish, 60)));
    setTimeout(finish, 160);
  });
}

// Подсказка «Выделите область» следует за курсором при выборе области.
function placeTip(x, y) {
  const w = tip.offsetWidth;
  const h = tip.offsetHeight;
  tip.style.left = `${Math.max(8, Math.min(x + 16, innerWidth - w - 8))}px`;
  tip.style.top = `${Math.max(8, Math.min(y + 20, innerHeight - h - 8))}px`;
}

let busy = false;
let cancelSelection = null; // пока идёт выделение области
let onPlaced = () => {};
// Кадр экрана под холстом (без оверлея) после глобального вызова — фон для «Копировать».
let backdrop = null;

export function initScreenshot({ placed }) {
  onPlaced = placed;
}

export const getBackdrop = () => backdrop;

export function clearBackdrop() {
  if (!backdrop) return;
  backdrop.close();
  backdrop = null;
}

function setBackdrop(frame) {
  if (backdrop && backdrop !== frame) backdrop.close();
  backdrop = frame;
}

// Режим переключили посреди выделения (хоткей, двойной тап Alt) — выделение отменяется,
// иначе замороженный кадр остался бы висеть поверх экрана.
export function cancelScreenshot() {
  cancelSelection?.();
}

export async function takeScreenshot() {
  if (busy) return;
  busy = true;
  const prevMode = state.mode;
  let placed = false;
  clearBackdrop();
  finishEdit();
  closePops(); // панель на время выделения скрыта — поповер после снимка не должен всплыть сам
  // Пока снимаем экран, всё содержимое окна спрятано — без мелькания панели и прошлого холста.
  document.body.classList.add('selecting-area');
  await nextPaint();
  let frame = null;
  try {
    frame = await grab(false);
    if (state.mode !== 'draw') setMode('draw');
    // Выделить область скриншота можно по всему экрану, даже если рисование ограничено областью.
    pauseArea(true);
    const region = await selectRegion(frame);
    if (region) {
      await place(frame, region);
      placed = true;
    }
  } catch (e) {
    console.error(e);
    api.reveal().catch(() => {});
    showError(t('shot.failed'));
  } finally {
    // Кадр 4K — десятки мегабайт: освобождаем и при ошибке.
    frame?.close();
    pauseArea(false);
    // Отменили выделение или снимок не удался — возвращаем прежний режим (из сквозных
    // кликов снова только панель, а не активный холст).
    if (!placed && prevMode !== 'draw') setMode(prevMode);
    document.body.classList.remove('selecting-area');
    busy = false;
  }
}

// Глобальная клавиша снимка области: экран затемняется, выделяем область — она становится
// областью рисования (без картинки-скриншота: скриншот делается только кнопкой «Копировать»).
// Правый клик — весь экран. Возвращает прямоугольник области или null (отмена).
export async function selectAreaForDraw() {
  if (busy) return null;
  busy = true;
  const prevMode = state.mode;
  let region = null;
  let keep = false;
  finishEdit();
  closePops(); // панель на время выделения скрыта — поповер после выбора не должен всплыть сам
  // Пока снимаем экран, всё содержимое окна спрятано — без мелькания панели и прошлого холста.
  document.body.classList.add('selecting-area');
  await nextPaint();
  let frame = null;
  try {
    frame = await grab(false);
    if (state.mode !== 'draw') setMode('draw');
    // Выделить область можно по всему экрану, даже если рисование ограничено областью.
    pauseArea(true);
    region = await selectRegion(frame);
    if (region) {
      setBackdrop(frame);
      keep = true;
    }
  } catch (e) {
    console.error(e);
    api.reveal().catch(() => {});
    showError(t('shot.failed'));
    region = null;
  } finally {
    if (!keep) frame?.close();
    pauseArea(false);
    // Отменили выделение — возвращаем прежний режим (из сквозных кликов снова только панель).
    if (!region && prevMode !== 'draw') setMode(prevMode);
    document.body.classList.remove('selecting-area');
    busy = false;
  }
  return region;
}

// Ответ Rust: ширина и высота (u32 LE), затем пиксели RGBA.
async function grab(show = true) {
  const buf = await api.captureScreen(show);
  const view = new DataView(buf);
  const w = view.getUint32(0, true);
  const h = view.getUint32(4, true);
  return createImageBitmap(new ImageData(new Uint8ClampedArray(buf, 8, w * h * 4), w, h));
}

function selectRegion(frame) {
  return new Promise((resolve) => {
    const dpr = window.devicePixelRatio || 1;
    layer.width = Math.round(innerWidth * dpr);
    layer.height = Math.round(innerHeight * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    const sx = frame.width / innerWidth;
    const sy = frame.height / innerHeight;
    let start = null;
    let rect = null;

    // Замороженный экран затемнён, выделенная область — без затемнения.
    const paint = () => {
      ctx.drawImage(frame, 0, 0, innerWidth, innerHeight);
      ctx.fillStyle = 'rgba(0,0,0,.45)';
      ctx.fillRect(0, 0, innerWidth, innerHeight);
      if (!rect || !rect.w || !rect.h) return;
      ctx.drawImage(frame, rect.x * sx, rect.y * sy, rect.w * sx, rect.h * sy, rect.x, rect.y, rect.w, rect.h);
      ctx.strokeStyle = token('--pa-accent');
      ctx.lineWidth = 1.5;
      ctx.strokeRect(rect.x, rect.y, rect.w, rect.h);
    };

    const full = { x: 0, y: 0, w: innerWidth, h: innerHeight };
    const onDown = (e) => {
      // Правый клик — сразу весь экран (как в Lightshot), без затемнения и протяжки.
      if (e.button === 2) { finish(full); return; }
      if (e.button !== 0) return;
      placeTip(e.clientX, e.clientY);
      layer.setPointerCapture(e.pointerId);
      start = { x: e.clientX, y: e.clientY };
    };
    const onContext = (e) => e.preventDefault();
    const onMove = (e) => {
      placeTip(e.clientX, e.clientY);
      if (!start) return;
      rect = {
        x: Math.min(start.x, e.clientX), y: Math.min(start.y, e.clientY),
        w: Math.abs(e.clientX - start.x), h: Math.abs(e.clientY - start.y),
      };
      paint();
    };
    const onUp = () => finish(rect && rect.w >= MIN_SIZE && rect.h >= MIN_SIZE ? rect : null);
    // Пока выделяем, клавиши не должны переключать инструменты; Esc — отмена.
    const onKey = (e) => {
      e.stopPropagation();
      e.preventDefault();
      if (e.key === 'Escape') finish(null);
    };

    function finish(result) {
      cancelSelection = null;
      layer.removeEventListener('pointerdown', onDown);
      layer.removeEventListener('pointermove', onMove);
      layer.removeEventListener('pointerup', onUp);
      layer.removeEventListener('contextmenu', onContext);
      removeEventListener('keydown', onKey, true);
      layer.hidden = true;
      tip.hidden = true;
      document.body.classList.remove('shooting');
      resolve(result);
    }

    layer.addEventListener('pointerdown', onDown);
    layer.addEventListener('pointermove', onMove);
    layer.addEventListener('pointerup', onUp);
    layer.addEventListener('contextmenu', onContext);
    addEventListener('keydown', onKey, true);
    cancelSelection = () => finish(null);
    document.body.classList.add('shooting');
    layer.hidden = false;
    paint();
    tip.textContent = t('shot.hint');
    tip.hidden = false;
    placeTip(innerWidth / 2, innerHeight / 2);
    // Окно показываем только теперь, когда затемнённый кадр уже нарисован в скрытом окне.
    api.reveal().catch(() => {});
  });
}

async function place(frame, rect) {
  const sx = frame.width / innerWidth;
  const sy = frame.height / innerHeight;
  // Картинка — в пикселях экрана (чётко на любом масштабе), фигура — в CSS-пикселях.
  const crop = await createImageBitmap(frame,
    Math.round(rect.x * sx), Math.round(rect.y * sy), Math.round(rect.w * sx), Math.round(rect.h * sy));
  // Перед новой картинкой освобождаем те, что уже нигде не нужны (удалены и ушли из истории).
  if (imageCount()) pruneImages(referencedImageIds());
  const shape = createImageShape(addImage(crop), rect.x, rect.y, rect.w, rect.h);
  state.shapes.push(shape);
  commit();
  onPlaced(shape);
}
