# Changelog

All notable changes to InkGlass. The release workflow takes the notes for each version from this file.

## [0.7.0] - 2026-12-20

- **InkGlass.** The app has a new name and an open window with a stroke as its icon.
  The tray keeps the same black tile, white window and turquoise stroke on every system theme.
  Existing settings and saved PNG scenes carry over to InkGlass.

### Added

- **Windows launcher for source runs.** `InkGlass-run.cmd` in the repository root checks the installed dependencies and runs `npm start`; double-click it to build and open InkGlass from the sources.
- **Drawing area.** Pick a rectangular area of the screen (`A` or the corners button on the toolbar): the canvas draws only inside it, and clicks and scrolling outside go straight to the windows below without switching to click-through. The red frame follows the area; drag the area by any of its four borders (the cursor turns into a hand) and the drawing inside moves with it. `Shift+A` or right-clicking the drawing-area button returns to the whole screen. Copy and save are cropped to the area, and picking a screenshot region still works anywhere.
- **Clear all on the toolbar.** The trash button moved out of More onto the main strip; More now holds undo and redo, fading ink and the board, screenshots, files, Help, Settings and Hide.
- **Right-click More to hide the canvas** to the tray, like the cross inside it.
- **Passive launch.** InkGlass starts in click-through with only the toolbar visible: no red frame, clicks go to the windows below. Choose Whole screen or Drawing area (or press a tool/mode button) to start drawing; if a drawing mode was active when the canvas was hidden, showing it again restores that mode. Cancelling the area picker with `Esc` returns to the previous mode (passive at launch).
- **Direct move without the Select tool.** Hover any drawn element — a stroke, line, arrow, rectangle, ellipse, text, text block or screenshot — and the cursor turns into a hand; hold the left button and drag to move it. Works under any drawing tool; a click without movement keeps the tool's normal action (a brush dot, editing a text or block). The eraser and laser do not grab elements; Select still handles resize and rotate.
- **Text size with the mouse wheel.** While typing in a text or a block, scroll the wheel up to enlarge the text or down to shrink it (about 10% per notch, from 6 to 400 px). The input field adjusts its width and height, and the new size is kept when you finish editing, including in undo.
- **Right-click the trash button to quit InkGlass completely**, the same as Exit in the tray or Settings. A normal click still clears the canvas.
- **Resize the drawing area by its corners.** Hover any of the four corners of a selected area and the cursor becomes a diagonal resize arrow; drag the corner to enlarge or shrink the area. The opposite corner stays in place, the area stays within the screen and at least 32 px, and the drawing itself does not move while resizing.
- **Highlighter opacity levels.** Hover the Highlighter button on the toolbar and a panel opens to the right with three choices: Translucent (the previous look), 50% and Opaque. The opaque highlighter paints solid, so it can hide a secret key on a screenshot. The choice is stored between runs; strokes already drawn keep their own opacity (older files without the field get the translucent look).
- **Select area hotkey (Lightshot-style).** A global action, *Select area*, is assigned to `Print Screen` by default and can be reassigned in Settings → **Keyboard shortcuts** to any physical key — with or without modifiers (`F10`, a letter, a symbol; at most three keys). Pressing it in any app — even with InkGlass in the tray — shows the window, dims the screen and puts a hint next to the cursor: drag with the left button to select an area, or right-click to make the whole screen the canvas. No screenshot is taken at selection time: the selected rectangle simply becomes the drawing area (frame and clicks inside it only), so you add arrows, text and marks on top of the live screen. The toolbar moves to the left of the area with a small gap, centred on its height; for the whole screen it stays at the left edge, centred. `Esc` cancels and returns to the previous mode.
- **Copy takes the area screenshot with your marks.** The Copy button (or `Ctrl+Shift+C`) now puts a screenshot of the selected area — or the whole screen when no area is set — on the clipboard: the screen under the canvas (the frame captured at selection, or a fresh capture) with all marks on top, at screen resolution. It works with no marks too. `S` and the camera button remain a separate action that places a region screenshot on the canvas as a picture.
- **Launch and tray show only the toolbar.** On launch and when showing from the tray, InkGlass no longer activates the full-screen canvas: only the toolbar appears (on the left or where it was last time) and clicks go to the windows below. Drawing is turned on by hand — with the area button, the Select area hotkey, `A` / `Shift+A`, the mode button or a tool.
- **Right-click Copy to copy, clear the canvas and hide.** Right-clicking the Copy button on the toolbar copies the image to the clipboard, completely clears the canvas — the drawing area, every shape, the board and the undo history — and hides InkGlass to the tray, so the next Select area starts with a clean canvas. A normal left click still copies the area screenshot to the clipboard and stays on screen.

