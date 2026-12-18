'use strict';
/* ШСО «Авангард» — клиент (сайт + Telegram Mini App) */

const tg = window.Telegram && window.Telegram.WebApp;
const inTelegram = !!(tg && tg.initData);
const store = { // localStorage может быть недоступен (встроенные окна, приватный режим)
  get(k) { try { return localStorage.getItem(k); } catch { return null; } },
  set(k, v) { try { localStorage.setItem(k, v); } catch {} },
  del(k) { try { localStorage.removeItem(k); } catch {} },
};
const state = { token: store.get('token') || '', user: null, users: [], config: {}, tab: 'home', calMonth: null, openComp: null };
let chatTimer = null;

// ---------- утилиты ----------
function h(tag, attrs, ...children) {
  const el = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs || {})) {
    if (v === null || v === undefined || v === false) continue;
    if (k.startsWith('on')) el.addEventListener(k.slice(2), v);
    else if (k === 'class') el.className = v;
    else if (k === 'style') el.style.cssText = v;
    else el.setAttribute(k, v === true ? '' : v);
  }
  for (const c of children.flat(Infinity)) {
    if (c === null || c === undefined || c === false) continue;
    el.append(c instanceof Node ? c : document.createTextNode(String(c)));
  }
  return el;
}
async function api(method, url, body) {
  const res = await fetch(url, {
    method, headers: { 'Content-Type': 'application/json', ...(state.token ? { Authorization: 'Bearer ' + state.token } : {}) },
    body: body ? JSON.stringify(body) : undefined,
  });
  const data = await res.json().catch(() => ({}));
  if (res.status === 401 && state.user) { logoutLocal(); throw new Error('Сессия истекла, войдите снова'); }
  if (!res.ok) throw new Error(data.error || 'Ошибка сервера');
  if (body && method !== 'GET' && (['pass', 'present', 'yes'].includes(body.status) || body.done === true)) confetti();
  return data;
}
function toast(text) {
  const t = document.getElementById('toast'); t.textContent = text; t.classList.add('show');
  clearTimeout(toast.timer); toast.timer = setTimeout(() => t.classList.remove('show'), 2600);
}
const safe = fn => async (...a) => { try { await fn(...a); } catch (e) { toast(e.message); } };
const MONTHS = ['января','февраля','марта','апреля','мая','июня','июля','августа','сентября','октября','ноября','декабря'];
const MONTHS_N = ['Январь','Февраль','Март','Апрель','Май','Июнь','Июль','Август','Сентябрь','Октябрь','Ноябрь','Декабрь'];
const fmtDate = d => { if (!d) return ''; const [y, m, dd] = d.split('-'); return `${+dd} ${MONTHS[+m - 1]} ${y}`; };
const todayStr = () => { const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };
const isStaff = () => state.user && ['admin', 'instructor'].includes(state.user.role);
const userName = uid => (state.users.find(u => u.id === uid) || { name: 'Бывший участник' }).name;
const ROLE = { admin: 'Командир', instructor: 'Инструктор', member: 'Боец' };
const sortedUsers = () => [...state.users].sort((a, b) => a.name.localeCompare(b.name, 'ru'));
const members = () => sortedUsers().filter(u => !u.service); // служебный админ — не боец
function field(label, input) { return h('label', { class: 'field' }, h('span', {}, label), input); }
function formData(form) { return Object.fromEntries(new FormData(form).entries()); }
function modal(content) {
  const bg = h('div', { class: 'modal-bg', onclick: e => { if (e.target === bg) bg.remove(); } }, h('div', { class: 'modal' }, content));
  document.body.append(bg); return bg;
}
function confirmAction(text) {
  return new Promise(resolve => {
    const done = v => { m.remove(); resolve(v); };
    const m = modal(h('div', { class: 'ask' }, art('lifebuoy', 'ask-art float'), h('p', { class: 'ask-text' }, text),
      h('div', { class: 'row', style: 'justify-content:flex-end' },
        h('button', { class: 'btn ghost', onclick: () => done(false) }, 'Отмена'),
        h('button', { class: 'btn danger-solid', onclick: () => done(true) }, 'Да'))));
    m.addEventListener('click', e => { if (e.target === m) resolve(false); });
  });
}
function askText(title, value = '', multiline = false) {
  return new Promise(resolve => {
    const input = multiline ? h('textarea', {}, value) : h('input', { type: 'text', value });
    const done = v => { m.remove(); resolve(v); };
    const m = modal(h('form', { onsubmit: e => { e.preventDefault(); done(input.value); } },
      h('h3', {}, title), input,
      h('div', { class: 'row', style: 'justify-content:flex-end;margin-top:12px' },
        h('button', { class: 'btn ghost', type: 'button', onclick: () => done(null) }, 'Отмена'),
        h('button', { class: 'btn', type: 'submit' }, 'Сохранить'))));
    m.addEventListener('click', e => { if (e.target === m) resolve(null); });
    setTimeout(() => input.focus(), 50);
  });
}
// Универсальное окно «создать / изменить»: fields = [{name,label,type,value,required,options,placeholder}]
function editModal(title, fields, onSave) {
  const inputs = fields.map(f => {
    let el;
    if (f.type === 'textarea') el = h('textarea', { name: f.name, required: f.required, placeholder: f.placeholder }, f.value || '');
    else if (f.type === 'select') el = h('select', { name: f.name }, f.options.map(([v, l]) => h('option', { value: v, selected: v === f.value }, l)));
    else el = h('input', { type: f.type || 'text', name: f.name, required: f.required, placeholder: f.placeholder,
      value: f.value === undefined || f.value === null ? null : f.value, min: f.min, max: f.max });
    return field(f.label, el);
  });
  const m = modal(h('form', { onsubmit: safe(async e => { e.preventDefault(); await onSave(formData(e.target)); m.remove(); reload(); }) },
    h('h3', {}, title), inputs,
    h('div', { class: 'row' }, h('button', { class: 'btn', type: 'submit' }, 'Сохранить'),
      h('button', { class: 'btn ghost', type: 'button', onclick: () => m.remove() }, 'Отмена'))));
  const first = m.querySelector('input,textarea'); if (first) first.focus();
}
const delBtn = (text, url, after) => h('button', { class: 'btn danger sm', onclick: safe(async () => {
  if (!await confirmAction(text)) return; await api('DELETE', url); if (after) after(); reload(); }) }, 'Удалить');
const editBtn = onclick => h('button', { class: 'btn ghost sm', onclick }, '✎ Изменить');

// ---------- согласие на обработку ПДн ----------
function consentText() {
  const org = state.config.orgName || 'Школьный спасательный отряд «Авангард»';
  return h('div', { class: 'consent-text' },
    h('h3', {}, 'Согласие на обработку персональных данных'),
    h('p', {}, `Я, регистрируясь на сайте (в приложении) «${org}», в соответствии с Федеральным законом от 27.07.2006 № 152-ФЗ «О персональных данных» свободно, своей волей и в своём интересе даю согласие оператору — ${org} (далее — Оператор) на обработку моих персональных данных (а в случае регистрации несовершеннолетнего — персональных данных моего ребёнка) на следующих условиях.`),
    h('p', {}, h('b', {}, '1. Перечень данных: '), 'фамилия и имя; логин; подразделение (класс/звено); сведения о посещении занятий; результаты сдачи заветов (зачёт/незачёт); отметки о выполнении домашних заданий; заявки на участие в соревнованиях и включение в состав команды; сообщения в обсуждениях; идентификатор Telegram (при входе через Telegram).'),
    h('p', {}, h('b', {}, '2. Цели обработки: '), 'организация учебно-тренировочного процесса отряда, учёт посещаемости и подготовки, формирование составов команд на соревнования, информирование участников.'),
    h('p', {}, h('b', {}, '3. Действия с данными: '), 'сбор, запись, систематизация, накопление, хранение, уточнение (обновление, изменение), использование, обезличивание, блокирование, удаление, уничтожение. Данные доступны командиру, инструкторам и участникам отряда в объёме, необходимом для целей обработки. Передача третьим лицам не осуществляется, за исключением случаев, предусмотренных законом.'),
    h('p', {}, h('b', {}, '4. Срок действия: '), 'согласие действует до момента его отзыва или до прекращения участия в отряде.'),
    h('p', {}, h('b', {}, '5. Отзыв согласия: '), 'согласие может быть отозвано в любой момент — кнопкой «Отозвать согласие и удалить аккаунт» в профиле или письменным заявлением командиру отряда. После отзыва данные удаляются.'),
    h('p', {}, h('b', {}, '6. Несовершеннолетние: '), 'если участнику нет 18 лет, согласие подтверждает родитель (законный представитель).'),
    h('p', { class: 'muted small' }, `Версия текста согласия: ${state.config.consentVersion || '1.0'}`),
  );
}
function showConsent() {
  const m = modal([consentText(), h('div', { class: 'row', style: 'margin-top:12px' }, h('button', { class: 'btn', onclick: () => m.remove() }, 'Понятно'))]);
}

