'use strict';
/* ШСО «Авангард» — клиент (сайт + Telegram Mini App) */

let tg = null, inTelegram = false; // заполняется в init(), если сайт открыт внутри Telegram
const store = { // localStorage может быть недоступен (встроенные окна, приватный режим)
  get(k) { try { return localStorage.getItem(k); } catch { return null; } },
  set(k, v) { try { localStorage.setItem(k, v); } catch {} },
  del(k) { try { localStorage.removeItem(k); } catch {} },
};
const state = { token: store.get('token') || '', user: null, users: [], usersAt: 0, config: {}, tab: 'home', calMonth: null, openComp: null };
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
const members = () => sortedUsers().filter(u => !u.service && u.role !== 'instructor'); // в списках отметок — только бойцы и командир
function field(label, input) { return h('label', { class: 'field' }, h('span', {}, label), input); }
function formData(form) { return Object.fromEntries(new FormData(form).entries()); }
function modal(content) {
  const bg = h('div', { class: 'modal-bg', onclick: e => { if (e.target === bg) bg.remove(); } }, h('div', { class: 'modal' }, content));
  document.body.append(bg); return bg;
}
function confirmAction(text) {
  return new Promise(resolve => {
    const done = v => { m.remove(); resolve(v); };
    const m = modal(h('div', { class: 'ask' }, icon('alert', 'ask-ico'), h('p', { class: 'ask-text' }, text),
      h('div', { class: 'row', style: 'justify-content:flex-end' },
        h('button', { class: 'btn ghost', onclick: () => done(false) }, 'Отмена'),
        h('button', { class: 'btn danger-solid', onclick: () => done(true) }, 'Подтвердить'))));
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
    h('p', {}, h('b', {}, '1. Перечень данных: '), 'фамилия и имя; логин; подразделение (класс/звено); сведения о посещении занятий; результаты зачётов (зачёт/незачёт); отметки о выполнении домашних заданий; заявки на участие в соревнованиях и включение в состав команды; сообщения в обсуждениях; идентификатор Telegram (при входе через Telegram).'),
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
    h('button', { class: 'btn wide', type: 'submit' }, 'Войти'));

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
    !state.config.hasUsers ? h('div', { class: 'note' }, 'Вы первый пользователь — вы станете командиром отряда.') : null,
    field('Фамилия и имя', h('input', { type: 'text', name: 'name', required: true, value: tgName || null, placeholder: 'Иванов Иван' })),
    field('Звено / класс (необязательно)', h('input', { type: 'text', name: 'unit', placeholder: '9А' })),
    field('Логин — латиницей, без пробелов', h('input', { type: 'text', name: 'login', required: true, autocomplete: 'username', autocapitalize: 'none', pattern: '[A-Za-z0-9_.\\-]{3,40}', placeholder: 'ivanov' })),
    h('div', { class: 'two' },
      field('Пароль (от 6 символов)', h('input', { type: 'password', name: 'password', required: true, minlength: 6, autocomplete: 'new-password' })),
      field('Повторите пароль', h('input', { type: 'password', name: 'password2', required: true, minlength: 6, autocomplete: 'new-password' }))),
    state.config.inviteRequired ? field('Код приглашения (выдаёт командир)', h('input', { type: 'text', name: 'invite', required: true })) : null,
    h('label', { class: 'check' }, h('input', { type: 'checkbox', name: 'minor', onchange: e => { parentBlock.style.display = e.target.checked ? '' : 'none'; } }),
      h('span', {}, 'Мне меньше 18 лет')),
    parentBlock,
    h('label', { class: 'check' }, h('input', { type: 'checkbox', name: 'consent', required: true }),
      h('span', {}, 'Я даю ', h('a', { href: '#', onclick: e => { e.preventDefault(); showConsent(); } }, 'согласие на обработку персональных данных'))),
    h('button', { class: 'btn accent wide', type: 'submit' }, 'Зарегистрироваться'));

  const feature = (ic, title, text) => h('li', {}, icon(ic), h('div', {}, h('b', {}, title), h('span', {}, text)));
  app.append(h('div', { class: 'auth' },
    h('aside', { class: 'auth-side' },
      h('div', { class: 'auth-brand' }, h('img', { src: '/logo.jpg', alt: 'Эмблема ВСКС' }),
        h('div', {}, h('b', {}, 'ШСО «Авангард»'), h('span', {}, 'Школьный спасательный отряд'))),
      h('h1', {}, 'Кабинет отряда'),
      h('ul', { class: 'auth-features' },
        feature('clock', 'Расписание и посещаемость', 'Когда и где занятия, отметки присутствия'),
        feature('award', 'Зачёты', 'Что сдано, что нужно пересдать'),
        feature('flag', 'Соревнования', 'Сбор состава, тактика по этапам, обсуждение')),
      art('helicopter', 'auth-art')),
    h('section', { class: 'auth-main' },
      h('div', { class: 'card auth-card' },
        inTelegram ? h('div', { class: 'note' }, 'Войдите один раз — аккаунт привяжется к Telegram, дальше вход будет автоматическим.') : null,
        h('div', { class: 'tabs' },
          h('button', { class: mode === 'login' ? 'active' : '', onclick: () => renderAuth('login', '', tgName) }, 'Вход'),
          h('button', { class: mode === 'register' ? 'active' : '', onclick: () => renderAuth('register', '', tgName) }, 'Регистрация')),
        errBox, mode === 'login' ? loginForm : regForm,
        h('div', { class: 'auth-foot' },
          mode === 'login' ? h('span', { class: 'muted small' }, 'Забыли пароль? Командир выдаст новый.') : h('span'),
          h('button', { class: 'linklike', onclick: () => modal(h('div', {}, h('h3', {}, 'Инструкция'), helpContent(true))) },
            icon('help'), 'Как зарегистрироваться')))))); 
}

function onLoggedIn(r) {
  state.token = r.token; store.set('token', r.token); state.user = r.user; state.usersAt = 0;
  if (inTelegram && tg.HapticFeedback) tg.HapticFeedback.notificationOccurred('success');
  if (['admin', 'instructor'].includes(r.user.role) && state.tab === 'home') state.tab = 'admin';
  renderShell();
}
function logoutLocal() { state.token = ''; state.user = null; store.del('token'); renderAuth(); }

