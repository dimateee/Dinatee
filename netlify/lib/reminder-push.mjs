// Голосом добавили задачу/встречу со временем — сразу кладём её в ritm-reminders, чтобы бот
// напомнил, даже если Mini App ещё не открывали. Формат записей — как у App.jsx (reminder-register):
// { id: "<дата>:<id задачи>", text, time, repeat: { type: "once", date }, done, log }.
// Плюс запись «<id>:pre» на remindBefore минут раньше. Когда приложение откроется, оно
// перерегистрирует весь список само (и тоже добавит «:pre») — дубля не будет: ключ-замок
// в reminder-scheduler.mjs строится по id.
import { getStore } from "@netlify/blobs";
import { timeMinus, validTz, DEFAULT_TZ } from "./voice-log.mjs";

const remStore = () => globalThis.__ritmReminderStore || getStore("ritm-reminders");

export function reminderEntriesFor(date, task) {
  if (!task?.time) return [];
  const base = { id: `${date}:${task.id}`, text: String(task.text || ""), time: task.time, repeat: { type: "once", date }, done: !!task.done, log: {} };
  const out = [base];
  const pre = task.remindBefore ? timeMinus(task.time, task.remindBefore) : null;
  if (pre) out.push({ ...base, id: `${base.id}:pre`, time: pre, text: `Через ${task.remindBefore} мин: ${base.text}` });
  return out;
}

// Часовой пояс человека из настроек напоминаний (их регистрирует приложение) — или null
export async function reminderTz(userId, store = remStore()) {
  try {
    let rec = await store.get(`user:${userId}`, { type: "json" });
    if (typeof rec === "string") rec = JSON.parse(rec);
    return validTz(rec?.timezone);
  } catch { return null; }
}

export async function pushTaskReminders(userId, { tasks = [], tz = DEFAULT_TZ } = {}, store = remStore()) {
  const entries = tasks.flatMap(({ date, task }) => reminderEntriesFor(date, task));
  if (!entries.length || !userId) return { ok: true, added: 0 };
  const key = `user:${userId}`;
  let rec = await store.get(key, { type: "json" }).catch(() => null);
  if (typeof rec === "string") { try { rec = JSON.parse(rec); } catch { rec = null; } }
  // Новая запись (человек ещё не открывал приложение): только напоминания о задачах. Раньше пустые
  // настройки означали «всё включено», и бот начинал каждое утро слать непрошеный «План на день».
  const base = rec && typeof rec === "object" ? rec : {
    userId: Number(userId), chatId: Number(userId), firstName: "", username: "",
    timezone: validTz(tz) || DEFAULT_TZ, reminders: { enabled: true, plan: false, training: false, tasks: true }, tasks: [], trainingByDay: {},
  };
  const ids = new Set(entries.map((e) => e.id));
  const list = [...(Array.isArray(base.tasks) ? base.tasks : []).filter((t) => !ids.has(t.id)), ...entries].slice(-500);
  await store.set(key, JSON.stringify({ ...base, tasks: list, updatedAt: Date.now() }));
  return { ok: true, added: entries.length };
}