### Fixed

- **Cheat sheet close cross works with a drawing area selected.** When a drawing area was chosen and the cheat sheet stood outside it, clicks over the close cross fell through the overlay to the windows below, so the cross did not close the panel even though it was visible. The cross now stays clickable in drawing mode just like the toolbar: the interface passes its rectangle to the native overlay hit-test along with the toolbar and the area. The rest of the cheat sheet still lets clicks through outside the area, and in click-through mode or while the hold key is pressed the cheat sheet is hidden and does not catch the mouse.
- **Copy image no longer fails when the clipboard is briefly busy.** Copying a large area could show “Could not copy to the clipboard” even though the screenshot was already on the clipboard: right after the image was written, another process (clipboard history, a previewer) could briefly hold the clipboard, so adding the extra `CF_DIB` format failed and aborted the whole copy. Writing the image now retries for a short time, adding the extra formats retries opening the clipboard and never turns a successful image copy into an error.
- **Copy image pastes into File Explorer and onto the Desktop too.** Windows 11 Explorer does not paste image formats directly into a folder, so Copy (the Copy button, `Ctrl+Shift+C`, and right-click Copy) now also puts a temporary PNG file into the clipboard (`CF_HDROP`, stored in `%TEMP%\InkGlass`). Explorer's Paste and the desktop context menu create a PNG file from it, named like the saved screenshot. The image formats stay in the clipboard as well — PNG, `CF_DIBV5` and the classic `CF_DIB` — so chats, editors and browser input fields still paste the screenshot as a picture. Previous temporary clipboard files are cleaned up on the next copy.
- **Save PNG writes the area screenshot even without marks.** Clicking the Save PNG button (or `Ctrl+S`) now writes a PNG of the selected area — or the whole screen when no area is chosen — with the screen under the canvas (or the board) and all marks on top, cropped to the area, at screen resolution; no marks is fine too. The PNG still carries the embedded InkGlass scene for reopening. Previously Save PNG saved only a transparent picture around the shapes and showed “The canvas is empty” when there were none. Both Save and Copy also crop cleanly to the area now — no 1-px transparent fringe on the right and bottom edges from rounding up the canvas size.
- **Sharp arrowheads.** The arrow shaft no longer runs all the way to the tip with a round line cap, which stuck out past the triangular head and made the end look blunt or dot-like — especially on thicker lines. The shaft now ends inside the head, so the arrowhead keeps a clean sharp tip at every width; very short arrows show just the head. The same drawing is used on screen and in copied/saved PNGs.
- **Toolbar stays outside an area selected from the left edge.** When the selected area starts at the very left edge of the screen (or there is less than 12 px of room to the left), the toolbar now moves to the right of the area — with the same 8 px gap, centred on its height — instead of being clamped to the left edge inside the area. The full-screen selection still docks the toolbar at the left edge, centred; region screenshots use the same rule.
- **Built-in WebView2 context menu suppressed.** Right-clicking during area selection (to pick the whole screen) or anywhere on the overlay no longer opens the browser's standard menu («Сохранить изображение как…», «Копировать изображение», «Проверить»); the app's own right-click actions (Copy, More, trash, drawing-area button) still work.
- **Area button dims the screen and moves the toolbar like Select area.** Left-clicking the drawing-area button on the toolbar — or pressing `A` — now runs the same selection as the global Select area key: the screen dims with a hint next to the cursor, left-drag selects an area, right-click selects the whole screen and `Esc` cancels. After picking an area the toolbar moves to its left, centred on its height with a small gap; for the whole screen it returns to the left edge, centred. The old non-dimming area picker and its overlay are removed.
- **Selecting an area dims the screen cleanly, without a flash.** Pressing the Select area key no longer shows the previous selection, the toolbar or the taskbar for a moment: the window is not shown before the capture, all of its content is hidden before the screen is grabbed, and the window appears only once the dimmed frame is already painted. The captured frame no longer contains the toolbar, the drawing-area frame or earlier marks.
- **Click-through panel clicks when Windows text size is not 100%.** The panel hit box was compared with the cursor using the window DPI scale, while the WebView also scales CSS by the system text size; the right side and the lower part of the toolbar passed clicks through to the windows below. The UI now sends the panel rectangle in physical pixels (CSS × `devicePixelRatio`) and Rust compares it with the physical cursor.

