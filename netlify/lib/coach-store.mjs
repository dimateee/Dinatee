// «Режим тренера» — Netlify Blobs, хранилище "ritm-coach".
// Ключи:
//   team:<coachId>               — команда тренера: название, инвайт-код, спортсмены, приглашения,
//                                  удалённые тренером (banned), задания (бег и силовые)
//   chatmeta:<coachId>           — время последних сообщений: общий чат и личные (для точек «новое»)
//   ai:<coachId>                 — сколько раз сегодня тренер просил ИИ составить программу
//   invite:<code>                — инвайт-код из ссылки t.me/<бот>?startapp=coach_<code> → coachId
//   pending:<username>           — приглашения по @username для тех, кто ещё ни разу не открывал RITM
//                                  (username в нижнем регистре, без @); при первом входе такого
//                                  человека они переезжают в его список приглашений
//   athlete:<id>                 — у спортсмена: в каких он командах и какие приглашения ждут ответа
//   reports:<coachId>:<athleteId>— отчёты спортсмена этому тренеру (бег с треком, силовые), без картинок
//   img:<coachId>:<athleteId>:<reportId> — скриншот к отчёту (отдельно: список отчётов остаётся лёгким)
//   chat:<coachId>:team          — общий чат команды
//   chat:<coachId>:dm:<athleteId>— личный чат тренера со спортсменом (сообщения и рекомендации)
// Права (кто что может читать и писать) проверяет coach-handler.mjs — здесь только данные.
//
// Все изменения — через update(): прочитать вместе с etag, поменять копию, записать «только если
// никто не успел изменить» (onlyIfMatch) и повторить при конфликте. Раньше запись шла целиком
// поверх: пять одновременных вступлений по ссылке оставляли в команде одного человека, а обычные
// сообщения в чате затирали только что сохранённые задания тренера.
import crypto from "node:crypto";
import { getStore } from "@netlify/blobs";

const store = () => globalThis.__ritmCoachStore || getStore({ name: "ritm-coach", consistency: "strong" });
export const MAX_ATHLETES = 200;
export const MAX_PLANS = 80;
export const MAX_REPORTS = 80;
export const MAX_MESSAGES = 300;
export const MAX_INVITED = 100;
export const MAX_BANNED = 500;
export const MAX_REPORTS_PER_DAY = 20;

