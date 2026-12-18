import { getStore } from "@netlify/blobs";
import { ensureBotSetup } from "../lib/bot-setup.mjs";

// Хук для тестов — позволяет подменить реальный Netlify Blobs на фейковый стор
// в памяти (тот же приём, что и в netlify/lib/promo-store.mjs).
const remStore = () => globalThis.__ritmReminderStore || getStore("ritm-reminders");

const env = (key) => globalThis.Netlify?.env?.get(key) ?? process.env[key];
const botToken = () => String(env("BOT_TOKEN") || "").trim().replace(/^["']+|["']+$/g, "").replace(/^bot(?=\d)/i, "");
const api = (method) => `https://api.telegram.org/bot${botToken()}/${method}`;

function partsInZone(date, timeZone) {
  const parts = new Intl.DateTimeFormat("en-GB", {
    timeZone, year:"numeric", month:"2-digit", day:"2-digit", hour:"2-digit", minute:"2-digit", weekday:"short", hour12:false
  }).formatToParts(date);
  const out = Object.fromEntries(parts.filter(p => p.type !== "literal").map(p => [p.type, p.value]));
  return { year:Number(out.year), month:Number(out.month), day:Number(out.day), hour:Number(out.hour), minute:Number(out.minute), weekday:out.weekday };
}
const wd = { Mon:0, Tue:1, Wed:2, Thu:3, Fri:4, Sat:5, Sun:6 };
const keyOf = (p) => `${p.year}-${String(p.month).padStart(2,"0")}-${String(p.day).padStart(2,"0")}`;

function occurs(task, p) {
  const r = task?.repeat || { type:"daily" };
  if (r.type === "once") return r.date === keyOf(p);
  if (r.type === "daily") return true;
  if (r.type === "weekly") return Array.isArray(r.days) && r.days.includes(wd[p.weekday]);
  if (r.type === "monthly") return p.day === Number(r.day);
  if (r.type === "yearly") return p.month - 1 === Number(r.month) && p.day === Number(r.day);
  if (r.type === "interval") {
    const start = new Date(`${r.start || keyOf(p)}T00:00:00Z`);
    const cur = new Date(`${keyOf(p)}T00:00:00Z`);
    const diff = Math.floor((cur-start)/86400000);
    return diff >= 0 && diff % Math.max(1, Number(r.every)||1) === 0;
  }
  return false;
}

function due(task, p) { return !!task?.time && task.time === `${String(p.hour).padStart(2,"0")}:${String(p.minute).padStart(2,"0")}`; }

async function send(chatId, text) {
  if (!botToken()) return false;
  try {
    const r = await fetch(api("sendMessage"), { method:"POST", headers:{"content-type":"application/json"}, body:JSON.stringify({ chat_id:chatId, text }), signal: AbortSignal.timeout(10000) });
    return r.ok;
  } catch (e) {
    return false;
  }
}

// Неверный пояс («MSK», «GMT+3») раньше бросал ошибку и обрывал рассылку всем, кто дальше по списку
function zoneOf(tz) {
  const z = String(tz || "").trim();
  if (!z) return "Europe/Moscow";
  try { new Intl.DateTimeFormat("en-GB", { timeZone: z }); return z; } catch (e) { return "Europe/Moscow"; }
}

// Обходим людей пачками по 8 параллельно: при сотнях людей последовательный обход
// не успевал за минуту, и напоминания «съезжали» на следующие минуты
async function eachLimited(items, limit, fn) {
  let i = 0;
  const worker = async () => { while (i < items.length) { const item = items[i++]; await fn(item); } };
  await Promise.all(Array.from({ length: Math.min(limit, items.length) }, worker));
}

// Netlify иногда запускает scheduled-функцию на одну и ту же минуту больше одного раза
// (повторная попытка при медленном ответе, пересечение границы тика и т.п.) — именно
// это и приводило к двойным сообщениям: раньше отметка «уже отправлено» читалась и
// писалась одним куском в конце цикла по пользователю, и два параллельных запуска
// успевали оба пройти проверку «ещё не отправлено» до того, как кто-то из них это
// записал. Теперь вместо чтения/изменения/записи одного общего объекта используем
// отдельный ключ-замок на каждое письмо с условной записью `onlyIfNew` — это атомарная
// операция на стороне Netlify Blobs: кто первый создал ключ, тот и отправляет, второй
// увидит `modified:false` и тихо пропустит отправку, даже если оба процесса работают
// одновременно.
async function claim(store, key) {
  try {
    const r = await store.set(key, "1", { onlyIfNew: true });
    return !!r?.modified;
  } catch (e) {
    return false; // при сбое лучше пропустить отправку, чем рискнуть дублем
  }
}

// Раз в сутки подчищаем вчерашние и более старые замки, чтобы список ключей в сторе
// не рос бесконечно. Делаем это не в каждом тике, а один раз в день в фиксированную
// минуту — list+delete заметно дороже одной условной записи.
async function cleanupOldLocks(store, today) {
  const { blobs = [] } = await store.list({ prefix: "lock:" }).catch(() => ({ blobs: [] }));
  await Promise.all(
    blobs
      .filter((b) => {
        const date = b.key.slice("lock:".length, "lock:".length + 10);
        return date && date !== today && date < today;
      })
      .map((b) => store.delete(b.key).catch(() => {}))
  );
}

// Напоминания шлёт только основной сайт. Блокировки от дублей (claim) работают внутри одного сайта:
// у каждого сайта Netlify своё хранилище Blobs. После переезда на новый сайт старый продолжал жить
// со своим BOT_TOKEN и своей копией ritm-reminders — и каждое утро человек получал одно и то же
// сообщение по разу с каждого сайта. Основной адрес — REMINDERS_SITE_URL, по умолчанию ritmru.ru;
// «www.» не учитывается. Если адрес сайта неизвестен (локальный запуск, тесты) — работаем как раньше.
const hostOf = (u) => { try { return new URL(u).hostname.toLowerCase().replace(/^www\./, ""); } catch (e) { return ""; } };
const primaryHost = () => hostOf(String(env("REMINDERS_SITE_URL") || "https://ritmru.ru").trim());

export default async (req, context) => {
  const self = hostOf(context?.site?.url || env("URL") || "");
  const primary = primaryHost();
  if (self && primary && self !== primary) {
    return new Response(`skip: reminders are sent by ${primary}, this site is ${self}`, { status: 200 });
  }
  const store = remStore();
  const now = new Date();
  // Раз в 5 минут — проверить, что бот подключён к сайту (вебхук, кнопка меню): если вебхук
  // сбился или у домена слетели DNS, бот снова начнёт отвечать без чьих-либо действий
  if (now.getUTCMinutes() % 5 === 0) {
    await ensureBotSetup({ context, refresh: true }).catch((e) => console.warn("bot-setup", e?.message || e));
  }
  // Только записи людей: без префикса list() тянул и все замки отправленных сообщений за сутки
  const { blobs = [] } = await store.list({ prefix: "user:" });
  const todayUtc = keyOf(partsInZone(now, "UTC"));
  let sent = 0;
  await eachLimited(blobs, 8, async (item) => {
    try {
    if (!item.key.startsWith("user:")) return;
    const raw = await store.get(item.key, { type:"json" }).catch(() => null);
    if (!raw?.userId) return;
    const p = partsInZone(now, zoneOf(raw.timezone));
    const cfg = { enabled:true, plan:true, training:true, tasks:true, planTime:"08:00", trainingTime:"18:00", ...(raw.reminders || {}) };
    if (!cfg.enabled) return;
    const today = keyOf(p);
    const lockPrefix = `lock:${today}:${raw.userId}:${p.hour}:${p.minute}`;
    const sendOnce = async (kind, text) => {
      if (!(await claim(store, `${lockPrefix}:${kind}`))) return;
      if (await send(raw.chatId, text)) sent++;
    };

    if (cfg.plan && cfg.planTime === `${String(p.hour).padStart(2,"0")}:${String(p.minute).padStart(2,"0")}`) {
      const tasks = (raw.tasks || []).filter(t => occurs(t,p) && !t.done);
      const training = raw.trainingByDay?.[String(wd[p.weekday])] || "";
      await sendOnce("plan", `🌅 RITM · План на день\n\nЗадач сегодня: ${tasks.length}.\n${training ? `🏋️ Сегодня: ${training}` : "Сегодня тренировки по плану нет."}\n\nОткрой RITM и начни с главного.`);
    }

    if (cfg.training && cfg.trainingTime === `${String(p.hour).padStart(2,"0")}:${String(p.minute).padStart(2,"0")}`) {
      const training = raw.trainingByDay?.[String(wd[p.weekday])] || "";
      if (training) await sendOnce("training", `🏋️ RITM · Время тренировки\n\nСегодня по плану: ${training}.\n\nГотов начать?`);
    }

    if (cfg.tasks) {
      for (const t of (raw.tasks || [])) {
        if (!occurs(t,p) || !due(t,p)) continue;
        if (t.done && (t.repeat?.type === "once" || !t.repeat)) continue;
        await sendOnce(`task:${t.id}`, `⏰ RITM · Задача\n\n${t.text || "Пора выполнить задачу."}`);
      }
    }
    } catch (e) { console.error("reminder", item.key, e?.message || e); }
  });

  // Фиксированное окно в начале суток по UTC — не зависит от часовых поясов пользователей.
  if (now.getUTCHours() === 3 && now.getUTCMinutes() === 0) await cleanupOldLocks(store, todayUtc);

  return new Response(`ok ${sent}`, { status:200 });
};

export const config = { schedule: "* * * * *" };