// ---------- каркас ----------
// [ключ, название, иконка, группа, только для командира/инструкторов]
const TABS = [
  ['home', 'Главная', 'home', ''],
  ['admin', 'Управление', 'admin', '', true],
  ['schedule', 'Расписание', 'clock', 'Подготовка'],
  ['attendance', 'Посещаемость', 'check', 'Подготовка'],
  ['tests', 'Зачёты', 'award', 'Подготовка'],
  ['homework', 'Задание на дом', 'book', 'Подготовка'],
  ['metodichka', 'Методичка', 'library', 'Подготовка'],
  ['calendar', 'Календарь', 'calendar', 'Соревнования'],
  ['competitions', 'Мероприятия', 'flag', 'Соревнования'],
  ['squad', 'Состав', 'users', 'Отряд'],
  ['photos', 'Фото', 'camera', 'Отряд'],
  ['help', 'Инструкция', 'help', 'Прочее'],
  ['profile', 'Профиль', 'user', 'Прочее'],
];
const PAGE_DESC = {
  admin: 'Быстрые действия, создание аккаунтов бойцам, общая сводка.',
  schedule: 'Постоянные дни занятий и ближайшие две недели: время, место, план.',
  attendance: () => isStaff() ? 'Выберите занятие и отметьте каждого бойца: был, не был, уважительная причина.' : 'Ваши отметки по каждому занятию.',
  tests: () => isStaff() ? 'Нормативы и практические зачёты: выберите зачёт и отметьте результат.' : 'Ваши результаты по нормативам и комментарии инструктора.',
  homework: () => isStaff() ? 'Выдавайте задания и смотрите, кто выполнил.' : 'Задания от инструкторов. Отметьте выполненные галочкой.',
  metodichka: 'Первая помощь: учебное пособие УМК 2025, универсальный алгоритм, приказ Минздрава 220н, ФЗ-323. Поиск по названию и по тексту внутри файлов.',
  calendar: 'Соревнования и занятия на месяц. Нажмите на событие, чтобы открыть.',
  competitions: 'Сбор состава, утверждённая команда, тактика по этапам и обсуждение.',
  squad: () => `Участники отряда, их роли и звенья. Всего: ${state.users.filter(u => !u.service).length}.`,
  photos: 'Папки с фотографиями занятий на Яндекс Диске.',
  help: 'Как зарегистрироваться, где что находится и что делать в каждом разделе.',
  profile: 'Ваши данные, смена пароля, Telegram и согласие на обработку данных.',
};
const visibleTabs = () => TABS.filter(t => !t[4] || isStaff());
async function renderShell() {
  const app = document.getElementById('app'); app.innerHTML = '';
  if (!visibleTabs().some(t => t[0] === state.tab)) state.tab = 'home';
  const items = []; let group = null;
  for (const [key, label, ic, grp] of visibleTabs()) {
    if (grp !== group) { group = grp; if (grp) items.push(h('div', { class: 'nav-group' }, grp)); }
    items.push(h('button', { class: 'nav-item' + (state.tab === key ? ' active' : ''), 'data-tab': key, onclick: () => go(key) }, icon(ic), h('span', {}, label)));
  }
  app.append(h('div', { class: 'shell' },
    h('aside', { class: 'side' },
      h('div', { class: 'side-brand' }, h('img', { src: '/logo.jpg', alt: '' }),
        h('div', {}, h('b', {}, 'ШСО «Авангард»'), h('span', {}, 'Школьный спасательный отряд'))),
      h('nav', { class: 'nav' }, items),
      h('div', { class: 'side-user' },
        h('button', { class: 'side-me', onclick: () => go('profile') }, h('span', { class: 'avatar' }, initials(state.user.name)),
          h('span', {}, h('b', {}, state.user.name), h('small', {}, ROLE[state.user.role]))),
        h('button', { class: 'side-out', title: 'Выйти', onclick: safe(async () => { await api('POST', '/api/logout').catch(() => {}); logoutLocal(); }) }, icon('logout')))),
    h('main', { id: 'main' })));
  await go(state.tab);
}
const initials = n => n.split(/\s+/).filter(Boolean).slice(0, 2).map(w => w[0]).reverse().join('').toUpperCase();
async function go(tab) {
  stopChat();
  if (!VIEWS[tab]) tab = 'home';
  state.tab = tab; if (location.hash.slice(1) !== tab) history.replaceState(null, '', '#' + tab);
  document.querySelectorAll('.nav-item').forEach(b => b.classList.toggle('active', b.dataset.tab === tab));
  const active = document.querySelector('.nav-item.active'); if (active && window.innerWidth < 900) active.scrollIntoView({ inline: 'center', block: 'nearest' });
  const main = document.getElementById('main'); if (!main) return;
  if (!main.firstChild) main.append(loader()); else main.classList.add('busy');
  try {
    // список бойцов кешируется на минуту, чтобы не грузить его при каждом переходе
    if (!state.usersAt || Date.now() - state.usersAt > 60e3 || ['squad', 'admin', 'profile'].includes(tab)) {
      const [{ users }, { user }] = await Promise.all([api('GET', '/api/users'), api('GET', '/api/me')]);
      state.users = users; state.user = user; state.usersAt = Date.now();
    }
    const view = await VIEWS[tab]();
    if (state.tab !== tab) return;
    const [, label, ic, grp] = TABS.find(t => t[0] === tab);
    const desc = typeof PAGE_DESC[tab] === 'function' ? PAGE_DESC[tab]() : PAGE_DESC[tab];
    const head = tab === 'home' ? null : h('header', { class: 'page-head' }, h('span', { class: 'page-ico' }, icon(ic)),
      h('div', {}, grp ? h('div', { class: 'crumb' }, grp) : null, h('h1', {}, label), desc ? h('p', {}, desc) : null));
    main.innerHTML = ''; main.classList.remove('busy');
    main.append(h('div', { class: 'view view-' + tab }, head, view)); countUp(main);
    if (window.innerWidth < 900) window.scrollTo({ top: 0 });
  } catch (e) { main.innerHTML = ''; main.classList.remove('busy'); main.append(h('div', { class: 'error' }, e.message)); }
  if (inTelegram) { tab === 'home' ? tg.BackButton.hide() : tg.BackButton.show(); }
}
const reload = () => go(state.tab);