### Changed

- **One Dark theme.** The interface now follows the owner's One Dark standard: the 27-colour palette (`background`, `surface`, `accent`, text, success, warning and danger tokens), Tahoma with Segoe UI and Aptos fallbacks instead of bundled web fonts, and 6–10 px corners. Hover, pressed, selected and disabled states use the theme tokens; the InkGlass icon, drawing colours and monochrome Settings are unchanged.
- **Toolbar follows a moved drawing area until you move it yourself.** Right after an area is selected (or a region screenshot is placed), the toolbar is attached to it: drag the area by its borders and the toolbar moves with it, staying beside the area's left edge — or its right edge when there is not enough room on the left — and centred on the area's height. Resizing the area by its corners keeps the attached toolbar beside it as well. Dragging the toolbar by its grip detaches it at any moment: from then on it stays where you put it while the area moves. Selecting an area again attaches the toolbar anew; double-clicking the grip returns the toolbar to its default spot and detaches it.
- **Close cross in the cheat sheet.** The keyboard shortcuts panel now has a close cross on the same row as its heading, at the far edge of the panel; clicking it closes the cheat sheet at once, the same as `F1` or the Help button. The rest of the panel still lets clicks through to the canvas, and in right-to-left languages the cross is mirrored to the left edge.
- **Cyan accent instead of pink.** The active tool on the toolbar is now highlighted in `#56FFFC` (with a dark icon) instead of the pink `#DE80ED`; the same product accent is used for the focus ring, selection outline, tour and toast dot. The settings window stays monochrome.
- **Pinned, compact About footer in Settings; full clear from More.** The Settings window now keeps a compact About footer pinned at the bottom while the sections above scroll: the About info is on the left and a vertical close-cross container is on the right, with the cross on the same line as the About heading. Spacing between the settings elements is evened out. The cross closes the panel and returns focus to the gear button. Right-clicking More hides the canvas to the tray and completely clears it — the drawing area, all shapes, the board and the undo history — the same as right-clicking Copy, but without copying to the clipboard.
- **Hotkey list matches the current actions.** In Settings → Keyboard shortcuts the Esc row is now labelled Step back (it deselects, clears the board or switches to click-through rather than toggling back to drawing), and the old Drawing / click-through label for that row is gone. All remaining shortcuts were checked against the current actions and still work: drawing area (`A`), whole screen (`Shift+A`), screenshot to canvas (`S`), boards, fading ink, tools, colours, widths, copy/save/open, delete/clear, and the global hotkeys.
- **Toolbar tooltips removed.** Hovering over a tool, a color or width swatch, a highlighter level or any toolbar or More menu button no longer shows a tooltip with its name and keys. Button names remain available to screen readers (`aria-label`); the keys are listed in Settings → **Keyboard shortcuts** and in the cheat sheet.
- **Settings window cleaned up.** The Updates section (Check for updates, auto-update, update channel) is gone, along with the author and studio traces in About: “by ProAnima”, the copyright line, Product site, What's new, Feedback and Copy details. About now shows only the app icon, the name InkGlass and the version.
- **No telemetry, updates or network.** Statistics and the Privacy section are removed from Settings and from the code: no consent dialog on first start, no stats worker, no update checks, no feedback form and no external links — the app makes no network requests. The updater and opener plugins, the stats/updates/feedback/about Rust modules, the update/statistics settings fields and the author/studio metadata in the manifest, Cargo and app config are gone; the app identifier is now `app.inkglass`. README, roadmap and the release workflow are updated to match.
- **Strict settings window.** Settings follow the dark theme in a calm monochrome way: text actions use the main text colour instead of the accent, the switch and focus ring are neutral, a taken hotkey is shown with a dashed field instead of orange, and colour swatches are gone from the shortcuts list. Only General (language, start with the system, tour), Keyboard shortcuts, Advanced (reset, quit) and About (icon, name, version) remain.
- **Save PNG on the main toolbar.** The Save PNG button with the floppy disk moved from More to the toolbar, right below Copy image. Clicking it opens the PNG save dialog; `Ctrl+S` still works.
- **One button for the drawing area and the whole screen.** The separate Whole screen button is gone from the toolbar to save space: left-click the drawing-area button to pick a rectangle, right-click it to draw on the whole screen at once. `Shift+A` still works.
- **Copy image on the main toolbar.** The Copy image button moved from More to the toolbar, right after the drawing tools and beside the drawing-area buttons, so a marked-up region can be copied into the call chat in one click. `Ctrl+Shift+C` still works; the copy is cropped to the drawing area and includes all marks.
- **The Select button is gone from the toolbar.** Moving works by hovering and dragging under any drawing tool; the Select helper is switched on only for a fresh screenshot, so it still gets resize and rotate handles. The `1` key is free now.
- **MIT license.** The project moved from Apache 2.0 to the MIT License; third-party notices are kept in NOTICE. README.md is now the Russian README and README.en.md the English one; BUILD.md and RECOVERY.md document building and restoring the app.
- **A compact vertical toolbar.** The toolbar is now a narrow vertical strip at the left edge (32×363 px, centered vertically) with a grip on top. Buttons are half the previous size — 20 px with 14 px icons (previously 32/20) — and the mode button is a colour-coded icon (red pencil for drawing, green click for click-through) whose current word is in the screen-reader label. Color, width and the secondary actions — undo/redo/clear, fading ink and the board, screenshot, clipboard, files, Help, Settings and Hide — open in small popovers beside the strip: to the right, or to the left when the strip is near the right edge, aligned with their button. Settings open beside the strip without moving the toolbar. The cheat sheet moved to the right centre.

