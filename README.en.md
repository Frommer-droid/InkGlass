<p align="center">
  <img src="src-tauri/icons/128x128@2x.png" width="128" height="128" alt="InkGlass icon — draw on screen app">
</p>

<h1 align="center">InkGlass</h1>

<p align="center"><b>Draw on your screen during calls</b> — brush, highlighter, arrows, Markdown text blocks, region screenshots, a laser pointer and a whiteboard.<br>A free, open-source screen annotation tool for Windows, macOS and Linux.</p>

<p align="center">
  <a href="LICENSE"><img src="https://img.shields.io/badge/license-MIT-blue" alt="License: MIT"></a>
  <img src="https://img.shields.io/badge/platforms-Windows%20%7C%20macOS%20%7C%20Linux-lightgrey" alt="Windows, macOS, Linux">
</p>

<p align="center"><b>English</b> · <a href="README.md">Русский</a></p>

InkGlass puts a transparent canvas over every window. Press one hotkey on a Zoom, Google Meet, Microsoft Teams or Discord call, share your whole screen, and draw right on top of whatever you are showing — code, a design, a spreadsheet, a website. Hold `Alt` and your mouse goes back to the apps underneath, so you can click and scroll without losing your drawing.

## Features

- **Draw on top of any app**: brush, highlighter, line, arrow, rectangle, ellipse, text and a fading laser pointer.
- **Fading ink**: press `F` and everything you draw fades away by itself after a couple of seconds — point things out without cleaning up.
- **Whiteboard**: `W` puts a white board over the screen, `K` a dark one; press again to bring the screen back.
- **Click-through**: hold `Alt` to click and scroll the windows below; double-tap `Alt` (`⌘` on macOS) to stay in click-through mode. The drawing stays, semi-transparent.
- **Text blocks with Markdown**: headings, bullet and numbered lists (they continue on `Enter`), **bold**, *italic*, `code`, ~~strikethrough~~.
- **Arrows that stick**: arrows attach to text blocks and screenshots and follow them when you move them.
- **Region screenshots**: press `S`, select part of the screen, and it lands on the canvas — move it, resize it, rotate it.
- **Paste into the chat**: `Ctrl+Shift+C` (or the Copy button) puts a screenshot of the selected area — or the whole screen — with your marks on the clipboard, ready to paste into Zoom, Teams, Slack or Telegram.
- **Save and keep editing**: `Ctrl+S` saves a PNG of the selected area (or the whole screen) with the background and your marks — no marks is fine too — that opens anywhere and still contains the editable canvas; open it later with `Ctrl+O`.
- **Keyboard first, layout independent**: `1`…`0` pick tools, `Alt+1…8` colors, `Shift+1…3` stroke width, `F1` shows a cheat sheet — and every canvas key can be changed in Settings.
- **Always ready, never in the way**: starts with your system and waits in the tray; a global hotkey (`` Alt+` ``, configurable) opens it on the monitor under your cursor.
- **Small and private**: a ~3 MB installer, no account; no telemetry, no update checks and no network requests.
- **11 languages**: Русский, English, Deutsch, Français, Español, Português (Brasil), 简体中文, 日本語, 한국어, हिन्दी, العربية. The system language by default, English when the system language is not in the set.

## Download

Get the installer for your system from the [latest release](../../releases/latest).

When moving to InkGlass, close the previous version before starting the new one. InkGlass imports the previous settings if it has no settings file of its own. Saved PNG scenes still open for editing.


| System | File | Install |
|---|---|---|
| Windows 10/11 | `InkGlass_X.Y.Z_x64-setup.exe` | Run it and click Install. No admin rights needed. |
| macOS 11+ (Intel and Apple Silicon) | `InkGlass_X.Y.Z_universal.dmg` | Open it and drag InkGlass to Applications. |
| Linux (Ubuntu 22.04+, Debian 12+, Fedora 36+) | `InkGlass_X.Y.Z_amd64.AppImage` | `chmod +x` it and run. |
| Ubuntu, Debian, Mint | `InkGlass_X.Y.Z_amd64.deb` | Double-click, or `sudo apt install ./InkGlass_*.deb`. |
| Fedora, openSUSE | `InkGlass-X.Y.Z-1.x86_64.rpm` | Double-click, or `sudo dnf install ./InkGlass-*.rpm`. |

InkGlass opens the canvas right after install — press `` Alt+` `` (the key left of `1`) any time to bring it back. It then lives in the tray (the menu bar on macOS) and starts with your system, so it is always one hotkey away. Turn off “Start with the system” in Settings if you prefer; closing the canvas only hides it — quit from the tray or Settings.

On the first launch a short tour stops at each part of the toolbar — tools, color and width, drawing and click-through, undo, fading ink and the board, screenshots and files, hiding the canvas — and explains it with your current keys. Skip it any time; take it again from Settings → *Take the tour*.

The toolbar is a narrow vertical strip at the left edge with 20 px buttons: the mode button at the top (red pencil — drawing, green click — click-through), the tools, the Copy image button, the Save PNG button (floppy disk) right below it, the drawing area button (left-click to pick an area, right-click for the whole screen), the current color and width, the Clear all trash button, and **More** (⋯) for undo and redo, fading ink and the board, screenshots, opening a file, Help, Settings and Hide. Click the color or width button to open their choices beside the strip. Drag the toolbar by the grip at its top to move it; double-click the grip to put it back at the left edge. Right-click **More** to hide the canvas to the tray and completely clear it — the area, all shapes, the board and the undo history — the same as right-clicking Copy, but without copying to the clipboard.

**First launch.** The installers are not yet signed with a paid developer certificate:
- Windows may show “Windows protected your PC” → More info → Run anyway.
- macOS may say the developer cannot be verified → right-click InkGlass in Finder → Open → Open. For screenshots, macOS asks once for Screen Recording permission.

## Shortcuts

| Action | Keys |
|---|---|
| Show the canvas / drawing ⇄ click-through | `` Alt+` `` (global, configurable) |
| Drawing ⇄ click-through, show / hide the canvas | optional global hotkeys — set them in Settings → **Keyboard shortcuts** |
| Select area (Lightshot-style) | global key — `Print Screen` by default; assign any physical key in Settings → **Keyboard shortcuts**, including without a modifier (`F10`, a letter, a symbol) |
| Mouse to the windows below while held | hold `Alt` (`⌥` on macOS; Windows and macOS; the key is chosen in Settings) |
| Click-through on / off | double-tap `Alt` on Windows, `⌘` on macOS (the key is chosen in Settings); `Esc`, the mode button or the global hotkey |
| Drawing area | `A` or the corners button on the toolbar → the screen dims as with `Print Screen`; drag a rectangle (`Esc` cancels, right-click selects the whole screen) |
| Whole screen (clear the area) | `Shift+A` or right-click the drawing-area button |
| Tools | `2` brush, `M` highlighter, `3` line, `4` arrow, `5` rectangle, `6` ellipse, `7` text block, `8` text, `9` laser, `0` eraser |
| Region screenshot | `S` |
| Fading ink on / off | `F` |
| White / dark board on / off | `W` / `K` (or `Esc`) |
| Step back | `Esc`: deselect, then remove the board, then click-through |
| Color / stroke width | `Alt+1…8` / `Shift+1…3` |
| Undo / redo | `Ctrl+Z` / `Ctrl+Y` |
| Copy area screenshot with marks | `Ctrl+Shift+C` or the Copy button on the toolbar (includes the screen background); right-click it to copy, reset the area and hide to the tray |
| Save / open (PNG with the editable canvas inside) | `Ctrl+S` / `Ctrl+O` |
| Delete selected / clear all | `Delete` / `Shift+Delete` (`Ctrl+Z` brings it back) |
| Quit completely | right-click the trash button (Clear all) — like Exit in the tray or Settings |
| Edit a text block | double-click it with any tool |
| Cheat sheet | `F1` |
| Settings | `Ctrl+,` (`⌘,` on macOS) or ⚙ on the toolbar |

These are the defaults; every one of them can be changed in Settings (⚙) → **Keyboard shortcuts**, and InkGlass remembers your choice:

- **Global hotkeys** work in any app: *Show the canvas / switch mode* (`` Alt+` ``), *Select area* — `Print Screen` by default (if the system holds it, the field is dashed — assign another key), and two optional ones without a key by default — *Drawing ⇄ click-through* and *Show / hide the canvas*. Any physical key can be global, with or without a modifier (`Print Screen`, `F10`, a letter, a symbol); at most three keys. If another program already holds a combination, InkGlass keeps it, marks the field with a dashed border and keeps working.
- **Hold and double tap**: the key you hold to use the windows below, and the key you double-tap to switch click-through — `Alt`, `Ctrl`, `Shift`, `⌘` (macOS) or off. On macOS the double tap is `⌘` by default, because double `⌥` already opens other apps (Claude's quick entry, for one).
- **Canvas keys**: click a key and press the new one (`Esc` cancels). A key already in use moves to the new action, and InkGlass tells you where it was taken from; a combination used by a global hotkey cannot be given to a canvas key. ↺ brings one key back, ✕ removes an optional global hotkey, *Reset all keys* brings everything back. *Reset settings* under Advanced asks first, then brings every setting back to its default, except the finished tour, and clears the canvas.

Keys follow the physical key, so they work on any keyboard layout; on macOS, `Ctrl` in the table means `⌘`.

In the Settings window the sections scroll while a compact About footer with the close cross stays pinned at the bottom; the cross sits on the same line as the About heading, on the right. `Esc` or the ⚙ button on the toolbar also close the panel.

Viewers see your drawing when you share the **entire screen**, not a single window.

**Drawing area.** Pick a rectangle with `A` or the corners button: inside it the canvas draws, while clicks and scrolling outside it go straight to the windows below, without switching to click-through. The red frame follows the area. Drag the area by any of its four borders — the cursor turns into a hand, and the drawing inside moves with it. Hover any of its four corners and the cursor turns into a diagonal arrow: drag a corner to resize the area, with the opposite corner staying in place and the drawing itself not moving. `Shift+A` or right-clicking the drawing-area button returns to the whole screen. Copy and save are cropped to the area; picking a screenshot region still works anywhere on the screen.

**On launch** InkGlass shows only the toolbar and does not intercept the mouse — clicks work in other windows as usual and there is no red frame. You choose: **Drawing area** (`A`) or **Draw on the whole screen** (`Shift+A`); the mode button or picking a tool also turns drawing on (whole screen if no area is set).

**Direct move.** Hover any drawn element — a stroke, line, arrow, shape, text, block or screenshot — and the cursor becomes a hand; hold the left button and drag it. It works under any drawing tool; a click without dragging keeps the tool's action (a brush dot, editing text or a block). The eraser and laser do not drag elements.

**Quit completely.** Right-click the trash button (Clear all) to close InkGlass for good, the same as Exit in the tray or Settings. A normal click still clears the canvas, and `Ctrl+Z` brings it back.

**Highlighter opacity.** Hover the Highlighter button on the toolbar: a panel appears to the right with three levels — Translucent (the usual see-through stroke), 50% and Opaque. Opaque paints solid, so it can cover a secret key on a screenshot. The choice is remembered between starts; strokes already drawn keep their own opacity.

**Select area hotkey (Lightshot-style).** Press `Print Screen` (the default global key; assign any physical key in Settings → **Keyboard shortcuts** — `F10`, a letter, a symbol, with or without modifiers) in any app: InkGlass shows up if hidden, dims the screen and shows a hint next to the cursor, "Drag to select a region · Esc to cancel". Hold the left button and drag: the revealed area becomes the canvas — the frame and drawing stay inside it, while clicks outside go to the windows below. No screenshot is taken at this point: simply draw your marks on top of the live screen. Right-click instead to make the whole screen the canvas. `Esc` cancels and returns to the previous mode. The toolbar appears to the left of the area with a small gap, centred on its height; if the area starts at the left edge of the screen and there is no room on the left, the toolbar moves to the right of the area instead of covering it. For the whole screen it returns to the left edge, centred. The corners button on the toolbar and the `A` key start the same dimmed selection, and after picking an area the toolbar is placed on the same side of it.

**Copy.** Press `Ctrl+Shift+C` or the Copy button on the toolbar: the clipboard gets a screenshot of the selected area (or the whole screen) — the screen under the canvas at the time of selection (or a fresh capture) plus all your marks, at screen resolution. Paste it into any app, or into File Explorer or onto the Desktop to save it as a PNG file. No marks is fine too: you still get the area screenshot. Right-click the Copy button to copy the image, completely clear the canvas (the drawing area, all shapes, the board and the undo history) and hide InkGlass to the tray — the next Select area starts with a clean canvas. Right-clicking the More (⋯) button does the same without copying to the clipboard. The Save PNG button with the floppy disk sits right below Copy on the toolbar and saves the same area screenshot — the screen background (or the board) with your marks, or without marks — to a PNG file through the save dialog. (`S` and the camera button are separate: they place a region screenshot on the canvas as a picture.)

**Launch and tray show only the toolbar.** The canvas is not activated automatically on launch or when you click the tray icon: the toolbar appears on the left (or where it was last time) and clicks go to the windows below. Turn drawing on yourself with the area button (left-click to pick an area, right-click for the whole screen), the Select area hotkey (the selected area becomes the canvas), `A` / `Shift+A`, the mode button or a tool.

**Text size with the wheel.** While editing a text or a block, scroll the wheel up to make the text larger or down to make it smaller. The input field grows with it, and the text stays at that size after `Enter`.

## Why InkGlass

If you are looking for an **Epic Pen, ZoomIt, gInk, ppInk or Presentify alternative** for Windows, macOS and Linux, InkGlass is built for live calls and screen sharing: you can explain with arrows and text blocks, grab a piece of the screen as a screenshot and point at it, and keep working in the apps underneath without closing the overlay.

## FAQ

**Can other people on the call see what I draw?** Yes, when you share your entire screen. If you share a single window, the overlay is not part of it.

**Does it work with Zoom, Google Meet, Teams, Discord, Slack huddles?** Yes — InkGlass draws over the screen itself, so it works with any app that shares your screen.

**Does it collect data?** No. InkGlass has no account, no telemetry, no update checks and makes no network requests; your drawings and settings stay on your computer.

**How do I keep a drawing?** `Ctrl+S` saves a regular PNG — it opens in any image viewer — with the canvas embedded, so `Ctrl+O` brings it back fully editable. Or `Ctrl+Shift+C` and paste it straight into the chat.

**Is everything the same on Linux?** Almost: holding `Alt` and the double tap are Windows and macOS only for now. On Linux, switch click-through with `Esc`, the mode button or the global hotkey.

## Build from source

You need Node.js and Rust.

```bash
npm ci
npm start          # run in development
npm run build      # installer for the current system
npm run check      # interface checks
npm test           # core logic tests
```

On Windows you can also double-click `InkGlass-run.cmd` in the repository root: it checks the installed dependencies and runs `npm start`. It does not install dependencies itself — run `npm ci` first.

Releases: add a `## [X.Y.Z]` section to [CHANGELOG.md](CHANGELOG.md) and a matching entry to [RELEASE_NOTES.md](RELEASE_NOTES.md), run `npm version X.Y.Z --no-git-tag-version`, build with `npm run build` (see [BUILD.md](BUILD.md)) and attach the installer to the GitHub Release.

Tauri 2 (Rust) for the system side, plain JavaScript modules for the canvas, no bundler. Build and recovery notes: [BUILD.md](BUILD.md), [RECOVERY.md](RECOVERY.md).

## License

[MIT License](LICENSE). Free to use, modify and distribute, including commercially, keeping the [NOTICE](NOTICE).
