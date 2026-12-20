// Холст как картинка: в буфер обмена (вставить в чат созвона) и в файл PNG — снимок области
// (или всего экрана) с фоном и пометками и встроенной сценой для повторного открытия.
import { state, reserveIds, BOARDS } from '../core/state.js';
import { commit } from '../core/history.js';
import { addImage, getImage } from '../core/images.js';
import { withTextChunk } from '../core/png.js';
import { packScene, readPngScene, SCENE_KEY } from '../core/scene.js';
import { t } from '../i18n/index.js';
import { api } from './api.js';
import { render } from './canvas.js';
import { finishEdit } from './editor.js';
import { drawShape } from './shapes-draw.js';
import { showToast, showError } from './toast.js';
import { getBackdrop, clearBackdrop } from './screenshot.js';

const toPngBlob = (canvas) => new Promise((resolve, reject) => {
  canvas.toBlob((blob) => (blob ? resolve(blob) : reject(new Error('toBlob'))), 'image/png');
});
const toPngBytes = async (canvas) => new Uint8Array(await (await toPngBlob(canvas)).arrayBuffer());

function toBase64(bytes) {
  let binary = '';
  for (let i = 0; i < bytes.length; i += 0x8000) binary += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
  return btoa(binary);
}
const fromBase64 = (text) => Uint8Array.from(atob(text), (ch) => ch.charCodeAt(0));

async function imageToBase64(bitmap) {
  const canvas = document.createElement('canvas');
  canvas.width = bitmap.width;
  canvas.height = bitmap.height;
  canvas.getContext('2d').drawImage(bitmap, 0, 0);
  return toBase64(await toPngBytes(canvas));
}

function defaultFileName() {
  const d = new Date();
  const p = (n) => String(n).padStart(2, '0');
  return `InkGlass ${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())} ${p(d.getHours())}-${p(d.getMinutes())}.png`;
}

// Снимок области (или всего экрана) вместе с пометками: фон — кадр экрана под холстом
// (от глобального вызова клавиши или свежий снимок), сверху — все фигуры. Доска заменяет экран.
// show=false — свежий снимок оставляет окно скрытым (правый клик по «Копировать» уходит в трей).
async function renderCopy(show = true) {
  const scope = state.area ?? { x: 0, y: 0, w: innerWidth, h: innerHeight };
  let frame = getBackdrop();
  const own = !frame && !state.board;
  if (own) {
    const buf = await api.captureScreen(show);
    const view = new DataView(buf);
    const w = view.getUint32(0, true);
    const h = view.getUint32(4, true);
    frame = await createImageBitmap(new ImageData(new Uint8ClampedArray(buf, 8, w * h * 4), w, h));
  }
  try {
    const scale = Math.max(1, window.devicePixelRatio || 1);
    const canvas = document.createElement('canvas');
    // Округление, а не ceil: лишний пиксель за границей области оставался бы прозрачным.
    canvas.width = Math.max(1, Math.round(scope.w * scale));
    canvas.height = Math.max(1, Math.round(scope.h * scale));
    const c = canvas.getContext('2d');
    c.scale(scale, scale);
    c.translate(-scope.x, -scope.y);
    c.save();
    c.beginPath();
    c.rect(scope.x, scope.y, scope.w, scope.h);
    c.clip();
    if (state.board) {
      c.fillStyle = BOARDS[state.board];
      c.fillRect(scope.x, scope.y, scope.w, scope.h);
    } else if (frame) {
      c.drawImage(frame, 0, 0, innerWidth, innerHeight);
    }
    for (const s of state.shapes) drawShape(c, s);
    c.restore();
    return canvas;
  } finally {
    if (own && frame) frame.close();
  }
}

export async function copyImage({ quiet = false, leaveHidden = false } = {}) {
  finishEdit();
  try {
    const canvas = await renderCopy(!leaveHidden);
    // Через Rust, а не Web Clipboard API: тот зависит от фокуса и «жеста пользователя»
    // и по-разному ведёт себя в WebView разных систем.
    const { data } = canvas.getContext('2d').getImageData(0, 0, canvas.width, canvas.height);
    await api.copyImage(new Uint8Array(data.buffer), canvas.width, canvas.height);
    // Временный PNG-файл в буфере (CF_HDROP) — для «Вставить» в Проводнике и на рабочем столе:
    // Windows 11 не вставляет туда саму картинку из буфера. На других ОС команда ничего не делает.
    try {
      await api.copyPngFile(await toPngBytes(canvas), defaultFileName());
    } catch (e) {
      console.error(e);
    }
    if (!quiet) showToast(t('file.copied'), { tone: 'success' });
    return true;
  } catch (e) {
    console.error(e);
    showError(t('file.copyFailed'));
    return false;
  }
}

export async function saveScene() {
  finishEdit();
  try {
    // Тот же снимок, что и «Копировать»: фон под холстом (или доска) + пометки, обрезано
    // по области; без пометок сохраняется сам скриншот области (или всего экрана).
    const canvas = await renderCopy(true);
    const images = {};
    for (const s of state.shapes) {
      const bitmap = s.type === 'image' && !images[s.imageId] && getImage(s.imageId);
      if (bitmap) images[s.imageId] = await imageToBase64(bitmap);
    }
    const png = withTextChunk(await toPngBytes(canvas), SCENE_KEY, packScene(state.shapes, images));
    const name = await api.savePng(png, defaultFileName());
    if (name) showToast(t('file.saved', { name }), { tone: 'success' });
  } catch (e) {
    console.error(e);
    showError(t('file.failed'));
  }
}

// Картинки сцены → в хранилище; скриншот, чью картинку не удалось прочитать, выкидываем.
async function loadImages(shapes, images) {
  const ids = new Map();
  for (const s of shapes) {
    if (s.type !== 'image' || ids.has(s.imageId)) continue;
    try {
      const blob = new Blob([fromBase64(images[s.imageId])], { type: 'image/png' });
      ids.set(s.imageId, addImage(await createImageBitmap(blob)));
    } catch {
      ids.set(s.imageId, null);
    }
  }
  return shapes.filter((s) => {
    if (s.type !== 'image') return true;
    s.imageId = ids.get(s.imageId);
    return Boolean(s.imageId);
  });
}

// Открытый файл заменяет холст; прежний возвращается через Ctrl+Z.
export async function openScene() {
  finishEdit();
  clearBackdrop();
  try {
    const bytes = new Uint8Array(await api.openPng());
    if (!bytes.length) return; // диалог закрыли
    const scene = readPngScene(bytes);
    if (!scene) {
      showError(t('file.notScene'));
      return;
    }
    state.shapes = await loadImages(scene.shapes, scene.images);
    state.sel = null;
    reserveIds(Math.max(0, ...state.shapes.map((s) => s.id)));
    commit();
    render();
    showToast(t('file.opened'));
  } catch (e) {
    console.error(e);
    showError(t('file.failed'));
  }
}