// ---------- вход / регистрация ----------
function renderAuth(mode = 'login', error = '', tgName = '') {
  stopChat();
  const app = document.getElementById('app'); app.innerHTML = '';
  const errBox = h('div', {}, error ? h('div', { class: 'error' }, error) : null);
  const setErr = msg => { errBox.innerHTML = ''; if (msg) errBox.append(h('div', { class: 'error' }, msg)); };

  const loginForm = h('form', { onsubmit: async e => {
      e.preventDefault(); const d = formData(e.target);
      try {
        const r = await api('POST', '/api/login', { login: d.login, password: d.password, initData: inTelegram ? tg.initData : undefined });
        onLoggedIn(r);
      } catch (err) { setErr(err.message); }
    } },
    field('Логин', h('input', { type: 'text', name: 'login', autocomplete: 'username', required: true, autocapitalize: 'none' })),
    field('Пароль', h('input', { type: 'password', name: 'password', autocomplete: 'current-password', required: true })),
    h('button', { class: 'btn', type: 'submit', style: 'width:100%' }, 'Войти'));

  const parentBlock = h('div', { style: 'display:none' },
    field('ФИО родителя (законного представителя)', h('input', { type: 'text', name: 'parentName' })),
    h('label', { class: 'check' }, h('input', { type: 'checkbox', name: 'parentConsent' }),
      h('span', {}, 'Я — родитель (законный представитель) и даю согласие на обработку персональных данных моего ребёнка')));

  const regForm = h('form', { onsubmit: async e => {
      e.preventDefault(); const f = e.target; const d = formData(f);
      if (d.password !== d.password2) return setErr('Пароли не совпадают');
      try {
        const r = await api('POST', '/api/register', {
          login: d.login, password: d.password, name: d.name, unit: d.unit, invite: d.invite,
          consent: f.consent.checked, minor: f.minor.checked, parentConsent: f.parentConsent.checked, parentName: d.parentName,
        });
        onLoggedIn(r);
      } catch (err) { setErr(err.message); }
    } },
    !state.config.hasUsers ? h('div', { class: 'note' }, 'Вы первый пользователь — вы станете командиром отряда и сможете назначать инструкторов.') : null,
    field('Фамилия и имя', h('input', { type: 'text', name: 'name', required: true, value: tgName || null })),
    field('Звено / класс (необязательно)', h('input', { type: 'text', name: 'unit' })),
    field('Логин (латиницей)', h('input', { type: 'text', name: 'login', required: true, autocomplete: 'username', autocapitalize: 'none', pattern: '[A-Za-z0-9_.\\-]{3,40}' })),
    field('Пароль (не короче 6 символов)', h('input', { type: 'password', name: 'password', required: true, minlength: 6, autocomplete: 'new-password' })),
    field('Повторите пароль', h('input', { type: 'password', name: 'password2', required: true, minlength: 6, autocomplete: 'new-password' })),
    state.config.inviteRequired ? field('Код приглашения (у командира)', h('input', { type: 'text', name: 'invite', required: true })) : null,
    h('label', { class: 'check' }, h('input', { type: 'checkbox', name: 'minor', onchange: e => { parentBlock.style.display = e.target.checked ? '' : 'none'; } }),
      h('span', {}, 'Мне меньше 18 лет')),
    parentBlock,
    h('label', { class: 'check' }, h('input', { type: 'checkbox', name: 'consent', required: true }),
      h('span', {}, 'Я даю ', h('a', { href: '#', onclick: e => { e.preventDefault(); showConsent(); } }, 'согласие на обработку персональных данных'), ' на условиях, изложенных в тексте согласия')),
    h('button', { class: 'btn orange', type: 'submit', style: 'width:100%' }, 'Зарегистрироваться'));

  app.append(h('div', { class: 'auth-bg', 'aria-hidden': 'true' }, art('waves')), h('div', { class: 'auth' },
    h('div', { class: 'auth-head' },
      art('lifebuoy', 'deco deco-1 float'), art('firstaid', 'deco deco-2 float'), art('knot', 'deco deco-3 float'),
      h('img', { src: '/logo.jpg', alt: 'Эмблема ВСКС', class: 'logo-pop' }),
      h('h1', { class: 'gradient-text', style: 'margin-top:10px' }, 'ШСО «Авангард»'), h('div', { class: 'muted' }, 'Школьный спасательный отряд · всегда готов помочь')),
    h('div', { class: 'card' },
      inTelegram ? h('div', { class: 'note' }, 'Войдите один раз — аккаунт привяжется к Telegram, и дальше вход будет автоматическим.') : null,
      h('div', { class: 'tabs' },
        h('button', { class: mode === 'login' ? 'active' : '', onclick: () => renderAuth('login', '', tgName) }, 'Вход'),
        h('button', { class: mode === 'register' ? 'active' : '', onclick: () => renderAuth('register', '', tgName) }, 'Регистрация')),
      errBox, mode === 'login' ? loginForm : regForm,
      mode === 'login' ? h('p', { class: 'muted small', style: 'text-align:center;margin-bottom:0' }, 'Забыли пароль? Командир может выдать новый.') : null)));
}

function onLoggedIn(r) {
  state.token = r.token; store.set('token', r.token); state.user = r.user;
  if (inTelegram && tg.HapticFeedback) tg.HapticFeedback.notificationOccurred('success');
  if (['admin', 'instructor'].includes(r.user.role) && state.tab === 'home') state.tab = 'admin';
  renderShell();
}
function logoutLocal() { state.token = ''; state.user = null; store.del('token'); renderAuth(); }

// ---------- каркас ----------
const TABS = [
  ['home', '🏠 Главная'], ['admin', '⚙️ Админ', 'staff'], ['schedule', '🕒 Расписание'], ['attendance', '✅ Посещаемость'], ['zavety', '📜 Заветы'],
  ['tests', '🏅 Зачёты'], ['calendar', '📅 Календарь'], ['competitions', '🚁 Мероприятия'], ['homework', '📚 Задание на дом'],
  ['photos', '📷 Фото'], ['squad', '👥 Отряд'], ['profile', '👤 Профиль'],
];
const visibleTabs = () => TABS.filter(t => t[2] !== 'staff' || isStaff());
async function renderShell() {
  const app = document.getElementById('app'); app.innerHTML = '';
  if (!visibleTabs().some(t => t[0] === state.tab)) state.tab = 'home';
  const nav = h('nav', { class: 'nav' }, visibleTabs().map(([key, label]) =>
    h('button', { class: state.tab === key ? 'active' : '', 'data-tab': key, onclick: () => go(key) }, label)));
  app.append(
    h('header', { class: 'top' },
      h('div', { class: 'top-row' }, h('img', { src: '/logo.jpg', alt: '' }),
        h('div', { class: 'brand' }, h('b', {}, 'ШСО «Авангард»'), h('span', {}, 'Школьный спасательный отряд')),
        h('button', { class: 'me-btn', onclick: () => go('profile') }, state.user.role === 'admin' ? '⭐ ' : '', state.user.name)),
      nav),
    h('div', { class: 'stripe' }),
    h('div', { class: 'bg-blobs', 'aria-hidden': 'true' }, h('i'), h('i'), h('i')),
    h('main', { id: 'main' }));
  await go(state.tab);
}
async function go(tab) {
  stopChat();
  state.tab = tab; location.hash = tab;
  document.querySelectorAll('.nav button').forEach(b => b.classList.toggle('active', b.dataset.tab === tab));
  const active = document.querySelector('.nav button.active'); if (active) active.scrollIntoView({ inline: 'center', block: 'nearest' });
  const main = document.getElementById('main'); if (!main) return;
  main.innerHTML = ''; main.append(loader());
  try {
    const [{ users }, { user }] = await Promise.all([api('GET', '/api/users'), api('GET', '/api/me')]);
    state.users = users; state.user = user;
    const view = await VIEWS[tab]();
    if (state.tab !== tab) return;
    main.innerHTML = ''; main.classList.remove('page-enter'); void main.offsetWidth; main.classList.add('page-enter'); main.append(view); countUp(main);
  } catch (e) { main.innerHTML = ''; main.append(h('div', { class: 'error' }, e.message)); }
  if (inTelegram) { tab === 'home' ? tg.BackButton.hide() : tg.BackButton.show(); }
}
const reload = () => go(state.tab);

