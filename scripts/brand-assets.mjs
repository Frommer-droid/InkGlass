// Файлы ProAnima Brand, которые нужны интерфейсу: иконки, языки и общие строки.
//
//   node scripts/brand-assets.mjs [путь к proanima-brand]   (по умолчанию ../proanima-brand)
//
// Копирует как есть:
//   src/brand/pa-icons.js          иконки интерфейса — набор бренда (Lucide): icon(), mountIcons()
//   src/brand/LICENSE-Lucide.txt   лицензия Lucide (ISC, иконки из Feather — MIT)
//   src/brand/pa-lang.js           набор языков и выбор языка: pickLanguage(), NAMES, RTL
//   src/brand/l10n/<код>.js        общие строки студии (dist/l10n/proanima-common.<код>.json) модулем:
//                                  JSON-модули есть не во всех WebView, а сборщика нет
// Из иконок проекта копирует src-tauri/icons/128x128.png в src/brand/inkglass.png для «О программе».
// Иконки приложения и трея принадлежат InkGlass и из ProAnima Brand не импортируются.
//   src/brand/VERSION              версия бренда, с которой снята копия
// Тема InkGlass — One Dark в src/brand/one-dark.css (пишется руками); CSS и веб-шрифты ProAnima
// Brand больше не используются, шрифт интерфейса — системный Tahoma / Segoe UI / Aptos.
// Общие иконки, языки и строки меняются в бренде, затем этот скрипт забирает их снова;
// сгенерированные файлы в src/brand/ руками не правим. Без зависимостей.
import { copyFileSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const brand = resolve(process.argv[2] ?? join(root, '..', 'proanima-brand'));
const target = join(root, 'src', 'brand');
mkdirSync(target, { recursive: true });

const { version } = JSON.parse(readFileSync(join(brand, 'tokens', 'tokens.json'), 'utf8')).meta;
const icons = readFileSync(join(brand, 'dist', 'web', 'pa-icons.js'), 'utf8');
// dist/ собирается из токенов; несобранный бренд дал бы копию с чужим номером версии.
if (!icons.startsWith(`// ProAnima Brand ${version} `)) {
  console.error(`dist/web/pa-icons.js собран не из версии ${version}: сначала node scripts/build.mjs в бренде`);
  process.exit(1);
}
copyFileSync(join(brand, 'dist', 'web', 'pa-icons.js'), join(target, 'pa-icons.js'));
copyFileSync(join(root, 'src-tauri', 'icons', '128x128.png'), join(target, 'inkglass.png'));
copyFileSync(join(brand, 'dist', 'web', 'pa-lang.js'), join(target, 'pa-lang.js'));
mkdirSync(join(target, 'l10n'), { recursive: true });
const { codes } = JSON.parse(readFileSync(join(brand, 'dist', 'l10n', 'languages.json'), 'utf8'));
for (const code of codes) {
  const strings = readFileSync(join(brand, 'dist', 'l10n', `proanima-common.${code}.json`), 'utf8');
  const head = `// ProAnima Brand ${version}: общие строки (${code}) из dist/l10n. Не править: node scripts/brand-assets.mjs\n`;
  writeFileSync(join(target, 'l10n', `${code}.js`), `${head}export default ${JSON.stringify(JSON.parse(strings), null, 2)};\n`);
}
writeFileSync(join(target, 'LICENSE-Lucide.txt'), readFileSync(join(brand, 'vendor', 'lucide', 'LICENSE'), 'utf8').replace(/\r\n/g, '\n'));
writeFileSync(join(target, 'VERSION'), `${version}\n`);
console.log(`ProAnima Brand ${version}: иконки, языки и общие строки записаны в src/brand/ (тема One Dark — src/brand/one-dark.css)`);
