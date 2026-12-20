//! Холст наружу: картинка в буфер обмена, сохранение и открытие (PNG со сценой внутри)
//! через системные диалоги.
//! Путь выбирает человек в диалоге — интерфейс путей не задаёт и записать куда-то ещё не может.

use std::fs;
use std::path::Path;

use tauri::ipc::{InvokeBody, Request, Response};
use tauri::{AppHandle, Manager};
use tauri_plugin_clipboard_manager::ClipboardExt;
use tauri_plugin_dialog::{DialogExt, FileDialogBuilder};

use crate::overlay;

/// Больше холст не бывает даже со множеством скриншотов 4K; защищает от чтения чужих огромных файлов.
const MAX_FILE_BYTES: u64 = 256 * 1024 * 1024;
const DEFAULT_NAME: &str = "InkGlass.png";

/// Имя файла из заголовка интерфейса — только как подсказка в диалоге: без каталогов, с .png.
fn suggested_name(request: &Request<'_>) -> String {
    let name = request
        .headers()
        .get("x-file-name")
        .and_then(|v| v.to_str().ok())
        .and_then(percent_decode)
        .and_then(|v| {
            Path::new(&v)
                .file_name()
                .map(|n| n.to_string_lossy().into_owned())
        })
        .unwrap_or_else(|| DEFAULT_NAME.into());
    if name.to_lowercase().ends_with(".png") {
        name
    } else {
        format!("{name}.png")
    }
}

/// Заголовки HTTP — только ASCII, поэтому интерфейс кодирует имя через encodeURIComponent.
fn percent_decode(s: &str) -> Option<String> {
    let bytes = s.as_bytes();
    let mut out = Vec::with_capacity(bytes.len());
    let mut i = 0;
    while i < bytes.len() {
        if bytes[i] == b'%' {
            let hex = std::str::from_utf8(bytes.get(i + 1..i + 3)?).ok()?;
            out.push(u8::from_str_radix(hex, 16).ok()?);
            i += 3;
        } else {
            out.push(bytes[i]);
            i += 1;
        }
    }
    String::from_utf8(out).ok()
}

/// Диалог, привязанный к окну холста: холст — полноэкранное окно поверх всех, и диалог без
/// владельца открылся бы под ним — невидимым и недоступным для клика.
fn file_dialog(app: &AppHandle) -> FileDialogBuilder<tauri::Wry> {
    let mut dialog = app.dialog().file().add_filter("PNG", &["png"]);
    if let Some(win) = app.get_webview_window(overlay::LABEL) {
        dialog = dialog.set_parent(&win);
    }
    if let Ok(dir) = app.path().picture_dir() {
        dialog = dialog.set_directory(dir);
    }
    dialog
}

/// Тело запроса — байты PNG. Возвращает имя сохранённого файла или `None`, если диалог закрыли.
#[tauri::command]
pub async fn save_png(app: AppHandle, request: Request<'_>) -> Result<Option<String>, String> {
    let InvokeBody::Raw(bytes) = request.body() else {
        return Err("invalid".into());
    };
    if !bytes.starts_with(b"\x89PNG\r\n\x1a\n") {
        return Err("invalid".into());
    }
    let dialog = file_dialog(&app).set_file_name(suggested_name(&request));
    // Блокирующий диалог — в асинхронной команде, то есть не в главном потоке.
    let Some(path) = dialog.blocking_save_file() else {
        return Ok(None);
    };
    let path = path.into_path().map_err(|e| e.to_string())?;
    fs::write(&path, bytes).map_err(|e| e.to_string())?;
    Ok(path.file_name().map(|n| n.to_string_lossy().into_owned()))
}

/// Тело запроса — пиксели RGBA, размер — в заголовках `x-width` / `x-height`.
#[tauri::command]
pub fn copy_image(app: AppHandle, request: Request<'_>) -> Result<(), String> {
    let InvokeBody::Raw(rgba) = request.body() else {
        return Err("invalid".into());
    };
    let dim = |name: &str| {
        request
            .headers()
            .get(name)
            .and_then(|v| v.to_str().ok())
            .and_then(|v| v.parse::<u32>().ok())
            .filter(|&v| v > 0)
    };
    let (Some(width), Some(height)) = (dim("x-width"), dim("x-height")) else {
        return Err("invalid".into());
    };
    if rgba.len() as u64 != u64::from(width) * u64::from(height) * 4 {
        return Err("invalid".into());
    }
    // Буфер может быть кратковременно занят другим процессом (история буфера, просмотрщик) —
    // несколько попыток с паузой.
    let mut last_err = None;
    let mut written = false;
    for attempt in 0..8 {
        match app
            .clipboard()
            .write_image(&tauri::image::Image::new(rgba, width, height))
        {
            Ok(()) => {
                written = true;
                break;
            }
            Err(e) => {
                last_err = Some(e.to_string());
                if attempt < 7 {
                    std::thread::sleep(std::time::Duration::from_millis(50));
                }
            }
        }
    }
    if !written {
        return Err(last_err.unwrap_or_else(|| "clipboard".into()));
    }
    // arboard кладёт PNG и CF_DIBV5; добавляем классический CF_DIB для приложений, которые
    // читают только его. Это вспомогательный формат: если буфер всё ещё занят, картинка уже
    // в буфере, и ошибку копирования показывать нельзя.
    #[cfg(windows)]
    let _ = win_clipboard::add_dib(rgba, width, height);
    Ok(())
}