## [0.6.0]

Sketchover now looks and behaves like every ProAnima app: settings in the studio order, statistics only with your consent, feedback through ProAnima Hub, an update channel, and a toolbar, tour and dialogs rebuilt on the ProAnima Brand components.

### Added

- **Settings in the ProAnima order.** General (language, start with the system, the tour), Keyboard shortcuts, Updates, Privacy, Advanced and About, in the same order and with the same names as in every ProAnima app. `Ctrl+,` (`⌘,` on macOS) opens and closes Settings; the key can be changed like any other.
- **Update channel.** Settings, Updates, lets you choose Stable or Beta; About shows the channel when it is Beta. A found update has a What is new button with its release notes, and it is installed only when you press Update.
- **Feedback.** About has a Feedback form: write what happened or what could be better, add a reply address if you want an answer and, if you tick it, the picture on the canvas. It goes to ProAnima Hub only when you press Send, with the version, system, language and screen name, and you get a reference number. If sending fails, your text stays in the form, ready to send again.
- **Reset settings** under Advanced asks first, then brings every setting back to its default and clears the canvas. Your statistics answer, the install ID and the finished tour stay.
- **About** shows the app icon, Sketchover by ProAnima, the version, the copyright line, the product website in your language, What is new (the release notes) and Copy details, which puts the version, the system and the language on the clipboard for a support message.
- **Tooltips with keys.** Hover over a toolbar button and, after a short pause, a tooltip shows its name and its current key as key caps. The mode button names the keys that work right now: `Esc` while drawing, the global hotkey and the double tap in click-through.
- **Double-click the grip** to put a moved toolbar back in its place.