// ---------- Главная ----------
async function viewHome() {
  const [{ trainings }, { competitions }, { homework }, { tests }, { schedule }] = await Promise.all([
    api('GET', '/api/trainings'), api('GET', '/api/competitions'), api('GET', '/api/homework'), api('GET', '/api/tests'), api('GET', '/api/schedule')]);
  const me = state.user.id; const today = todayStr();
  const marked = trainings.filter(t => t.attendance[me]);
  const present = marked.filter(t => t.attendance[me] === 'present').length;
  const pct = marked.length ? Math.round(present / marked.length * 100) : null;
  const testsPassed = tests.filter(t => (t.results[me] || {}).status === 'pass').length;
  const next = competitions.filter(c => c.date >= today);
  const openHw = homework.filter(hw => !hw.done.includes(me) && (!hw.due || hw.due >= today));
  const nowHM = new Date().toTimeString().slice(0, 5);
  const nt = sessionsBetween(schedule, trainings, today, 21).find(x => x.date > today || !x.time || x.time >= nowHM);
  const hr = new Date().getHours();
  const hello = hr < 6 ? 'Доброй ночи' : hr < 12 ? 'Доброе утро' : hr < 18 ? 'Добрый день' : 'Добрый вечер';
  const firstName = state.user.name.split(' ').slice(-1)[0];
  // командиру и инструкторам — сводка по отряду, а не личная статистика
  function staffTiles() {
    const marks = trainings.filter(t => t.date <= today).flatMap(t => Object.values(t.attendance));
    const pres = marks.filter(v => v === 'present').length;
    const sp = marks.length ? Math.round(pres / marks.length * 100) : null;
    const res = tests.flatMap(t => Object.values(t.results));
    const passed = res.filter(r => r.status === 'pass').length;
    const activeHw = homework.filter(hw => !hw.due || hw.due >= today);
    const lastT = trainings.filter(t => t.date <= today).sort((a, b) => b.date.localeCompare(a.date))[0];
    return h('div', { class: 'tiles' },
      tile('t-blue', 'check', 'Посещаемость отряда', sp === null ? '—' : sp + '%', lastT ? `последнее занятие: ${fmtDate(lastT.date)}` : 'отметок пока нет', 'attendance', sp === null ? undefined : sp),
      tile('t-violet', 'award', 'Зачёты', tests.length, res.length ? `сдано ${passed} из ${res.length} попыток` : 'результатов пока нет', 'tests'),
      tile('t-orange', 'book', 'Задания', activeHw.length, activeHw.length ? 'активных заданий' : 'активных заданий нет', 'homework'));
  }
  const tile = (cls, ic, label, value, sub, tab, bar) => h('button', { class: 'tile ' + cls, onclick: () => go(tab) },
    h('span', { class: 'tile-ico' }, icon(ic)), h('span', { class: 'tile-label' }, label), h('span', { class: 'stat' }, value),
    bar !== undefined ? h('span', { class: 'bar' }, h('i', { style: `width:${bar}%` })) : null,
    h('span', { class: 'tile-sub' }, sub));
  return h('div', {},
    h('section', { class: 'hero' },
      h('div', { class: 'hero-text' },
        h('div', { class: 'hero-badge' }, ROLE[state.user.role], state.user.unit ? ' · ' + state.user.unit : ''),
        h('h1', {}, `${hello}, ${firstName}`),
        next[0] ? h('p', {}, 'Ближайшее: ', h('b', {}, next[0].title), ` — ${daysLeft(next[0].date)}`) : h('p', {}, 'Запланированных соревнований пока нет.'),
        h('div', { class: 'row', style: 'margin-top:14px' },
          next[0] ? h('button', { class: 'btn accent', onclick: () => openCompetition(next[0].id) }, 'Открыть') : null,
          h('button', { class: 'btn onDark', onclick: () => go('schedule') }, 'Расписание'))),
      art('helicopter', 'hero-art')),
    isStaff() ? staffTiles() : h('div', { class: 'tiles' },
      tile('t-blue', 'check', 'Посещаемость', pct === null ? '—' : pct + '%', `${present} из ${marked.length} занятий`, 'attendance', pct === null ? undefined : pct),
      tile('t-violet', 'award', 'Зачёты', `${testsPassed}/${tests.length}`, 'сдано', 'tests', tests.length ? testsPassed / tests.length * 100 : 0),
      tile('t-orange', 'book', 'Задания', openHw.length, openHw[0] ? 'не выполнено: ' + openHw[0].title : 'всё выполнено', 'homework')),
    h('div', { class: 'grid2' },
      h('div', { class: 'card' },
        h('div', { class: 'spread' }, h('h3', {}, 'Следующее занятие'), h('button', { class: 'btn ghost sm', onclick: () => go('schedule') }, 'Всё расписание')),
        nt ? h('div', { class: 'event' }, dateBadge(nt.date), h('div', {}, h('b', {}, nt.title),
          h('div', { class: 'muted small' }, [nt.date === today ? 'Сегодня' : WD[weekdayOf(nt.date)], nt.time, nt.place].filter(Boolean).join(' · ')),
          nt.description ? h('div', { class: 'small', style: 'margin-top:4px' }, nt.description) : null))
          : empty('Занятий в расписании нет', 'clock')),
      h('div', { class: 'card' },
        h('div', { class: 'spread' }, h('h3', {}, 'Соревнования и мероприятия'), h('button', { class: 'btn ghost sm', onclick: () => go('calendar') }, 'Календарь')),
        next.length ? next.slice(0, 4).map(c => h('div', { class: 'event clickable', onclick: () => openCompetition(c.id) }, dateBadge(c.date),
          h('div', { style: 'flex:1' }, h('b', {}, c.title), h('div', { class: 'muted small' }, KIND[c.kind] || '', c.place ? ' · ' + c.place : '')),
          state.user.service ? h('span', { class: 'pill grey' }, `едут: ${Object.values(c.signups || {}).filter(v => v === 'yes').length}`) : signupPill(c.signups[me])))
          : empty('Пока ничего не запланировано', 'flag'))));
}
function dateBadge(d) {
  const [, m, dd] = d.split('-');
  return h('span', { class: 'date-badge' }, h('b', {}, +dd), h('small', {}, MONTHS[+m - 1].slice(0, 3)));
}
function daysLeft(d) {
  const n = Math.round((new Date(d + 'T00:00:00') - new Date(todayStr() + 'T00:00:00')) / 864e5);
  if (n === 0) return 'сегодня'; if (n === 1) return 'завтра';
  const w = n % 10 === 1 && n % 100 !== 11 ? 'день' : [2, 3, 4].includes(n % 10) && ![12, 13, 14].includes(n % 100) ? 'дня' : 'дней';
  return `через ${n} ${w}`;
}
function signupPill(s) {
  if (s === 'yes') return h('span', { class: 'pill green' }, 'Еду');
  if (s === 'maybe') return h('span', { class: 'pill orange' }, 'Под вопросом');
  if (s === 'no') return h('span', { class: 'pill red' }, 'Не еду');
  return h('span', { class: 'pill grey' }, 'Нет ответа');
}

