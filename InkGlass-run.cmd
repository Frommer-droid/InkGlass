@echo off
cd /d "%~dp0"
chcp 65001 >nul
if not exist "node_modules\.bin\tauri.cmd" (
  echo Не установлены зависимости. Выполните в папке проекта: npm install
  powershell -NoProfile -Command "Add-Type -AssemblyName PresentationFramework; [System.Windows.MessageBox]::Show('Не установлены зависимости. Выполните в папке проекта: npm install','InkGlass','OK','Warning')" >nul 2>&1
  exit /b 1
)
if not exist "src-tauri\Cargo.toml" (
  echo Не найден проект src-tauri.
  powershell -NoProfile -Command "Add-Type -AssemblyName PresentationFramework; [System.Windows.MessageBox]::Show('Не найден проект src-tauri.','InkGlass','OK','Warning')" >nul 2>&1
  exit /b 1
)
call npm.cmd start
exit /b %errorlevel%