// ---------- Главная ----------
async function viewHome() {
  const [{ trainings }, { competitions }, { homework }, { zavety }] = await Promise.all([
    api('GET', '/api/trainings'), api('GET', '/api/competitions'), api('GET', '/api/homework'), api('GET', '/api/zavety')]);
  const me = state.user.id;
  const marked = trainings.filter(t => t.attendance[me]);
  const present = marked.filter(t => t.attendance[me] === 'present').length;
  const pct = marked.length ? Math.round(present / marked.length * 100) : null;
  const passed = zavety.filter(z => z.results[me] === 'pass').length;
  const next = competitions.filter(c => c.date >= todayStr());
  const openHw = homework.filter(hw => !hw.done.includes(me) && (!hw.due || hw.due >= todayStr()));
  return h('div', {},
    h('div', { class: 'hero' },
      h('div', { class: 'hero-text' },
        h('div', { class: 'hero-badge' }, ROLE[state.user.role], state.user.unit ? ' · ' + state.user.unit : ''),
        h('h2', {}, `Привет, ${state.user.name.split(' ').slice(-1)[0]}! 👋`),
        h('p', {}, next[0] ? `До «${next[0].title}» — ${daysLeft(next[0].date)}` : 'Тренируйся, сдавай зачёты и будь готов помочь!')),
      art('helicopter', 'hero-art'), art('waves', 'hero-waves')),
    h('div', { class: 'grid' },
      h('div', { class: 'card stat-card c-green', onclick: () => go('attendance') }, art('lifebuoy', 'stat-art'),
        h('div', { class: 'muted small' }, 'Моя посещаемость'), h('div', { class: 'stat' }, pct === null ? '—' : pct + '%'),
        h('div', { class: 'muted small' }, `${present} из ${marked.length} занятий`)),
      h('div', { class: 'card stat-card c-violet', onclick: () => go('zavety') }, art('medal', 'stat-art'),
        h('div', { class: 'muted small' }, 'Заветы сданы'), h('div', { class: 'stat' }, `${passed}/${zavety.length}`),
        h('div', { class: 'bar', style: 'margin-top:8px' }, h('i', { style: `width:${zavety.length ? passed / zavety.length * 100 : 0}%` }))),
      h('div', { class: 'card stat-card c-orange', onclick: () => go('homework') }, art('knot', 'stat-art'),
        h('div', { class: 'muted small' }, 'Невыполненные задания'), h('div', { class: 'stat' }, openHw.length),
        h('div', { class: 'muted small' }, openHw[0] ? openHw[0].title : 'Всё сделано 👍'))),
    (() => { const nt = trainings.filter(t => t.date >= todayStr()).sort((a, b) => (a.date + (a.time || '')).localeCompare(b.date + (b.time || '')))[0];
      return nt ? h('div', { class: 'card next-card', onclick: () => go('schedule') }, art('calendar', 'next-art'), h('div', { class: 'muted small' }, 'Следующее занятие'),
        h('b', {}, nt.title), h('div', { class: 'muted small' }, fmtDate(nt.date), nt.time ? ' · ' + nt.time : '', nt.place ? ' · ' + nt.place : '')) : null; })(),
    h('div', { class: 'card' },
      h('div', { class: 'spread' }, h('h3', {}, 'Ближайшие соревнования и мероприятия'), h('button', { class: 'btn ghost sm', onclick: () => go('calendar') }, 'Календарь')),
      next.length ? next.slice(0, 4).map(c => h('div', { class: 'list-item' },
        h('div', {}, h('b', {}, c.title), h('div', { class: 'muted small' }, fmtDate(c.date), c.place ? ' · ' + c.place : '')),
        h('div', { class: 'row' }, signupPill(c.signups[me]), h('button', { class: 'btn sm', onclick: () => openCompetition(c.id) }, 'Открыть'))))
        : empty('Пока ничего не запланировано')));
}
function daysLeft(d) {
  const n = Math.round((new Date(d + 'T00:00:00') - new Date(todayStr() + 'T00:00:00')) / 864e5);
  if (n === 0) return 'сегодня! 🔥'; if (n === 1) return 'завтра!';
  const w = n % 10 === 1 && n % 100 !== 11 ? 'день' : [2, 3, 4].includes(n % 10) && ![12, 13, 14].includes(n % 100) ? 'дня' : 'дней';
  return `${n} ${w}`;
}
function signupPill(s) {
  if (s === 'yes') return h('span', { class: 'pill green' }, 'Еду');
  if (s === 'maybe') return h('span', { class: 'pill orange' }, 'Под вопросом');
  if (s === 'no') return h('span', { class: 'pill red' }, 'Не еду');
  return h('span', { class: 'pill grey' }, 'Нет ответа');
}

// ---------- Посещаемость ----------
async function viewAttendance() {
  const { trainings } = await api('GET', '/api/trainings');
  const me = state.user.id;
  const wrap = h('div', {});
  if (!isStaff()) {
    wrap.append(h('h2', {}, 'Моя посещаемость'), h('div', { class: 'card' },
      trainings.length ? trainings.map(t => h('div', { class: 'list-item' },
        h('div', {}, h('b', {}, t.title), h('div', { class: 'muted small' }, fmtDate(t.date), t.place ? ' · ' + t.place : '')),
        attPill(t.attendance[me]))) : empty('Занятий пока нет')));
    return wrap;
  }
  // командир / инструктор
  const addForm = h('form', { class: 'card', onsubmit: safe(async e => {
      e.preventDefault(); const d = formData(e.target);
      const { training } = await api('POST', '/api/trainings', d); state.openTraining = training.id; toast('Занятие создано'); reload();
    }) },
    h('h3', {}, 'Новое занятие'),
    h('div', { class: 'grid', style: 'gap:8px;grid-template-columns:repeat(auto-fit,minmax(170px,1fr))' },
      field('Дата', h('input', { type: 'date', name: 'date', required: true, value: todayStr() })),
      field('Тема', h('input', { type: 'text', name: 'title', placeholder: 'Тренировка' })),
      field('Место', h('input', { type: 'text', name: 'place', placeholder: 'Спортзал / 205 ПСО' }))),
    h('button', { class: 'btn', type: 'submit' }, 'Создать и отметить'));
  wrap.append(h('h2', {}, 'Посещаемость'), addForm);

  if (!trainings.length) { wrap.append(empty('Создайте первое занятие')); return wrap; }
  const selId = trainings.some(t => t.id === state.openTraining) ? state.openTraining : trainings[0].id;
  const t = trainings.find(x => x.id === selId);
  const select = h('select', { onchange: e => { state.openTraining = e.target.value; reload(); } },
    trainings.map(x => h('option', { value: x.id, selected: x.id === selId }, `${fmtDate(x.date)} — ${x.title}`)));
  const count = st => Object.values(t.attendance).filter(v => v === st).length;
  wrap.append(h('div', { class: 'card' },
    h('div', { class: 'spread' }, h('div', { style: 'flex:1;min-width:220px' }, select),
      h('button', { class: 'btn danger sm', onclick: safe(async () => {
        if (!await confirmAction('Удалить занятие и все отметки?')) return;
        await api('DELETE', `/api/trainings/${t.id}`); state.openTraining = null; reload(); }) }, 'Удалить')),
    h('div', { class: 'row', style: 'margin:10px 0' },
      h('span', { class: 'pill green' }, `Присутствуют: ${count('present')}`), h('span', { class: 'pill red' }, `Нет: ${count('absent')}`),
      h('span', { class: 'pill orange' }, `Уважительная: ${count('excused')}`),
      h('button', { class: 'btn ghost sm', onclick: safe(async () => {
        for (const u of members()) if (!t.attendance[u.id]) await api('PUT', `/api/trainings/${t.id}/attendance`, { userId: u.id, status: 'present' });
        reload(); }) }, 'Отметить всех неотмеченных «был»')),
    members().map(u => {
      const st = t.attendance[u.id];
      const set = s => safe(async () => {
        await api('PUT', `/api/trainings/${t.id}/attendance`, { userId: u.id, status: st === s ? null : s }); reload(); });
      return h('div', { class: 'list-item' }, h('div', {}, u.name, u.unit ? h('span', { class: 'muted small' }, ' · ' + u.unit) : null),
        h('div', { class: 'seg' },
          h('button', { class: st === 'present' ? 'on-green' : '', onclick: set('present') }, 'Был'),
          h('button', { class: st === 'absent' ? 'on-red' : '', onclick: set('absent') }, 'Не был'),
          h('button', { class: st === 'excused' ? 'on-orange' : '', onclick: set('excused') }, 'Уваж.')));
    })));

  // сводка по бойцам
  wrap.append(h('div', { class: 'card' }, h('h3', {}, 'Сводка посещаемости'),
    members().map(u => {
      const marked = trainings.filter(x => x.attendance[u.id]);
      const pres = marked.filter(x => x.attendance[u.id] === 'present').length;
      const p = marked.length ? Math.round(pres / marked.length * 100) : 0;
      return h('div', { class: 'list-item' }, h('div', { style: 'flex:1;min-width:140px' }, u.name),
        h('div', { style: 'flex:2;min-width:140px' }, h('div', { class: 'bar' }, h('i', { style: `width:${p}%;background:${p >= 75 ? 'var(--green)' : p >= 50 ? 'var(--orange)' : 'var(--red)'}` }))),
        h('div', { class: 'small muted', style: 'width:90px;text-align:right' }, marked.length ? `${p}% (${pres}/${marked.length})` : '—'));
    })));
  return wrap;
}
function attPill(s) {
  if (s === 'present') return h('span', { class: 'pill green' }, 'Был');
  if (s === 'absent') return h('span', { class: 'pill red' }, 'Не был');
  if (s === 'excused') return h('span', { class: 'pill orange' }, 'Уважительная');
  return h('span', { class: 'pill grey' }, 'Не отмечено');
}

