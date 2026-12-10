// Чтение и запись state того же формата, что netlify/functions/state.mjs
// (хранилище ritm-data, ключ user:<telegramId>).
import { getStore } from "@netlify/blobs";

const MAX_BYTES = 4_500_000;
const store = () => globalThis.__ritmDataStore || getStore({ name: "ritm-data", consistency: "strong" });

export async function loadUserState(userId) {
  return (await store().get(`user:${userId}`, { type: "json" }).catch(() => null)) || null;
}

// base — updatedAt, который мы видели. Если на сервере уже другая версия, { ok: false, conflict: true }.
// Запись условная (onlyIfMatch по etag): раньше проверка и запись шли раздельно, и параллельное сохранение
// приложения терялось молча. Версия записи — не старше прочитанной и не из прошлого: голосовой разбор
// занимает секунды, и метка времени начала запроса проигрывала правкам, сделанным за это время в приложении.
export async function saveUserState(userId, { base, state, via = "voice" }) {
  const s = store();
  const key = `user:${userId}`;
  let cur = null;
  let etag = null;
  if (typeof s.getWithMetadata === "function") {
    const got = await s.getWithMetadata(key, { type: "json" });
    cur = got?.data ?? null;
    etag = got?.etag ?? null;
  } else {
    cur = await s.get(key, { type: "json" });
  }
  if (cur?.state && cur.updatedAt !== base) return { ok: false, conflict: true, updatedAt: cur.updatedAt };
  const updatedAt = Math.max(Date.now(), (Number(base) || 0) + 1, Number(state.updatedAt) || 0);
  const record = { updatedAt, state: { ...state, updatedAt }, savedAt: Date.now(), via };
  if (JSON.stringify(record).length > MAX_BYTES) return { ok: false, error: "too_large" };
  const opts = etag ? { onlyIfMatch: etag } : cur ? undefined : { onlyIfNew: true };
  const res = await s.setJSON(key, record, opts);
  if (res && res.modified === false) return { ok: false, conflict: true };
  return { ok: true, updatedAt };
}

// Серверный счётчик бесплатных голосовых записей: ключ на человека и московскую дату, атомарно.
// Возвращает { ok, used }: ok=false — лимит на сегодня исчерпан (запрос не засчитывается).
const quotaStore = () => globalThis.__ritmVoiceQuotaStore || getStore({ name: "ritm-voice", consistency: "strong" });
const moscowDay = () => new Intl.DateTimeFormat("en-CA", { timeZone: "Europe/Moscow" }).format(new Date());
export async function takeVoiceQuota(userId, limit) {
  const s = quotaStore();
  const key = `quota:${userId}:${moscowDay()}`;
  for (let i = 0; i < 6; i++) {
    const got = typeof s.getWithMetadata === "function" ? await s.getWithMetadata(key, { type: "json" }) : { data: await s.get(key, { type: "json" }) };
    const used = Number(got?.data?.used) || 0;
    if (used >= limit) return { ok: false, used };
    const res = await s.setJSON(key, { used: used + 1 }, got?.etag ? { onlyIfMatch: got.etag } : got?.data ? undefined : { onlyIfNew: true });
    if (!res || res.modified !== false) return { ok: true, used: used + 1 };
  }
  return { ok: true, used: limit };
}
