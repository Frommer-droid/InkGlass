// Тесты чистой логики (src/core): без DOM, Tauri и зависимостей — `npm test`.
import { test } from 'node:test';
import assert from 'node:assert/strict';

import { state } from '../src/core/state.js';
import { parseLines, parseInline } from '../src/core/markdown.js';
import { rectEdge, distToSegment, resizeRect, dockX, arrowGeometry } from '../src/core/geometry.js';
import { commit, undo, redo, resetHistory, version, referencedImageIds } from '../src/core/history.js';
import { addImage, getImage, imageCount, pruneImages } from '../src/core/images.js';
import { packScene, readPngScene, SCENE_KEY } from '../src/core/scene.js';
import {
  setTextMeasurer, createShape, createImageShape, hit, bounds, resolveLine, removeShape,
  attachAt, toLocal, toWorld, handles, textSize, wheelTextSize,
} from '../src/core/shapes.js';

// Ширина текста — 10 px на символ: детерминированно, без canvas.
setTextMeasurer((_font, text) => text.length * 10);

const close = (a, b, eps = 1e-6) => assert.ok(Math.abs(a - b) < eps, `${a} ≈ ${b}`);
const reset = () => { state.shapes = []; state.sel = null; };

test('панель: слева от области, а у левого края — справа от неё', () => {
  // Область в центре/справа: слева от неё 160 px — панель 32 px с зазором 8 px и отступом 12 px помещается.
  assert.equal(dockX({ x: 200, y: 100, w: 300, h: 200 }, 32), 160);
  // Область от самого левого края: слева места нет — панель встаёт справа от области, а не внутри неё.
  assert.equal(dockX({ x: 0, y: 0, w: 300, h: 200 }, 32), 308);
  // Слева меньше 12 px до края экрана — тоже справа.
  assert.equal(dockX({ x: 51.9, y: 0, w: 100, h: 100 }, 32), 159.9);
  // Ровно 12 px от левого края — ещё слева.
  assert.equal(dockX({ x: 52, y: 0, w: 100, h: 100 }, 32), 12);
  // Дробные координаты области (масштаб экрана) и зазор/отступ по умолчанию.
  close(dockX({ x: 436.364, y: 249.351, w: 311.688, h: 249.351 }, 32), 396.364);
  close(dockX({ x: 0, y: 0, w: 311.688, h: 249.351 }, 32), 319.688);
});

test('стрелка: остриё острое, древко заканчивается внутри наконечника', () => {
  const width = 6;
  const g = arrowGeometry(0, 0, 100, 0, width);
  const headLen = 12 + width * 2.5;
  const base = headLen * Math.cos(0.4);
  assert.deepEqual(g.head[0], { x: 100, y: 0 });
  close(g.head[1].x, 100 - base);
  close(g.head[1].y, headLen * Math.sin(0.4));
  close(g.head[2].x, 100 - base);
  close(g.head[2].y, -headLen * Math.sin(0.4));
  // Конец древка глубже основания наконечника; его круглый конец радиуса width/2 не достаёт до острия.
  close(g.end.y, 0);
  close(g.end.x, 100 - base + width / 2);
  assert.ok(g.end.x > g.head[1].x, 'древко заходит внутрь наконечника');
  assert.ok(g.end.x + width / 2 < 100, 'круглый конец линии не выступает за остриё');
  // Короткая стрелка целиком помещается в наконечнике — древко не выворачивается назад.
  assert.ok(arrowGeometry(0, 0, 5, 0, width).length < g.tipOffset);
  // Наклонная стрелка: конец древка лежит на её оси на расстоянии tipOffset от вершины.
  const d = arrowGeometry(0, 0, 60, 80, 4);
  close(Math.hypot(d.end.x - 60, d.end.y - 80), d.tipOffset);
  close(d.end.x, 60 * (1 - d.tipOffset / 100));
  close(d.end.y, 80 * (1 - d.tipOffset / 100));
});

test('markdown: заголовки, списки и стили', () => {
  const [h1, h2, li, ol, plain] = parseLines('# Заголовок\n## План **срочно**\n- пункт `код`\n3) третий\nобычный *курсив*');
  assert.equal(h1.scale, 1.6);
  assert.equal(h1.bold, true);
  assert.deepEqual(h2.runs, [{ text: 'План ' }, { text: 'срочно', bold: true }]);
  assert.equal(li.prefix, '• ');
  assert.deepEqual(li.runs[1], { text: 'код', code: true });
  assert.equal(ol.prefix, '3. ');
  assert.deepEqual(plain.runs[1], { text: 'курсив', italic: true });
});

test('markdown: арифметика и одиночные звёздочки — не курсив', () => {
  assert.deepEqual(parseInline('2 * 3 * 4 = 24'), [{ text: '2 * 3 * 4 = 24' }]);
  assert.deepEqual(parseInline('цена 5*'), [{ text: 'цена 5*' }]);
  assert.deepEqual(parseInline('~~старое~~ новое'), [{ text: 'старое', strike: true }, { text: ' новое' }]);
});

