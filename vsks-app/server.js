// ШСО «Авангард» — сайт и Telegram Mini App
// Сервер без внешних зависимостей: Node.js >= 18
'use strict';

const http = require('http');
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const zlib = require('zlib');
const { extractFromBuffer } = require('./lib/extract');

const PORT = Number(process.env.PORT) || 3000;
const BOT_TOKEN = process.env.BOT_TOKEN || '';        // токен от @BotFather (необязательно)
const WEBAPP_URL = process.env.WEBAPP_URL || '';      // https-адрес сайта для кнопки бота
const DATA_DIR = process.env.DATA_DIR || path.join(__dirname, 'data');
const DB_FILE = path.join(DATA_DIR, 'db.json');
const PUBLIC_DIR = path.join(__dirname, 'public');
const MATERIALS_DIR = path.join(DATA_DIR, 'materials');          // файлы, загруженные через сайт
const MAX_UPLOAD = (Number(process.env.MAX_UPLOAD_MB) || 100) * 1024 * 1024;
const SESSION_DAYS = 30;
const CONSENT_VERSION = '1.0';
const INVITE_CODE = process.env.INVITE_CODE || '';   // код приглашения для регистрации (необязательно)
const ADMIN_LOGIN = (process.env.ADMIN_LOGIN || 'admin').toLowerCase();
const ADMIN_PASSWORD = process.env.ADMIN_PASSWORD || '';
const ORG_NAME = process.env.ORG_NAME || 'Школьный спасательный отряд «Авангард»';

// ---------- хранилище ----------
function emptyDb() {
  return {
    users: [], sessions: {},
    schedule: [],       // постоянное расписание: {id,weekday:1..7 (1 — понедельник),time,title,place}
    trainings: [],      // {id,date,time,title,place,description,attendance:{userId:'present'|'absent'|'excused'}}
    tests: [],          // зачёты: {id,title,description,date,results:{userId:{status:'pass'|'fail',note}}}
    competitions: [],   // {id,kind,title,date,time,place,description,teamSize,signups,team:[userId],tactic:{text,stages:[{id,name,members,note}]}}
    messages: [],       // {id,compId,userId,text,at}
    homework: [],       // {id,title,text,due,createdAt,done:[userId]}
    photos: [],         // {id,title,url,date}
    materials: [],      // методичка, добавленное через сайт: {id,title,folder,description,ext,size,file|url,text,createdAt}
  };
}

let db;
function loadDb() {
  fs.mkdirSync(DATA_DIR, { recursive: true });
  if (fs.existsSync(DB_FILE)) {
    db = Object.assign(emptyDb(), JSON.parse(fs.readFileSync(DB_FILE, 'utf8')));
  } else {
    db = emptyDb();
    const seed = path.join(__dirname, 'seed.json');
    if (fs.existsSync(seed)) Object.assign(db, JSON.parse(fs.readFileSync(seed, 'utf8')));
    saveDb();
  }
}
let saveTimer = null;
function saveDb() {
  clearTimeout(saveTimer);
  saveTimer = setTimeout(() => {
    const tmp = DB_FILE + '.tmp';
    fs.writeFileSync(tmp, JSON.stringify(db, null, 2));
    fs.renameSync(tmp, DB_FILE);
  }, 50);
}
const id = () => crypto.randomBytes(8).toString('hex');

// ---------- пароли и сессии ----------
function hashPassword(password, salt = crypto.randomBytes(16).toString('hex')) {
  const hash = crypto.scryptSync(password, salt, 64).toString('hex');
  return { salt, hash };
}
function checkPassword(user, password) {
  const { hash } = hashPassword(password, user.salt);
  return crypto.timingSafeEqual(Buffer.from(hash, 'hex'), Buffer.from(user.hash, 'hex'));
}
function newSession(userId) {
  const token = crypto.randomBytes(32).toString('hex');
  db.sessions[token] = { userId, exp: Date.now() + SESSION_DAYS * 864e5 };
  saveDb();
  return token;
}
function currentUser(req) {
  const auth = req.headers.authorization || '';
  const token = auth.startsWith('Bearer ') ? auth.slice(7) : '';
  const s = token && db.sessions[token];
  if (!s) return null;
  if (s.exp < Date.now()) { delete db.sessions[token]; saveDb(); return null; }
  return db.users.find(u => u.id === s.userId) || null;
}
const publicUser = u => ({
  id: u.id, login: u.login, name: u.name, role: u.role, unit: u.unit || '',
  tgLinked: !!u.tgId, service: !!u.service, consentAt: u.consentAt, createdAt: u.createdAt,
});

// ---------- проверка данных Telegram WebApp ----------
function verifyTelegramInitData(initData) {
  if (!BOT_TOKEN || !initData) return null;
  const params = new URLSearchParams(initData);
  const hash = params.get('hash');
  if (!hash) return null;
  params.delete('hash');
  const dataCheck = [...params.entries()].sort(([a], [b]) => a.localeCompare(b))
    .map(([k, v]) => `${k}=${v}`).join('\n');
  const secret = crypto.createHmac('sha256', 'WebAppData').update(BOT_TOKEN).digest();
  const calc = crypto.createHmac('sha256', secret).update(dataCheck).digest('hex');
  if (calc.length !== hash.length ||
      !crypto.timingSafeEqual(Buffer.from(calc), Buffer.from(hash))) return null;
  const authDate = Number(params.get('auth_date')) * 1000;
  if (!authDate || Date.now() - authDate > 24 * 3600e3) return null;
  try { return JSON.parse(params.get('user')); } catch { return null; }
}