/// PNG-файл для «Вставить» в Проводник и на рабочий стол: Windows 11 не вставляет картинку
/// из буфера в папку, поэтому рядом с форматами изображения кладём в буфер временный PNG
/// (CF_HDROP). Картинка в буфере остаётся — чаты и редакторы вставляют её как изображение.
#[tauri::command]
pub fn copy_png_file(request: Request<'_>) -> Result<(), String> {
    let InvokeBody::Raw(bytes) = request.body() else {
        return Err("invalid".into());
    };
    if !bytes.starts_with(b"\x89PNG\r\n\x1a\n") {
        return Err("invalid".into());
    }
    #[cfg(windows)]
    {
        let dir = std::env::temp_dir().join("InkGlass");
        fs::create_dir_all(&dir).map_err(|e| e.to_string())?;
        let path = dir.join(suggested_name(&request));
        fs::write(&path, bytes).map_err(|e| e.to_string())?;
        win_clipboard::add_file_drop(&path)?;
        // Буфер уже указывает на новый файл — прежние временные копии убираем, чтобы не копились.
        if let Ok(entries) = fs::read_dir(&dir) {
            for entry in entries.flatten() {
                let old = entry.path();
                let is_png = old
                    .extension()
                    .and_then(|e| e.to_str())
                    .is_some_and(|e| e.eq_ignore_ascii_case("png"));
                if old != path && is_png {
                    let _ = fs::remove_file(old);
                }
            }
        }
        Ok(())
    }
    #[cfg(not(windows))]
    {
        Ok(())
    }
}

/// Байты выбранного PNG; пустой ответ — диалог закрыли.
#[tauri::command]
pub async fn open_png(app: AppHandle) -> Result<Response, String> {
    let Some(path) = file_dialog(&app).blocking_pick_file() else {
        return Ok(Response::new(Vec::new()));
    };
    let path = path.into_path().map_err(|e| e.to_string())?;
    let size = fs::metadata(&path).map_err(|e| e.to_string())?.len();
    if size > MAX_FILE_BYTES {
        return Err("too large".into());
    }
    fs::read(&path)
        .map(Response::new)
        .map_err(|e| e.to_string())
}

/// Форматы буфера Windows поверх PNG/CF_DIBV5 от arboard: классический CF_DIB (для приложений,
/// читающих только DIB) и CF_HDROP с временным PNG-файлом (для «Вставить» в Проводнике и на
/// рабочем столе — Windows 11 не вставляет туда саму картинку из буфера).
#[cfg(windows)]
mod win_clipboard {
    use std::mem::size_of;
    use std::os::windows::ffi::OsStrExt;
    use std::path::Path;
    use std::ptr::{copy_nonoverlapping, null_mut};
    use std::thread::sleep;
    use std::time::Duration;

    use windows_sys::Win32::Foundation::{GetLastError, GlobalFree, HGLOBAL};
    use windows_sys::Win32::Graphics::Gdi::{BITMAPINFOHEADER, BI_RGB};
    use windows_sys::Win32::System::DataExchange::{
        CloseClipboard, OpenClipboard, SetClipboardData,
    };
    use windows_sys::Win32::System::Memory::{
        GlobalAlloc, GlobalLock, GlobalUnlock, GMEM_MOVEABLE,
    };
    use windows_sys::Win32::System::Ole::{CF_DIB, CF_HDROP};

    fn last_error(what: &str) -> String {
        let code = unsafe { GetLastError() };
        format!("{what}: Win32 error {code}")
    }

    /// Открывает буфер с повторами: сразу после записи его может кратковременно держать
    /// другой процесс (история буфера, облачная синхронизация, просмотрщик).
    fn open_clipboard_retry() -> Result<(), String> {
        let mut code = 0;
        for _ in 0..24 {
            if unsafe { OpenClipboard(null_mut()) } != 0 {
                return Ok(());
            }
            code = unsafe { GetLastError() };
            sleep(Duration::from_millis(25));
        }
        Err(format!("OpenClipboard: Win32 error {code}"))
    }

    fn global_bytes(bytes: &[u8]) -> Result<HGLOBAL, String> {
        unsafe {
            let h = GlobalAlloc(GMEM_MOVEABLE, bytes.len());
            if h.is_null() {
                return Err(last_error("GlobalAlloc"));
            }
            let p = GlobalLock(h);
            if p.is_null() {
                GlobalFree(h);
                return Err(last_error("GlobalLock"));
            }
            copy_nonoverlapping(bytes.as_ptr(), p.cast::<u8>(), bytes.len());
            GlobalUnlock(h);
            Ok(h)
        }
    }

