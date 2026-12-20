// Поповеры панели (цвет, толщина, «Ещё»): открыт только один; закрываются кликом вне,
// выбором действия и Esc. Панели лежат в #panels рядом с полосой инструментов;
// syncPassThrough объединяет их прямоугольник с панелью, поэтому в сквозном режиме клики
// по открытому поповеру остаются у холста.
import { placePanels } from './dock.js';

const pops = new Map(); // id поповера -> { trigger, pop }
let open = null;

export function registerPop(trigger, pop) {
  pops.set(pop.id, { trigger, pop });
  trigger.setAttribute('aria-controls', pop.id);
  trigger.setAttribute('aria-expanded', 'false');
  pop.hidden = true;
}

export const isPopOpen = (name) => open === name;

export function closePops() {
  if (!open) return;
  const entry = pops.get(open);
  entry.pop.hidden = true;
  entry.trigger.setAttribute('aria-expanded', 'false');
  open = null;
  placePanels();
}

export function openPop(name) {
  const entry = pops.get(name);
  if (!entry) return;
  closePops();
  entry.pop.hidden = false;
  entry.trigger.setAttribute('aria-expanded', 'true');
  open = name;
  placePanels();
}

export function initPopovers() {
  // Клик вне поповера и его триггеров закрывает меню; клик по триггеру обработает toolbar.js.
  document.addEventListener('pointerdown', (e) => {
    if (!open || !(e.target instanceof Element)) return;
    const inside = e.target.closest('.pop');
    if (inside?.id === open) return;
    const trigger = e.target.closest('[aria-controls]');
    if ([...pops.values()].some((entry) => entry.trigger === trigger)) return;
    closePops();
  });
  // Выбор варианта или действие закрывает поповер; открытые кнопкой настройки или памятка остаются.
  document.querySelectorAll('.pop').forEach((pop) => {
    pop.addEventListener('click', (e) => {
      if (e.target instanceof Element && e.target.closest('button')) closePops();
    });
  });
  // Esc сначала закрывает поповер, а не делает шаг назад по холсту (keyboard.js слушает всплытие).
  // Пока идёт тур, Esc принадлежит ему: closeTour сам закроет открытый поповер.
  addEventListener('keydown', (e) => {
    if (e.key !== 'Escape' || !open || document.getElementById('tour')) return;
    e.preventDefault();
    e.stopImmediatePropagation();
    closePops();
  }, true);
}

/** Переключение с панели: перед открытием поповера настройки сворачиваются. */
export function toggleFromBar(name, closeSettings) {
  if (open === name) {
    closePops();
    return;
  }
  if (closeSettings) closeSettings();
  openPop(name);
}
