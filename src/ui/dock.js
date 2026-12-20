// Раскладка #panels рядом с вертикальной панелью: справа от неё, а у правого края экрана — слева,
// по вертикали напротив панели, но в пределах экрана. Поповеры и настройки лежат поверх и не
// сдвигают панель. Вызывается при открытии/закрытии панели, ресайзе и перетаскивании.
import { syncPassThrough } from './mode.js';

const dock = document.querySelector('#dock');
const bar = document.querySelector('#toolbar');
const panels = document.querySelector('#panels');
const MARGIN = 12;
const GAP = 8;

const visiblePanel = () => [...panels.children].find((el) => !el.hidden) ?? null;
// Короткие поповеры встают на уровне своей кнопки (а не середины длинной полосы).
const POP_ANCHORS = { 'marker-pop': '[data-tool="marker"]', 'color-pop': '#color-btn', 'width-pop': '#width-btn', 'more-pop': '#more-btn' };

export function placePanels({ sync = true } = {}) {
  const panel = visiblePanel();
  panels.hidden = !panel;
  if (!panel) {
    dock.classList.remove('flip');
    panels.style.removeProperty('top');
    if (sync) syncPassThrough();
    return;
  }
  const br = bar.getBoundingClientRect();
  const pr = panel.getBoundingClientRect();
  // Справа, если помещается; иначе слева, если там есть место; иначе оставляем справа.
  const flip = br.right + GAP + pr.width > innerWidth - MARGIN && br.left - GAP - pr.width >= MARGIN;
  dock.classList.toggle('flip', flip);
  const button = POP_ANCHORS[panel.id] ? document.querySelector(POP_ANCHORS[panel.id]) : null;
  const anchorRect = button?.getBoundingClientRect();
  const centerY = anchorRect ? anchorRect.top + anchorRect.height / 2 : br.top + br.height / 2;
  const top = Math.min(Math.max(centerY - pr.height / 2, MARGIN), Math.max(MARGIN, innerHeight - MARGIN - pr.height));
  panels.style.top = `${top - br.top}px`;
  if (sync) syncPassThrough();
}

// Высота содержимого панели меняется (раскрылись «Клавиши», подтверждение сброса) —
// переставляем и обновляем прямоугольник для сквозного режима.
new ResizeObserver(() => placePanels()).observe(panels);