test('markdown: пустые строки сохраняют высоту текста', () => {
  const s = { size: 20, text: 'a\n\nb' };
  assert.equal(parseLines(s.text).length, 3);
  close(textSize(s).h, 3 * 20 * 1.25);
});

test('текст: колесо меняет размер шагами и держит границы', () => {
  assert.equal(wheelTextSize(24, -100), 26);
  assert.equal(wheelTextSize(24, 100), 22);
  assert.equal(wheelTextSize(24, 0), 24);
  assert.equal(wheelTextSize(6, -100), 7);
  assert.equal(wheelTextSize(6, 100), 6);
  assert.equal(wheelTextSize(400, -100), 400);
  assert.equal(wheelTextSize(10, 100), 9);
});

test('геометрия: расстояние до отрезка и точка на границе', () => {
  close(distToSegment(5, 5, 0, 0, 10, 0), 5);
  close(distToSegment(-3, 4, 0, 0, 10, 0), 5);
  const edge = rectEdge({ x: 0, y: 0, w: 100, h: 50 }, 300, 25);
  close(edge.x, 100);
  close(edge.y, 25);
});

test('область: уголок меняет размер от противоположного угла', () => {
  const r = { x: 100, y: 100, w: 200, h: 100 };
  assert.deepEqual(resizeRect(r, 'se', 400, 300, 1920, 1080), { x: 100, y: 100, w: 300, h: 200 });
  assert.deepEqual(resizeRect(r, 'nw', 50, 60, 1920, 1080), { x: 50, y: 60, w: 250, h: 140 });
  assert.deepEqual(resizeRect(r, 'ne', 350, 50, 1920, 1080), { x: 100, y: 50, w: 250, h: 150 });
  assert.deepEqual(resizeRect(r, 'sw', 40, 250, 1920, 1080), { x: 40, y: 100, w: 260, h: 150 });
  // экран и минимальный размер
  assert.deepEqual(resizeRect(r, 'se', 5000, 5000, 1920, 1080), { x: 100, y: 100, w: 1820, h: 980 });
  assert.deepEqual(resizeRect(r, 'se', -100, -100, 1920, 1080), { x: 100, y: 100, w: 32, h: 32 });
  assert.deepEqual(resizeRect(r, 'nw', 5000, 5000, 1920, 1080), { x: 268, y: 168, w: 32, h: 32 });
  // область меньше минимума не раздувается
  const tiny = { x: 10, y: 10, w: 8, h: 8 };
  assert.deepEqual(resizeRect(tiny, 'nw', 100, 100, 1920, 1080), { x: 10, y: 10, w: 8, h: 8 });
  assert.deepEqual(resizeRect(tiny, 'se', 100, 100, 1920, 1080), { x: 10, y: 10, w: 90, h: 90 });
});

test('история: отмена, повтор и версия', () => {
  reset();
  commit();
  const v0 = version();
  state.shapes.push(createShape('rect', 0, 0));
  commit();
  assert.equal(version(), v0 + 1);
  commit(); // без изменений — версия не растёт
  assert.equal(version(), v0 + 1);
  assert.equal(undo(), true);
  assert.equal(state.shapes.length, 0);
  assert.equal(redo(), true);
  assert.equal(state.shapes.length, 1);
  assert.equal(redo(), false);
});

test('история: полный сброс очищает отмену и повтор', () => {
  reset();
  commit();
  state.shapes.push(createShape('rect', 0, 0));
  commit();
  const v = version();
  resetHistory();
  assert.equal(version(), v + 1);
  assert.equal(undo(), false);
  assert.equal(redo(), false);
  state.shapes = [];
  commit();
  assert.equal(undo(), false, 'пустой холст после сброса — не шаг отмены');
});

test('поворот: перевод точки туда и обратно', () => {
  const s = { x: 0, y: 0, w: 100, h: 50, rotation: Math.PI / 2 };
  const w = toWorld(s, 100, 50);
  const back = toLocal(s, w.x, w.y);
  close(back.x, 100);
  close(back.y, 50);
});

test('скриншот: попадание и рамка учитывают поворот', () => {
  reset();
  const img = createImageShape('img-test', 0, 0, 100, 20);
  img.rotation = Math.PI / 2; // вертикальная полоса 20×100 с центром (50, 10)
  assert.equal(hit(img, 50, 50), true);
  assert.equal(hit(img, 90, 10), false);
  const b = bounds(img);
  close(b.w, 20);
  close(b.h, 100);
  assert.ok(handles(img).rotate, 'у скриншота есть ручка поворота');
  assert.equal(handles(createShape('rect', 0, 0)).rotate, null, 'у прямоугольника — нет');
});

test('стрелка цепляется к блоку и отцепляется при его удалении', () => {
  reset();
  const node = createShape('node', 0, 0);
  Object.assign(node, { w: 100, h: 50 });
  state.shapes.push(node);
  assert.equal(attachAt(50, 25), node);
  const arrow = createShape('arrow', 0, 0);
  Object.assign(arrow, { x2: 300, y2: 25, from: node.id });
  state.shapes.push(arrow);
  const line = resolveLine(arrow);
  close(line.x1, 100); // начало — на правой границе блока, а не в центре
  close(line.y1, 25);
  removeShape(node);
  assert.equal(arrow.from, null);
  close(arrow.x1, 100); // конец остаётся там, где был
});