### Changed

- **A calmer, more consistent interface.** Buttons, switches, lists, key caps, messages and cards follow the ProAnima components: one hover and press response everywhere, a visible focus ring for the keyboard, and no motion when the system asks to reduce it. Messages at the bottom carry a coloured dot — green for done, orange for a warning, red for an error — and errors stay longer.
- **A toolbar you can read at a glance.** The tools stand in small clusters — select, brush and highlighter, lines and shapes, text, laser and eraser — the colors form one compact palette, and the width is one segmented switch. The second row keeps the mode, undo, fading ink and the board on the left, and screenshots, files, Help, Settings and Hide on the right. The grip runs down the left edge. The accent marks only the chosen tool; things that are switched on get a quiet plate, and the mode button is a soft status badge that keeps its width when the mode changes.
- **Settings never run off the screen.** The panel scrolls inside the screen height. Drag the toolbar to the lower half of the screen and Settings open upwards. Settings that act at once are switches, the update channel is a two-part switch, and the update progress shows as a thin brand bar.
- **The tour stops at each part of the toolbar** — seven stops after the welcome — with dots that show where you are and a cross that skips it at any point. Its buttons use the shared ProAnima wording (Skip, Take the tour, Next, Back), and Settings → *Take the tour* shows it again.
- The hide button now reads "Hide the canvas" in every language: on macOS there is no tray, only the menu bar.
- **The statistics question and the feedback form are real dialogs**: the keyboard stays inside them and the rest of the interface waits. After you send feedback the form closes and the reference number appears in a message; if sending fails, the form says why (too many messages, the picture is too large, the address is not valid) and keeps your text.
- **The cheat sheet** lists the action on the left and its keys on the right, and no longer overlaps the toolbar on a low screen.
- Brand files updated to ProAnima Brand 2.13.9.
- **Tray icon in the ProAnima style.** The tray shows the one-colour Sketchover mark instead of the colour app icon: light on a dark Windows taskbar and dark on a light one (it follows a theme change), a template image in the macOS menu bar that the system tints, and the light mark on Linux.
- An empty button no longer shows next to the update status while a check is running.
- The update setting now reads "Check for updates automatically" and is stored under the shared key `updates.auto`; your choice is kept. About no longer shows a personal name or an email address, and the installer names the publisher "ProAnima Studio".
- **Languages follow the ProAnima set.** The language menu lists the same 11 languages in the same order as every ProAnima product, with Portuguese shown as Português (Brasil) and Chinese as 简体中文. The system language is picked by its full tag first (pt-PT and zh-TW find their language too), then English. A language you chose before is kept. Shared phrases such as the consent question now come word for word from ProAnima Brand, so a few German, Spanish, French, Portuguese, Chinese, Japanese and Korean update phrases read slightly differently.
- **Statistics only with your consent.** Sketchover sends no usage statistics until you answer one question, asked once as the last step of the first start (and once on installs set up before, where the old default no longer counts as a yes): "Send statistics" or "Do not send", side by side. If you had turned statistics off before, that answer is kept. The switch moved from Updates to a new "Privacy" block in Settings, which also says what update checks send; it takes effect at once, and turning it off gives the install a new random ID.