// ---------- Посещаемость ----------
async function viewAttendance() {
  const [{ trainings }, { schedule }] = await Promise.all([api('GET', '/api/trainings'), api('GET', '/api/schedule')]);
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
  const addForm = h('form', { onsubmit: safe(async e => {
      e.preventDefault(); const d = formData(e.target);
      const { training } = await api('POST', '/api/trainings', d); state.openTraining = training.id; toast('Занятие создано'); reload();
    }) },
    h('div', { class: 'grid', style: 'gap:8px;grid-template-columns:repeat(auto-fit,minmax(150px,1fr));margin-bottom:4px' },
      field('Дата', h('input', { type: 'date', name: 'date', required: true, value: todayStr() })),
      field('Время', h('input', { type: 'time', name: 'time', value: '16:10' })),
      field('Тема', h('input', { type: 'text', name: 'title', placeholder: 'Тренировка' })),
      field('Место', h('input', { type: 'text', name: 'place', placeholder: 'Спортзал / 205 ПСО' }))),
    h('button', { class: 'btn', type: 'submit' }, 'Создать и отметить'));
  const todayRegular = sessionsBetween(schedule, trainings, todayStr(), 1).filter(x => x.regular);
  wrap.append(h('h2', {}, 'Посещаемость'),
    ...todayRegular.map(x => h('div', { class: 'card today-card' },
      h('div', {}, h('b', {}, `Сегодня по расписанию: ${x.title}, ${x.time}`), h('div', { class: 'muted small' }, 'Нажмите, чтобы создать занятие и сразу отметить присутствующих.')),
      h('button', { class: 'btn accent', onclick: safe(async () => {
        const { training } = await api('POST', '/api/trainings', { date: x.date, time: x.time, title: x.title, place: x.place || '' });
        state.openTraining = training.id; toast('Занятие создано'); reload(); }) }, 'Начать отметку'))),
    h('details', { class: 'card upload' }, h('summary', {}, icon('plus'), h('b', {}, 'Другое занятие'), h('span', { class: 'muted small' }, ' — не по расписанию или за прошедший день')),
      h('div', { style: 'margin-top:12px' }, addForm)));

  if (!trainings.length) { wrap.append(empty('Отмеченных занятий пока нет', 'check')); return wrap; }
  const lastPast = trainings.filter(x => x.date <= todayStr()).sort((a, b) => b.date.localeCompare(a.date))[0];
  const selId = trainings.some(t => t.id === state.openTraining) ? state.openTraining : (lastPast || trainings[0]).id;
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

function resultPill(s) {
  if (s === 'pass') return h('span', { class: 'pill green' }, 'Зачёт');
  if (s === 'fail') return h('span', { class: 'pill red' }, 'Незачёт');
  return h('span', { class: 'pill grey' }, 'Не сдавал');
}

// ---------- Календарь ----------
async function viewCalendar() {
  const [{ competitions }, { trainings }, { schedule }] = await Promise.all([api('GET', '/api/competitions'), api('GET', '/api/trainings'), api('GET', '/api/schedule')]);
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
      sessionsBetween(schedule, trainings, ds, 1).map(x => h('button', { class: 'ev tr' + (x.regular ? ' reg' : ''), title: `${x.title} ${x.time}`,
        onclick: () => go(x.regular ? 'schedule' : 'attendance') }, (x.time ? x.time + ' ' : '') + x.title))));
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
const WD = ['', 'Понедельник', 'Вторник', 'Среда', 'Четверг', 'Пятница', 'Суббота', 'Воскресенье'];
const WD_SHORT = ['', 'Пн', 'Вт', 'Ср', 'Чт', 'Пт', 'Сб', 'Вс'];
const dstr = d => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
const weekdayOf = ds => (new Date(ds + 'T00:00:00').getDay() + 6) % 7 + 1;
const addDays = (ds, n) => { const d = new Date(ds + 'T00:00:00'); d.setDate(d.getDate() + n); return dstr(d); };
// Занятия на период: постоянное расписание + разовые занятия (разовое в то же время заменяет постоянное)
function sessionsBetween(schedule, trainings, from, days) {
  const out = [];
  for (let i = 0; i < days; i++) {
    const ds = addDays(from, i);
    const explicit = trainings.filter(t => t.date === ds);
    for (const r of schedule.filter(r => r.weekday === weekdayOf(ds))) {
      if (!explicit.some(t => (t.time || '') === r.time)) out.push({ date: ds, time: r.time, title: r.title || 'Тренировка', place: r.place, regular: true });
    }
    for (const t of explicit) out.push({ date: ds, time: t.time || '', title: t.title, place: t.place, description: t.description, training: t });
  }
  return out.sort((a, b) => (a.date + a.time).localeCompare(b.date + b.time));
}
function trainingForm(t, preset) {
  const v = t || preset || {};
  editModal(t ? 'Изменить занятие' : preset ? 'План занятия' : 'Разовое занятие', [
    { name: 'date', label: 'Дата', type: 'date', required: true, value: v.date || todayStr() },
    { name: 'time', label: 'Время', type: 'time', value: v.time || '' },
    { name: 'title', label: 'Тема', value: v.title || '', placeholder: 'Тренировка: узлы' },
    { name: 'place', label: 'Место', value: v.place || '', placeholder: 'Спортзал' },
    { name: 'description', label: 'Что взять / план занятия', type: 'textarea', value: v.description || '' },
  ], async d => { if (t) await api('PATCH', `/api/trainings/${t.id}`, d); else await api('POST', '/api/trainings', d); toast('Сохранено'); });
}
function scheduleForm(r) {
  editModal(r ? 'Изменить день расписания' : 'Добавить день в расписание', [
    { name: 'weekday', label: 'День недели', type: 'select', value: String(r ? r.weekday : 1), options: WD.slice(1).map((n, i) => [String(i + 1), n]) },
    { name: 'time', label: 'Время начала', type: 'time', required: true, value: r ? r.time : '16:10' },
    { name: 'title', label: 'Название', value: r ? r.title : 'Тренировка' },
    { name: 'place', label: 'Место', value: r ? r.place : '', placeholder: 'Спортзал' },
  ], async d => { if (r) await api('PATCH', `/api/schedule/${r.id}`, d); else await api('POST', '/api/schedule', d); toast('Расписание обновлено'); });
}
async function viewSchedule() {
  const [{ schedule }, { trainings }, { competitions }] = await Promise.all([api('GET', '/api/schedule'), api('GET', '/api/trainings'), api('GET', '/api/competitions')]);
  const today = todayStr();
  const sessions = sessionsBetween(schedule, trainings, today, 14);
  const comps = competitions.filter(c => c.date >= today && c.date < addDays(today, 14));
  const items = [...sessions.map(s => ({ ...s, kind: 'session' })), ...comps.map(c => ({ date: c.date, time: c.time || '', kind: 'comp', c }))]
    .sort((a, b) => (a.date + a.time).localeCompare(b.date + b.time));
  const past = trainings.filter(t => t.date < today).slice(0, 10);
  const week = h('div', { class: 'week' }, [1, 2, 3, 4, 5, 6, 7].map(wd => {
    const rs = schedule.filter(r => r.weekday === wd);
    return h('div', { class: 'wd' + (rs.length ? ' on' : '') + (weekdayOf(today) === wd ? ' now' : '') },
      h('b', {}, WD_SHORT[wd]), rs.length ? rs.map(r => h('span', {}, r.time)) : h('span', { class: 'muted' }, '—'));
  }));
  const row = i => {
    if (i.kind === 'comp') return h('div', { class: 'event clickable', onclick: () => openCompetition(i.c.id) }, dateBadge(i.date),
      h('div', { style: 'flex:1' }, h('b', {}, i.c.title), h('div', { class: 'muted small' }, [KIND[i.c.kind], i.time, i.c.place].filter(Boolean).join(' · '))),
      h('span', { class: 'pill orange' }, KIND[i.c.kind] || 'Соревнование'));
    return h('div', { class: 'event' }, dateBadge(i.date),
      h('div', { style: 'flex:1' }, h('b', {}, i.title), h('div', { class: 'muted small' }, [WD[weekdayOf(i.date)], i.time, i.place].filter(Boolean).join(' · ')),
        i.description ? h('div', { class: 'small', style: 'white-space:pre-wrap;margin-top:4px' }, i.description) : null),
      isStaff() ? (i.training
        ? h('div', { class: 'row' }, editBtn(() => trainingForm(i.training)), delBtn('Удалить это занятие?', `/api/trainings/${i.training.id}`))
        : h('button', { class: 'btn ghost sm', title: 'Добавить тему и план на этот день', onclick: () => trainingForm(null, i) }, '+ План')) : null);
  };
  return h('div', {},
    h('div', { class: 'card' },
      h('div', { class: 'spread' }, h('h3', {}, 'Постоянное расписание'),
        isStaff() ? h('button', { class: 'btn ghost sm', onclick: () => scheduleForm() }, '+ День') : null),
      week,
      isStaff() && schedule.length ? h('div', { style: 'margin-top:10px' }, schedule.map(r => h('div', { class: 'list-item' },
        h('div', {}, h('b', {}, WD[r.weekday]), h('span', { class: 'muted' }, ` · ${r.time} · ${r.title}${r.place ? ' · ' + r.place : ''}`)),
        h('div', { class: 'row' }, editBtn(() => scheduleForm(r)), delBtn(`Убрать ${WD[r.weekday].toLowerCase()} из расписания?`, `/api/schedule/${r.id}`))))) : null,
      !schedule.length ? empty('Постоянное расписание не задано', 'clock') : null),
    h('div', { class: 'card' },
      h('div', { class: 'spread' }, h('h3', {}, 'Ближайшие две недели'),
        isStaff() ? h('button', { class: 'btn accent sm', onclick: () => trainingForm() }, '+ Разовое занятие') : null),
      items.length ? items.map(row) : empty('На ближайшие две недели ничего нет', 'calendar')),
    past.length ? h('div', { class: 'card' }, h('h3', {}, 'Прошедшие занятия'), past.map(t => h('div', { class: 'event' }, dateBadge(t.date),
      h('div', { style: 'flex:1' }, h('b', {}, t.title), h('div', { class: 'muted small' }, [t.time, t.place].filter(Boolean).join(' · '))),
      h('span', { class: 'small muted' }, `отмечено: ${Object.values(t.attendance).filter(v => v === 'present').length}`)))) : null);
}