test('картинки: освобождаются только те, на которые никто не ссылается', () => {
  reset();
  const closed = [];
  const bitmap = (name) => ({ close: () => closed.push(name) });
  const kept = addImage(bitmap('kept'));
  const dropped = addImage(bitmap('dropped'));
  state.shapes.push(createImageShape(kept, 0, 0, 10, 10));
  commit();
  const live = referencedImageIds();
  assert.equal(live.has(kept), true);
  assert.equal(live.has(dropped), false);
  pruneImages(live);
  assert.ok(getImage(kept));
  assert.equal(getImage(dropped), undefined);
  assert.deepEqual(closed, ['dropped']);
  assert.equal(imageCount(), 1);
});

test('png: чанк со сценой вставляется и читается, кириллица цела', async () => {
  const { withTextChunk, readTextChunk } = await import('../src/core/png.js');
  // Минимальный PNG 1×1 (прозрачный пиксель).
  const png = Uint8Array.from(atob('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNkYPhfDwAChwGA60e6kgAAAABJRU5ErkJggg=='), (c) => c.charCodeAt(0));
  const text = JSON.stringify({ hello: 'Привет, 世界' });
  const out = withTextChunk(png, SCENE_KEY, text);
  assert.equal(readTextChunk(out, SCENE_KEY), text);
  assert.equal(readTextChunk(out, 'other'), null);
  assert.equal(readTextChunk(png, SCENE_KEY), null);
  // Картинка остаётся корректным PNG: начинается с сигнатуры и заканчивается IEND.
  assert.deepEqual([...out.subarray(0, 8)], [...png.subarray(0, 8)]);
  assert.equal(String.fromCharCode(...out.subarray(out.length - 8, out.length - 4)), 'IEND');
  const shape = { id: 1, type: 'rect', color: '#ffffff', width: 2, x: 1, y: 1, w: 4, h: 5 };
  const previous = withTextChunk(png, 'sketchover', JSON.stringify({ app: 'sketchover', shapes: [shape] }));
  const current = withTextChunk(png, SCENE_KEY, packScene([shape], {}));
  assert.equal(JSON.parse(packScene([shape], {})).app, 'inkglass');
  assert.deepEqual(readPngScene(previous), { shapes: [shape], images: {} });
  assert.deepEqual(readPngScene(current), readPngScene(previous));
  assert.equal(readPngScene(png), null);
  assert.throws(() => withTextChunk(new Uint8Array([1, 2, 3]), 'k', 't'));
});

test('сцена: упаковка и проверка недоверенного файла', async () => {
  const { packScene, unpackScene } = await import('../src/core/scene.js');
  const node = { id: 1, type: 'node', color: '#ff3b30', width: 3, x: 0, y: 0, w: 100, h: 50, size: 18, text: '**Да**' };
  const arrow = { id: 2, type: 'arrow', color: '#ffffff', width: 3, x1: 0, y1: 0, x2: 50, y2: 50, from: 1, to: 99 };
  const image = { id: 3, type: 'image', color: '#ffffff', width: 3, x: 0, y: 0, w: 10, h: 10, rotation: 0, imageId: 'img1' };
  const orphan = { ...image, id: 4, imageId: 'missing' };
  const bad = [{ id: 5, type: 'script', color: '#000000', width: 1 }, { id: 6, type: 'rect', color: 'red', width: 1, x: 0, y: 0, w: 1, h: 1 }, { id: 7, type: 'rect', color: '#000000', width: 1, x: 'x', y: 0, w: 1, h: 1 }];
  const scene = unpackScene(packScene([node, arrow, image, orphan, ...bad], { img1: 'AAAA' }));
  assert.deepEqual(scene.shapes.map((s) => s.id), [1, 2, 3]);
  assert.equal(scene.shapes[1].from, 1);
  assert.equal(scene.shapes[1].to, null, 'ссылка на несуществующую фигуру снята');
  assert.equal(unpackScene('{"app":"other","shapes":[]}'), null);
  assert.equal(unpackScene('не JSON'), null);
  // Сцена без пометок (скриншот области, сохранённый PNG) тоже валидна.
  assert.deepEqual(unpackScene(packScene([], {})), { shapes: [], images: {} });
});

test('история: объём ограничен, но последний шаг отмены всегда есть', () => {
  reset();
  commit();
  // Две огромные «кисти» по ~30 млн символов: вместе больше лимита 50 млн.
  const big = (n) => ({ ...createShape('rect', 0, 0), id: 1000 + n, text: 'x'.repeat(30_000_000) });
  state.shapes = [big(1)];
  commit();
  state.shapes = [big(2)];
  commit();
  state.shapes = [];
  commit();
  assert.equal(undo(), true);
  assert.equal(state.shapes[0].id, 1002, 'последнее состояние восстанавливается');
  assert.equal(undo(), false, 'старое тяжёлое состояние вытеснено лимитом объёма');
});