// ---------- Заветы ----------
async function viewZavety() {
  const { zavety } = await api('GET', '/api/zavety');
  const me = state.user.id;
  const wrap = h('div', {}, h('h2', {}, 'Заветы отряда'));
  if (!isStaff()) {
    const passed = zavety.filter(z => z.results[me] === 'pass').length;
    wrap.append(h('div', { class: 'card' },
      h('div', { class: 'spread' }, h('b', {}, `Сдано ${passed} из ${zavety.length}`)),
      h('div', { class: 'bar', style: 'margin:8px 0 4px' }, h('i', { style: `width:${zavety.length ? passed / zavety.length * 100 : 0}%` })),
      zavety.length ? zavety.map((z, i) => h('div', { class: 'list-item' },
        h('div', { style: 'flex:1;min-width:200px' }, h('b', {}, `${i + 1}. `), z.text), zavetPill(z.results[me])))
        : empty('Заветы ещё не добавлены')));
    return wrap;
  }
  wrap.append(h('form', { class: 'card', onsubmit: safe(async e => {
      e.preventDefault(); await api('POST', '/api/zavety', formData(e.target)); toast('Завет добавлен'); reload(); }) },
    field('Новый завет', h('textarea', { name: 'text', required: true, placeholder: 'Текст завета' })),
    h('button', { class: 'btn', type: 'submit' }, 'Добавить')));
  if (!zavety.length) return wrap;

  wrap.append(h('div', { class: 'card' },
    h('h3', {}, 'Тексты заветов'),
    zavety.map((z, i) => h('div', { class: 'list-item' }, h('div', { style: 'flex:1;min-width:200px' }, h('b', {}, `${i + 1}. `), z.text),
      h('div', { class: 'row' },
        h('button', { class: 'btn ghost sm', onclick: safe(async () => {
          const text = await askText('Изменить текст завета', z.text, true); if (!text) return;
          await api('PATCH', `/api/zavety/${z.id}`, { text }); reload(); }) }, 'Изменить'),
        h('button', { class: 'btn danger sm', onclick: safe(async () => {
          if (!await confirmAction('Удалить завет и все отметки по нему?')) return;
          await api('DELETE', `/api/zavety/${z.id}`); reload(); }) }, 'Удалить'))))));

  // матрица зачёт / незачёт
  const cycle = { undefined: 'pass', pass: 'fail', fail: null };
  wrap.append(h('div', { class: 'card' },
    h('h3', {}, 'Зачёт / незачёт'),
    h('p', { class: 'muted small' }, 'Нажимайте на клетку: пусто → З (зачёт) → Н (незачёт) → пусто.'),
    h('div', { class: 'matrix-wrap' }, h('table', { class: 'matrix' },
      h('thead', {}, h('tr', {}, h('th', {}, 'Боец'), zavety.map((z, i) => h('th', { title: z.text }, `№${i + 1}`)), h('th', {}, 'Итог'))),
      h('tbody', {}, members().map(u => {
        const done = zavety.filter(z => z.results[u.id] === 'pass').length;
        return h('tr', {}, h('td', {}, u.name),
          zavety.map(z => { const st = z.results[u.id];
            return h('td', {}, h('button', { class: 'cell-btn ' + (st || ''), title: z.text, onclick: safe(async () => {
              await api('PUT', `/api/zavety/${z.id}/result`, { userId: u.id, status: cycle[st] }); reload(); }) }, st === 'pass' ? 'З' : st === 'fail' ? 'Н' : '·')); }),
          h('td', {}, h('b', {}, `${done}/${zavety.length}`)));
      }))))));
  return wrap;
}
function zavetPill(s) {
  if (s === 'pass') return h('span', { class: 'pill green' }, 'Зачёт');
  if (s === 'fail') return h('span', { class: 'pill red' }, 'Незачёт');
  return h('span', { class: 'pill grey' }, 'Не сдавал');
}

// ---------- Календарь ----------
async function viewCalendar() {
  const [{ competitions }, { trainings }] = await Promise.all([api('GET', '/api/competitions'), api('GET', '/api/trainings')]);
  if (!state.calMonth) { const d = new Date(); state.calMonth = [d.getFullYear(), d.getMonth()]; }
  const [y, m] = state.calMonth;
  const shift = k => () => { const d = new Date(y, m + k, 1); state.calMonth = [d.getFullYear(), d.getMonth()]; reload(); };
  const first = new Date(y, m, 1); const startOffset = (first.getDay() + 6) % 7;
  const start = new Date(y, m, 1 - startOffset);
  const cells = [];
  for (let i = 0; i < 42; i++) {
    const d = new Date(start.getFullYear(), start.getMonth(), start.getDate() + i);
    const ds = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
    if (i >= 35 && d.getMonth() !== m) break;
    cells.push(h('div', { class: 'day' + (d.getMonth() !== m ? ' out' : '') + (ds === todayStr() ? ' today' : '') },
      h('div', {}, d.getDate()),
      competitions.filter(c => c.date === ds).map(c => h('button', { class: 'ev', title: c.title, onclick: () => openCompetition(c.id) }, c.title)),
      trainings.filter(t => t.date === ds).map(t => h('button', { class: 'ev tr', title: t.title, onclick: () => go('attendance') }, t.title))));
  }
  const monthStr = `${y}-${String(m + 1).padStart(2, '0')}`;
  const inMonth = competitions.filter(c => c.date.startsWith(monthStr));
  return h('div', {},
    h('div', { class: 'spread' }, h('h2', {}, 'Календарь соревнований'),
      isStaff() ? h('button', { class: 'btn orange sm', onclick: () => competitionForm() }, '+ Соревнование') : null),
    h('div', { class: 'card' },
      h('div', { class: 'spread', style: 'margin-bottom:8px' },
        h('button', { class: 'btn ghost sm', onclick: shift(-1) }, '‹'), h('b', {}, `${MONTHS_N[m]} ${y}`), h('button', { class: 'btn ghost sm', onclick: shift(1) }, '›')),
      h('div', { class: 'cal' }, ['Пн', 'Вт', 'Ср', 'Чт', 'Пт', 'Сб', 'Вс'].map(d => h('div', { class: 'dow' }, d)), cells),
      h('div', { class: 'row small muted', style: 'margin-top:8px' },
        h('span', { class: 'pill orange' }, 'Соревнование'), h('span', { class: 'pill blue' }, 'Занятие'))),
    h('div', { class: 'card' }, h('h3', {}, `Соревнования: ${MONTHS_N[m].toLowerCase()}`),
      inMonth.length ? inMonth.map(c => h('div', { class: 'list-item' },
        h('div', {}, h('b', {}, c.title), h('div', { class: 'muted small' }, fmtDate(c.date), c.place ? ' · ' + c.place : '')),
        h('button', { class: 'btn sm', onclick: () => openCompetition(c.id) }, 'Подробнее'))) : empty('В этом месяце соревнований нет')));
}

// ---------- Соревнования: сбор состава и стратегия ----------
const KIND = { competition: 'Соревнование', event: 'Мероприятие' };
function competitionForm(c, kind) {
  editModal(c ? 'Редактировать' : 'Новое соревнование / мероприятие', [
    { name: 'kind', label: 'Тип', type: 'select', value: c ? c.kind : (kind || 'competition'), options: Object.entries(KIND) },
    { name: 'title', label: 'Название', required: true, value: c && c.title },
    { name: 'date', label: 'Дата', type: 'date', required: true, value: c && c.date },
    { name: 'time', label: 'Время сбора', type: 'time', value: c && c.time },
    { name: 'place', label: 'Место', value: c && c.place },
    { name: 'teamSize', label: 'Сколько человек в команде (0 — не ограничено)', type: 'number', min: 0, max: 50, value: c ? c.teamSize : 0 },
    { name: 'description', label: 'Описание, этапы, что взять с собой', type: 'textarea', value: c && c.description },
  ], async d => {
    if (c) await api('PATCH', `/api/competitions/${c.id}`, d); else await api('POST', '/api/competitions', d);
    toast(c ? 'Сохранено' : 'Добавлено');
  });
}

async function viewCompetitions() {
  const { competitions } = await api('GET', '/api/competitions');
  const me = state.user.id; const today = todayStr();
  const upcoming = competitions.filter(c => c.date >= today); const past = competitions.filter(c => c.date < today).reverse();
  if (state.openComp && competitions.some(c => c.id === state.openComp)) return viewCompetitionDetail(competitions.find(c => c.id === state.openComp));
  const item = c => h('div', { class: 'list-item' },
    h('div', {}, h('b', {}, c.title), h('div', { class: 'muted small' }, KIND[c.kind] || '', ' · ', fmtDate(c.date), c.place ? ' · ' + c.place : '',
      ` · едут: ${Object.values(c.signups).filter(v => v === 'yes').length}`, c.team.length ? ` · в составе: ${c.team.length}` : '')),
    h('div', { class: 'row' }, signupPill(c.signups[me]), h('button', { class: 'btn sm', onclick: () => openCompetition(c.id) }, 'Открыть')));
  return h('div', {},
    h('div', { class: 'spread' }, h('h2', {}, 'Соревнования и мероприятия'),
      isStaff() ? h('div', { class: 'row' }, h('button', { class: 'btn orange sm', onclick: () => competitionForm(null, 'competition') }, '+ Соревнование'),
        h('button', { class: 'btn sm', onclick: () => competitionForm(null, 'event') }, '+ Мероприятие')) : null),
    h('div', { class: 'card' }, h('h3', {}, 'Предстоящие'), upcoming.length ? upcoming.map(item) : empty('Нет запланированных')),
    past.length ? h('div', { class: 'card' }, h('h3', {}, 'Прошедшие'), past.map(item)) : null);
}
function openCompetition(cid) { state.openComp = cid; go('competitions'); }

