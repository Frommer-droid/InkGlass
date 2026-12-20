// «О программе»: значок продукта, название и версия. Ни ссылок, ни сведений об авторе нет.
import { t } from '../i18n/index.js';

const $ = (s) => document.querySelector(s);

let info = null;

/** Версия зависит от языка. */
export function relabelAbout() {
  $('#version').textContent = t('about.version', { version: info.version });
}

export function initAbout(appInfo) {
  info = appInfo;
  relabelAbout();
}
