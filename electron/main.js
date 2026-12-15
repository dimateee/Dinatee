// Приложение RITM для Windows (Electron). Это окно с сайтом ritmru.ru/app: вход через Telegram,
// Pro, синхронизация и обновления — всё как на сайте, поэтому само приложение пересобирать почти
// не нужно (новые версии сайта появляются в нём сразу). Без интернета страницу отдаёт
// сервис-воркер сайта, а если его ещё нет (самый первый запуск) — показываем offline.html.
// CommonJS (не import/export) — так задано в electron/package.json ("type": "commonjs"),
// это нужно сандбоксированному preload.js, а main.js должен быть в той же системе модулей.
const { app, BrowserWindow, shell, Menu, session, screen } = require("electron");
const path = require("node:path");

// RITM_APP_URL — чтобы проверить приложение на локальной копии сайта (npm run preview)
const APP_URL = process.env.RITM_APP_URL || "https://ritmru.ru/app";
const APP_ORIGIN = new URL(APP_URL).origin;
const isOwn = (url) => { try { return new URL(url).origin === APP_ORIGIN; } catch { return false; } };
// Наружу отдаём только обычные ссылки — никаких file:, javascript: и т. п.
const openOutside = (url) => { if (/^(https?:|mailto:|tg:)/i.test(url)) shell.openExternal(url).catch(() => {}); };

let win = null;

function showOffline() {
  if (!win || win.isDestroyed()) return;
  win.loadFile(path.join(__dirname, "offline.html"), { query: { url: APP_URL } });
}

function createWindow() {
  // Широкое окно — на сайте при ширине от 1024 точек слева появляется меню разделов.
  // На маленьких экранах ноутбуков окно не должно вылезать за край.
  const area = screen.getPrimaryDisplay().workAreaSize;
  win = new BrowserWindow({
    width: Math.min(1180, area.width - 40),
    height: Math.min(840, area.height - 40),
    minWidth: 360,
    minHeight: 560,
    backgroundColor: "#000000",
    title: "RITM",
    icon: path.join(__dirname, "icon.png"),
    autoHideMenuBar: true,
    webPreferences: {
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
      preload: path.join(__dirname, "preload.js"),
    },
  });

  // window.open и ссылки target="_blank" (вход через Telegram, оплата, документы) — в обычный браузер
  win.webContents.setWindowOpenHandler(({ url }) => {
    openOutside(url);
    return { action: "deny" };
  });
  // Переходы в самом окне — только по страницам RITM (и обратно со страницы «нет сети»).
  // Всё остальное (страница оплаты, Telegram, сайты магазинов) открывается в браузере.
  const guard = (e, url) => {
    if (isOwn(url) || url.startsWith("file:")) return;
    e.preventDefault();
    openOutside(url);
  };
  win.webContents.on("will-navigate", guard);
  win.webContents.on("will-redirect", guard);
  // Нет сети, а сайта ещё нет в кеше — показываем свою страницу с кнопкой «Повторить».
  // -3 (ERR_ABORTED) — это не ошибка, а отменённая загрузка (например, переход по ссылке).
  win.webContents.on("did-fail-load", (_e, code, _desc, url, isMainFrame) => {
    if (!isMainFrame || code === -3 || !isOwn(url)) return;
    showOffline();
  });

  // Правый клик: копировать / вставить — без меню приложения в Electron его нет совсем
  win.webContents.on("context-menu", (_e, p) => {
    const items = [];
    if (p.isEditable) items.push({ role: "cut", label: "Вырезать" }, { role: "copy", label: "Копировать" }, { role: "paste", label: "Вставить" }, { type: "separator" }, { role: "selectAll", label: "Выделить всё" });
    else if (p.selectionText) items.push({ role: "copy", label: "Копировать" });
    if (items.length) Menu.buildFromTemplate(items).popup({ window: win });
  });

  win.loadURL(APP_URL);
}

// Второй запуск (ярлык нажали ещё раз) — не открываем второе окно, а показываем уже открытое
if (!app.requestSingleInstanceLock()) {
  app.quit();
} else {
  app.on("second-instance", () => {
    if (!win || win.isDestroyed()) return;
    if (win.isMinimized()) win.restore();
    win.focus();
  });

  app.whenReady().then(() => {
    // Без этого Windows не показывает уведомления приложения (должно совпадать с appId сборки)
    if (process.platform === "win32") app.setAppUserModelId("com.ritm.app");
    Menu.setApplicationMenu(null);
    // По умолчанию Electron разрешает странице всё. Разрешаем только то, что нужно RITM, и только
    // самому сайту: камера и микрофон (фото еды, штрихкод, голос), уведомления (напоминания),
    // геопозиция (раздел «Рядом»), запись в буфер обмена (кнопки «Скопировать»), полный экран (видео).
    const allowed = new Set(["media", "notifications", "geolocation", "clipboard-sanitized-write", "fullscreen"]);
    session.defaultSession.setPermissionRequestHandler((wc, permission, callback, details) => {
      callback(allowed.has(permission) && isOwn(details?.requestingUrl || wc.getURL()));
    });
    createWindow();
    app.on("activate", () => { if (BrowserWindow.getAllWindows().length === 0) createWindow(); });
  });

  app.on("window-all-closed", () => { if (process.platform !== "darwin") app.quit(); });
}
