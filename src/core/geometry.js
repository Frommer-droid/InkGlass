export function distToSegment(px, py, x1, y1, x2, y2) {
  const dx = x2 - x1;
  const dy = y2 - y1;
  const len2 = dx * dx + dy * dy;
  const t = len2 === 0 ? 0 : Math.max(0, Math.min(1, ((px - x1) * dx + (py - y1) * dy) / len2));
  return Math.hypot(px - (x1 + t * dx), py - (y1 + t * dy));
}

// Точка на границе прямоугольника n в направлении (tx, ty) из его центра.
export function rectEdge(n, tx, ty) {
  const cx = n.x + n.w / 2;
  const cy = n.y + n.h / 2;
  const dx = tx - cx;
  const dy = ty - cy;
  if (dx === 0 && dy === 0) return { x: cx, y: cy };
  const k = Math.max(Math.abs(dx) / (n.w / 2), Math.abs(dy) / (n.h / 2));
  return { x: cx + dx / k, y: cy + dy / k };
}

// Горизонтальная позиция вертикальной панели шириной panelW рядом с выделенной областью rect:
// слева от неё с зазором gap, если панель помещается с отступом edge от левого края экрана;
// иначе — справа от области (у правого края экрана её прижмёт moveDock).
export function dockX(rect, panelW, gap = 8, edge = 12) {
  const left = rect.x - panelW - gap;
  return left >= edge ? left : rect.x + rect.w + gap;
}

// Геометрия стрелки: острый треугольный наконечник с вершиной в (x2, y2) и конец древка
// внутри наконечника — на расстоянии base - width/2 от вершины, чтобы круглый конец линии
// (lineCap = 'round', радиус width/2) не выступал за остриё и кончик оставался острым.
export function arrowGeometry(x1, y1, x2, y2, width, spread = 0.4) {
  const dx = x2 - x1;
  const dy = y2 - y1;
  const length = Math.hypot(dx, dy);
  const ang = Math.atan2(dy, dx);
  const headLen = 12 + width * 2.5;
  const base = headLen * Math.cos(spread);
  const tipOffset = base - width / 2;
  const ux = length ? dx / length : 1;
  const uy = length ? dy / length : 0;
  return {
    length,
    tipOffset,
    end: { x: x2 - ux * tipOffset, y: y2 - uy * tipOffset },
    head: [
      { x: x2, y: y2 },
      { x: x2 - headLen * Math.cos(ang - spread), y: y2 - headLen * Math.sin(ang - spread) },
      { x: x2 - headLen * Math.cos(ang + spread), y: y2 - headLen * Math.sin(ang + spread) },
    ],
  };
}

// Угол области (nw, ne, sw, se) тянут в точку (x, y) в пределах width×height: противоположный
// угол остаётся на месте, стороны не меньше min (но и не раздувают область меньше min).
export function resizeRect(rect, corner, x, y, width, height, min = 32) {
  const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
  const minW = Math.min(min, rect.w);
  const minH = Math.min(min, rect.h);
  let left = rect.x;
  let top = rect.y;
  let right = rect.x + rect.w;
  let bottom = rect.y + rect.h;
  if (corner === 'nw' || corner === 'sw') left = clamp(x, 0, right - minW);
  else right = clamp(x, left + minW, width);
  if (corner === 'nw' || corner === 'ne') top = clamp(y, 0, bottom - minH);
  else bottom = clamp(y, top + minH, height);
  return { x: left, y: top, w: right - left, h: bottom - top };
}
