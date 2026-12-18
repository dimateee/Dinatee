// Настройка бота в Telegram, которую раньше делали руками в BotFather, — теперь её держит сам сайт:
//   - вебхук (куда Telegram шлёт сообщения боту) — на постоянный адрес netlify.app;
//   - кнопка меню слева от поля ввода — «Открыть RITM», ведёт на рабочий адрес Mini App.
//     Раньше она могла вести на старый проект или на домен с отвалившимся DNS: приложение не
//     открывалось, а напоминания записывались в хранилище старого сайта (и приходили дважды);
//   - список команд и описание бота («Что умеет этот бот?» до нажатия «Запустить»).
// Команды и описание отправляются только когда меняется их текст здесь, кнопка меню — когда
// меняется адрес. Если поправить описание в BotFather, сайт его не перезапишет, пока текст ниже тот же.
//
// Вызывается раз в 5 минут из планировщика напоминаний и из /api/health.
import crypto from "node:crypto";
import { getStore } from "@netlify/blobs";
import { botToken, tokenProblem } from "./telegram-auth.mjs";
import { tg, ensureWebhook } from "./telegram-bot.mjs";
import { workingBase, appUrlFor } from "./site-url.mjs";

const store = () => globalThis.__ritmAuthStore || getStore({ name: "ritm-auth", consistency: "strong" });

export const COMMANDS = [
  { command: "start", description: "Главное меню RITM" },
  { command: "app", description: "Открыть приложение" },
  { command: "apps", description: "Скачать на Android, iPhone или Windows" },
  { command: "pro", description: "Подписка Pro и восстановление покупки" },
  { command: "help", description: "Что умеет RITM" },
  { command: "legal", description: "Документы и поддержка" },
];

export const MENU_BUTTON_TEXT = "Открыть RITM";

// «Что умеет этот бот?» — видно в пустом чате до первого «Запустить» (до 512 символов)
export const DESCRIPTION = [
  "RITM — тренировки, питание и привычки в одном ритме.",
  "",
  "🏋️ Программа силовых и бега под твою цель",
  "📸 Калории по фото, штрихкоду или тексту",
  "📅 Задачи и привычки с напоминаниями прямо в Telegram",
  "👥 Друзья, чат и совместные тренировки",
  "",
  "Нажми «Запустить» — через минуту программа и норма калорий будут готовы.",
].join("\n");
// Короткое описание — в профиле бота и при пересылке ссылки (до 120 символов)
export const SHORT_DESCRIPTION = "Тренировки, питание и привычки. В Telegram, на сайте и в приложениях для Android, iPhone и Windows.";

const hash = (v) => crypto.createHash("sha1").update(JSON.stringify(v)).digest("hex").slice(0, 12);

export async function ensureBotSetup({ origin, context, force = false, refresh = false } = {}) {
  if (tokenProblem(botToken())) return { ok: false, error: "no_token" };
  const [webhook, base] = await Promise.all([
    ensureWebhook(origin, { context, recheck: true }).catch((e) => ({ ok: false, error: String(e?.message || e) })),
    workingBase(origin, context, { refresh }),
  ]);
  const appUrl = appUrlFor(base);
  const want = { menu: appUrl, commands: hash(COMMANDS), texts: hash([DESCRIPTION, SHORT_DESCRIPTION]) };
  const done = (await store().get("bot-setup", { type: "json" }).catch(() => null)) || {};
  const next = { ...done };
  const changed = [];

  if (/^https:\/\//.test(appUrl) && (force || done.menu !== want.menu)) {
    const r = await tg("setChatMenuButton", { menu_button: { type: "web_app", text: MENU_BUTTON_TEXT, web_app: { url: appUrl } } });
    if (r?.ok) { next.menu = want.menu; changed.push("menu"); }
  }
  if (force || done.commands !== want.commands) {
    const r = await tg("setMyCommands", { commands: COMMANDS });
    if (r?.ok) { next.commands = want.commands; changed.push("commands"); }
  }
  if (force || done.texts !== want.texts) {
    const [a, b] = await Promise.all([
      tg("setMyDescription", { description: DESCRIPTION }),
      tg("setMyShortDescription", { short_description: SHORT_DESCRIPTION }),
    ]);
    if (a?.ok && b?.ok) { next.texts = want.texts; changed.push("texts"); }
  }
  if (changed.length) await store().setJSON("bot-setup", { ...next, at: Date.now() }).catch(() => {});
  return { ok: !!webhook?.ok, webhook, base, appUrl, changed };
}