const sid = (v) => String(v ?? "");
export const normUsername = (u) => String(u || "").trim().replace(/^@+/, "").replace(/^https?:\/\/t\.me\//i, "").toLowerCase().replace(/[^a-z0-9_]/g, "").slice(0, 32);
const getJ = async (key) => (await store().get(key, { type: "json" }).catch(() => null)) || null;
const setJ = (key, v) => store().setJSON(key, v);
const del = (key) => store().delete(key).catch(() => {});
export const newId = (p = "") => `${p}${Date.now().toString(36)}${crypto.randomBytes(3).toString("hex")}`;
const clone = (v) => JSON.parse(JSON.stringify(v));
const pause = (ms) => new Promise((r) => setTimeout(r, ms));

export class BusyError extends Error { constructor() { super("busy"); this.code = "busy"; } }

// Атомарное изменение ключа. fn(draft) меняет копию и может вернуть false — «ничего не менять».
// fn может выполниться несколько раз (при конфликте), поэтому побочных эффектов в ней быть не должно.
// create() — значение по умолчанию, если ключа ещё нет; без него отсутствующий ключ не создаётся.
export async function update(key, fn, { create } = {}) {
  const st = store();
  for (let attempt = 0; attempt < 10; attempt++) {
    let cur = null;
    let etag = null;
    if (typeof st.getWithMetadata === "function") {
      const got = await st.getWithMetadata(key, { type: "json" }).catch(() => null);
      cur = got?.data ?? null;
      etag = got?.etag ?? null;
    } else {
      cur = await getJ(key);
    }
    if (cur == null && !create) return { value: null, changed: false, result: undefined };
    const draft = cur == null ? create() : clone(cur);
    const result = await fn(draft);
    if (result === false) return { value: cur, changed: false, result };
    const opts = etag ? { onlyIfMatch: etag } : cur == null ? { onlyIfNew: true } : undefined;
    const res = await st.setJSON(key, draft, opts);
    if (!res || res.modified !== false) return { value: draft, changed: true, result };
    await pause(10 + Math.random() * 30 * (attempt + 1));
  }
  throw new BusyError();
}

// ===== Команда =====
export const getTeam = (coachId) => getJ(`team:${sid(coachId)}`);
export const updateTeam = (coachId, fn) => update(`team:${sid(coachId)}`, (t) => fn(normTeam(t)));
function normTeam(t) {
  t.athletes = t.athletes || [];
  t.invited = t.invited || [];
  t.plans = t.plans || [];
  t.banned = t.banned || [];
  return t;
}

function randomCode() {
  // только a-z0-9: Telegram пропускает в start_param буквы, цифры, _ и -, а приложение приводит его к нижнему регистру
  const abc = "abcdefghjkmnpqrstuvwxyz23456789";
  const b = crypto.randomBytes(10);
  return Array.from(b, (x) => abc[x % abc.length]).join("");
}
async function reserveInviteCode(coachId) {
  for (let i = 0; i < 5; i++) {
    const code = randomCode();
    const res = await store().setJSON(`invite:${code}`, { coachId: sid(coachId), at: Date.now() }, { onlyIfNew: true });
    if (!res || res.modified !== false) return code;
  }
  throw new BusyError();
}
// Новый код ссылки: сначала занимаем новый ключ, потом меняем код в команде, и только после этого удаляем старый
export async function regenInviteCode(coachId) {
  const code = await reserveInviteCode(coachId);
  let old = "";
  const r = await updateTeam(coachId, (t) => { old = t.inviteCode; t.inviteCode = code; });
  if (!r.changed) { await del(`invite:${code}`); return null; }
  if (old && old !== code) await del(`invite:${old}`);
  return code;
}
export async function createTeam(coach, name) {
  const existing = await getTeam(coach.id);
  if (existing) return existing;
  const code = await reserveInviteCode(coach.id);
  const r = await update(`team:${sid(coach.id)}`, () => {}, {
    create: () => ({
      coachId: sid(coach.id),
      coachName: String(coach.firstName || "").slice(0, 80),
      coachUsername: String(coach.username || "").slice(0, 64),
      name: String(name || "").trim().slice(0, 60) || "Моя команда",
      inviteCode: code,
      athletes: [],
      invited: [],
      banned: [],
      plans: [],
      createdAt: Date.now(),
    }),
  });
  // Команду успел создать параллельный запрос — наш код ссылки не нужен
  if (r.value.inviteCode !== code) await del(`invite:${code}`);
  return r.value;
}
export const getInvite = (code) => getJ(`invite:${String(code || "").toLowerCase().replace(/[^a-z0-9]/g, "")}`);

// ===== Отметки последних сообщений и лимит ИИ — отдельные ключи, чтобы не переписывать команду =====
export async function getChatMeta(coachId, team) {
  const m = await getJ(`chatmeta:${sid(coachId)}`);
  return m || team?.chatMeta || { team: 0, dm: {} };
}
export async function touchChatMeta(coachId, channel, athleteId, at) {
  await update(`chatmeta:${sid(coachId)}`, (m) => {
    m.dm = m.dm || {};
    if (channel === "team") m.team = Math.max(m.team || 0, at);
    else m.dm[sid(athleteId)] = Math.max(m.dm[sid(athleteId)] || 0, at);
  }, { create: () => ({ team: 0, dm: {} }) });
}
export async function aiUsedToday(coachId, day) {
  const a = await getJ(`ai:${sid(coachId)}`);
  return a?.date === day ? a.count || 0 : 0;
}
export async function bumpAi(coachId, day) {
  const r = await update(`ai:${sid(coachId)}`, (a) => {
    if (a.date !== day) { a.date = day; a.count = 0; }
    a.count = (a.count || 0) + 1;
  }, { create: () => ({ date: day, count: 0 }) });
  return r.value.count;
}

// ===== Спортсмен =====
export async function getAthlete(id) {
  const a = await getJ(`athlete:${sid(id)}`);
  return { teams: [], invites: [], ...(a || {}) };
}
const updateAthlete = (id, fn) => update(`athlete:${sid(id)}`, (a) => { a.teams = a.teams || []; a.invites = a.invites || []; return fn(a); }, { create: () => ({ teams: [], invites: [] }) });

// { ok, added } — added: приглашение новое (только тогда стоит писать человеку в бота)
export async function addInvite(athleteId, coachId, via) {
  let code = null;
  const r = await updateAthlete(athleteId, (a) => {
    if (a.teams.includes(sid(coachId))) { code = "already_member"; return false; }
    if (a.invites.some((x) => x.coachId === sid(coachId))) return false;
    a.invites.push({ coachId: sid(coachId), via, at: Date.now() });
  });
  return code ? { ok: false, code } : { ok: true, added: r.changed };
}
export async function removeInvite(athleteId, coachId) {
  await updateAthlete(athleteId, (a) => {
    if (!a.invites.some((x) => x.coachId === sid(coachId))) return false;
    a.invites = a.invites.filter((x) => x.coachId !== sid(coachId));
  });
}
export async function addPendingUsername(username, coachId) {
  await update(`pending:${normUsername(username)}`, (p) => {
    p.coaches = p.coaches || [];
    if (p.coaches.some((c) => c.coachId === sid(coachId))) return false;
    p.coaches.push({ coachId: sid(coachId), at: Date.now() });
  }, { create: () => ({ coaches: [] }) });
}
export async function removePendingUsername(username, coachId) {
  const key = `pending:${normUsername(username)}`;
  const r = await update(key, (p) => {
    p.coaches = (p.coaches || []).filter((c) => c.coachId !== sid(coachId));
  });
  if (r.changed && !r.value.coaches.length) await del(key);
}
// Вызывается на каждый вход: приглашения, отправленные «на будущее» по @username, переезжают
// к человеку и сразу видны в RITM как «Тебя пригласил тренер …».
export async function claimPendingInvites(user) {
  const un = normUsername(user.username);
  if (!un) return 0;
  const key = `pending:${un}`;
  const p = await getJ(key);
  if (!p?.coaches?.length) return 0;
  let n = 0;
  for (const c of p.coaches) {
    if (sid(c.coachId) === sid(user.id)) continue;
    const r = await addInvite(user.id, c.coachId, "username");
    if (r.ok) n++;
    await updateTeam(c.coachId, (team) => {
      const inv = team.invited.find((x) => normUsername(x.username) === un);
      if (!inv) return false;
      inv.id = sid(user.id); inv.status = "sent"; inv.firstName = String(user.firstName || "").slice(0, 80);
    });
  }
  await del(key);
  return n;
}

// via: "link" — по ссылке (удалённым тренером людям нельзя), "invite" — по личному приглашению
export async function joinTeam(coachId, athlete, via = "invite") {
  if (sid(coachId) === sid(athlete.id)) return { ok: false, code: "self" };
  const un = normUsername(athlete.username);
  let code = null;
  const r = await updateTeam(coachId, (team) => {
    code = null;
    if (via === "link" && team.banned.includes(sid(athlete.id))) { code = "removed_by_coach"; return false; }
    const member = team.athletes.some((x) => x.id === sid(athlete.id));
    if (!member && team.athletes.length >= MAX_ATHLETES) { code = "team_full"; return false; }
    if (!member) team.athletes.push({ id: sid(athlete.id), firstName: String(athlete.firstName || "").slice(0, 80), username: String(athlete.username || "").slice(0, 64), joinedAt: Date.now() });
    team.invited = team.invited.filter((x) => x.id !== sid(athlete.id) && !(un && normUsername(x.username) === un));
    team.banned = team.banned.filter((x) => x !== sid(athlete.id));
  });
  if (code) return { ok: false, code };
  if (!r.value) return { ok: false, code: "team_not_found" };
  await updateAthlete(athlete.id, (a) => {
    if (!a.teams.includes(sid(coachId))) a.teams.push(sid(coachId));
    a.invites = a.invites.filter((x) => x.coachId !== sid(coachId));
  });
  if (un) await removePendingUsername(un, coachId);
  return { ok: true, team: r.value };
}
// Отказ: команду трогаем, только если этот человек правда в её списке приглашённых
export async function declineInvite(athleteId, coachId) {
  await removeInvite(athleteId, coachId);
  await updateTeam(coachId, (team) => {
    if (!team.invited.some((x) => x.id === sid(athleteId))) return false;
    team.invited = team.invited.filter((x) => x.id !== sid(athleteId));
  });
}
// ban: тренер удалил человека — повторно войти по старой ссылке он не сможет (только по новому личному приглашению)
export async function removeFromTeam(coachId, athleteId, { ban = false } = {}) {
  let wasThere = false;
  await updateTeam(coachId, (team) => {
    wasThere = team.athletes.some((x) => x.id === sid(athleteId)) || team.invited.some((x) => x.id === sid(athleteId));
    if (!wasThere) return false;
    team.athletes = team.athletes.filter((x) => x.id !== sid(athleteId));
    team.invited = team.invited.filter((x) => x.id !== sid(athleteId));
    // задания, назначенные лично этому человеку, больше никому не нужны
    team.plans = team.plans.filter((p) => p.assignee !== sid(athleteId));
    if (ban && !team.banned.includes(sid(athleteId))) team.banned = [...team.banned, sid(athleteId)].slice(-MAX_BANNED);
  });
  if (!wasThere) return false;
  await updateAthlete(athleteId, (a) => {
    a.teams = a.teams.filter((x) => x !== sid(coachId));
    a.invites = a.invites.filter((x) => x.coachId !== sid(coachId));
  });
  return true;
}

// ===== Отчёты =====
const repKey = (coachId, athleteId) => `reports:${sid(coachId)}:${sid(athleteId)}`;
const imgKey = (coachId, athleteId, reportId) => `img:${sid(coachId)}:${sid(athleteId)}:${String(reportId)}`;
export async function getReports(coachId, athleteId) {
  return (await getJ(repKey(coachId, athleteId)))?.reports || [];
}
// Картинка — отдельным ключом; в списке только hasImage. Старые отчёты с картинкой внутри тоже читаются.
export async function addReport(coachId, athleteId, report, image) {
  if (image) await setJ(imgKey(coachId, athleteId, report.id), { image });
  const stored = { ...report, hasImage: !!image };
  let code = null;
  let dropped = [];
  await update(repKey(coachId, athleteId), (d) => {
    const list = d.reports || [];
    const dayAgo = Date.now() - 24 * 3600 * 1000;
    if (list.filter((x) => x.at > dayAgo).length >= MAX_REPORTS_PER_DAY) { code = "too_many_reports"; return false; }
    code = null;
    const next = [...list, stored];
    dropped = next.slice(0, Math.max(0, next.length - MAX_REPORTS));
    d.reports = next.slice(-MAX_REPORTS);
  }, { create: () => ({ reports: [] }) });
  if (code) {
    if (image) await del(imgKey(coachId, athleteId, report.id));
    return { ok: false, code };
  }
  for (const r of dropped) if (r.hasImage) await del(imgKey(coachId, athleteId, r.id));
  return { ok: true, report: stored };
}
export async function getReportImage(coachId, athleteId, reportId) {
  const img = await getJ(imgKey(coachId, athleteId, reportId));
  if (img?.image) return img.image;
  const rep = (await getReports(coachId, athleteId)).find((r) => r.id === reportId);
  return rep ? rep.image || null : undefined;
}
// Тренер посмотрел отчёты — одной записью, сколько бы их ни было
export async function markReportsSeen(coachId, athleteId, ids) {
  const want = new Set((ids || []).map(String));
  const r = await update(repKey(coachId, athleteId), (d) => {
    let n = 0;
    for (const x of d.reports || []) if ((want.has(x.id) || want.has("*")) && !x.coachSeen) { x.coachSeen = true; n++; }
    if (!n) return false;
  });
  return r.changed;
}

// ===== Чаты =====
const chatKey = (coachId, channel, athleteId) => (channel === "dm" ? `chat:${sid(coachId)}:dm:${sid(athleteId)}` : `chat:${sid(coachId)}:team`);
export async function getMessages(coachId, channel, athleteId, since = 0) {
  const list = (await getJ(chatKey(coachId, channel, athleteId)))?.messages || [];
  return since ? list.filter((m) => m.at > since) : list;
}
export async function addMessage(coachId, channel, athleteId, msg) {
  await update(chatKey(coachId, channel, athleteId), (d) => {
    d.messages = [...(d.messages || []), msg].slice(-MAX_MESSAGES);
  }, { create: () => ({ messages: [] }) });
  return msg;
}
