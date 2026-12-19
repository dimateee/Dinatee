// Собирает демо-версию в один файл demo/index.html.
// Сервер (API из server.js) работает прямо в браузере, данные — вымышленные.
// Запуск: node tools/build-demo.js
'use strict';
const fs = require('fs');
const path = require('path');

const root = path.join(__dirname, '..');
const read = f => fs.readFileSync(path.join(root, f), 'utf8');

const server = read('server.js');
const apiStart = server.indexOf('// ---------- API ----------');
const apiEnd = server.indexOf('// ---------- статика ----------');
if (apiStart < 0 || apiEnd < 0) throw new Error('Не найдены границы API в server.js');
const apiCode = server.slice(apiStart, apiEnd);
const seed = JSON.parse(read('seed.json'));
const photos = seed.photos || [];
const schedule = seed.schedule || [];
// каталог методички: в демо текст файлов урезан, чтобы страница оставалась лёгкой
let metod = { items: [] };
try { metod = JSON.parse(read('public/metodichka/index.json')); } catch {}
// файлов методички в демо нет — ссылки ведут на исходную папку на Яндекс Диске
const DEMO_FILES_URL = 'https://disk.yandex.ru/d/lKiNAMUhz09aUw';
metod.items = (metod.items || []).map(m => ({ ...m, text: (m.text || '').slice(0, 4000),
  href: /^\/metodichka\//.test(m.href || '') ? DEMO_FILES_URL : m.href }));
const logoFile = fs.existsSync(path.join(__dirname, 'logo-small.jpg')) ? path.join(__dirname, 'logo-small.jpg') : path.join(root, 'public/logo.jpg');
const logo = 'data:image/jpeg;base64,' + fs.readFileSync(logoFile).toString('base64');

const demoServer = `
// ===== Демо-сервер в браузере =====
(() => {
const CONSENT_VERSION = '1.0', INVITE_CODE = '', BOT_TOKEN = '', ORG_NAME = 'Школьный спасательный отряд «Авангард»';
const crypto = { randomBytes: n => { const a = new Uint8Array(n); self.crypto.getRandomValues(a);
  const hex = [...a].map(b => b.toString(16).padStart(2, '0')).join('');
  return { toString: () => hex }; } };
const id = () => crypto.randomBytes(8).toString('hex');
const hashPassword = (password) => ({ salt: 'demo', hash: String(password) });
const checkPassword = (user, password) => user.hash === String(password);
const verifyTelegramInitData = () => null;
const tooManyAttempts = () => false, recordFail = () => {};
const str = (v, max = 500) => (typeof v === 'string' ? v.trim().slice(0, max) : '');
const isDate = v => /^\\d{4}-\\d{2}-\\d{2}$/.test(v || '');
const isUrl = v => /^https:\\/\\/[^\\s]+$/i.test(v || '');
class HttpError extends Error { constructor(status, msg) { super(msg); this.status = status; } }
const fail = (status, msg) => { throw new HttpError(status, msg); };
const find = (list, itemId) => list.find(x => x.id === itemId) || fail(404, 'Не найдено');
const isStaff = u => u.role === 'admin' || u.role === 'instructor';
const publicUser = u => ({ id: u.id, login: u.login, name: u.name, role: u.role, unit: u.unit || '',
  tgLinked: !!u.tgId, service: !!u.service, consentAt: u.consentAt, createdAt: u.createdAt });
function newSession(userId) { const t = crypto.randomBytes(16).toString('hex'); db.sessions[t] = { userId, exp: Date.now() + 864e5 }; return t; }
function currentUser(req) {
  const a = req.headers.authorization || ''; const s = db.sessions[a.slice(7)];
  return s ? db.users.find(u => u.id === s.userId) || null : null;
}

const DEMO_KEY = 'vsks-demo-db-v3';
function dayStr(offset) { const d = new Date(); d.setDate(d.getDate() + offset);
  return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); }
function seedDb() {
  const now = new Date().toISOString();
  const mk = (login, name, role, unit, extra) => Object.assign({ id: 'u-' + login, login, name, role, unit, salt: 'demo', hash: 'demo123',
    consentAt: now, consentVersion: '1.0', createdAt: now, tgId: null }, extra || {});
  const users = [
    mk('admin', 'Администратор', 'admin', 'Командование', { service: true }),
    mk('instructor', 'Сергеев Павел', 'instructor', 'Инструкторы'),
    mk('ilya', 'Петров Илья', 'member', '9А'), mk('dasha', 'Смирнова Дарья', 'member', '9Б'),
    mk('artem', 'Козлов Артём', 'member', '8А'), mk('masha', 'Орлова Мария', 'member', '10А'),
    mk('nikita', 'Волков Никита', 'member', '8Б'), mk('sofia', 'Лебедева София', 'member', '9А'),
  ];
  const f = users.filter(u => u.role === 'member').map(u => u.id);
  const att = pattern => Object.fromEntries(f.map((uid, i) => [uid, pattern[i % pattern.length]]));
  const trainings = [
    { id: 't1', date: dayStr(-14), time: '16:10', title: 'Узлы и страховка', place: 'Спортзал', description: 'Булинь, восьмёрка, прусик', attendance: att(['present', 'present', 'absent', 'present', 'excused', 'present']) },
    { id: 't2', date: dayStr(-7), time: '16:10', title: 'Первая помощь: кровотечения', place: 'Кабинет ОБЖ', description: 'Жгут, давящая повязка', attendance: att(['present', 'present', 'present', 'absent', 'present', 'present']) },
    { id: 't3', date: dayStr(-2), time: '16:10', title: 'Тренировка в ПСО', place: '205 ПСО', description: 'Работа со спасательным оборудованием', attendance: att(['present', 'excused', 'present', 'present', 'present', 'absent']) },
    { id: 't4', date: dayStr(2), time: '16:10', title: 'СЛР на манекене', place: 'Спортзал', description: 'Взять форму и сменную обувь', attendance: {} },
    { id: 't5', date: dayStr(9), time: '16:10', title: 'Водный этап: броски конца Александрова', place: 'Пруд у школы', description: '', attendance: {} },
  ];
  const tres = st => Object.fromEntries(f.map((uid, i) => [uid, st[i % st.length]]).filter(([, v]) => v).map(([k, v]) => [k, { status: v, note: v === 'pass' ? '' : 'Пересдать на следующей неделе' }]));
  const tests = [
    { id: 'x1', title: 'Вязка 5 узлов на время', date: dayStr(-7), description: 'Норматив: 5 узлов за 60 секунд', results: tres(['pass', 'pass', 'fail', 'pass', 'pass', 'fail']) },
    { id: 'x2', title: 'Сердечно-лёгочная реанимация', date: dayStr(2), description: '30 компрессий : 2 вдоха, 3 цикла без ошибок', results: tres(['pass', null, null, 'pass', null, null]) },
    { id: 'x3', title: 'Наложение жгута', date: dayStr(-14), description: 'Не более 30 секунд, с запиской о времени', results: tres(['pass', 'pass', 'pass', 'pass', 'fail', 'pass']) },
  ];
  const competitions = [
    { id: 'c1', kind: 'competition', title: 'Школа безопасности — городской этап', date: dayStr(6), time: '09:00', place: 'Парк «Сокольники»',
      description: 'Этапы: ПМП, водный, поисково-спасательный, узлы.\\nВзять: форму, сменку, перекус, воду.', teamSize: 4,
      signups: { [f[0]]: 'yes', [f[1]]: 'yes', [f[2]]: 'maybe', [f[3]]: 'yes', [f[4]]: 'no', [f[5]]: 'yes' }, team: [f[0], f[1], f[3], f[5]],
      tactic: { text: 'Стартуем во второй волне. Капитан — Илья. На водном этапе страхует Мария.', updatedAt: now, stages: [
        { id: 's1', name: 'ПМП', note: 'Дарья — бинтование, Илья — СЛР', members: [f[0], f[1]] },
        { id: 's2', name: 'Водный этап', note: 'Бросок с первой попытки, не торопиться', members: [f[3]] },
        { id: 's3', name: 'Узлы', note: '', members: [f[5], f[0]] },
        { id: 's4', name: 'Капитан', note: 'Следит за временем и протоколом', members: [f[0]] } ] } },
    { id: 'c2', kind: 'event', title: 'Новогодний сбор отряда', date: dayStr(10), time: '17:00', place: 'Актовый зал',
      description: 'Подведение итогов полугодия, награждение лучших.', teamSize: 0, signups: { [f[0]]: 'yes', [f[2]]: 'yes' }, team: [], tactic: { text: '', stages: [] } },
    { id: 'c3', kind: 'competition', title: 'Соревнования по первой помощи', date: dayStr(28), time: '10:00', place: '205 ПСО',
      description: '', teamSize: 6, signups: {}, team: [], tactic: { text: '', stages: [] } },
  ];
  const messages = [
    { id: 'm1', compId: 'c1', userId: 'u-instructor', text: 'Ребята, предлагайте, кто на какой этап. В субботу разберём.', at: new Date(Date.now() - 864e5).toISOString() },
    { id: 'm2', compId: 'c1', userId: f[1], text: 'Могу взять ПМП, бинтование у меня лучше всего получается 💪', at: new Date(Date.now() - 7e7).toISOString() },
    { id: 'm3', compId: 'c1', userId: f[3], text: 'Я на водный — тренировалась летом.', at: new Date(Date.now() - 3e7).toISOString() },
  ];
  const homework = [
    { id: 'h1', title: 'Выучить узлы: булинь и восьмёрка', text: 'Отработать дома по 10 раз каждый, засечь время.', due: dayStr(3), createdAt: now, done: [f[1], f[3]] },
    { id: 'h2', title: 'Повторить алгоритм СЛР', text: 'Посмотреть памятку и рассказать алгоритм на следующем занятии.', due: dayStr(2), createdAt: now, done: [] },
  ];
  return { users, sessions: {}, trainings, tests, competitions, messages, homework, photos: ${JSON.stringify(photos)},
    schedule: ${JSON.stringify(schedule)}, materials: [] };
}
let db;
try { db = JSON.parse(localStorage.getItem(DEMO_KEY)); } catch {}
if (!db || !db.users) db = seedDb();
db.schedule = db.schedule || ${JSON.stringify(schedule)}; db.materials = db.materials || [];
function saveDb() { try { localStorage.setItem(DEMO_KEY, JSON.stringify(db)); } catch {} }
function resetDemo() { try { localStorage.removeItem(DEMO_KEY); localStorage.removeItem('token'); } catch {} location.hash = ''; location.reload(); }

${apiCode}

const METOD = ${JSON.stringify(metod).replace(/</g, "\\u003c")};
const realFetch = self.fetch.bind(self);
self.fetch = async (url, opts = {}) => {
  if (url === '/metodichka/index.json') return new Response(JSON.stringify(METOD), { status: 200, headers: { 'Content-Type': 'application/json' } });
  if (typeof url !== 'string' || !url.startsWith('/api/')) return realFetch(url, opts);
  const method = opts.method || 'GET';
  const pathname = url.split('?')[0];
  const json = (status, data) => new Response(JSON.stringify(data), { status, headers: { 'Content-Type': 'application/json' } });
  const r = routes.find(x => x.method === method && x.re.test(pathname));
  if (!r) return json(404, { error: 'Не найдено' });
  const req = { headers: { authorization: (opts.headers || {}).Authorization || '' }, socket: {} };
  try {
    const m = pathname.match(r.re); const params = {};
    r.keys.forEach((k, i) => { params[k] = decodeURIComponent(m[i + 1]); });
    const body = opts.body ? JSON.parse(opts.body) : {};
    let user = null;
    if (!r.opts.public) {
      user = currentUser(req);
      if (!user) fail(401, 'Нужно войти');
      if (r.opts.staff && !isStaff(user)) fail(403, 'Доступно только командиру и инструкторам');
      if (r.opts.admin && user.role !== 'admin') fail(403, 'Доступно только командиру');
    }
    const result = await r.handler(req, body, user, params);
    if (method !== 'GET') saveDb();
    return json(200, result);
  } catch (e) { return json(e.status || 400, { error: e.status ? e.message : 'Ошибка запроса' }); }
};
self.resetDemo = resetDemo;
})();
`;

const demoUi = `
// ===== Панель демо-режима =====
async function demoLogin(login) {
  const r = await api('POST', '/api/login', { login, password: 'demo123' });
  state.tab = 'home'; onLoggedIn(r);
}
const _renderAuth = renderAuth;
renderAuth = function (...args) {
  _renderAuth(...args);
  const card = document.querySelector('.auth .card');
  if (!card) return;
  card.prepend(h('div', { class: 'demo-box' },
    h('b', {}, 'Демо-версия'), h('div', { class: 'small' }, 'Войдите одной кнопкой или логином (пароль у всех demo123):'),
    h('div', { class: 'row', style: 'margin-top:8px' },
      h('button', { class: 'btn accent sm', onclick: () => demoLogin('admin') }, 'Как админ'),
      h('button', { class: 'btn sm', onclick: () => demoLogin('instructor') }, 'Как инструктор'),
      h('button', { class: 'btn ghost sm', onclick: () => demoLogin('ilya') }, 'Как боец'))));
};
document.body.append(h('div', { class: 'demo-ribbon' }, 'Демо · данные только в этом браузере · ',
  h('button', { onclick: () => resetDemo() }, 'Сбросить'), ' · ',
  h('button', { onclick: () => logoutLocal() }, 'Сменить роль')));
`;

const demoCss = `
.demo-box { background: #fff7f0; border: 1px solid #f9c9a8; border-left: 3px solid #f26a1b; border-radius: 8px; padding: 12px; margin-bottom: 14px; }
[data-theme="dark"] .demo-box { background: #2a1d12; border-color: #5a3a20; }
.demo-ribbon { position: fixed; right: 12px; bottom: 12px; z-index: 40; background: #0b2550; border-left: 3px solid #f26a1b;
  color: #fff; font-size: .78rem; padding: 6px 12px; border-radius: 6px; white-space: nowrap; box-shadow: 0 4px 14px rgba(0,0,0,.2); }
@media (max-width: 900px) { .demo-ribbon { left: 0; right: 0; bottom: 0; border-radius: 0; text-align: center; border-left: 0; border-top: 3px solid #f26a1b; } }
.demo-ribbon button { background: none; border: 0; color: #fbbf24; cursor: pointer; padding: 0; font: inherit; text-decoration: underline; }
main { padding-bottom: 80px; }
`;

const appJs = read('public/app.js');
const html = `<!DOCTYPE html>
<html lang="ru">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>ШСО «Авангард» — демо</title>
<meta name="claude:search" content="Демо-версия сайта и Telegram-приложения школьного спасательного отряда. Можно войти как командир, инструктор или боец, отмечать посещаемость, ставить зачёт и незачёт по нормативам, вести расписание, календарь соревнований, сбор состава и тактику по этапам. Яркий интерфейс с иллюстрациями вертолёта и спасательного круга, анимациями и конфетти.">
<link rel="icon" href="${logo}">
<style>
${read('public/style.css')}
${demoCss}
</style>
</head>
<body>
<div id="app"><div class="splash"><p>Загрузка…</p></div></div>
<div id="toast" role="status" aria-live="polite"></div>
<script>
${demoServer}
</script>
<script>
${read('public/art.js')}
</script>
<script>
const LOGO_SRC = ${JSON.stringify(logo)};
${appJs.split("'/logo.jpg'").join('LOGO_SRC').replace(/\ninit\(\);\s*$/, '\n' + demoUi + '\ninit();\n')}
</script>
</body>
</html>
`;
fs.mkdirSync(path.join(root, 'demo'), { recursive: true });
fs.writeFileSync(path.join(root, 'demo/index.html'), html);
console.log('Готово: demo/index.html', Math.round(html.length / 1024), 'КБ');