## [0.5.1]

A polish release: every tool was re-tested by driving the real app, the interface was checked in all 11 languages on laptop and desktop screens, and every translation was proofread. No new features — just fewer surprises.

### Fixed

**Text and blocks**
- The text tool works on the first click again: the text field no longer closes empty right after it opens.
- Double-clicking a text or a block to edit it puts the cursor at the end instead of selecting the whole text, so one keystroke no longer wipes it.
- After you finish typing, nothing stays secretly selected: `Delete`, a new color or `Esc` no longer act on the block you just wrote.

**Arrows and selection**
- Clicking an arrow that connects two blocks no longer detaches it: a tiny hand tremor is not a drag any more (moving starts after 3 px).
- A click with the arrow tool inside a block or a screenshot no longer leaves a stray dash or a lone arrowhead.
- An arrow that starts and ends in the same block is no longer glued to its center.

**Drawing and pointer**
- A stroke ends when the mouse button is released outside the canvas — for example after holding the hold key mid-stroke — instead of drawing on without a pressed button.
- On touch screens and pens, a second finger no longer interrupts the stroke you are drawing.
- The accidental dot removed after a double-click can no longer come back with redo.

**Laser, highlighter, screenshots**
- The laser dot stays visible while you hold the button still, not only while moving.
- The highlighter's selection frame is drawn outside its wide stroke instead of crossing it.
- Picking a color or width while a screenshot is selected no longer adds empty undo steps.
- A failed region screenshot frees its memory right away (a 4K frame is tens of megabytes).

**Undo and files**
- Undo hides the "Canvas cleared — press Ctrl+Z to bring it back" hint once it is no longer relevant.
- Opening a damaged or hand-edited file no longer creates shapes that cannot be selected or erased: zero-size boxes and duplicate ids are dropped, stray rotation is ignored and text size is kept within limits.

