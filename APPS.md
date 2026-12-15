# Приложения RITM: Android, iPhone, Windows

Все три приложения — окно с сайтом **ritmru.ru/app**:

- Android и iPhone — [Capacitor](https://capacitorjs.com/), адрес задан в `capacitor.config.json` → `server.url`;
- Windows — [Tauri](https://tauri.app/), адрес задан в `src-tauri/www/index.html`, поведение окна — в
  `src-tauri/src/main.rs`. Tauri использует WebView2, который уже встроен в Windows 10 и 11, поэтому
  установщик весит пару мегабайт (с Electron было больше 100 МБ).

Поэтому:

- вход через Telegram, Pro, оплата, синхронизация — **как на сайте**: Pro в приложениях только оплаченный;
- новая версия сайта сразу появляется во всех приложениях, пересобирать их **не нужно**;
- пересобирать нужно, только если меняется сама оболочка: `android/`, `ios/`, `src-tauri/`, `native/`,
  `capacitor.config.json`, иконки;
- без интернета приложение открывается после первого запуска (сервис-воркер сайта). При самом первом
  запуске без сети показывается экран «Нет подключения» с кнопкой «Повторить» (`native/www/offline.html`,
  `src-tauri/www/index.html`).

Что умеют только приложения: напоминания системными уведомлениями без входа (Android, iPhone),
шаги и вес из Health Connect (Android) или Apple Health (iPhone), отдельное окно и ярлык (Windows).

## Где лежат файлы и как работают кнопки «Скачать»

Кнопки на сайте (раздел «Скачать» на главной и окно «Установить приложение» в самом приложении) ведут на:

- `/download/android` → `RITM-Android.apk`
- `/download/windows` → `RITM-Windows.exe`
- `/download/iphone` → `RITM-iPhone.ipa`

Эти адреса перенаправляют (`public/_redirects`):

- Android и Windows — на файлы на самом сайте: `public/downloads/RITM-Android.apk` (подписан ключом
  RITM) и `public/downloads/RITM-Windows.exe`. Новую версию кладут на место старой под тем же именем
  и деплоят сайт. Так кнопки работают сразу, без выпусков на GitHub;
- iPhone — на **последний выпуск** в GitHub
  (`https://github.com/dimateee/dinatee/releases/latest/download/RITM-iPhone.ipa`). Пока выпуска нет,
  эта ссылка отдаёт 404 — опубликуй выпуск, как описано ниже.

## Как выпустить новую версию

Сборку делает GitHub Actions — `.github/workflows/apps.yml` (Actions → **Apps**):

- iPhone собирается на macOS-машине GitHub без подписи;
- Android собирается на Linux, подпись — ключом из секретов (ниже);
- Windows-установщик собирается на Windows-машине.

1. Внеси изменения в оболочку и запушь в `ritm-site` — сборка запустится сама, готовые файлы будут в
   артефактах запуска (на 30 дней). Или запусти вручную: Actions → Apps → Run workflow.
2. Чтобы опубликовать выпуск: GitHub → **Releases** → **Draft a new release** → в поле тега впиши
   новый номер (например, `v1.0.1`), ветка — `ritm-site` → **Publish release**. Workflow соберёт файлы
   для Windows и iPhone и сам прикрепит их к выпуску (минут 15–25: очередь на macOS бывает долгой).
   Номер версии приложений берётся из тега.
3. Новый установщик для Windows положи на сайт: скачай `RITM-Windows.exe` из выпуска или артефакта и
   замени им `public/downloads/RITM-Windows.exe`, затем запушь в `ritm-site`.

### Подпись Android-приложения

Android ставит обновление поверх старой версии, только если оба APK подписаны **одним и тем же ключом**.
Ключ (`ritm-release.jks`) и пароль к нему хранятся только у владельца — в репозитории их нет.
Потеряешь ключ — обновить приложение у людей не получится: им придётся удалить его и поставить заново.

Чтобы GitHub подписывал APK сам, добавь два секрета: Settings → Secrets and variables → Actions →
New repository secret.

- `ANDROID_KEYSTORE_BASE64` — файл ключа в base64:
  `base64 -w0 ritm-release.jks` (Linux), `base64 -i ritm-release.jks` (Mac),
  `[Convert]::ToBase64String([IO.File]::ReadAllBytes("ritm-release.jks"))` (PowerShell);
- `ANDROID_KEYSTORE_PASSWORD` — пароль ключа (псевдоним ключа — `ritm`).

Без секретов workflow соберёт `RITM-Android-unsigned.apk` и в выпуск его не положит. Такой файл
подписывают вручную (нужен `apksigner` из Android SDK build-tools или пакет `apksigner` в Ubuntu):

```
apksigner sign --ks ritm-release.jks --ks-key-alias ritm --out RITM-Android.apk RITM-Android-unsigned.apk
apksigner verify --print-certs RITM-Android.apk
```

### Без подписи: iPhone и Windows

- **Windows.** Установщик не подписан сертификатом издателя: он платный, от нескольких сотен долларов
  в год. Поэтому при первом запуске Windows SmartScreen показывает «Windows защитила компьютер» →
  «Подробнее» → «Выполнить в любом случае». Браузер тоже может спросить, сохранить ли редкий файл —
  «Сохранить». Предупреждения исчезнут, если подписать `.exe` сертификатом (`bundle.windows.signCommand`
  или `certificateThumbprint` в `src-tauri/tauri.conf.json`).
- Если WebView2 в Windows нет (бывает только на старых или урезанных сборках Windows 10), установщик
  сам скачает его у Microsoft — нужен интернет.
- **iPhone.** Apple позволяет ставить приложения не из App Store только с подписью Apple ID. Для обычных
  людей на сайте основной путь — «На экран „Домой“» в Safari. Файл `.ipa` — для тех, у кого есть компьютер:
  1. Установи [Sideloadly](https://sideloadly.io) на Windows или Mac (для Windows нужны ещё iTunes и
     iCloud с сайта Apple, не из Microsoft Store).
  2. Подключи iPhone кабелем, перетащи `RITM-iPhone.ipa` в Sideloadly, введи Apple ID → **Start**.
  3. На iPhone включи режим разработчика: Настройки → Конфиденциальность и безопасность → Режим
     разработчика. Затем доверься своему Apple ID: Основные → VPN и управление устройством.
  4. С бесплатным Apple ID подпись действует 7 дней — потом повтори шаг 2, данные сохранятся.

  Для App Store нужен Apple Developer Program (99 $ в год): проект `ios/` открывается в Xcode на Mac,
  дальше Product → Archive. Учти, что Apple может отклонить приложение, которое только показывает
  сайт. Чтобы подключить Apple Health, в Xcode добавь capability **HealthKit** (Signing & Capabilities).
  Без подписи с этой capability приложение работает, но Здоровье не подключится.

## Как проверить локально

- **Windows.** Нужны [Rust](https://rustup.rs) и Node.js. `npm run windows:dev` открывает окно с
  ritmru.ru. Установщик: `npm run windows:build` — получится
  `src-tauri/target/release/bundle/nsis/RITM_1.0.0_x64-setup.exe`. Собрать установщик для Windows
  можно и на Linux: `apt install mingw-w64 nsis`, `rustup target add x86_64-pc-windows-gnu`, затем
  `npx @tauri-apps/cli@2.13.1 build --target x86_64-pc-windows-gnu --bundles nsis`.
- **Android.** Нужны Android Studio или Android SDK и Java 21. `npx cap sync android`, затем
  `cd android && ./gradlew assembleDebug`, или `npx cap open android` и ▶ Run.
- **iPhone.** Нужен Mac с Xcode. `npx cap sync ios && npx cap open ios` → выбери свою команду в
  Signing & Capabilities → ▶ Run на подключённом iPhone.

Иконки берутся из `resources/icon.png` (1024×1024) и `resources/splash.png`. Пересоздать их можно так:
`npx capacitor-assets generate --android --ios --assetPath resources`, для Windows —
`npx @tauri-apps/cli@2.13.1 icon resources/icon.png -o src-tauri/icons` (лишние папки `android`, `ios`
и файлы `Square*.png` можно удалить).
