// Серверная функция Netlify: /api/telegram-webhook — сюда Telegram присылает всё, что пишут боту.
// Обязательно: ответить на pre_checkout_query в течение 10 секунд, иначе платёж отклоняется.
//
// Вебхук сайт ставит сам (см. netlify/lib/telegram-bot.mjs) — вручную по ссылке больше не нужно.
// Каждый запрос проверяется по секрету: подтверждение входа на сайт и восстановление покупки
// выполняются только для запросов, которые точно пришли от Telegram.
//
// Команды: /start (главное меню), /app, /apps (скачать приложения, APK — файлом прямо в чат),
// /pro (подписка и «Восстановить покупку»), /help, /legal. Плюс вход на сайт:
// /start login_<код> → кнопка «Подтвердить вход». «Старт», «меню», «начать» без слеша — то же, что /start.
//
// Все ссылки в кнопках — на рабочий адрес сайта (см. netlify/lib/site-url.mjs): если у домена
// слетят DNS или сертификат, кнопки сами переключатся на запасной адрес netlify.app.
import { botToken } from "../lib/telegram-auth.mjs";
import { tg, checkWebhookSecret, repairWebhook } from "../lib/telegram-bot.mjs";
import { workingBase, appUrlFor, netlifyBase } from "../lib/site-url.mjs";
import { ensureBotSetup } from "../lib/bot-setup.mjs";
import { sendApk } from "../lib/apk-send.mjs";
import { getLogin, confirmLogin } from "../lib/login-store.mjs";
import { getPro, restoreForUser } from "../lib/pro-store.mjs";
import { completeAiText } from "../lib/ai-chat.mjs";
import { loadUserState, saveUserState } from "../lib/voice-store.mjs";
import { runVoiceLog, DEFAULT_TZ } from "../lib/voice-log.mjs";
import { pushTaskReminders, reminderTz as reminderTzOf } from "../lib/reminder-push.mjs";
import { takeVoiceQuota } from "../lib/voice-store.mjs";
import { FREE_VOICE_LOGS } from "../lib/voice-log.mjs";
import { resolvePro } from "../lib/pro-check.mjs";
import { getStore } from "@netlify/blobs";

const SUPPORT_URL = "https://t.me/doltiii";
// Слова без слеша, которые люди пишут вместо команд (кнопка меню раньше называлась «Старт»)
const START_WORDS = new Set(["старт", "start", "начать", "меню", "menu", "/menu", "главное меню", "привет", "/привет"]);
const APPS_WORDS = new Set(["/apps", "/download", "/android", "скачать", "скачать приложение", "приложение", "android", "андроид", "apk"]);
const esc = (s) => String(s || "").replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
const dateRu = (ms) => new Date(ms).toLocaleDateString("ru-RU", { day: "numeric", month: "long", year: "numeric", timeZone: "Europe/Moscow" });

async function reminderTz(userId) {
  return (await reminderTzOf(userId)) || DEFAULT_TZ;
}

// Telegram повторяет обновление, если ответ не пришёл вовремя (долгий ответ ИИ). Без этой проверки
// одно и то же «съел банан, выпил воды» записывалось дважды. update_id у бота только растёт —
// храним последний обработанный на человека (один ключ, не копятся) и меняем его условной записью.
async function firstTimeUpdate(userId, updateId) {
  if (!Number.isFinite(Number(updateId))) return true;
  const s = getStore({ name: "ritm-voice", consistency: "strong" });
  const key = `lastupd:${userId}`;
  for (let i = 0; i < 4; i++) {
    const got = await s.getWithMetadata(key, { type: "json" }).catch(() => null);
    if (Number(got?.data?.id) >= Number(updateId)) return false;
    const res = await s.setJSON(key, { id: Number(updateId) }, got?.etag ? { onlyIfMatch: got.etag } : { onlyIfNew: true }).catch(() => null);
    if (!res || res.modified !== false) return true;
  }
  return true;
}

