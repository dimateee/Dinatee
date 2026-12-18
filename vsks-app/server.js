// ШСО «Авангард» — сайт и Telegram Mini App
// Сервер без внешних зависимостей: Node.js >= 18
'use strict';

const http = require('http');
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const zlib = require('zlib');

const PORT = Number(process.env.PORT) || 3000;
const BOT_TOKEN = process.env.BOT_TOKEN || '';        // токен от @BotFather (необязательно)
const WEBAPP_URL = process.env.WEBAPP_URL || '';      // https-адрес сайта для кнопки бота
const DATA_DIR = process.env.DATA_DIR || path.join(__dirname, 'data');
const DB_FILE = path.join(DATA_DIR, 'db.json');
const PUBLIC_DIR = path.join(__dirname, 'public');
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
    trainings: [],      // {id,date,title,place,attendance:{userId:'present'|'absent'|'excused'}}
    zavety: [],         // {id,text,results:{userId:'pass'|'fail'}}
    tests: [],          // зачёты: {id,title,description,date,results:{userId:{status:'pass'|'fail',note}}}
    competitions: [],   // {id,kind,title,date,time,place,description,teamSize,signups,team:[userId],tactic:{text,stages:[{id,name,members,note}]}}
    messages: [],       // {id,compId,userId,text,at}
    homework: [],       // {id,title,text,due,createdAt,done:[userId]}
    photos: [],         // {id,title,url,date}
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
  db.zavety.forEach(z => delete z.results[uid]);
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
route('GET', '/api/zavety', {}, async () => ({ zavety: db.zavety }));
route('POST', '/api/zavety', { staff: true }, async (req, body) => {
  const text = str(body.text, 600); if (!text) fail(400, 'Введите текст завета');
  const z = { id: id(), text, results: {} }; db.zavety.push(z); return { zavet: z };
});
route('PATCH', '/api/zavety/:id', { staff: true }, async (req, body, user, p) => {
  const z = find(db.zavety, p.id); const text = str(body.text, 600); if (text) z.text = text; return { zavet: z };
});
route('PUT', '/api/zavety/:id/result', { staff: true }, async (req, body, user, p) => {
  const z = find(db.zavety, p.id); const uid = str(body.userId, 40);
  if (!db.users.some(u => u.id === uid)) fail(400, 'Нет такого бойца');
  if (body.status === null) delete z.results[uid];
  else if (['pass', 'fail'].includes(body.status)) z.results[uid] = body.status;
  else fail(400, 'Неверный статус');
  return { zavet: z };
});
route('DELETE', '/api/zavety/:id', { staff: true }, async (req, body, user, p) => {
  find(db.zavety, p.id); db.zavety = db.zavety.filter(z => z.id !== p.id); return { ok: true };
});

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

route('GET', '/api/config', { public: true }, async () => ({ consentVersion: CONSENT_VERSION, telegram: !!BOT_TOKEN, hasUsers: db.users.length > 0, inviteRequired: !!INVITE_CODE && db.users.length > 0, orgName: ORG_NAME }));

// ---------- статика ----------
const MIME = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8',
  '.jpg': 'image/jpeg', '.png': 'image/png', '.svg': 'image/svg+xml', '.ico': 'image/x-icon', '.json': 'application/json' };
// Файлы сайта читаются один раз и отдаются из памяти: сжатые gzip, с ETag и кешированием
const staticCache = new Map();
function loadStatic(file) {
  let entry = staticCache.get(file);
  const mtime = fs.statSync(file).mtimeMs;
  if (entry && entry.mtime === mtime) return entry;
  const raw = fs.readFileSync(file);
  const type = MIME[path.extname(file)] || 'application/octet-stream';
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
  if (!fs.existsSync(file) || fs.statSync(file).isDirectory()) file = path.join(PUBLIC_DIR, 'index.html');
  const e = loadStatic(file);
  const headers = { 'Content-Type': e.type, ETag: e.etag, 'X-Content-Type-Options': 'nosniff', 'Referrer-Policy': 'no-referrer',
    // HTML всегда проверяется заново, остальное кешируется на день и сверяется по ETag
    'Cache-Control': file.endsWith('.html') ? 'no-cache' : 'public, max-age=86400', Vary: 'Accept-Encoding' };
  if (req.headers['if-none-match'] === e.etag) { res.writeHead(304, headers); return res.end(); }
  const gzip = e.gz && /\bgzip\b/.test(req.headers['accept-encoding'] || '');
  if (gzip) headers['Content-Encoding'] = 'gzip';
  const body = gzip ? e.gz : e.raw;
  headers['Content-Length'] = body.length;
  res.writeHead(200, headers);
  res.end(req.method === 'HEAD' ? undefined : body);
}

const server = http.createServer(async (req, res) => {
  const { pathname } = new URL(req.url, 'http://localhost');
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

loadDb();
for (const c of db.competitions) { c.kind = c.kind || 'competition'; c.tactic = c.tactic || { text: '', stages: [] }; }
ensureAdmin();
server.listen(PORT, () => {
  console.log(`ШСО «Авангард»: http://localhost:${PORT}`);
  setupBotMenu();
});
