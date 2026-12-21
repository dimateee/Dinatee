# ШСО «Авангард» на Netlify

Это та же программа, что и `vsks-app`, собранная для Netlify:

- `public/` — сайт;
- `netlify/functions/api.mjs` — сервер (вход, расписание, посещаемость и всё остальное). База хранится в **Netlify Blobs**, отдельная база данных не нужна;
- `netlify.toml`, `package.json` — настройки.

> **Важно.** Перетаскивание папки в Netlify (Netlify Drop, «Deploy manually») выкладывает только страницы, без сервера: сайт откроется, но войти будет нельзя. Выкладывайте одним из двух способов ниже.

## Способ 1 — через GitHub (проще всего)

1. Зайдите на app.netlify.com → **Add new project** (или *Add new site*) → **Import an existing project** → **GitHub**.
2. Выберите репозиторий с сайтом и ветку, в которой лежит папка `vsks-netlify`.
3. В настройках сборки укажите:
   - **Base directory:** `vsks-netlify`
   - **Build command:** оставьте пустым
   - **Publish directory:** `vsks-netlify/public` (Netlify обычно подставляет сам из `netlify.toml`)
   - **Functions directory:** `vsks-netlify/netlify/functions`
4. Нажмите **Deploy**.
5. Задайте пароль администратора: **Project configuration → Environment variables → Add a variable**: `ADMIN_PASSWORD` = ваш пароль (не короче 6 символов).
6. **Deploys → Trigger deploy → Deploy project**, чтобы пароль подхватился.
7. Откройте адрес сайта (`https://…netlify.app`) и войдите: логин `admin`, пароль — из шага 5.

## Способ 2 — с компьютера через Netlify CLI

Нужен Node.js 18+.

```bash
cd vsks-netlify
npm install
npx netlify-cli login
npx netlify-cli deploy --prod
```

При первом запуске CLI предложит создать сайт. Затем задайте `ADMIN_PASSWORD` (как в шаге 5 выше) и выполните `npx netlify-cli deploy --prod` ещё раз.

## Переменные окружения

- `ADMIN_PASSWORD` — пароль администратора (**обязательно**, без него админ не создаётся). Если поменять — новый пароль начнёт действовать сразу.
- `ADMIN_LOGIN` — логин администратора (по умолчанию `admin`).
- `INVITE_CODE` — код приглашения: без него посторонние не зарегистрируются.
- `BOT_TOKEN` — токен бота от @BotFather, включает вход через Telegram. Кнопку «Отряд» в боте настройте в @BotFather: `/setmenubutton` → адрес сайта.
- `ORG_NAME` — название оператора персональных данных в тексте согласия.

## Что отличается от версии с обычным сервером

- Файлы, загружаемые в методичку через сайт, — **не больше 5 МБ** (ограничение Netlify). Большие файлы добавляйте ссылкой (кнопка «+ Ссылка»). Встроенные файлы методички лежат в `public/metodichka` и ограничения не имеют.
- Поиск по тексту загруженных PDF на Netlify не работает (нет `pdftotext`); Word и презентации ищутся.
- Данные лежат в хранилище Netlify Blobs проекта (раздел **Blobs**, хранилище `vsks`). Резервную копию можно скачать там же.
- Серверы Netlify находятся за пределами РФ — учитывайте это для персональных данных школьников (152-ФЗ).
