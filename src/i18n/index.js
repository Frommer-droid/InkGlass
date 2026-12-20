// Языки и коды — из `brand/pa-lang.js`: порядок меню, названия на самих себе, выбор
// «настройка, иначе язык системы, иначе английский». Общие строки (`brand/l10n/`) берутся как
// есть; в словарях продукта только его собственные ключи.
import { LANGUAGES, NAMES, RTL, pickLanguage } from '../brand/pa-lang.js';
import ru from './ru.js';
import en from './en.js';
import de from './de.js';
import fr from './fr.js';
import es from './es.js';
import ptBR from './pt-BR.js';
import zhHans from './zh-Hans.js';
import ja from './ja.js';
import ko from './ko.js';
import hi from './hi.js';
import ar from './ar.js';
import commonRu from '../brand/l10n/ru.js';
import commonEn from '../brand/l10n/en.js';
import commonDe from '../brand/l10n/de.js';
import commonFr from '../brand/l10n/fr.js';
import commonEs from '../brand/l10n/es.js';
import commonPtBR from '../brand/l10n/pt-BR.js';
import commonZhHans from '../brand/l10n/zh-Hans.js';
import commonJa from '../brand/l10n/ja.js';
import commonKo from '../brand/l10n/ko.js';
import commonHi from '../brand/l10n/hi.js';
import commonAr from '../brand/l10n/ar.js';

const DICTS = {
  ru: [ru, commonRu],
  en: [en, commonEn],
  de: [de, commonDe],
  fr: [fr, commonFr],
  es: [es, commonEs],
  'pt-BR': [ptBR, commonPtBR],
  'zh-Hans': [zhHans, commonZhHans],
  ja: [ja, commonJa],
  ko: [ko, commonKo],
  hi: [hi, commonHi],
  ar: [ar, commonAr],
};

/** Меню языков: порядок бренда, каждый язык назван на самом себе. */
export const LANGS = LANGUAGES.map((code) => ({ code, name: NAMES[code] }));

let current = 'en';

export const lang = () => current;
export const isRtl = () => RTL.includes(current);

/** Настройка `language`: `system` или код из набора. */
export function setLang(saved) {
  current = pickLanguage({ saved });
  document.documentElement.lang = current;
}

// Нет перевода — английский, нет и его — сам ключ (видно в интерфейсе, легко заметить).
export function t(key, params = {}) {
  const [own, common] = DICTS[current];
  const text = own[key] ?? common[key] ?? en[key] ?? commonEn[key] ?? key;
  return text.replace(/\{(\w+)\}/g, (_, name) => String(params[name] ?? ''));
}

// Статичные подписи в разметке: data-i18n — текст, data-i18n-label — имя кнопки или группы
// для экранного диктора (визуальных всплывающих подсказок нет).
export function translatePage(root = document) {
  root.querySelectorAll('[data-i18n]').forEach((el) => { el.textContent = t(el.dataset.i18n); });
  root.querySelectorAll('[data-i18n-label]').forEach((el) => { el.setAttribute('aria-label', t(el.dataset.i18nLabel)); });
}