async function voiceReply(userId, text, username = "") {
  const [pro, tz] = await Promise.all([
    resolvePro(userId, { username }).catch(() => ({ active: false })),
    reminderTz(userId),
  ]);
  return runVoiceLog({
    text,
    tz,
    isPro: !!pro.active,
    completeAi: completeAiText,
    loadRecord: () => loadUserState(userId),
    saveRecord: ({ base, state }) => saveUserState(userId, { base, state, via: "voice:telegram" }),
    onTasksAdded: (payload) => pushTaskReminders(userId, payload),
    takeQuota: () => takeVoiceQuota(userId, FREE_VOICE_LOGS),
  });
}

export default async (req, context) => {
  const update = await req.json().catch(() => ({}));
  if (!botToken()) return new Response("ok");
  const origin = new URL(req.url).origin;
  // Запрос без нашего секрета: либо вебхук ставили вручную (без секрета) — тогда сразу
  // переставляем его с секретом, либо это подделка. В обоих случаях опасные действия не выполняем.
  const verified = checkWebhookSecret(req);
  if (!verified) await repairWebhook(origin, context).catch(() => {});
  // Оплата через Telegram: ответ нужен в течение 10 секунд — до любых других проверок
  if (update.pre_checkout_query) {
    await tg("answerPreCheckoutQuery", { pre_checkout_query_id: update.pre_checkout_query.id, ok: true });
    return new Response("ok");
  }

  const siteUrl = await workingBase(origin, context).catch(() => netlifyBase(context) || origin);
  const appUrl = appUrlFor(siteUrl);
  const fileBase = netlifyBase(context) || siteUrl; // откуда сервер сам берёт файлы (APK)
  const openButton = { text: "🚀 Открыть RITM", web_app: { url: appUrl } };
  const siteButton = { text: "🌐 Сайт RITM", url: siteUrl };
  const appsButton = { text: "📲 Скачать приложение", callback_data: "apps" };
  const proButton = { text: "💎 Pro", callback_data: "pro" };
  const supportButton = { text: "💬 Поддержка", url: SUPPORT_URL };
  const send = (chatId, text, keyboard) => tg("sendMessage", {
    chat_id: chatId, text, parse_mode: "HTML", link_preview_options: { is_disabled: true },
    reply_markup: keyboard ? { inline_keyboard: keyboard } : undefined,
  });
  const answer = (cq, text) => tg("answerCallbackQuery", { callback_query_id: cq.id, text }).catch(() => {});
  // Кнопка меню, команды и описание бота — сайт держит их сам (раз в 5 минут из планировщика);
  // здесь только подстраховка после ответа человеку, если планировщик ещё не успел
  const setupLater = () => { try { context?.waitUntil?.(ensureBotSetup({ origin, context }).catch(() => {})); } catch (e) { /* необязательно */ } };

  // Статус Pro одной строкой — в приветствии и в /pro
  const proLine = async (userId, username = "") => {
    // Те же источники Pro, что у приложения и голосового ввода — включая вечную Pro по ID и нику
    const p = await resolvePro(userId, { username }).catch(() => null);
    if (p?.active && !p.until) return "💎 Pro активна навсегда";
    if (p?.active) return `💎 Pro активна до <b>${dateRu(p.until)}</b>`;
    if (p?.until) return `Pro закончилась ${dateRu(p.until)}. Продлить можно в приложении.`;
    return "Сейчас бесплатный план. Pro снимает лимиты на ИИ и открывает полную статистику — от 150 ₽.";
  };
  const sendPro = async (chatId, userId, username = "") => send(chatId, [
    "<b>Подписка RITM Pro</b>",
    "",
    await proLine(userId, username),
    "",
    "Платил, а Pro не видна? Нажми «Восстановить покупку» — я перепроверю твои платежи. Если не найдётся — напиши в поддержку и приложи чек.",
  ].join("\n"), [
    [{ text: "🔄 Восстановить покупку", callback_data: "restore" }],
    [openButton],
    [supportButton],
  ]);

  // Главное меню: коротко, что это, статус Pro и четыре кнопки
  const sendStart = async (chatId, from = {}) => send(chatId, [
    from.first_name ? `👋 Привет, <b>${esc(from.first_name)}</b>!` : "👋 Привет!",
    "",
    "<b>RITM</b> — тренировки, питание и привычки в одном ритме.",
    "",
    "🏋️ Силовые и бег по плану под твою цель",
    "📸 Калории по фото, штрихкоду или тексту",
    "📅 Задачи и привычки — напоминания приходят сюда",
    "👥 Друзья, чат и совместные тренировки",
    "",
    await proLine(from.id, from.username || ""),
    "",
    "Жми <b>«Открыть RITM»</b>: минута на анкету — и программа с нормой калорий готовы. Аккаунт один в Telegram, на сайте и в приложениях.",
  ].join("\n"), [[openButton], [appsButton], [proButton, supportButton]]);

  // Приложения: Android — файлом прямо в чат (не зависит от браузера и домена), iPhone и Windows — ссылками
  const sendApps = (chatId) => send(chatId, [
    "📲 <b>RITM на телефоне и компьютере</b>",
    "",
    "🤖 <b>Android</b> — нажми «Файл для Android»: пришлю RITM-Android.apk прямо сюда. Нажми на файл → «Установить».",
    "🍏 <b>iPhone</b> — открой сайт в Safari → «Поделиться» → «На экран „Домой“».",
    "🪟 <b>Windows</b> — установщик по кнопке ниже.",
    "",
    "Аккаунт, Pro и все данные — те же, что здесь.",
  ].join("\n"), [
    [{ text: "🤖 Файл для Android", callback_data: "apk" }],
    [{ text: "🍏 iPhone", url: `${siteUrl}/app` }, { text: "🪟 Windows", url: `${siteUrl}/download/windows` }],
    [{ text: "🌐 Все способы на сайте", url: `${siteUrl}/#install` }],
    [openButton],
  ]);

  const browserApkButton = { text: "Не открывается? Скачать в браузере", url: `${siteUrl}/download/android` };
  const doApk = async (chatId) => {
    const r = await sendApk(chatId, { fileBase, replyMarkup: { inline_keyboard: [[browserApkButton]] } });
    if (!r.ok) {
      console.warn("apk", r.error);
      await send(chatId, "Не получилось прислать файл — скачай его по кнопке ниже. Если и так не выйдет, напиши в поддержку.", [[browserApkButton], [supportButton]]);
    }
  };

  try {
    // ---------- Нажатия кнопок ----------
    const cq = update.callback_query;
    if (cq) {
      const data = String(cq.data || "");
      if (data.startsWith("login:")) {
        if (!verified) {
          await answer(cq, "Бот обновляет подключение — нажми «Подтвердить вход» ещё раз через пару секунд");
        } else {
          const result = await confirmLogin(data.slice(6), cq.from);
          await answer(cq, result.ok ? "Готово! Возвращайся в RITM" : "Ссылка устарела — начни вход на сайте заново");
          if (cq.message?.chat?.id) {
            await tg("editMessageText", {
              chat_id: cq.message.chat.id,
              message_id: cq.message.message_id,
              text: result.ok
                ? "✅ Вход подтверждён.\n\nВозвращайся в браузер или приложение RITM — вход завершится сам через пару секунд."
                : "⌛ Эта ссылка для входа устарела. Вернись на сайт и нажми «Войти через Telegram» ещё раз.",
            }).catch(() => {});
          }
        }
      } else if (data === "apps") {
        await answer(cq);
        await sendApps(cq.message?.chat?.id || cq.from.id);
      } else if (data === "apk") {
        await answer(cq, "Отправляю файл…");
        await doApk(cq.message?.chat?.id || cq.from.id);
      } else if (data === "menu") {
        await answer(cq);
        await sendStart(cq.message?.chat?.id || cq.from.id, cq.from);
      } else if (data === "pro") {
        await answer(cq);
        await sendPro(cq.message?.chat?.id || cq.from.id, cq.from.id, cq.from?.username || "");
      } else if (data === "restore") {
        if (!verified) {
          await answer(cq, "Попробуй ещё раз через пару секунд");
        } else {
          await answer(cq, "Проверяю платежи…");
          const r = await restoreForUser(cq.from.id).catch(() => null);
          const chatId = cq.message?.chat?.id || cq.from.id;
          if (!r) await send(chatId, "Не получилось связаться с платёжным сервисом. Попробуй через пару минут.");
          else if (r.tooOften) await send(chatId, "Я только что проверял — подожди минуту и нажми ещё раз.");
          else if (r.granted > 0) await send(chatId, `✅ Нашёл оплату и восстановил Pro — она активна до <b>${dateRu(r.pro.until)}</b>.\n\nИзвини за неудобство 🙏`, [[openButton]]);
          else if (r.pro?.active) await send(chatId, `Всё в порядке: Pro активна до <b>${dateRu(r.pro.until)}</b>. Если в приложении она не видна — закрой и открой его заново.`, [[openButton]]);
          else await send(chatId, "Оплаченных платежей за твоим аккаунтом не нашлось. Если ты платил — напиши в поддержку и приложи чек из банка, вернём Pro вручную.", [[supportButton]]);
        }
      } else {
        await answer(cq);
      }
      return new Response("ok");
    }

    const msg = update.message;
    if (msg?.successful_payment) console.log("Оплачено через Telegram:", msg.from?.id, msg.successful_payment);
    const text = String(msg?.text || msg?.caption || "").trim();
    if (msg?.chat?.id && (msg.voice || msg.audio || msg.video_note) && !text) {
      await send(msg.chat.id, "Пока понимаю только текст, без расшифровки голосовых. Напиши, что записать, или настрой Быстрые команды: в приложении Настройки → «Голосовой ввод / Кнопка действия».", [[openButton]]);
      return new Response("ok");
    }
    if (!msg?.chat?.id || !text) return new Response("ok");
    // «/start@ИмяБота …» в группах — то же самое, что «/start …»
    const cmdText = text.replace(/^(\/\w+)@\w+/, "$1");
    const lower = cmdText.toLowerCase();
    const chatId = msg.chat.id;
    const from = msg.from || {};

    // ---------- Вход на сайт: /start login_<код> ----------
    const loginMatch = /^\/start\s+login_([A-Za-z0-9_-]{20,40})$/.exec(cmdText);
    if (loginMatch) {
      const login = await getLogin(loginMatch[1]);
      if (!login) {
        await send(chatId, "⌛ Ссылка для входа устарела. Вернись на сайт RITM и нажми «Войти через Telegram» ещё раз.", [[siteButton]]);
      } else {
        await send(chatId, [
          "🔐 <b>Вход в RITM на сайте</b>",
          "",
          "Нажми «Подтвердить вход», чтобы открыть веб-версию RITM под этим аккаунтом Telegram. Pro, друзья и все данные будут те же, что и в Mini App.",
          "",
          "Если ты сейчас не входил на сайт — просто проигнорируй это сообщение.",
        ].join("\n"), [[{ text: "✅ Подтвердить вход", callback_data: `login:${loginMatch[1]}` }]]);
      }
      return new Response("ok");
    }

    // ---------- Команды ----------
    // Ссылки t.me/<бот>?start=apps|apk|pro открывают нужный раздел сразу
    const startArg = /^\/start\s+(\S+)/.exec(lower)?.[1] || "";
    if (startArg === "apps" || startArg === "download") {
      await sendApps(chatId);
    } else if (startArg === "apk" || startArg === "android") {
      await doApk(chatId);
    } else if (startArg === "pro") {
      await sendPro(chatId, from.id, from.username || "");
    } else if (lower === "/start" || lower.startsWith("/start ") || START_WORDS.has(lower)) {
      await sendStart(chatId, from);
      setupLater();
    } else if (APPS_WORDS.has(lower)) {
      await sendApps(chatId);
    } else if (lower === "/app" || lower === "/open") {
      await send(chatId, "Открывай RITM и продолжай 💪", [[openButton], [appsButton]]);
    } else if (lower === "/pro" || lower === "/restore" || lower === "подписка") {
      await sendPro(chatId, from.id, from.username || "");
    } else if (lower === "/help" || lower === "помощь") {
      await send(chatId, [
        "<b>Что умеет RITM</b>",
        "",
        "🏋️ Силовые — фулбади под цель, гид по подходам с таймером отдыха и 3D-анимацией техники",
        "🏃 Бег — 3–4 пробежки в неделю: кроссы, длительная и интервалы",
        "🍎 Питание — норма КБЖУ, дневник по фото, тексту и штрихкоду, вода, рецепты",
        "📅 Календарь — задачи, повторы и привычки",
        "👥 Друзья — чат, совместные тренировки и общие цели",
        "🌅 Зарядка, дыхание, дневник, книги и челленджи",
        "🎙 Напиши мне, что сделал или что сделать — разнесу по разделам: «съел банан, выпил 2 стакана воды», «начни тренировку», «запиши в дневник: сегодня в 17:00 встреча», «выполнил все задачи»",
        "",
        "Данные одинаковые в Telegram, на сайте и в приложении на телефоне.",
        "",
        "Команды: /app — открыть, /apps — скачать приложение, /pro — подписка, /legal — документы.",
      ].join("\n"), [[openButton], [appsButton], [supportButton]]);
    } else if (lower === "/legal" || lower === "документы") {
      await send(chatId, "Документы RITM, тарифы и поддержка — ниже.", [
        [{ text: "Тарифы и оплата (оферта)", url: `${siteUrl}/offer` }],
        [{ text: "Политика конфиденциальности", url: `${siteUrl}/privacy` }],
        [{ text: "Пользовательское соглашение", url: `${siteUrl}/terms` }],
        [supportButton],
      ]);
    } else if (text.startsWith("/")) {
      await send(chatId, "Не знаю такой команды 🙂 Вот что есть: /start, /app, /apps, /pro, /help, /legal", [[openButton], [{ text: "☰ Главное меню", callback_data: "menu" }]]);
    } else if (msg.chat.type && msg.chat.type !== "private") {
      // В группах голосовой ввод не работает: чужие сообщения не должны попадать в дневник отправителя,
      // а ответы бота с его записями — всей группе
      if (msg.reply_to_message?.from?.is_bot) await send(chatId, "Записывать в дневник умею только в личных сообщениях — напиши мне напрямую 🙂", [[openButton]]);
    } else if (msg.photo || msg.document) {
      await send(chatId, "Фото еды распознаю в приложении: Питание → «Сфотографировать еду». Здесь понимаю текст, например «съел банан, выпил 2 стакана воды».", [[openButton]]);
    } else if (!verified) {
      await send(chatId, "Бот обновляет подключение — напиши то же самое ещё раз через пару секунд.");
    } else if (!(await firstTimeUpdate(from.id, update.update_id))) {
      // повтор того же сообщения от Telegram — уже записано
    } else {
      // Свободный текст — голосовое управление: еда, вода, тренировка, бег, задачи и встречи, привычки, дневник, покупки
      const result = await voiceReply(from.id, text, from.username || "");
      if (result.ok) {
        // «Начни тренировку» — кнопка открывает Mini App сразу на тренировке (?voice=workout)
        const withParam = (param) => { try { const u = new URL(appUrl); u.searchParams.set("voice", param); return u.toString(); } catch { return appUrl; } };
        const intentButton = result.intent === "startWorkout" ? { text: "🏋️ Начать тренировку", web_app: { url: withParam("workout") } }
          : result.intent === "startRun" ? { text: "🏃 Начать пробежку", web_app: { url: withParam("run") } } : null;
        await send(chatId, esc(result.summary), intentButton ? [[intentButton], [openButton]] : [[openButton]]);
      }
      else await send(chatId, esc(result.message || "Не получилось записать. Попробуй ещё раз или открой приложение."), [[openButton], [supportButton]]);
    }
  } catch (err) {
    console.error("telegram-webhook", err);
  }
  return new Response("ok", { status: 200 });
};

export const config = { path: "/api/telegram-webhook", method: "POST" };