    /// Добавляет CF_DIB (32-битный BI_RGB, BGRA, строки снизу вверх) к уже записанным форматам.
    pub(super) fn add_dib(rgba: &[u8], width: u32, height: u32) -> Result<(), String> {
        let (w, h) = (width as usize, height as usize);
        let stride = w * 4;
        if w == 0 || h == 0 || rgba.len() != stride * h {
            return Err("invalid image".into());
        }
        // BGRA, строки снизу вверх — как в CF_DIB; альфа 255 (картинка непрозрачная).
        let mut bgra = vec![0u8; stride * h];
        for y in 0..h {
            let src = &rgba[(h - 1 - y) * stride..(h - y) * stride];
            let dst = &mut bgra[y * stride..(y + 1) * stride];
            for i in (0..stride).step_by(4) {
                dst[i] = src[i + 2];
                dst[i + 1] = src[i + 1];
                dst[i + 2] = src[i];
                dst[i + 3] = 0xff;
            }
        }
        let header = BITMAPINFOHEADER {
            biSize: size_of::<BITMAPINFOHEADER>() as u32,
            biWidth: width as i32,
            biHeight: height as i32,
            biPlanes: 1,
            biBitCount: 32,
            biCompression: BI_RGB,
            biSizeImage: bgra.len() as u32,
            biXPelsPerMeter: 0,
            biYPelsPerMeter: 0,
            biClrUsed: 0,
            biClrImportant: 0,
        };
        let mut dib = Vec::with_capacity(size_of::<BITMAPINFOHEADER>() + bgra.len());
        // SAFETY: BITMAPINFOHEADER — POD без указателей; читаем его байты как срез.
        dib.extend_from_slice(unsafe {
            std::slice::from_raw_parts(
                (&header as *const BITMAPINFOHEADER).cast::<u8>(),
                size_of::<BITMAPINFOHEADER>(),
            )
        });
        dib.extend_from_slice(&bgra);

        open_clipboard_retry()?;
        let result = (|| -> Result<(), String> {
            let hdib = global_bytes(&dib)?;
            if unsafe { SetClipboardData(u32::from(CF_DIB), hdib) }.is_null() {
                let err = last_error("SetClipboardData(CF_DIB)");
                unsafe { GlobalFree(hdib) };
                return Err(err);
            }
            Ok(())
        })();
        unsafe { CloseClipboard() };
        result
    }

    /// DROPFILES (20 байт) + путь UTF-16 с двумя нулями — данные для CF_HDROP.
    pub(super) fn drop_files_bytes(path: &Path) -> Result<Vec<u8>, String> {
        let wide: Vec<u16> = path.as_os_str().encode_wide().collect();
        if wide.contains(&0) {
            return Err("invalid path".into());
        }
        let offset = 20usize;
        let mut data = vec![0u8; offset + (wide.len() + 2) * 2];
        data[0..4].copy_from_slice(&(offset as u32).to_le_bytes());
        // fWide = 1: имена файлов в UTF-16; fNC = 0 и pt = (0, 0) остаются нулями.
        data[16..20].copy_from_slice(&1i32.to_le_bytes());
        for (i, w) in wide.iter().enumerate() {
            data[offset + i * 2..offset + i * 2 + 2].copy_from_slice(&w.to_le_bytes());
        }
        Ok(data)
    }

    /// Добавляет CF_HDROP со ссылкой на PNG-файл, не трогая остальные форматы буфера.
    pub(super) fn add_file_drop(path: &Path) -> Result<(), String> {
        let data = drop_files_bytes(path)?;
        open_clipboard_retry()?;
        let result = (|| -> Result<(), String> {
            let h = global_bytes(&data)?;
            if unsafe { SetClipboardData(u32::from(CF_HDROP), h) }.is_null() {
                let err = last_error("SetClipboardData(CF_HDROP)");
                unsafe { GlobalFree(h) };
                return Err(err);
            }
            Ok(())
        })();
        unsafe { CloseClipboard() };
        result
    }
}

#[cfg(test)]
mod tests {
    use super::percent_decode;

    #[test]
    fn decodes_names_from_header() {
        assert_eq!(
            percent_decode("%D0%A1%D1%85%D0%B5%D0%BC%D0%B0.png").as_deref(),
            Some("Схема.png")
        );
        assert_eq!(percent_decode("plain.png").as_deref(), Some("plain.png"));
        assert_eq!(percent_decode("bad%G1"), None);
        assert_eq!(percent_decode("cut%D"), None);
    }

    #[cfg(windows)]
    #[test]
    fn drop_files_layout() {
        use std::os::windows::ffi::OsStrExt;
        let path = std::path::Path::new("C:\\Temp\\InkGlass.png");
        let data = super::win_clipboard::drop_files_bytes(path).unwrap();
        assert_eq!(u32::from_le_bytes(data[0..4].try_into().unwrap()), 20);
        assert_eq!(i32::from_le_bytes(data[16..20].try_into().unwrap()), 1);
        let wide: Vec<u16> = path.as_os_str().encode_wide().collect();
        for (i, w) in wide.iter().enumerate() {
            assert_eq!(u16::from_le_bytes([data[20 + i * 2], data[21 + i * 2]]), *w);
        }
        assert_eq!(&data[20 + wide.len() * 2..], &[0, 0, 0, 0]);
    }
}