async function viewCompetitionDetail(c) {
  const me = state.user.id;
  const signup = s => safe(async () => { await api('PUT', `/api/competitions/${c.id}/signup`, { status: c.signups[me] === s ? null : s }); reload(); });
  const answered = s => members().filter(u => c.signups[u.id] === s);
  const wrap = h('div', {},
    h('button', { class: 'btn ghost sm', style: 'margin-bottom:10px', onclick: () => { state.openComp = null; reload(); } }, '‹ Все мероприятия'),
    h('div', { class: 'card' },
      h('div', { class: 'spread' }, h('h2', { style: 'margin:0' }, c.title),
        isStaff() ? h('div', { class: 'row' },
          h('button', { class: 'btn ghost sm', onclick: () => competitionForm(c) }, 'Изменить'),
          h('button', { class: 'btn danger sm', onclick: safe(async () => {
            if (!await confirmAction('Удалить вместе с составом, тактикой и обсуждением?')) return;
            await api('DELETE', `/api/competitions/${c.id}`); state.openComp = null; reload(); }) }, 'Удалить')) : null),
      h('p', { class: 'muted' }, h('span', { class: 'pill ' + (c.kind === 'event' ? 'blue' : 'orange') }, KIND[c.kind] || KIND.competition), ' ',
        fmtDate(c.date), c.time ? ' · сбор в ' + c.time : '', c.place ? ' · ' + c.place : ''),
      c.description ? h('p', { style: 'white-space:pre-wrap' }, c.description) : null,
      h('h3', {}, 'Вы участвуете?'),
      h('div', { class: 'seg' },
        h('button', { class: c.signups[me] === 'yes' ? 'on-green' : '', onclick: signup('yes') }, 'Еду'),
        h('button', { class: c.signups[me] === 'maybe' ? 'on-orange' : '', onclick: signup('maybe') }, 'Под вопросом'),
        h('button', { class: c.signups[me] === 'no' ? 'on-red' : '', onclick: signup('no') }, 'Не могу'))),
    h('div', { class: 'grid' },
      h('div', { class: 'card' }, h('h3', {}, 'Сбор состава'),
        [['yes', 'Едут', 'green'], ['maybe', 'Под вопросом', 'orange'], ['no', 'Не могут', 'red']].map(([k, label, color]) =>
          h('div', { style: 'margin-bottom:8px' }, h('span', { class: 'pill ' + color }, `${label}: ${answered(k).length}`),
            h('div', { class: 'small', style: 'margin-top:4px' }, answered(k).map(u => u.name).join(', ') || '—'))),
        h('div', { class: 'small muted' }, `Не ответили: ${members().filter(u => !c.signups[u.id]).map(u => u.name).join(', ') || 'все ответили'}`)),
      teamCard(c)),
    tacticCard(c),
    strategyCard(c));
  return wrap;
}
function teamCard(c) {
  const limit = c.teamSize ? ` (${c.team.length}/${c.teamSize})` : ` (${c.team.length})`;
  if (!isStaff()) {
    return h('div', { class: 'card' }, h('h3', {}, 'Утверждённый состав' + limit),
      c.team.length ? c.team.map((uid, i) => h('div', { class: 'list-item' }, `${i + 1}. ${userName(uid)}`, uid === state.user.id ? h('span', { class: 'pill blue' }, 'Вы в составе') : null))
        : empty('Командир ещё не утвердил состав'));
  }
  const toggle = uid => safe(async () => {
    const team = c.team.includes(uid) ? c.team.filter(x => x !== uid) : [...c.team, uid];
    if (c.teamSize && team.length > c.teamSize) return toast(`В команде не больше ${c.teamSize} человек`);
    await api('PATCH', `/api/competitions/${c.id}`, { team }); reload();
  });
  const order = { yes: 0, maybe: 1, undefined: 2, no: 3 };
  return h('div', { class: 'card' }, h('h3', {}, 'Утвердить состав' + limit),
    h('p', { class: 'muted small' }, 'Отметьте, кто едет в команде.'),
    members().sort((a, b) => order[c.signups[a.id]] - order[c.signups[b.id]]).map(u => h('label', { class: 'check', style: 'margin:6px 0' },
      h('input', { type: 'checkbox', checked: c.team.includes(u.id), onchange: toggle(u.id) }),
      h('span', { style: 'flex:1' }, u.name), signupPill(c.signups[u.id]))));
}
function tacticCard(c) {
  const t = c.tactic || { text: '', stages: [] };
  const me = state.user.id;
  const myStages = t.stages.filter(st => st.members.includes(me));
  return h('div', { class: 'card' },
    h('div', { class: 'spread' }, h('h3', { style: 'margin:0' }, 'Тактика'),
      isStaff() ? h('button', { class: 'btn orange sm', onclick: () => tacticEditor(c) }, t.stages.length || t.text ? '✎ Редактировать тактику' : '+ Составить тактику') : null),
    myStages.length ? h('div', { class: 'note', style: 'margin-top:10px' }, 'Ваши этапы: ', h('b', {}, myStages.map(st => st.name).join(', '))) : null,
    t.text ? h('p', { style: 'white-space:pre-wrap' }, t.text) : null,
    t.stages.length ? t.stages.map((st, i) => h('div', { class: 'list-item', style: 'align-items:flex-start' },
      h('div', { style: 'flex:1;min-width:200px' }, h('b', {}, `${i + 1}. ${st.name}`),
        st.note ? h('div', { class: 'small muted', style: 'white-space:pre-wrap' }, st.note) : null),
      h('div', { class: 'row', style: 'max-width:60%' }, st.members.length
        ? st.members.map(uid => h('span', { class: 'pill ' + (uid === me ? 'orange' : 'blue') }, userName(uid)))
        : h('span', { class: 'pill grey' }, 'никто не назначен'))))
      : (!t.text ? empty(isStaff() ? 'Распределите бойцов по этапам и опишите план' : 'Командир ещё не составил тактику') : null),
    t.updatedAt ? h('div', { class: 'small muted', style: 'margin-top:6px' }, 'Обновлено: ', new Date(t.updatedAt).toLocaleString('ru-RU')) : null);
}
function tacticEditor(c) {
  const draft = JSON.parse(JSON.stringify(c.tactic || { text: '', stages: [] }));
  const pool = c.team.length ? c.team : members().map(u => u.id); // сначала утверждённый состав
  const body = h('div', {});
  const textArea = h('textarea', { style: 'min-height:100px', placeholder: 'Общий план: распределение ролей, порядок прохождения, запасные варианты…', oninput: e => { draft.text = e.target.value; } }, draft.text);
  const draw = () => {
    body.innerHTML = '';
    draft.stages.forEach((st, i) => body.append(h('div', { class: 'card', style: 'padding:12px;margin-bottom:10px' },
      h('div', { class: 'row' },
        h('input', { type: 'text', value: st.name, placeholder: 'Этап / роль', style: 'flex:1', oninput: e => { st.name = e.target.value; } }),
        h('button', { class: 'btn ghost sm', type: 'button', disabled: i === 0, onclick: () => { draft.stages.splice(i - 1, 0, draft.stages.splice(i, 1)[0]); draw(); } }, '↑'),
        h('button', { class: 'btn ghost sm', type: 'button', disabled: i === draft.stages.length - 1, onclick: () => { draft.stages.splice(i + 1, 0, draft.stages.splice(i, 1)[0]); draw(); } }, '↓'),
        h('button', { class: 'btn danger sm', type: 'button', onclick: () => { draft.stages.splice(i, 1); draw(); } }, '✕')),
      h('div', { class: 'row', style: 'margin:8px 0' }, pool.map(uid => h('button', {
        type: 'button', class: 'pill ' + (st.members.includes(uid) ? 'blue' : 'grey'), style: 'border:0;cursor:pointer;padding:5px 10px',
        onclick: () => { st.members = st.members.includes(uid) ? st.members.filter(x => x !== uid) : [...st.members, uid]; draw(); } },
        (st.members.includes(uid) ? '✓ ' : '') + userName(uid)))),
      h('textarea', { placeholder: 'Заметка к этапу: что делать, на что обратить внимание', style: 'min-height:50px', oninput: e => { st.note = e.target.value; } }, st.note || ''))));
  };
  draw();
  const m = modal(h('div', {},
    h('h3', {}, 'Тактика: ' + c.title),
    c.team.length ? h('p', { class: 'small muted' }, 'Показан утверждённый состав. Нажмите на имя, чтобы назначить на этап.')
      : h('p', { class: 'small muted' }, 'Состав не утверждён — показаны все бойцы. Нажмите на имя, чтобы назначить.'),
    field('Общий план', textArea),
    h('b', {}, 'Этапы и роли'), h('div', { style: 'margin-top:8px' }, body),
    h('div', { class: 'row', style: 'margin-bottom:12px' },
      h('button', { class: 'btn ghost sm', type: 'button', onclick: () => { draft.stages.push({ id: Math.random().toString(36).slice(2, 10), name: '', note: '', members: [] }); draw(); } }, '+ Этап'),
      ['ПМП', 'Водный этап', 'Поисково-спасательный', 'Узлы', 'Капитан'].map(n => h('button', { class: 'btn ghost sm', type: 'button',
        onclick: () => { draft.stages.push({ id: Math.random().toString(36).slice(2, 10), name: n, note: '', members: [] }); draw(); } }, '+ ' + n))),
    h('div', { class: 'row' },
      h('button', { class: 'btn', onclick: safe(async () => {
        await api('PATCH', `/api/competitions/${c.id}`, { tactic: draft }); m.remove(); toast('Тактика сохранена'); reload(); }) }, 'Сохранить тактику'),
      h('button', { class: 'btn ghost', onclick: () => m.remove() }, 'Отмена'))));
}
function strategyCard(c) {
  const box = h('div', { class: 'chat' }, loader());
  let lastCount = -1;
  const load = async () => {
    const { messages } = await api('GET', `/api/competitions/${c.id}/messages`);
    if (messages.length === lastCount) return; lastCount = messages.length;
    const atBottom = box.scrollHeight - box.scrollTop - box.clientHeight < 40;
    box.innerHTML = '';
    if (!messages.length) box.append(empty('Обсуждение пустое — предложите план на соревнование'));
    messages.forEach(msg => {
      const mine = msg.userId === state.user.id;
      const t = new Date(msg.at);
      box.append(h('div', { class: 'msg' + (mine ? ' mine' : '') },
        h('div', { class: 'who' }, h('span', {}, userName(msg.userId), ' · ', t.toLocaleString('ru-RU', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' })),
          (mine || isStaff()) ? h('button', { class: 'del', title: 'Удалить', onclick: safe(async () => { await api('DELETE', `/api/messages/${msg.id}`); lastCount = -1; load(); }) }, '✕') : null),
        h('p', {}, msg.text)));
    });
    if (atBottom || lastCount <= 1) box.scrollTop = box.scrollHeight;
  };
  setTimeout(safe(async () => { await load(); box.scrollTop = box.scrollHeight; }), 0);
  stopChat(); chatTimer = setInterval(() => load().catch(() => {}), 8000);
  const input = h('textarea', { name: 'text', placeholder: 'Ваше предложение по стратегии, распределению этапов…', style: 'min-height:60px', required: true });
  return h('div', { class: 'card' }, h('h3', {}, 'Обсуждение тактики'), box,
    h('form', { style: 'margin-top:8px', onsubmit: safe(async e => {
        e.preventDefault(); await api('POST', `/api/competitions/${c.id}/messages`, { text: input.value }); input.value = ''; await load(); box.scrollTop = box.scrollHeight; }) },
      input, h('button', { class: 'btn', type: 'submit', style: 'margin-top:6px' }, 'Отправить')));
}
function stopChat() { if (chatTimer) { clearInterval(chatTimer); chatTimer = null; } }

// ---------- Задание на дом ----------
async function viewHomework() {
  const { homework } = await api('GET', '/api/homework');
  const me = state.user.id; const total = members().length;
  const wrap = h('div', {}, h('h2', {}, 'Задание на дом'));
  if (isStaff()) wrap.append(h('form', { class: 'card', onsubmit: safe(async e => {
      e.preventDefault(); await api('POST', '/api/homework', formData(e.target)); toast('Задание выдано'); reload(); }) },
    h('h3', {}, 'Выдать задание'),
    field('Тема', h('input', { type: 'text', name: 'title', required: true, placeholder: 'Например: узлы — булинь и восьмёрка' })),
    field('Что сделать', h('textarea', { name: 'text' })),
    field('Срок', h('input', { type: 'date', name: 'due' })),
    h('button', { class: 'btn', type: 'submit' }, 'Выдать')));
  if (!homework.length) { wrap.append(empty('Заданий пока нет')); return wrap; }
  homework.forEach(hw => {
    const done = hw.done.includes(me); const overdue = hw.due && hw.due < todayStr();
    wrap.append(h('div', { class: 'card' },
      h('div', { class: 'spread' }, h('h3', { style: 'margin:0' }, hw.title),
        hw.due ? h('span', { class: 'pill ' + (overdue ? 'grey' : 'orange') }, `до ${fmtDate(hw.due)}`) : null),
      hw.text ? h('p', { style: 'white-space:pre-wrap' }, hw.text) : null,
      h('div', { class: 'spread', style: 'margin-top:8px' },
        h('label', { class: 'check', style: 'margin:0' }, h('input', { type: 'checkbox', checked: done, onchange: safe(async e => {
          await api('PUT', `/api/homework/${hw.id}/done`, { done: e.target.checked }); reload(); }) }), h('span', {}, done ? 'Выполнено' : 'Отметить выполненным')),
        isStaff() ? h('div', { class: 'row' },
          h('span', { class: 'small muted', title: hw.done.map(userName).join(', ') }, `выполнили ${hw.done.length} из ${total}`),
          editBtn(() => editModal('Изменить задание', [
            { name: 'title', label: 'Тема', required: true, value: hw.title },
            { name: 'text', label: 'Что сделать', type: 'textarea', value: hw.text },
            { name: 'due', label: 'Срок', type: 'date', value: hw.due }], d => api('PATCH', `/api/homework/${hw.id}`, d))),
          delBtn('Удалить задание?', `/api/homework/${hw.id}`)) : null),
      isStaff() && hw.done.length ? h('div', { class: 'small muted', style: 'margin-top:6px' }, 'Выполнили: ' + hw.done.map(userName).join(', ')) : null));
  });
  return wrap;
}

// ---------- Фото ----------
async function viewPhotos() {
  const { photos } = await api('GET', '/api/photos');
  const wrap = h('div', {}, h('h2', {}, 'Фотографии с занятий'));
  if (isStaff()) wrap.append(h('form', { class: 'card', onsubmit: safe(async e => {
      e.preventDefault(); await api('POST', '/api/photos', formData(e.target)); toast('Альбом добавлен'); reload(); }) },
    h('h3', {}, 'Добавить альбом'),
    field('Название', h('input', { type: 'text', name: 'title', placeholder: 'Тренировка в 205 ПСО' })),
    field('Ссылка на Яндекс Диск', h('input', { type: 'url', name: 'url', required: true, placeholder: 'https://disk.yandex.ru/d/…' })),
    field('Дата', h('input', { type: 'date', name: 'date' })),
    h('button', { class: 'btn', type: 'submit' }, 'Добавить')));
  wrap.append(h('div', { class: 'card' },
    photos.length ? photos.map(p => h('div', { class: 'list-item' },
      h('div', {}, h('b', {}, '📷 ', p.title), p.date ? h('div', { class: 'muted small' }, fmtDate(p.date)) : null),
      h('div', { class: 'row' }, h('a', { class: 'btn sm', href: p.url, target: '_blank', rel: 'noopener', style: 'text-decoration:none',
        onclick: e => { if (inTelegram) { e.preventDefault(); tg.openLink(p.url); } } }, 'Открыть папку'),
        isStaff() ? editBtn(() => editModal('Изменить альбом', [
          { name: 'title', label: 'Название', value: p.title },
          { name: 'url', label: 'Ссылка', type: 'url', required: true, value: p.url },
          { name: 'date', label: 'Дата', type: 'date', value: p.date }], d => api('PATCH', `/api/photos/${p.id}`, d))) : null,
        isStaff() ? delBtn('Убрать ссылку на альбом?', `/api/photos/${p.id}`) : null)))
      : empty('Альбомов пока нет')));
  return wrap;
}

// ---------- Отряд ----------
async function viewSquad() {
  const admin = state.user.role === 'admin';
  return h('div', {}, h('h2', {}, `Состав отряда (${state.users.length})`),
    h('div', { class: 'card' }, sortedUsers().map(u => h('div', { class: 'list-item' },
      h('div', {}, h('b', {}, u.name), h('div', { class: 'muted small' }, ROLE[u.role], u.unit ? ' · ' + u.unit : '', u.tgLinked ? ' · Telegram ✓' : '')),
      isStaff() ? h('div', { class: 'row' },
        admin && u.id !== state.user.id ? h('select', { style: 'width:auto', onchange: safe(async e => {
          await api('PATCH', `/api/users/${u.id}`, { role: e.target.value }); toast('Роль изменена'); reload(); }) },
          Object.entries(ROLE).map(([k, v]) => h('option', { value: k, selected: u.role === k }, v))) : null,
        h('button', { class: 'btn ghost sm', onclick: safe(async () => {
          const unit = await askText('Звено / класс', u.unit || ''); if (unit === null) return;
          await api('PATCH', `/api/users/${u.id}`, { unit }); reload(); }) }, 'Звено'),
        admin && u.id !== state.user.id ? h('button', { class: 'btn ghost sm', onclick: safe(async () => {
          if (!await confirmAction(`Сбросить пароль для ${u.name}?`)) return;
          const { password } = await api('POST', `/api/users/${u.id}/reset-password`);
          modal(h('div', {}, h('h3', {}, 'Новый пароль'), h('p', {}, `Логин: `, h('b', {}, u.login)), h('p', {}, 'Пароль: ', h('b', {}, password)),
            h('p', { class: 'muted small' }, 'Передайте лично и попросите сменить пароль в профиле.'))); }) }, 'Сбросить пароль') : null,
        admin && u.id !== state.user.id ? h('button', { class: 'btn danger sm', onclick: safe(async () => {
          if (!await confirmAction(`Удалить ${u.name} и все его данные?`)) return;
          await api('DELETE', `/api/users/${u.id}`); reload(); }) }, 'Удалить') : null) : null))));
}

// ---------- Профиль ----------
async function viewProfile() {
  const u = state.user;
  return h('div', {}, h('h2', {}, 'Профиль'),
    h('div', { class: 'card stack' },
      h('div', {}, h('b', {}, u.name), h('div', { class: 'muted small' }, `Логин: ${u.login} · ${ROLE[u.role]}${u.unit ? ' · ' + u.unit : ''}`)),
      h('div', { class: 'small' }, 'Согласие на обработку ПДн дано: ', new Date(u.consentAt).toLocaleDateString('ru-RU'), ' · ',
        h('a', { href: '#', onclick: e => { e.preventDefault(); showConsent(); } }, 'текст согласия')),
      h('div', { class: 'small' }, 'Telegram: ', u.tgLinked ? 'привязан ✓ ' : 'не привязан — откройте приложение через бота отряда и войдите',
        u.tgLinked ? h('button', { class: 'btn ghost sm', onclick: safe(async () => { await api('POST', '/api/me/unlink-tg'); toast('Telegram отвязан'); reload(); }) }, 'Отвязать') : null)),
    h('form', { class: 'card', onsubmit: safe(async e => {
        e.preventDefault(); const d = formData(e.target);
        if (d.newPassword !== d.newPassword2) return toast('Новые пароли не совпадают');
        await api('POST', '/api/me/password', d); e.target.reset(); toast('Пароль изменён'); }) },
      h('h3', {}, 'Сменить пароль'),
      field('Текущий пароль', h('input', { type: 'password', name: 'oldPassword', required: true, autocomplete: 'current-password' })),
      field('Новый пароль', h('input', { type: 'password', name: 'newPassword', required: true, minlength: 6, autocomplete: 'new-password' })),
      field('Повторите новый пароль', h('input', { type: 'password', name: 'newPassword2', required: true, minlength: 6, autocomplete: 'new-password' })),
      h('button', { class: 'btn', type: 'submit' }, 'Сохранить')),
    h('div', { class: 'card row' },
      h('button', { class: 'btn ghost', onclick: safe(async () => { await api('POST', '/api/logout').catch(() => {}); logoutLocal(); }) }, 'Выйти'),
      h('button', { class: 'btn danger', onclick: safe(async () => {
        if (!await confirmAction('Отозвать согласие на обработку персональных данных? Аккаунт и все ваши данные будут удалены без возможности восстановления.')) return;
        await api('DELETE', '/api/me'); logoutLocal(); toast('Аккаунт удалён'); }) }, 'Отозвать согласие и удалить аккаунт')));
}

// ---------- Расписание ----------
function trainingForm(t) {
  editModal(t ? 'Изменить занятие' : 'Новое занятие в расписании', [
    { name: 'date', label: 'Дата', type: 'date', required: true, value: t ? t.date : todayStr() },
    { name: 'time', label: 'Время', type: 'time', value: t && t.time },
    { name: 'title', label: 'Тема', value: t && t.title, placeholder: 'Тренировка: узлы' },
    { name: 'place', label: 'Место', value: t && t.place, placeholder: 'Спортзал / 205 ПСО' },
    { name: 'description', label: 'Что взять / план занятия', type: 'textarea', value: t && t.description },
  ], async d => { if (t) await api('PATCH', `/api/trainings/${t.id}`, d); else await api('POST', '/api/trainings', d); toast('Сохранено'); });
}
async function viewSchedule() {
  const [{ trainings }, { competitions }] = await Promise.all([api('GET', '/api/trainings'), api('GET', '/api/competitions')]);
  const today = todayStr();
  const items = [
    ...trainings.map(t => ({ type: 'training', date: t.date, time: t.time || '', obj: t })),
    ...competitions.map(c => ({ type: 'comp', date: c.date, time: c.time || '', obj: c })),
  ].sort((a, b) => (a.date + a.time).localeCompare(b.date + b.time));
  const upcoming = items.filter(i => i.date >= today);
  const past = trainings.filter(t => t.date < today).slice(0, 10);
  const row = i => {
    const o = i.obj;
    if (i.type === 'comp') return h('div', { class: 'list-item' },
      h('div', {}, h('span', { class: 'pill orange' }, KIND[o.kind] || 'Соревнование'), ' ', h('b', {}, o.title),
        h('div', { class: 'muted small' }, fmtDate(o.date), o.time ? ' · ' + o.time : '', o.place ? ' · ' + o.place : '')),
      h('button', { class: 'btn sm', onclick: () => openCompetition(o.id) }, 'Открыть'));
    return h('div', { class: 'list-item', style: 'align-items:flex-start' },
      h('div', { style: 'flex:1;min-width:200px' }, h('span', { class: 'pill blue' }, 'Занятие'), ' ', h('b', {}, o.title),
        h('div', { class: 'muted small' }, fmtDate(o.date), o.time ? ' · ' + o.time : '', o.place ? ' · ' + o.place : ''),
        o.description ? h('div', { class: 'small', style: 'white-space:pre-wrap;margin-top:4px' }, o.description) : null),
      isStaff() ? h('div', { class: 'row' }, editBtn(() => trainingForm(o)), delBtn('Удалить занятие из расписания?', `/api/trainings/${o.id}`)) : null);
  };
  return h('div', {},
    h('div', { class: 'spread' }, h('h2', {}, 'Расписание'),
      isStaff() ? h('button', { class: 'btn orange sm', onclick: () => trainingForm() }, '+ Занятие') : null),
    h('div', { class: 'card' }, h('h3', {}, 'Ближайшее'), upcoming.length ? upcoming.map(row) : empty('Расписание пока пустое')),
    past.length ? h('div', { class: 'card' }, h('h3', {}, 'Прошедшие занятия'), past.map(t => row({ type: 'training', obj: t }))) : null);
}

// ---------- Зачёты ----------
function testForm(t) {
  editModal(t ? 'Изменить зачёт' : 'Новый зачёт', [
    { name: 'title', label: 'Название', required: true, value: t && t.title, placeholder: 'Например: вязка узлов на время' },
    { name: 'date', label: 'Дата сдачи', type: 'date', value: t && t.date },
    { name: 'description', label: 'Требования / норматив', type: 'textarea', value: t && t.description },
  ], async d => { if (t) await api('PATCH', `/api/tests/${t.id}`, d); else await api('POST', '/api/tests', d); toast('Сохранено'); });
}
async function viewTests() {
  const { tests } = await api('GET', '/api/tests');
  const me = state.user.id;
  const wrap = h('div', {}, h('div', { class: 'spread' }, h('h2', {}, 'Зачёты'),
    isStaff() ? h('button', { class: 'btn orange sm', onclick: () => testForm() }, '+ Зачёт') : null));
  if (!tests.length) { wrap.append(empty('Зачётов пока нет')); return wrap; }
  if (!isStaff()) {
    const passed = tests.filter(t => (t.results[me] || {}).status === 'pass').length;
    wrap.append(h('div', { class: 'card' }, h('b', {}, `Сдано ${passed} из ${tests.length}`),
      h('div', { class: 'bar', style: 'margin:8px 0 4px' }, h('i', { style: `width:${passed / tests.length * 100}%` })),
      tests.map(t => { const r = t.results[me] || {};
        return h('div', { class: 'list-item', style: 'align-items:flex-start' },
          h('div', { style: 'flex:1;min-width:200px' }, h('b', {}, t.title), t.date ? h('span', { class: 'muted small' }, ' · ' + fmtDate(t.date)) : null,
            t.description ? h('div', { class: 'small muted', style: 'white-space:pre-wrap' }, t.description) : null,
            r.note ? h('div', { class: 'small' }, 'Комментарий: ', r.note) : null),
          zavetPill(r.status)); })));
    return wrap;
  }
  const sel = tests.some(t => t.id === state.openTest) ? state.openTest : tests[0].id;
  const t = tests.find(x => x.id === sel);
  const set = (uid, status, note) => safe(async () => { await api('PUT', `/api/tests/${t.id}/result`, { userId: uid, status, note }); reload(); });
  const cnt = st => Object.values(t.results).filter(r => r.status === st).length;
  wrap.append(h('div', { class: 'card' },
    h('div', { class: 'spread' },
      h('select', { style: 'flex:1;min-width:200px', onchange: e => { state.openTest = e.target.value; reload(); } },
        tests.map(x => h('option', { value: x.id, selected: x.id === sel }, (x.date ? fmtDate(x.date) + ' — ' : '') + x.title))),
      h('div', { class: 'row' }, editBtn(() => testForm(t)), delBtn('Удалить зачёт со всеми отметками?', `/api/tests/${t.id}`, () => { state.openTest = null; }))),
    t.description ? h('p', { class: 'small muted', style: 'white-space:pre-wrap' }, t.description) : null,
    h('div', { class: 'row', style: 'margin:10px 0' }, h('span', { class: 'pill green' }, `Зачёт: ${cnt('pass')}`),
      h('span', { class: 'pill red' }, `Незачёт: ${cnt('fail')}`), h('span', { class: 'pill grey' }, `Не сдавали: ${members().length - cnt('pass') - cnt('fail')}`)),
    members().map(u => { const r = t.results[u.id] || {};
      return h('div', { class: 'list-item' },
        h('div', { style: 'flex:1;min-width:150px' }, u.name, r.note ? h('div', { class: 'small muted' }, r.note) : null),
        h('div', { class: 'row' },
          h('div', { class: 'seg' },
            h('button', { class: r.status === 'pass' ? 'on-green' : '', onclick: set(u.id, r.status === 'pass' ? null : 'pass', r.note) }, 'Зачёт'),
            h('button', { class: r.status === 'fail' ? 'on-red' : '', onclick: set(u.id, r.status === 'fail' ? null : 'fail', r.note) }, 'Незачёт')),
          r.status ? h('button', { class: 'btn ghost sm', title: 'Комментарий', onclick: async () => {
            const note = await askText('Комментарий (результат, время, ошибки)', r.note || ''); if (note !== null) set(u.id, r.status, note)(); } }, '💬') : null));
    })));
  // сводная таблица
  wrap.append(h('div', { class: 'card' }, h('h3', {}, 'Сводка по всем зачётам'),
    h('div', { class: 'matrix-wrap' }, h('table', { class: 'matrix' },
      h('thead', {}, h('tr', {}, h('th', {}, 'Боец'), tests.map((x, i) => h('th', { title: x.title }, `№${tests.length - i}`)), h('th', {}, 'Итог'))),
      h('tbody', {}, members().map(u => h('tr', {}, h('td', {}, u.name),
        tests.map(x => { const st = (x.results[u.id] || {}).status; return h('td', {}, h('span', { class: 'cell-btn ' + (st || ''), style: 'display:inline-grid;place-items:center' }, st === 'pass' ? 'З' : st === 'fail' ? 'Н' : '·')); }),
        h('td', {}, h('b', {}, `${tests.filter(x => (x.results[u.id] || {}).status === 'pass').length}/${tests.length}`)))))))));
  return wrap;
}

// ---------- Админ-панель ----------
async function viewAdmin() {
  if (!isStaff()) return h('div', { class: 'error' }, 'Доступно только командиру и инструкторам');
  const [{ trainings }, { competitions }, { tests }, { homework }] = await Promise.all([
    api('GET', '/api/trainings'), api('GET', '/api/competitions'), api('GET', '/api/tests'), api('GET', '/api/homework')]);
  const today = todayStr();
  const nextComp = competitions.find(c => c.date >= today);
  const quick = (label, fn, cls = 'btn') => h('button', { class: cls, onclick: fn }, label);
  const created = h('div', {});
  return h('div', {},
    h('h2', {}, state.user.role === 'admin' ? 'Панель администратора' : 'Панель инструктора'),
    h('div', { class: 'card' }, h('h3', {}, 'Быстрые действия'),
      h('div', { class: 'row' },
        quick('+ Занятие в расписание', () => trainingForm(), 'btn'),
        quick('+ Зачёт', () => testForm(), 'btn'),
        quick('+ Соревнование', () => competitionForm(null, 'competition'), 'btn orange'),
        quick('+ Мероприятие', () => competitionForm(null, 'event'), 'btn orange'),
        quick('+ Задание на дом', () => editModal('Новое задание', [
          { name: 'title', label: 'Тема', required: true }, { name: 'text', label: 'Что сделать', type: 'textarea' },
          { name: 'due', label: 'Срок', type: 'date' }], async d => { await api('POST', '/api/homework', d); toast('Задание выдано'); }), 'btn ghost'),
        quick('Отметить посещаемость', () => go('attendance'), 'btn ghost'),
        quick('Заветы: зачёт / незачёт', () => go('zavety'), 'btn ghost'),
        nextComp ? quick('Тактика: ' + nextComp.title, () => openCompetition(nextComp.id), 'btn ghost') : null)),
    h('div', { class: 'grid' },
      h('div', { class: 'card stat-card c-blue' }, art('lifebuoy', 'stat-art'), h('div', { class: 'muted small' }, 'Бойцов в отряде'), h('div', { class: 'stat' }, members().length)),
      h('div', { class: 'card stat-card c-green' }, art('calendar', 'stat-art'), h('div', { class: 'muted small' }, 'Занятий впереди'), h('div', { class: 'stat' }, trainings.filter(t => t.date >= today).length)),
      h('div', { class: 'card stat-card c-violet' }, art('medal', 'stat-art'), h('div', { class: 'muted small' }, 'Зачётов / заданий'), h('div', { class: 'stat' }, `${tests.length} / ${homework.length}`))),
    h('form', { class: 'card', onsubmit: safe(async e => {
        e.preventDefault(); const f = e.target; const d = formData(f);
        const r = await api('POST', '/api/users', { login: d.login, name: d.name, unit: d.unit, password: d.password, consentPaper: f.consentPaper.checked, minor: f.minor.checked });
        f.reset(); created.innerHTML = '';
        created.append(h('div', { class: 'note' }, 'Аккаунт создан. Передайте бойцу лично: логин ', h('b', {}, r.user.login), ', пароль ', h('b', {}, r.password)));
        const { users } = await api('GET', '/api/users'); state.users = users; }) },
      h('h3', {}, 'Создать аккаунт бойцу'),
      h('p', { class: 'small muted' }, 'Если боец не может зарегистрироваться сам. Пароль можно не вводить — он будет сгенерирован.'),
      h('div', { class: 'grid', style: 'gap:8px;grid-template-columns:repeat(auto-fit,minmax(180px,1fr))' },
        field('Фамилия и имя', h('input', { type: 'text', name: 'name', required: true })),
        field('Звено / класс', h('input', { type: 'text', name: 'unit' })),
        field('Логин', h('input', { type: 'text', name: 'login', required: true, autocapitalize: 'none' })),
        field('Пароль (необязательно)', h('input', { type: 'text', name: 'password', minlength: 6 }))),
      h('label', { class: 'check' }, h('input', { type: 'checkbox', name: 'minor' }), h('span', {}, 'Несовершеннолетний')),
      h('label', { class: 'check' }, h('input', { type: 'checkbox', name: 'consentPaper', required: true }),
        h('span', {}, 'Письменное согласие на обработку ПДн получено (от родителя — для несовершеннолетних)')),
      h('button', { class: 'btn', type: 'submit' }, 'Создать аккаунт'), created),
    h('div', { class: 'card' }, h('h3', {}, 'Управление составом'),
      h('p', { class: 'small muted' }, 'Назначение инструкторов, сброс паролей и удаление — во вкладке «Отряд».'),
      quick('Открыть «Отряд»', () => go('squad'), 'btn ghost')));
}

const VIEWS = { home: viewHome, admin: viewAdmin, schedule: viewSchedule, attendance: viewAttendance, zavety: viewZavety, tests: viewTests,
  calendar: viewCalendar, competitions: viewCompetitions, homework: viewHomework, photos: viewPhotos, squad: viewSquad, profile: viewProfile };

// ---------- запуск ----------
async function init() {
  if (inTelegram) {
    tg.ready(); tg.expand();
    if (tg.colorScheme === 'dark') document.documentElement.dataset.theme = 'dark';
    try { tg.setHeaderColor('#1d4fa3'); } catch {}
    tg.BackButton.onClick(() => { if (state.openComp) { state.openComp = null; go('competitions'); } else go('home'); });
  } else if (window.matchMedia('(prefers-color-scheme: dark)').matches) document.documentElement.dataset.theme = 'dark';

  const hash = location.hash.slice(1); if (VIEWS[hash]) state.tab = hash;
  if (hash.startsWith('comp-')) { state.tab = 'competitions'; state.openComp = hash.slice(5); }
  try { state.config = await api('GET', '/api/config'); } catch {}

  if (state.token) {
    try { state.user = (await api('GET', '/api/me')).user; return renderShell(); } catch { state.token = ''; store.del('token'); }
  }
  if (inTelegram && state.config.telegram) {
    try {
      const r = await api('POST', '/api/tg-auth', { initData: tg.initData });
      if (r.linked) return onLoggedIn(r);
      return renderAuth(state.config.hasUsers ? 'login' : 'register', '', r.tgName);
    } catch {}
  }
  renderAuth(state.config.hasUsers ? 'login' : 'register');
}
window.addEventListener('hashchange', () => {
  const t = location.hash.slice(1);
  if (state.user && VIEWS[t] && t !== state.tab) go(t);
});
init();