// ---------- Методичка ----------
const EXT_LABEL = { pdf: 'PDF', doc: 'Word', docx: 'Word', ppt: 'Слайды', pptx: 'Слайды', xls: 'Таблица', xlsx: 'Таблица',
  odt: 'Документ', odp: 'Слайды', jpg: 'Фото', jpeg: 'Фото', png: 'Картинка', gif: 'Анимация', mp4: 'Видео', mov: 'Видео', webm: 'Видео',
  mp3: 'Аудио', txt: 'Текст', link: 'Ссылка', album: 'Фото' };
const fmtSize = b => !b ? '' : b < 1048576 ? Math.max(1, Math.round(b / 1024)) + ' КБ' : b < 1073741824 ? (b / 1048576).toFixed(1).replace('.', ',') + ' МБ' : (b / 1073741824).toFixed(1).replace('.', ',') + ' ГБ';
const norm = s => (s || '').toLowerCase().replace(/ё/g, 'е');
async function viewMetodichka() {
  if (!state.materials || Date.now() - state.materialsAt > 300e3) {
    // встроенный каталог (public/metodichka) — статикой с кешем по ETag; добавленное через сайт — из API
    const [cat, r] = await Promise.all([
      fetch('/metodichka/index.json').then(x => x.ok ? x.json() : { items: [] }).catch(() => ({ items: [] })),
      api('GET', '/api/materials')]);
    state.metodSource = /^https:\/\//.test(cat.source || '') ? cat.source : '';
    state.materials = [...(cat.items || []).map(m => ({ ...m, builtin: true })), ...r.uploaded];
    state.materials.forEach(m => { m._t = norm(m.title); m._x = norm(m.text); m._f = norm(m.folder + ' ' + (m.sub || '')); m._d = norm(m.description); });
    state.materialsAt = Date.now();
  }
  const all = state.materials;
  // порядок разделов — как в каталоге методички, разделы, добавленные через сайт, — следом
  const folders = [...new Set(all.map(m => m.folder || 'Разное'))].sort((a, b) => (a === 'Прочее') - (b === 'Прочее'));
  let folder = state.metodFolder && folders.includes(state.metodFolder) ? state.metodFolder : '';
  const list = h('div', {});
  const count = h('div', { class: 'muted small' });
  const q = h('input', { type: 'search', class: 'search', placeholder: 'Поиск по названию и тексту файлов: жгут, СЛР, ожоги…', value: state.metodQ || '',
    oninput: () => { clearTimeout(q.t); q.t = setTimeout(draw, 150); } });
  const chips = h('div', { class: 'chips' });
  const drawChips = () => { chips.innerHTML = ''; chips.append(...['', ...folders].map(f => h('button', { class: 'chip' + (f === folder ? ' on' : ''),
    onclick: () => { folder = f; state.metodFolder = f; drawChips(); draw(); } }, f || `Все (${all.length})`))); };
  const openHref = m => m.href || '#';
  const snippet = (text, words) => {
    const t = norm(text); let pos = -1;
    for (const w of words) { pos = t.indexOf(w); if (pos >= 0) break; }
    if (pos < 0) return null;
    const start = Math.max(0, pos - 70), raw = text.slice(start, pos + 150).replace(/\s+/g, ' ');
    const el = h('div', { class: 'snippet' }, start > 0 ? '…' : '');
    const re = new RegExp('(' + words.map(w => w.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).join('|') + ')', 'gi');
    raw.split(re).forEach((part, i) => el.append(i % 2 ? h('mark', {}, part) : part));
    el.append('…'); return el;
  };
  const item = (m, words) => h('div', { class: 'mat' },
    h('span', { class: 'mat-ext ext-' + (m.ext || 'file') }, (EXT_LABEL[m.ext] || (m.ext || 'файл').toUpperCase()).slice(0, 11)),
    h('div', { class: 'mat-body' },
      h('a', { class: 'mat-title', href: openHref(m), target: '_blank', rel: 'noopener',
        onclick: e => { if (inTelegram) { e.preventDefault(); tg.openLink(new URL(openHref(m), location.href).href); } } }, m.title),
      h('div', { class: 'muted small' }, [m.sub, m.count ? m.count + ' шт.' : '', fmtSize(m.size), m.pages ? m.pages + ' стр.' : '',
        /^https:\/\/disk\.yandex\./.test(m.href || '') ? 'Яндекс Диск' : ''].filter(Boolean).join(' · ')),
      m.description ? h('div', { class: 'small' }, m.description) : null,
      words.length ? snippet(m.text || '', words) : null),
    isStaff() && !m.builtin ? h('div', { class: 'row' },
      editBtn(() => editModal('Изменить материал', [
        { name: 'title', label: 'Название', required: true, value: m.title },
        { name: 'folder', label: 'Раздел', value: m.folder },
        { name: 'description', label: 'Описание', type: 'textarea', value: m.description }],
        async d => { await api('PATCH', `/api/materials/${m.id}`, d); state.materials = null; })),
      delBtn('Удалить материал из методички?', `/api/materials/${m.id}`, () => { state.materials = null; })) : null);
  function draw() {
    state.metodQ = q.value;
    const words = norm(q.value).split(/\s+/).filter(w => w.length > 1);
    let res = all.filter(m => !folder || (m.folder || 'Разное') === folder);
    if (words.length) {
      res = res.map(m => {
        let score = 0;
        for (const w of words) {
          const inTitle = m._t.includes(w) || m._f.includes(w) || m._d.includes(w), inText = m._x.includes(w);
          if (!inTitle && !inText) return null;
          score += inTitle ? 10 : 1;
        }
        return { m, score };
      }).filter(Boolean).sort((a, b) => b.score - a.score).map(x => x.m);
    }
    list.innerHTML = '';
    count.textContent = words.length ? `Найдено: ${res.length}` : `Материалов: ${res.length}`;
    if (!res.length) { list.append(empty(all.length ? 'Ничего не найдено. Попробуйте другое слово.' : 'Материалы ещё не добавлены', 'library')); return; }
    if (words.length || folder) { res.slice(0, 200).forEach(m => list.append(item(m, words))); return; }
    for (const f of folders) {
      const inF = res.filter(m => (m.folder || 'Разное') === f);
      list.append(h('div', { class: 'mat-group' }, h('h3', {}, f, h('span', { class: 'muted small' }, ` · ${inF.length}`)), inF.map(m => item(m, []))));
    }
  }
  drawChips(); draw();
  setTimeout(() => { if (!q.value && window.innerWidth > 900) q.focus(); }, 50);
  return h('div', {},
    h('div', { class: 'card search-card' }, h('div', { class: 'search-wrap' }, icon('search'), q), folders.length > 1 ? chips : null,
      h('div', { class: 'spread' }, count, state.metodSource ? h('a', { class: 'small', href: state.metodSource, target: '_blank', rel: 'noopener',
        onclick: e => { if (inTelegram) { e.preventDefault(); tg.openLink(state.metodSource); } } }, 'Вся папка на Яндекс Диске ↗') : null)),
    isStaff() ? uploadCard(folders) : null,
    h('div', { class: 'card' }, list));
}
function uploadCard(folders) {
  const status = h('div', { class: 'small muted' });
  const bar = h('div', { class: 'bar', style: 'display:none;margin:8px 0' }, h('i', { style: 'width:0%' }));
  const listId = 'folders-list';
  const form = h('form', { onsubmit: e => {
    e.preventDefault(); const f = e.target; const file = f.file.files[0];
    if (!file) return toast('Выберите файл');
    const params = new URLSearchParams({ name: file.name, title: f.title.value, folder: f.folder.value, description: f.description.value });
    const xhr = new XMLHttpRequest();
    xhr.open('POST', '/api/materials/upload?' + params);
    xhr.setRequestHeader('Authorization', 'Bearer ' + state.token);
    xhr.upload.onprogress = ev => { if (ev.lengthComputable) bar.firstChild.style.width = Math.round(ev.loaded / ev.total * 100) + '%'; };
    xhr.onload = () => {
      let d = {}; try { d = JSON.parse(xhr.responseText); } catch {}
      if (xhr.status !== 200) { status.textContent = d.error || 'Ошибка загрузки'; bar.style.display = 'none'; return; }
      toast('Материал добавлен'); state.materials = null; reload();
    };
    xhr.onerror = () => { status.textContent = 'Нет связи с сервером'; bar.style.display = 'none'; };
    bar.style.display = ''; status.textContent = 'Загрузка…'; xhr.send(file);
  } },
    h('div', { class: 'grid', style: 'gap:8px;grid-template-columns:repeat(auto-fit,minmax(200px,1fr));margin-bottom:0' },
      field('Файл (PDF, Word, презентация, фото, видео)', h('input', { type: 'file', name: 'file', required: true })),
      field('Название (если пусто — имя файла)', h('input', { type: 'text', name: 'title' })),
      field('Раздел', h('input', { type: 'text', name: 'folder', list: listId, placeholder: 'Первая помощь' })),
      field('Описание (необязательно)', h('input', { type: 'text', name: 'description' }))),
    h('datalist', { id: listId }, folders.map(f => h('option', { value: f }))),
    bar, h('div', { class: 'row' }, h('button', { class: 'btn', type: 'submit' }, 'Загрузить'), status));
  const linkBtn = h('button', { class: 'btn ghost sm', type: 'button', onclick: () => editModal('Добавить ссылку', [
    { name: 'title', label: 'Название', required: true }, { name: 'url', label: 'Ссылка (https://…)', type: 'url', required: true },
    { name: 'folder', label: 'Раздел', placeholder: 'Первая помощь' }, { name: 'description', label: 'Описание', type: 'textarea' }],
    async d => { await api('POST', '/api/materials/link', d); state.materials = null; toast('Ссылка добавлена'); }) }, '+ Ссылка');
  return h('details', { class: 'card upload' }, h('summary', {}, icon('plus'), h('b', {}, 'Добавить материал'), h('span', { class: 'muted small' }, ' — файл или ссылка')),
    h('div', { style: 'margin-top:12px' }, form, h('div', { style: 'margin-top:10px' }, linkBtn)));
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
          resultPill(r.status)); })));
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
        nextComp ? quick('Тактика: ' + nextComp.title, () => openCompetition(nextComp.id), 'btn ghost') : null)),
    h('div', { class: 'grid' },
      h('div', { class: 'tile t-blue static' }, h('span', { class: 'tile-ico' }, icon('users')), h('span', { class: 'tile-label' }, 'Бойцов в отряде'), h('span', { class: 'stat' }, members().length)),
      h('div', { class: 'tile t-green static' }, h('span', { class: 'tile-ico' }, icon('clock')), h('span', { class: 'tile-label' }, 'Занятий впереди'), h('span', { class: 'stat' }, trainings.filter(t => t.date >= today).length)),
      h('div', { class: 'tile t-violet static' }, h('span', { class: 'tile-ico' }, icon('award')), h('span', { class: 'tile-label' }, 'Зачётов / заданий'), h('span', { class: 'stat' }, `${tests.length} / ${homework.length}`))),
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
      h('p', { class: 'small muted' }, 'Назначение инструкторов, сброс паролей и удаление — в разделе «Состав».'),
      quick('Открыть «Состав»', () => go('squad'), 'btn ghost')));
}

