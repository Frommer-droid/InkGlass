// Короткое сообщение внизу экрана. Точка-ядро слева несёт тон: подсказка — акцент,
// итог — success, занятое — warning, ошибка — critical; смысл всегда в тексте.
const box = document.querySelector('#toast');
const SHOW_MS = 3000;
const LEAVE_MS = 120; // уход по бренду: только прозрачность, короче появления
let timer = 0;

export function showToast(text, { sticky = false, tone = 'info', duration = SHOW_MS } = {}) {
  box.textContent = text;
  box.dataset.tone = tone;
  box.classList.remove('leaving');
  box.hidden = false;
  clearTimeout(timer);
  if (!sticky) timer = setTimeout(hideToast, duration);
}

// Ошибку нужно успеть прочитать — она держится вдвое дольше обычной подсказки.
export const showError = (text) => showToast(text, { tone: 'error', duration: SHOW_MS * 2 });

export function hideToast() {
  clearTimeout(timer);
  if (box.hidden) return;
  box.classList.add('leaving');
  timer = setTimeout(() => { box.hidden = true; }, LEAVE_MS);
}
