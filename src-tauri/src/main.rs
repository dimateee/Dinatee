// RITM для Windows — окно с сайтом ritmru.ru/app (как приложения для Android и iPhone).
// Оболочка на Tauri: использует WebView2, который уже есть в Windows 10/11, поэтому установщик
// весит пару мегабайт, а не сотню, как с Electron. Обновления сайта приходят сами.
//
// Что делает оболочка:
// - открывает www/index.html: страница проверяет интернет и переходит на ritmru.ru/app,
//   а без сети показывает «Нет подключения» и сама повторяет попытку;
// - пускает внутри окна только ritmru.ru, остальные ссылки (Telegram, оплата, документы)
//   открывает в браузере по умолчанию;
// - не даёт открыть вторую копию: повторный запуск поднимает уже открытое окно;
// - выставляет window.RITM_ELECTRON — по нему сайт понимает, что он в приложении для компьютера
//   (прячет «Установить», открывает оплату в браузере). Имя флага осталось от прошлой оболочки.
//
// Для проверки своей сборки сайта: RITM_APP_URL=http://localhost:4173/app npm run windows:dev

#![cfg_attr(not(debug_assertions), windows_subsystem = "windows")]

use tauri::webview::{NewWindowResponse, Url};
use tauri::window::Color;
use tauri::{Manager, WebviewUrl, WebviewWindowBuilder};

/// Своё — это сайт RITM, встроенные страницы оболочки (на Windows они живут на http://tauri.localhost)
/// и, при проверке, адрес из RITM_APP_URL.
fn is_own(url: &Url, test_url: Option<&Url>) -> bool {
    if test_url.is_some_and(|t| t.origin() == url.origin()) {
        return true;
    }
    match url.scheme() {
        "https" => matches!(url.host_str(), Some("ritmru.ru" | "www.ritmru.ru" | "tauri.localhost")),
        "http" => matches!(url.host_str(), Some("tauri.localhost")),
        "tauri" | "about" | "data" | "blob" => true,
        _ => false,
    }
}

/// Чужие ссылки — в браузер по умолчанию. Только безопасные схемы, остальное молча игнорируем.
fn open_outside(url: &Url) {
    if matches!(url.scheme(), "http" | "https" | "mailto" | "tg") {
        let _ = tauri_plugin_opener::open_url(url.as_str(), None::<&str>);
    }
}

fn main() {
    // Адрес для проверки своей сборки сайта (по умолчанию — https://ritmru.ru/app из www/index.html)
    let test_url = std::env::var("RITM_APP_URL")
        .ok()
        .and_then(|u| Url::parse(&u).ok())
        .filter(|u| matches!(u.scheme(), "http" | "https"));

    // Url::as_str() экранирует кавычки и обратные слэши, поэтому строку можно вставить в JS как есть
    let init_script = format!(
        "window.RITM_ELECTRON = true; window.RITM_DESKTOP = 'tauri';{}",
        test_url
            .as_ref()
            .map(|u| format!(" window.RITM_APP_URL = \"{}\";", u.as_str()))
            .unwrap_or_default()
    );

    tauri::Builder::default()
        .plugin(tauri_plugin_single_instance::init(|app, _args, _cwd| {
            if let Some(win) = app.get_webview_window("main") {
                let _ = win.unminimize();
                let _ = win.show();
                let _ = win.set_focus();
            }
        }))
        .setup(move |app| {
            // Окно 1180×840, но не больше экрана (на маленьких ноутбуках — с отступом 40 px).
            let (mut width, mut height) = (1180.0_f64, 840.0_f64);
            if let Ok(Some(monitor)) = app.primary_monitor() {
                let size = monitor.size().to_logical::<f64>(monitor.scale_factor());
                width = width.min(size.width - 40.0).max(380.0);
                height = height.min(size.height - 40.0).max(560.0);
            }

            let nav_test_url = test_url.clone();
            WebviewWindowBuilder::new(app, "main", WebviewUrl::App("index.html".into()))
                .title("RITM")
                .inner_size(width, height)
                .min_inner_size(380.0, 560.0)
                .center()
                .background_color(Color(0, 0, 0, 255))
                .initialization_script(&init_script)
                .on_navigation(move |url| {
                    if is_own(url, nav_test_url.as_ref()) {
                        true
                    } else {
                        open_outside(url);
                        false
                    }
                })
                .on_new_window(|url, _features| {
                    // window.open и target="_blank": свои страницы (документы, оферта) тоже уводим
                    // в браузер — вторых окон у приложения нет.
                    open_outside(&url);
                    NewWindowResponse::Deny
                })
                .build()?;
            Ok(())
        })
        .run(tauri::generate_context!())
        .expect("не удалось запустить RITM");
}
