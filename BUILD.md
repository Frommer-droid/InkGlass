# Сборка InkGlass

InkGlass — приложение Tauri 2: интерфейс на ванильных ES-модулях без сборщика (`src/`), системная часть на Rust (`src-tauri/`). Отдельного `Build_Tools` нет: сборку полностью выполняют `npm`-скрипты и Tauri CLI.

## Требования

- **Node.js 22+** и npm (проект проверен на Node.js 24).
- **Rust stable** с `rustfmt` и `clippy`.
- **Windows:** MSVC Build Tools (Visual Studio Build Tools с компонентом C++), WebView2 (в Windows 10/11 уже установлен).
- **macOS:** Xcode Command Line Tools.
- **Linux (Ubuntu 22.04/Debian 12):** `libwebkit2gtk-4.1-dev`, `librsvg2-dev`, `libayatana-appindicator3-dev`, `patchelf`, `pkg-config`, `libclang-dev`, `libxcb1-dev`, `libxrandr-dev`, `libdbus-1-dev`, `libpipewire-0.3-dev`, `libwayland-dev`, `libegl-dev`, `libgbm-dev`.

## Установка зависимостей

```bash
npm ci
```

Пакетные кэши (`npm`, `cargo`) находятся вне репозитория; `node_modules/` и `src-tauri/target/` пересоздаются и в Git не входят.

## Проверки

```bash
npm run check
npm test
cd src-tauri
cargo fmt --check
cargo clippy --all-targets --locked -- -D warnings
cargo test --locked
```

`npm run check` проверяет синтаксис модулей, импорты и экспорты, единый набор ключей во всех 11 словарях и палитру One Dark (27 цветов в `src/brand/one-dark.css`, отсутствие собственных hex-цветов в `src/style.css`).

## Сборка

```bash
npm run build
```

На Windows создаётся:

- `src-tauri/target/release/InkGlass.exe` — портативный исполняемый файл;
- `src-tauri/target/release/bundle/nsis/InkGlass_<версия>_x64-setup.exe` — установщик NSIS (штатный установщик Tauri, не Inno Setup).

Для сборки только установщика Windows:

```bash
npm run build -- --bundles nsis
```

На macOS и Linux Tauri собирает соответствующие пакеты (`app`, `dmg`, `appimage`, `deb`, `rpm`) при наличии системных зависимостей. Готовые установщики в Git не коммитятся.

## Запуск из исходников

```bash
npm start
```

На Windows также можно дважды щёлкнуть `InkGlass-run.cmd` в корне репозитория: он проверит `node_modules\.bin\tauri.cmd` и `src-tauri\Cargo.toml` и запустит `npm start` (зависимости не устанавливает).

## Версия

Версия хранится в `package.json`; `src-tauri/tauri.conf.json` берёт её оттуда, а `scripts/sync-version.mjs` синхронизирует `VERSION`, `src-tauri/Cargo.toml` и `src-tauri/Cargo.lock`:

```bash
npm version X.Y.Z --no-git-tag-version
```

Скрипт `version` из `package.json` запускается автоматически. Коммит и тег `vX.Y.Z` создаются отдельно. Раздел текущей версии добавляется в `CHANGELOG.md` и `RELEASE_NOTES.md`.

## Релизный manifest

После сборки из чистого клона тега в корне сохраняется `release-manifest.json` с URL репозитория, тегом, commit SHA, командой сборки, версиями инструментов, SHA-256 артефактов и отметкой `clean-clone-build-verified`. Он не заменяет тег и не содержит секретов.