**Languages and layout**
- Arabic (right-to-left): key combinations read left to right (``Alt + ` ``, not the other way round), and the *Keys* section arrow points the right way.
- All 10 translations were proofread for consistent terms and natural wording: one word for the canvas, the board and the system tray in each language, polite forms in Japanese and Korean, French narrow no-break spaces before `:`, `?` and `!` so punctuation never wraps onto its own line, and more.
- The toolbar, Settings, the cheat sheet and every tour step were checked at 1024 and 1280 px in all 11 languages: no clipped or overlapping text.

## [0.5.0]

### Changed
- `Esc` steps back: it deselects, then removes the board, and only then switches to click-through.
- Short hints say what just happened and how to undo it: after clearing the canvas, when fading ink is turned on or off, and when a board covers the screen.
- The toolbar now fits in two even rows on laptop screens (1024–1366 px) instead of three, and the cheat sheet hides while Settings is open.
- The near-black color is outlined, so it is visible on the dark toolbar; the *Keys* section shows that it expands.

### Added
- Highlighter (`M`): a wide, see-through stroke to mark a line of text without hiding it.
- Fading ink (`F`): lines, arrows and shapes fade away by themselves after a couple of seconds — point things out without cleaning up. Text, blocks and screenshots stay; faded ink is not in undo or in saved files.
- Whiteboard: `W` for a white board, `K` for a dark one, or the board button. Press again to bring the screen back; the board hides in click-through mode and is part of copied and saved images.
- One *Keys* section in Settings for every key, saved between launches:
  - Two more global hotkeys, without a key by default: *Drawing ⇄ click-through* and *Show / hide the canvas*.
  - Choose the hold key (mouse to the windows below) as well as the double-tap key: `Alt`, `Ctrl`, `Shift`, `⌘` (macOS) or off.
  - The same click-and-press recording for global and canvas keys. A global hotkey takes its combination away from canvas keys, and you are told where a key was taken from. A combination held by another program is kept and marked in orange.
- A short tour on the first launch: it highlights the toolbar step by step — tools, color and width, screenshots and saving, undo, click-through, hiding, the cheat sheet, settings — and explains each part with your current keys, in your language. Skip it any time; take it again from Settings → *Take the tour again*. Existing installs are not shown it automatically.

## [0.4.0]

### Added
- Every canvas key can be changed: Settings → *Canvas keys* → click a key and press the new one. A key already in use moves to the new action; reset one key or all of them. The cheat sheet and toolbar tooltips show your keys.
- Choose the double-tap key for click-through in Settings: `Alt`, `Ctrl`, `Shift`, `⌘` (macOS) or off.

### Changed
- macOS: double-tap `⌘` toggles click-through by default instead of `⌥` — double `⌥` opens other apps (Claude's quick entry, for one). Holding `⌥` still sends the mouse to the windows below.

### Fixed
- Anonymous usage statistics were never sent in 0.3.0: the request ran outside the async runtime and stopped the statistics thread. Drawing was not affected.

### Install
- Linux: built on Ubuntu 22.04, so the AppImage, `.deb` and `.rpm` now also run on Ubuntu 22.04, Debian 12, Linux Mint 21 and Fedora 36 and newer (before: Ubuntu 24.04+).

## [0.3.0]

### Added
- Anonymous usage statistics for ProAnima Hub: a launch and a heartbeat every 5 minutes while Sketchover runs, with a random install ID, the app version, the OS and the architecture — nothing about what you draw. On by default; turn it off in Settings → *Send anonymous usage statistics*.

## [0.2.0]

### Fixed
- The toolbar no longer runs off the screen on small displays (1024–1366 px wide): it wraps onto a second row.
- macOS: no Dock icon — Sketchover lives in the menu bar only, as intended.

### Install
- Branded installers: the Windows setup shows the Sketchover artwork, the macOS disk image shows where to drag the app.
- Every release is smoke-tested before it is published: installed and started on clean Windows, macOS and Linux machines, with a check that the canvas is transparent.

## [0.1.0] — first release

Draw on your screen during calls — a free screen annotation tool for Windows, macOS and Linux.

### Drawing
- Brush, line, arrow, rectangle, ellipse, text, text blocks, laser pointer and eraser over every window.
- Text blocks and text with Markdown: headings, bullet and numbered lists that continue on `Enter`, **bold**, *italic*, `code`, ~~strikethrough~~. Double-click to edit with any tool.
- Arrows attach to text blocks and screenshots and follow them.
- Region screenshots (`S`): select part of the screen and it lands on the canvas — move, resize, rotate.

### Calls
- One global hotkey, `` Alt+` `` (configurable), opens the canvas on the monitor under the cursor.
- Hold `Alt` to click and scroll the windows below; double-tap `Alt` to stay in click-through mode (Windows, macOS).
- `Ctrl+Shift+C` copies the drawing as an image — paste it into the call chat.
- `Ctrl+S` saves a PNG that opens anywhere and keeps the editable canvas inside; `Ctrl+O` opens it again.

### App
- Starts with the system and waits in the tray; closing the canvas only hides it.
- Keys work on any keyboard layout: `1…0` tools, `Alt+1…8` colors, `Shift+1…3` stroke width, `F1` cheat sheet.
- Settings panel: language, hotkey, start with the system, updates, about.
- 11 languages: English, Русский, Deutsch, Español, Français, Português, 中文, 日本語, 한국어, العربية, हिन्दी.
- Signed automatic updates through ProAnima Hub.

### Install
- Windows 10/11 — `.exe`, no admin rights needed.
- macOS 11+ — one `.dmg` for Intel and Apple Silicon.
- Linux (Ubuntu 24.04+, Debian 13+, Fedora 40+) — AppImage, `.deb`, `.rpm`.

The installers are not yet signed with a paid developer certificate: on first launch Windows may show “Windows protected your PC” (More info → Run anyway), and macOS may ask you to open the app with right-click → Open.