// ---------- Инструкция ----------
function helpContent(guest) {
  const sec = (ic, title, open, ...body) => h('details', { class: 'help-sec', open: open || null },
    h('summary', {}, icon(ic), h('span', {}, title)), h('div', { class: 'help-body' }, body));
  const steps = (...items) => h('ol', { class: 'steps' }, items.map(t => h('li', {}, t)));
  const go2 = (tab, label) => guest ? h('b', {}, label) : h('button', { class: 'linklike', onclick: () => go(tab) }, label);
  return h('div', { class: 'help' },
    sec('user', 'Как зарегистрироваться', true,
      steps('Откройте сайт отряда или бота отряда в Telegram и нажмите кнопку «Отряд».',
        'На экране входа выберите вкладку «Регистрация».',
        'Укажите фамилию и имя — так вас увидит командир.',
        'Придумайте логин латинскими буквами (например, ivanov) и пароль не короче 6 символов. Запишите их.',
        'Если вам меньше 18 лет — поставьте галочку «Мне меньше 18 лет»: регистрацию подтверждает родитель (впишите его ФИО и отметьте согласие).',
        'Отметьте согласие на обработку персональных данных и нажмите «Зарегистрироваться».'),
      h('p', { class: 'muted small' }, 'Если командир выдал вам готовый логин и пароль — регистрироваться не нужно, просто войдите на вкладке «Вход».')),
    sec('logout', 'Как войти и как войти через Telegram', false,
      steps('Вкладка «Вход» → логин и пароль → «Войти».',
        'В Telegram: откройте бота отряда → кнопка «Отряд» внизу → войдите один раз логином и паролем. Аккаунт привяжется, дальше вход будет автоматическим.',
        'Забыли пароль — напишите командиру, он выдаст новый. Затем смените его в разделе «Профиль».')),
    sec('home', 'Где что находится', !guest,
      h('ul', { class: 'map' },
        h('li', {}, icon('home'), h('div', {}, go2('home', 'Главная'), ' — сводка: ваша посещаемость, сданные зачёты, задания, ближайшие события.')),
        h('li', {}, icon('clock'), h('div', {}, go2('schedule', 'Расписание'), ' — постоянные дни занятий (Пн, Ср, Пт) и ближайшие две недели.')),
        h('li', {}, icon('check'), h('div', {}, go2('attendance', 'Посещаемость'), ' — ваши отметки «был / не был» по каждому занятию.')),
        h('li', {}, icon('award'), h('div', {}, go2('tests', 'Зачёты'), ' — нормативы (узлы, СЛР, жгут…), результаты и комментарии инструктора.')),
        h('li', {}, icon('book'), h('div', {}, go2('homework', 'Задание на дом'), ' — задания и сроки. Сделали — поставьте галочку «Выполнено».')),
        h('li', {}, icon('library'), h('div', {}, go2('metodichka', 'Методичка'), ' — учебные материалы: поиск по названию и по тексту внутри файлов.')),
        h('li', {}, icon('calendar'), h('div', {}, go2('calendar', 'Календарь'), ' — все соревнования и занятия на месяц.')),
        h('li', {}, icon('flag'), h('div', {}, go2('competitions', 'Мероприятия'), ' — сбор состава, тактика, обсуждение.')),
        h('li', {}, icon('users'), h('div', {}, go2('squad', 'Состав'), ' — кто в отряде, роли и звенья.')),
        h('li', {}, icon('camera'), h('div', {}, go2('photos', 'Фото'), ' — ссылки на фотографии с занятий.')),
        h('li', {}, icon('user'), h('div', {}, go2('profile', 'Профиль'), ' — смена пароля, Telegram, согласие на обработку данных.')))),
    sec('flag', 'Бойцу: как записаться на соревнование', false,
      steps('Откройте «Мероприятия» и нажмите «Открыть» у нужного соревнования.',
        'В блоке «Вы участвуете?» выберите «Еду», «Под вопросом» или «Не могу».',
        'Командир утвердит состав — вы увидите себя в блоке «Утверждённый состав».',
        'В блоке «Тактика» подсвечены ваши этапы. Вопросы и предложения пишите в «Обсуждение тактики».')),
    sec('admin', 'Командиру и инструкторам', false,
      h('p', {}, 'Все быстрые действия собраны в разделе ', go2('admin', 'Управление'), '.'),
      steps('Расписание: постоянные дни меняются в «Расписании» → «Постоянное расписание» (+ День, Изменить, Удалить). Тему на конкретный день — кнопка «+ План».',
        'Посещаемость: в день занятия откройте «Посещаемость» → «Начать отметку» → у каждого «Был», «Не был» или «Уваж.». Кнопка «Отметить всех неотмеченных» экономит время.',
        'Методичка: «Методичка» → «Добавить материал» → выберите файл, раздел и нажмите «Загрузить». Текст из PDF и Word попадёт в поиск автоматически.',
        'Зачёты: «+ Зачёт» → выберите зачёт в списке → у каждого «Зачёт» или «Незачёт»; кнопка 💬 — комментарий (время, ошибки).',
        'Соревнование: «Мероприятия» → «+ Соревнование» → после сбора ответов отметьте галочками команду в «Утвердить состав».',
        'Тактика: в карточке соревнования «Составить тактику» → общий план, этапы, нажатием на имя назначьте бойцов.',
        'Аккаунт бойцу: «Управление» → «Создать аккаунт бойцу» (нужно письменное согласие). Пароль передайте лично.',
        'Роли и пароли: «Состав» → роль (Боец / Инструктор / Командир), «Сбросить пароль», «Удалить».')),
    sec('info', 'Персональные данные', false,
      h('p', {}, 'Мы храним только то, что нужно для работы отряда: ФИО, логин, звено, отметки посещаемости, результаты зачётов, ответы на сбор и сообщения. Данные видят командир, инструкторы и участники отряда.'),
      h('p', {}, 'Отозвать согласие можно в «Профиле» кнопкой «Отозвать согласие и удалить аккаунт» — все ваши данные будут удалены.')),
  );
}
async function viewHelp() { return helpContent(false); }

const VIEWS = { home: viewHome, admin: viewAdmin, schedule: viewSchedule, attendance: viewAttendance, tests: viewTests,
  metodichka: viewMetodichka, calendar: viewCalendar, competitions: viewCompetitions, homework: viewHomework, photos: viewPhotos, squad: viewSquad, profile: viewProfile,
  help: viewHelp };

// ---------- запуск ----------
function loadTelegram() {
  const inTg = /tgWebApp/.test(location.hash + location.search) || !!window.TelegramWebviewProxy;
  if (!inTg) return Promise.resolve();
  return new Promise(resolve => {
    const s = document.createElement('script'); s.src = 'https://telegram.org/js/telegram-web-app.js';
    s.onload = s.onerror = resolve; document.head.append(s); setTimeout(resolve, 4000);
  });
}
async function init() {
  await loadTelegram();
  tg = window.Telegram && window.Telegram.WebApp || null;
  inTelegram = !!(tg && tg.initData);
  if (inTelegram) {
    tg.ready(); tg.expand();
    if (tg.colorScheme === 'dark') document.documentElement.dataset.theme = 'dark';
    try { tg.setHeaderColor('#0b2550'); } catch {}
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