// ---------- простая защита от перебора паролей ----------
const attempts = new Map();
function tooManyAttempts(key) {
  const now = Date.now();
  const list = (attempts.get(key) || []).filter(t => now - t < 15 * 60e3);
  attempts.set(key, list);
  return list.length >= 10;
}
function recordFail(key) { (attempts.get(key) || attempts.set(key, []).get(key)).push(Date.now()); }

// ---------- утилиты ----------
function send(res, status, data, req) {
  const body = Buffer.from(JSON.stringify(data));
  const headers = { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' };
  if (req && body.length > 1024 && /\bgzip\b/.test(req.headers['accept-encoding'] || '')) {
    headers['Content-Encoding'] = 'gzip'; res.writeHead(status, headers); return res.end(zlib.gzipSync(body));
  }
  res.writeHead(status, headers); res.end(body);
}
function readBody(req) {
  return new Promise((resolve, reject) => {
    let size = 0; const chunks = [];
    req.on('data', c => { size += c.length; if (size > 1e6) { reject(new Error('too big')); req.destroy(); } else chunks.push(c); });
    req.on('end', () => { try { resolve(chunks.length ? JSON.parse(Buffer.concat(chunks).toString('utf8')) : {}); } catch { reject(new Error('bad json')); } });
    req.on('error', reject);
  });
}
const str = (v, max = 500) => (typeof v === 'string' ? v.trim().slice(0, max) : '');
const isDate = v => /^\d{4}-\d{2}-\d{2}$/.test(v || '');
const isUrl = v => /^https:\/\/[^\s]+$/i.test(v || '');
class HttpError extends Error { constructor(status, msg) { super(msg); this.status = status; } }
const fail = (status, msg) => { throw new HttpError(status, msg); };
const find = (list, itemId) => list.find(x => x.id === itemId) || fail(404, 'Не найдено');
const isStaff = u => u.role === 'admin' || u.role === 'instructor';

// ---------- API ----------
const routes = [];
const route = (method, pattern, opts, handler) => {
  const keys = [];
  const re = new RegExp('^' + pattern.replace(/:(\w+)/g, (_, k) => { keys.push(k); return '([^/]+)'; }) + '$');
  routes.push({ method, re, keys, opts, handler });
};

// Авторизация
route('POST', '/api/register', { public: true }, async (req, body) => {
  const login = str(body.login, 40).toLowerCase();
  const name = str(body.name, 100);
  const password = typeof body.password === 'string' ? body.password : '';
  if (!/^[a-z0-9_.-]{3,40}$/.test(login)) fail(400, 'Логин: 3–40 символов, латиница, цифры, _ . -');
  if (password.length < 6) fail(400, 'Пароль должен быть не короче 6 символов');
  if (name.length < 2) fail(400, 'Укажите фамилию и имя');
  if (body.consent !== true) fail(400, 'Без согласия на обработку персональных данных регистрация невозможна');
  if (body.minor === true && body.parentConsent !== true) fail(400, 'Для несовершеннолетних нужно согласие родителя (законного представителя)');
  if (INVITE_CODE && db.users.length > 0 && body.invite !== INVITE_CODE) fail(403, 'Неверный код приглашения — спросите его у командира');
  if (db.users.some(u => u.login === login)) fail(409, 'Такой логин уже занят');
  const { salt, hash } = hashPassword(password);
  const user = {
    id: id(), login, name, salt, hash, unit: str(body.unit, 60),
    role: db.users.some(u => u.role === 'admin') ? 'member' : 'admin', // первый зарегистрированный — командир
    minor: body.minor === true, parentName: str(body.parentName, 100),
    consentAt: new Date().toISOString(), consentVersion: CONSENT_VERSION,
    createdAt: new Date().toISOString(), tgId: null,
  };
  db.users.push(user);
  return { token: newSession(user.id), user: publicUser(user) };
});

route('POST', '/api/login', { public: true }, async (req, body) => {
  const login = str(body.login, 40).toLowerCase();
  const key = login + '|' + (req.socket.remoteAddress || '');
  if (tooManyAttempts(key)) fail(429, 'Слишком много попыток. Подождите 15 минут');
  const user = db.users.find(u => u.login === login);
  if (!user || !checkPassword(user, String(body.password || ''))) { recordFail(key); fail(401, 'Неверный логин или пароль'); }
  // если вход из Telegram — привязываем аккаунт к Telegram
  const tg = verifyTelegramInitData(body.initData);
  if (tg && tg.id) {
    db.users.forEach(u => { if (u.tgId === tg.id && u.id !== user.id) u.tgId = null; });
    user.tgId = tg.id;
  }
  return { token: newSession(user.id), user: publicUser(user) };
});

route('POST', '/api/tg-auth', { public: true }, async (req, body) => {
  const tg = verifyTelegramInitData(body.initData);
  if (!tg) fail(401, 'Telegram-данные не прошли проверку');
  const user = db.users.find(u => u.tgId === tg.id);
  if (!user) return { linked: false, tgName: [tg.first_name, tg.last_name].filter(Boolean).join(' ') };
  return { linked: true, token: newSession(user.id), user: publicUser(user) };
});

route('POST', '/api/logout', {}, async req => {
  const token = (req.headers.authorization || '').slice(7);
  delete db.sessions[token];
  return { ok: true };
});

route('GET', '/api/me', {}, async (req, body, user) => ({ user: publicUser(user) }));

route('POST', '/api/me/password', {}, async (req, body, user) => {
  if (!checkPassword(user, String(body.oldPassword || ''))) fail(400, 'Старый пароль неверный');
  if (String(body.newPassword || '').length < 6) fail(400, 'Новый пароль слишком короткий');
  Object.assign(user, hashPassword(String(body.newPassword)));
  return { ok: true };
});

route('POST', '/api/me/unlink-tg', {}, async (req, body, user) => { user.tgId = null; return { ok: true }; });

// Отзыв согласия = удаление аккаунта и персональных данных
route('DELETE', '/api/me', {}, async (req, body, user) => {
  if (user.role === 'admin' && db.users.filter(u => u.role === 'admin').length === 1 && db.users.length > 1)
    fail(400, 'Вы единственный командир. Сначала назначьте другого командира');
  removeUser(user.id);
  return { ok: true };
});

function removeUser(uid) {
  db.users = db.users.filter(u => u.id !== uid);
  for (const t of Object.keys(db.sessions)) if (db.sessions[t].userId === uid) delete db.sessions[t];
  db.trainings.forEach(t => delete t.attendance[uid]);
  db.tests.forEach(t => delete t.results[uid]);
  db.competitions.forEach(c => (c.tactic && c.tactic.stages || []).forEach(st => { st.members = st.members.filter(x => x !== uid); }));
  db.competitions.forEach(c => { delete c.signups[uid]; c.team = c.team.filter(x => x !== uid); });
  db.messages = db.messages.filter(m => m.userId !== uid);
  db.homework.forEach(h => { h.done = h.done.filter(x => x !== uid); });
}

// Состав отряда
route('GET', '/api/users', {}, async () => ({ users: db.users.map(publicUser) }));
route('PATCH', '/api/users/:id', { staff: true }, async (req, body, user, p) => {
  const target = find(db.users, p.id);
  if (body.role !== undefined) {
    if (user.role !== 'admin') fail(403, 'Роли меняет только командир');
    if (!['admin', 'instructor', 'member'].includes(body.role)) fail(400, 'Неизвестная роль');
    if (target.role === 'admin' && body.role !== 'admin' && db.users.filter(u => u.role === 'admin').length === 1)
      fail(400, 'Должен остаться хотя бы один командир');
    target.role = body.role;
  }
  if (body.unit !== undefined) target.unit = str(body.unit, 60);
  if (body.name !== undefined && str(body.name, 100).length >= 2) target.name = str(body.name, 100);
  return { user: publicUser(target) };
});
route('POST', '/api/users', { staff: true }, async (req, body) => {
  const login = str(body.login, 40).toLowerCase(); const name = str(body.name, 100);
  if (!/^[a-z0-9_.-]{3,40}$/.test(login)) fail(400, 'Логин: 3–40 символов, латиница, цифры, _ . -');
  if (name.length < 2) fail(400, 'Укажите фамилию и имя');
  if (body.consentPaper !== true) fail(400, 'Отметьте, что письменное согласие на обработку ПДн получено');
  if (db.users.some(u => u.login === login)) fail(409, 'Такой логин уже занят');
  const password = typeof body.password === 'string' && body.password.length >= 6 ? body.password : crypto.randomBytes(5).toString('hex');
  const u = { id: id(), login, name, ...hashPassword(password), role: 'member', unit: str(body.unit, 60), minor: body.minor === true,
    parentName: '', consentAt: new Date().toISOString(), consentVersion: CONSENT_VERSION + ' (бумажное)', createdAt: new Date().toISOString(), tgId: null };
  db.users.push(u);
  return { user: publicUser(u), password };
});
route('POST', '/api/users/:id/reset-password', { admin: true }, async (req, body, user, p) => {
  const target = find(db.users, p.id);
  const password = crypto.randomBytes(5).toString('hex');
  Object.assign(target, hashPassword(password));
  for (const t of Object.keys(db.sessions)) if (db.sessions[t].userId === target.id) delete db.sessions[t];
  return { password };
});
route('DELETE', '/api/users/:id', { admin: true }, async (req, body, user, p) => {
  const target = find(db.users, p.id);
  if (target.id === user.id) fail(400, 'Себя удалить можно в профиле');
  removeUser(target.id);
  return { ok: true };
});

// Посещаемость
route('GET', '/api/trainings', {}, async () => ({ trainings: [...db.trainings].sort((a, b) => b.date.localeCompare(a.date)) }));
route('POST', '/api/trainings', { staff: true }, async (req, body) => {
  if (!isDate(body.date)) fail(400, 'Укажите дату');
  const t = { id: id(), date: body.date, time: str(body.time, 20), title: str(body.title, 120) || 'Занятие', place: str(body.place, 120), description: str(body.description, 2000), attendance: {} };
  db.trainings.push(t);
  return { training: t };
});
route('PATCH', '/api/trainings/:id', { staff: true }, async (req, body, user, p) => {
  const t = find(db.trainings, p.id);
  if (isDate(body.date)) t.date = body.date;
  for (const k of ['time', 'title', 'place', 'description']) if (body[k] !== undefined) t[k] = str(body[k], k === 'description' ? 2000 : 120);
  if (!t.title) t.title = 'Занятие';
  return { training: t };
});
route('PUT', '/api/trainings/:id/attendance', { staff: true }, async (req, body, user, p) => {
  const t = find(db.trainings, p.id);
  const uid = str(body.userId, 40); const status = body.status;
  if (!db.users.some(u => u.id === uid)) fail(400, 'Нет такого бойца');
  if (status === null) delete t.attendance[uid];
  else if (['present', 'absent', 'excused'].includes(status)) t.attendance[uid] = status;
  else fail(400, 'Неверный статус');
  return { training: t };
});
route('DELETE', '/api/trainings/:id', { staff: true }, async (req, body, user, p) => {
  find(db.trainings, p.id); db.trainings = db.trainings.filter(t => t.id !== p.id); return { ok: true };
});

// Заветы: зачёт / незачёт
// Зачёты (нормативы): зачёт / незачёт с комментарием
route('GET', '/api/tests', {}, async () => ({ tests: [...db.tests].sort((a, b) => (b.date || '').localeCompare(a.date || '')) }));
route('POST', '/api/tests', { staff: true }, async (req, body) => {
  const title = str(body.title, 150); if (!title) fail(400, 'Укажите название зачёта');
  const t = { id: id(), title, description: str(body.description, 2000), date: isDate(body.date) ? body.date : '', results: {} };
  db.tests.push(t); return { test: t };
});
route('PATCH', '/api/tests/:id', { staff: true }, async (req, body, user, p) => {
  const t = find(db.tests, p.id);
  if (str(body.title, 150)) t.title = str(body.title, 150);
  if (body.description !== undefined) t.description = str(body.description, 2000);
  if (body.date !== undefined) t.date = isDate(body.date) ? body.date : '';
  return { test: t };
});
route('PUT', '/api/tests/:id/result', { staff: true }, async (req, body, user, p) => {
  const t = find(db.tests, p.id); const uid = str(body.userId, 40);
  if (!db.users.some(u => u.id === uid)) fail(400, 'Нет такого бойца');
  if (body.status === null) delete t.results[uid];
  else if (['pass', 'fail'].includes(body.status)) t.results[uid] = { status: body.status, note: str(body.note, 300) };
  else fail(400, 'Неверный статус');
  return { test: t };
});
route('DELETE', '/api/tests/:id', { staff: true }, async (req, body, user, p) => {
  find(db.tests, p.id); db.tests = db.tests.filter(t => t.id !== p.id); return { ok: true };
});

// Соревнования и мероприятия, сбор состава, тактика, обсуждение
route('GET', '/api/competitions', {}, async () => ({ competitions: [...db.competitions].sort((a, b) => a.date.localeCompare(b.date)) }));
route('POST', '/api/competitions', { staff: true }, async (req, body) => {
  if (!isDate(body.date)) fail(400, 'Укажите дату');
  const title = str(body.title, 150); if (!title) fail(400, 'Укажите название');
  const c = { id: id(), kind: body.kind === 'event' ? 'event' : 'competition', title, date: body.date, time: str(body.time, 20),
    place: str(body.place, 150), description: str(body.description, 2000),
    teamSize: Math.max(0, Math.min(50, Number(body.teamSize) || 0)), signups: {}, team: [], tactic: { text: '', stages: [] } };
  db.competitions.push(c); return { competition: c };
});
route('PATCH', '/api/competitions/:id', { staff: true }, async (req, body, user, p) => {
  const c = find(db.competitions, p.id);
  if (body.title !== undefined && str(body.title, 150)) c.title = str(body.title, 150);
  if (body.date !== undefined && isDate(body.date)) c.date = body.date;
  if (body.place !== undefined) c.place = str(body.place, 150);
  if (body.description !== undefined) c.description = str(body.description, 2000);
  if (body.teamSize !== undefined) c.teamSize = Math.max(0, Math.min(50, Number(body.teamSize) || 0));
  if (body.kind !== undefined) c.kind = body.kind === 'event' ? 'event' : 'competition';
  if (body.time !== undefined) c.time = str(body.time, 20);
  if (Array.isArray(body.team)) c.team = body.team.filter(uid => db.users.some(u => u.id === uid));
  if (body.tactic && typeof body.tactic === 'object') {
    const stages = Array.isArray(body.tactic.stages) ? body.tactic.stages.slice(0, 40) : [];
    c.tactic = {
      text: str(body.tactic.text, 5000),
      stages: stages.map(st => ({ id: str(st.id, 20) || id(), name: str(st.name, 120) || 'Этап', note: str(st.note, 1000),
        members: (Array.isArray(st.members) ? st.members : []).filter(uid => db.users.some(u => u.id === uid)) })),
      updatedAt: new Date().toISOString(),
    };
  }
  return { competition: c };
});
route('PUT', '/api/competitions/:id/signup', {}, async (req, body, user, p) => {
  const c = find(db.competitions, p.id);
  if (body.status === null) delete c.signups[user.id];
  else if (['yes', 'maybe', 'no'].includes(body.status)) c.signups[user.id] = body.status;
  else fail(400, 'Неверный ответ');
  return { competition: c };
});
route('DELETE', '/api/competitions/:id', { staff: true }, async (req, body, user, p) => {
  find(db.competitions, p.id);
  db.competitions = db.competitions.filter(c => c.id !== p.id);
  db.messages = db.messages.filter(m => m.compId !== p.id);
  return { ok: true };
});
route('GET', '/api/competitions/:id/messages', {}, async (req, body, user, p) => {
  find(db.competitions, p.id);
  return { messages: db.messages.filter(m => m.compId === p.id) };
});
route('POST', '/api/competitions/:id/messages', {}, async (req, body, user, p) => {
  find(db.competitions, p.id);
  const text = str(body.text, 2000); if (!text) fail(400, 'Пустое сообщение');
  const m = { id: id(), compId: p.id, userId: user.id, text, at: new Date().toISOString() };
  db.messages.push(m); return { message: m };
});
route('DELETE', '/api/messages/:id', {}, async (req, body, user, p) => {
  const m = find(db.messages, p.id);
  if (m.userId !== user.id && !isStaff(user)) fail(403, 'Нельзя удалить чужое сообщение');
  db.messages = db.messages.filter(x => x.id !== m.id); return { ok: true };
});

// Домашние задания
route('GET', '/api/homework', {}, async () => ({ homework: [...db.homework].sort((a, b) => (b.due || '').localeCompare(a.due || '')) }));
route('POST', '/api/homework', { staff: true }, async (req, body) => {
  const title = str(body.title, 150); if (!title) fail(400, 'Укажите тему');
  const h = { id: id(), title, text: str(body.text, 4000), due: isDate(body.due) ? body.due : '', createdAt: new Date().toISOString(), done: [] };
  db.homework.push(h); return { homework: h };
});
route('PATCH', '/api/homework/:id', { staff: true }, async (req, body, user, p) => {
  const h = find(db.homework, p.id);
  if (str(body.title, 150)) h.title = str(body.title, 150);
  if (body.text !== undefined) h.text = str(body.text, 4000);
  if (body.due !== undefined) h.due = isDate(body.due) ? body.due : '';
  return { homework: h };
});
route('PUT', '/api/homework/:id/done', {}, async (req, body, user, p) => {
  const h = find(db.homework, p.id);
  h.done = h.done.filter(x => x !== user.id);
  if (body.done === true) h.done.push(user.id);
  return { homework: h };
});
route('DELETE', '/api/homework/:id', { staff: true }, async (req, body, user, p) => {
  find(db.homework, p.id); db.homework = db.homework.filter(h => h.id !== p.id); return { ok: true };
});

// Фотоальбомы (ссылки на Яндекс Диск)
route('GET', '/api/photos', {}, async () => ({ photos: [...db.photos].sort((a, b) => (b.date || '').localeCompare(a.date || '')) }));
route('POST', '/api/photos', { staff: true }, async (req, body) => {
  if (!isUrl(body.url)) fail(400, 'Нужна ссылка, начинающаяся с https://');
  const ph = { id: id(), title: str(body.title, 150) || 'Фотоальбом', url: str(body.url, 500), date: isDate(body.date) ? body.date : '' };
  db.photos.push(ph); return { photo: ph };
});
route('PATCH', '/api/photos/:id', { staff: true }, async (req, body, user, p) => {
  const ph = find(db.photos, p.id);
  if (str(body.title, 150)) ph.title = str(body.title, 150);
  if (body.url !== undefined) { if (!isUrl(body.url)) fail(400, 'Нужна ссылка, начинающаяся с https://'); ph.url = str(body.url, 500); }
  if (body.date !== undefined) ph.date = isDate(body.date) ? body.date : '';
  return { photo: ph };
});
route('DELETE', '/api/photos/:id', { staff: true }, async (req, body, user, p) => {
  find(db.photos, p.id); db.photos = db.photos.filter(x => x.id !== p.id); return { ok: true };
});

// Постоянное расписание (по дням недели)
const WEEKDAYS = ['', 'Понедельник', 'Вторник', 'Среда', 'Четверг', 'Пятница', 'Суббота', 'Воскресенье'];
const isTime = v => /^([01]\d|2[0-3]):[0-5]\d$/.test(v || '');
function scheduleFields(body, item) {
  const weekday = Number(body.weekday);
  if (body.weekday !== undefined) { if (!(weekday >= 1 && weekday <= 7)) fail(400, 'Выберите день недели'); item.weekday = weekday; }
  if (body.time !== undefined) { if (!isTime(body.time)) fail(400, 'Укажите время в формате ЧЧ:ММ'); item.time = body.time; }
  if (body.title !== undefined) item.title = str(body.title, 120) || 'Тренировка';
  if (body.place !== undefined) item.place = str(body.place, 120);
  return item;
}
route('GET', '/api/schedule', {}, async () => ({
  schedule: [...db.schedule].sort((a, b) => a.weekday - b.weekday || a.time.localeCompare(b.time)), weekdays: WEEKDAYS }));
route('POST', '/api/schedule', { staff: true }, async (req, body) => {
  const item = scheduleFields({ title: '', place: '', ...body }, { id: id() });
  if (!item.weekday || !item.time) fail(400, 'Укажите день недели и время');
  db.schedule.push(item); return { item };
});
route('PATCH', '/api/schedule/:id', { staff: true }, async (req, body, user, p) => ({ item: scheduleFields(body, find(db.schedule, p.id)) }));
route('DELETE', '/api/schedule/:id', { staff: true }, async (req, body, user, p) => {
  find(db.schedule, p.id); db.schedule = db.schedule.filter(x => x.id !== p.id); return { ok: true };
});

// Методичка: встроенный каталог отдаётся статикой (public/metodichka/index.json, tools/build-metodichka.js),
// здесь — материалы, добавленные через сайт
const SAFE_EXT = /^\.(pdf|docx?|pptx?|xlsx?|odt|odp|ods|rtf|txt|md|csv|jpe?g|png|gif|webp|mp4|webm|mp3|m4a|zip)$/i;
route('GET', '/api/materials', {}, async () => ({
  uploaded: db.materials.map(m => ({ ...m, href: m.url || `/files/${m.id}/${encodeURIComponent(m.file)}`, builtin: false })),
}));
route('POST', '/api/materials/link', { staff: true }, async (req, body) => {
  if (!isUrl(body.url)) fail(400, 'Нужна ссылка, начинающаяся с https://');
  const title = str(body.title, 200); if (!title) fail(400, 'Укажите название');
  const m = { id: id(), title, folder: str(body.folder, 100) || 'Разное', description: str(body.description, 2000), ext: 'link',
    size: 0, url: str(body.url, 1000), text: '', createdAt: new Date().toISOString() };
  db.materials.push(m); return { material: m };
});
route('PATCH', '/api/materials/:id', { staff: true }, async (req, body, user, p) => {
  const m = find(db.materials, p.id);
  if (str(body.title, 200)) m.title = str(body.title, 200);
  if (body.folder !== undefined) m.folder = str(body.folder, 100) || 'Разное';
  if (body.description !== undefined) m.description = str(body.description, 2000);
  return { material: m };
});
route('DELETE', '/api/materials/:id', { staff: true }, async (req, body, user, p) => {
  const m = find(db.materials, p.id);
  if (m.file) fs.rmSync(path.join(MATERIALS_DIR, m.id), { recursive: true, force: true });
  db.materials = db.materials.filter(x => x.id !== m.id); return { ok: true };
});

// Загрузка файла: тело запроса — сам файл, параметры — в адресе (?name=&title=&folder=&description=)
async function handleUpload(req, res, url) {
  const user = currentUser(req);
  if (!user) return send(res, 401, { error: 'Нужно войти' });
  if (!isStaff(user)) return send(res, 403, { error: 'Доступно только командиру и инструкторам' });
  const name = path.basename(str(url.searchParams.get('name'), 200) || 'file').replace(/[\\/:*?"<>|]+/g, '_');
  const ext = path.extname(name).toLowerCase();
  if (!SAFE_EXT.test(ext)) return send(res, 400, { error: 'Такой тип файла не поддерживается' });
  const declared = Number(req.headers['content-length'] || 0);
  if (declared > MAX_UPLOAD) return send(res, 413, { error: `Файл больше ${MAX_UPLOAD / 1048576} МБ` });
  const chunks = []; let size = 0;
  try {
    await new Promise((resolve, reject) => {
      req.on('data', c => { size += c.length; if (size > MAX_UPLOAD) { reject(new HttpError(413, 'Файл слишком большой')); req.destroy(); } else chunks.push(c); });
      req.on('end', resolve); req.on('error', reject);
    });
  } catch (e) { return send(res, e.status || 400, { error: e.message }); }
  if (!size) return send(res, 400, { error: 'Пустой файл' });
  const buf = Buffer.concat(chunks);
  const m = { id: id(), title: str(url.searchParams.get('title'), 200) || name.replace(/\.[^.]+$/, ''),
    folder: str(url.searchParams.get('folder'), 100) || 'Разное', description: str(url.searchParams.get('description'), 2000),
    ext: ext.slice(1), size, file: name, text: '', createdAt: new Date().toISOString() };
  fs.mkdirSync(path.join(MATERIALS_DIR, m.id), { recursive: true });
  fs.writeFileSync(path.join(MATERIALS_DIR, m.id, name), buf);
  m.text = extractFromBuffer(buf, ext);
  db.materials.push(m); saveDb();
  send(res, 200, { material: { ...m, href: `/files/${m.id}/${encodeURIComponent(name)}` } }, req);
}

route('GET', '/api/config', { public: true }, async () => ({ consentVersion: CONSENT_VERSION, telegram: !!BOT_TOKEN, hasUsers: db.users.length > 0, inviteRequired: !!INVITE_CODE && db.users.length > 0, orgName: ORG_NAME }));

// ---------- статика ----------
const MIME = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8', '.txt': 'text/plain; charset=utf-8', '.md': 'text/plain; charset=utf-8', '.csv': 'text/csv; charset=utf-8',
  '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.png': 'image/png', '.gif': 'image/gif', '.webp': 'image/webp', '.svg': 'image/svg+xml', '.ico': 'image/x-icon',
  '.pdf': 'application/pdf', '.doc': 'application/msword', '.rtf': 'application/rtf',
  '.docx': 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  '.ppt': 'application/vnd.ms-powerpoint', '.pptx': 'application/vnd.openxmlformats-officedocument.presentationml.presentation',
  '.xls': 'application/vnd.ms-excel', '.xlsx': 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  '.odt': 'application/vnd.oasis.opendocument.text', '.odp': 'application/vnd.oasis.opendocument.presentation', '.ods': 'application/vnd.oasis.opendocument.spreadsheet',
  '.mp4': 'video/mp4', '.webm': 'video/webm', '.mp3': 'audio/mpeg', '.m4a': 'audio/mp4', '.zip': 'application/zip' };
const STREAM_FROM = 2 * 1024 * 1024; // файлы больше 2 МБ (методичка, видео) не держим в памяти, а отдаём потоком

// Отдача большого файла потоком, с поддержкой докачки (Range) — нужно для PDF и видео
function streamFile(req, res, file, extraHeaders = {}) {
  const stat = fs.statSync(file);
  const type = MIME[path.extname(file).toLowerCase()] || 'application/octet-stream';
  const etag = `"${stat.size.toString(36)}-${Math.floor(stat.mtimeMs).toString(36)}"`;
  const headers = { 'Content-Type': type, ETag: etag, 'Accept-Ranges': 'bytes', 'Cache-Control': 'public, max-age=86400',
    'X-Content-Type-Options': 'nosniff', ...extraHeaders };
  if (req.headers['if-none-match'] === etag) { res.writeHead(304, headers); return res.end(); }
  const m = /^bytes=(\d*)-(\d*)$/.exec(req.headers.range || '');
  if (m && (m[1] || m[2])) {
    let start = m[1] ? Number(m[1]) : stat.size - Number(m[2]);
    let end = m[1] && m[2] ? Number(m[2]) : stat.size - 1;
    if (start < 0) start = 0;
    if (start >= stat.size || end < start) { res.writeHead(416, { 'Content-Range': `bytes */${stat.size}` }); return res.end(); }
    end = Math.min(end, stat.size - 1);
    res.writeHead(206, { ...headers, 'Content-Range': `bytes ${start}-${end}/${stat.size}`, 'Content-Length': end - start + 1 });
    if (req.method === 'HEAD') return res.end();
    return fs.createReadStream(file, { start, end }).pipe(res);
  }
  res.writeHead(200, { ...headers, 'Content-Length': stat.size });
  if (req.method === 'HEAD') return res.end();
  fs.createReadStream(file).pipe(res);
}
const inlineName = file => `inline; filename*=UTF-8''${encodeURIComponent(path.basename(file))}`;

// Файлы сайта читаются один раз и отдаются из памяти: сжатые gzip, с ETag и кешированием
const staticCache = new Map();
function loadStatic(file) {
  let entry = staticCache.get(file);
  const mtime = fs.statSync(file).mtimeMs;
  if (entry && entry.mtime === mtime) return entry;
  const raw = fs.readFileSync(file);
  const type = MIME[path.extname(file).toLowerCase()] || 'application/octet-stream';
  const compressible = /^(text\/|application\/json|image\/svg)/.test(type);
  entry = { mtime, raw, type, gz: compressible ? zlib.gzipSync(raw, { level: 9 }) : null,
    etag: '"' + crypto.createHash('sha1').update(raw).digest('base64url').slice(0, 16) + '"' };
  staticCache.set(file, entry);
  return entry;
}
function serveStatic(req, res, pathname) {
  let file;
  try { file = path.normalize(path.join(PUBLIC_DIR, decodeURIComponent(pathname))); } catch { res.writeHead(400); return res.end(); }
  if (!file.startsWith(PUBLIC_DIR)) { res.writeHead(403); return res.end(); }
  if (!fs.existsSync(file) || fs.statSync(file).isDirectory()) {
    // несуществующий файл методички — 404, всё остальное — страница приложения
    if (/^\/metodichka\//.test(pathname)) { res.writeHead(404); return res.end(); }
    file = path.join(PUBLIC_DIR, 'index.html');
  }
  // большие бинарные файлы — потоком; текст и JSON (каталог методички) держим в памяти сжатыми
  const isText = /\.(html|js|css|json|svg|txt)$/i.test(file);
  if (!isText && fs.statSync(file).size > STREAM_FROM) return streamFile(req, res, file, { 'Content-Disposition': inlineName(file) });
  const e = loadStatic(file);
  const headers = { 'Content-Type': e.type, ETag: e.etag, 'X-Content-Type-Options': 'nosniff', 'Referrer-Policy': 'no-referrer',
    // HTML всегда проверяется заново, остальное кешируется на день и сверяется по ETag
    'Cache-Control': /\.(html|json)$/.test(file) ? 'no-cache' : 'public, max-age=86400', Vary: 'Accept-Encoding' };
  if (req.headers['if-none-match'] === e.etag) { res.writeHead(304, headers); return res.end(); }
  const gzip = e.gz && /\bgzip\b/.test(req.headers['accept-encoding'] || '');
  if (gzip) headers['Content-Encoding'] = 'gzip';
  const body = gzip ? e.gz : e.raw;
  headers['Content-Length'] = body.length;
  res.writeHead(200, headers);
  res.end(req.method === 'HEAD' ? undefined : body);
}

const server = http.createServer(async (req, res) => {
  const url = new URL(req.url, 'http://localhost');
  const { pathname } = url;
  if (req.method === 'POST' && pathname === '/api/materials/upload') return handleUpload(req, res, url).catch(e => { console.error(e); send(res, 500, { error: 'Не удалось сохранить файл' }); });
  // файлы, загруженные через сайт: /files/<id>/<имя>
  const fm = /^\/files\/([a-f0-9]{16})\/[^/]+$/.exec(pathname);
  if (fm) {
    const mat = db.materials.find(x => x.id === fm[1] && x.file);
    const file = mat && path.join(MATERIALS_DIR, mat.id, mat.file);
    if (!file || !fs.existsSync(file)) { res.writeHead(404); return res.end(); }
    return streamFile(req, res, file, { 'Content-Disposition': inlineName(file) });
  }
  if (!pathname.startsWith('/api/')) return serveStatic(req, res, pathname);
  const r = routes.find(x => x.method === req.method && x.re.test(pathname));
  if (!r) return send(res, 404, { error: 'Не найдено' });
  try {
    const m = pathname.match(r.re); const params = {};
    r.keys.forEach((k, i) => { params[k] = decodeURIComponent(m[i + 1]); });
    const body = ['POST', 'PUT', 'PATCH', 'DELETE'].includes(req.method) ? await readBody(req) : {};
    let user = null;
    if (!r.opts.public) {
      user = currentUser(req);
      if (!user) fail(401, 'Нужно войти');
      if (r.opts.staff && !isStaff(user)) fail(403, 'Доступно только командиру и инструкторам');
      if (r.opts.admin && user.role !== 'admin') fail(403, 'Доступно только командиру');
    }
    const result = await r.handler(req, body, user, params);
    if (req.method !== 'GET') saveDb();
    send(res, 200, result, req);
  } catch (e) {
    send(res, e.status || 400, { error: e.status ? e.message : 'Ошибка запроса' });
    if (!e.status) console.error(e);
  }
});

// ---------- кнопка Mini App в боте ----------
async function setupBotMenu() {
  if (!BOT_TOKEN || !WEBAPP_URL) return;
  try {
    const r = await fetch(`https://api.telegram.org/bot${BOT_TOKEN}/setChatMenuButton`, {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ menu_button: { type: 'web_app', text: 'Отряд', web_app: { url: WEBAPP_URL } } }),
    });
    const j = await r.json();
    console.log(j.ok ? 'Кнопка Mini App в боте настроена' : 'Telegram: ' + j.description);
  } catch (e) { console.log('Не удалось настроить кнопку бота:', e.message); }
}

// ---------- аккаунт администратора ----------
function ensureAdmin() {
  let admin = db.users.find(u => u.login === ADMIN_LOGIN);
  if (admin) {
    if (ADMIN_PASSWORD) Object.assign(admin, hashPassword(ADMIN_PASSWORD));
    if (admin.role !== 'admin') admin.role = 'admin';
    admin.service = true;
    if (ADMIN_PASSWORD) { saveDb(); console.log(`Администратор «${ADMIN_LOGIN}»: пароль обновлён из ADMIN_PASSWORD`); }
    return;
  }
  if (!ADMIN_PASSWORD && db.users.some(u => u.role === 'admin')) return;
  const password = ADMIN_PASSWORD || crypto.randomBytes(6).toString('base64url');
  db.users.push({
    id: id(), login: ADMIN_LOGIN, name: 'Администратор', ...hashPassword(password), role: 'admin', unit: 'Командование', service: true,
    minor: false, parentName: '', consentAt: new Date().toISOString(), consentVersion: CONSENT_VERSION,
    createdAt: new Date().toISOString(), tgId: null,
  });
  saveDb();
  console.log('==============================================');
  console.log(' Создан аккаунт администратора');
  console.log(` Логин:  ${ADMIN_LOGIN}`);
  console.log(ADMIN_PASSWORD ? ' Пароль: из переменной ADMIN_PASSWORD' : ` Пароль: ${password}   (смените в профиле!)`);
  console.log('==============================================');
}

function purgeSessions() {
  const now = Date.now(); let n = 0;
  for (const [t, s] of Object.entries(db.sessions)) if (s.exp < now) { delete db.sessions[t]; n++; }
  for (const [k, list] of attempts) if (!list.some(t => now - t < 15 * 60e3)) attempts.delete(k);
  if (n) saveDb();
}

loadDb();
purgeSessions(); setInterval(purgeSessions, 3600e3).unref();
for (const c of db.competitions) { c.kind = c.kind || 'competition'; c.tactic = c.tactic || { text: '', stages: [] }; }
ensureAdmin();
server.listen(PORT, () => {
  console.log(`ШСО «Авангард»: http://localhost:${PORT}`);
  setupBotMenu();
});
