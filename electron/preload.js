// Сообщаем странице, что она открыта в приложении RITM для Windows, а не в браузере или Telegram.
// Сайт (src/App.jsx, src/web.js) по флагу window.RITM_ELECTRON прячет кнопки «Установить» и
// «Скачать» и открывает оплату в обычном браузере. Вход, Pro и данные — как на сайте.
const { contextBridge } = require("electron");
contextBridge.exposeInMainWorld("RITM_ELECTRON", true);
