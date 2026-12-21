// Собирает версию для Netlify в папку ../vsks-netlify:
//   public/                     — сайт (как есть)
//   netlify/functions/api.mjs   — сервер: те же маршруты API, что в server.js, база — в Netlify Blobs
//   netlify.toml, package.json
// Запуск: node tools/build-netlify.js
'use strict';
const fs = require('fs');
const path = require('path');

const root = path.join(__dirname, '..');
const out = path.join(root, '..', 'vsks-netlify');
const read = f => fs.readFileSync(path.join(root, f), 'utf8');

const server = read('server.js');
const cut = (from, to) => {
  const a = server.indexOf(from), b = server.indexOf(to);
  if (a < 0 || b < 0) throw new Error('В server.js не найден блок: ' + from);
  return server.slice(a, b);
};
// пароли, сессии, Telegram, утилиты — без node-специфичных send/readBody
let helpers = cut('// ---------- пароли и сессии ----------', '// ---------- API ----------');
helpers = helpers.replace(/function send\([\s\S]*?\n}\nfunction readBody\([\s\S]*?\n}\n/, '');
// маршруты API — без загрузки файлов (на Netlify своя, ниже)
let api = cut('// ---------- API ----------', '// ---------- статика ----------');
api = api.replace(/async function handleUpload\([\s\S]*$/, '');
const configRoute = /route\('GET', '\/api\/config'[\s\S]*?\n/.exec(cut('async function handleUpload', '// ---------- статика ----------'));
if (configRoute) api += configRoute[0];
if (!/route\('POST', '\/api\/login'/.test(api)) throw new Error('Маршруты API не найдены');

const seed = read('seed.json');

const fn = `// Сгенерировано tools/build-netlify.js из server.js — не правьте вручную.
// Сервер ШСО «Авангард» как функция Netlify. База — JSON в Netlify Blobs (хранилище «vsks»).
import crypto from 'node:crypto';
import { getStore } from '@netlify/blobs';
import extractMod from './extract.cjs';
const { extractFromBuffer } = extractMod;

const env = k => (globalThis.Netlify && Netlify.env.get(k)) || process.env[k] || '';
const BOT_TOKEN = env('BOT_TOKEN');
const SESSION_DAYS = 30;
const CONSENT_VERSION = '1.0';
const INVITE_CODE = env('INVITE_CODE');
const ADMIN_LOGIN = (env('ADMIN_LOGIN') || 'admin').toLowerCase();
const ADMIN_PASSWORD = env('ADMIN_PASSWORD');
const ORG_NAME = env('ORG_NAME') || 'Школьный спасательный отряд «Авангард»';
const MAX_UPLOAD = 5 * 1024 * 1024; // ограничение Netlify Functions на размер запроса — 6 МБ
const SEED = ${seed.trim()};

function emptyDb() {
  return { users: [], sessions: {}, schedule: [], trainings: [], tests: [], competitions: [], messages: [], homework: [], photos: [], materials: [] };
}
let db; let dirty = false; let pendingDeletes = [];
const saveDb = () => { dirty = true; };
const id = () => crypto.randomBytes(8).toString('hex');
// удаление материала в server.js стирает папку с файлом — здесь стираем объект в хранилище
const MATERIALS_DIR = 'materials';
const path = { join: (...p) => p.join('/') };
const fs = { rmSync: p => { pendingDeletes.push(p.split('/').pop()); } };

${helpers}
${api}

function ensureAdmin() {
  let admin = db.users.find(u => u.login === ADMIN_LOGIN);
  if (admin) {
    if (ADMIN_PASSWORD && !checkPassword(admin, ADMIN_PASSWORD)) { Object.assign(admin, hashPassword(ADMIN_PASSWORD)); dirty = true; }
    if (admin.role !== 'admin' || !admin.service) { admin.role = 'admin'; admin.service = true; dirty = true; }
    return;
  }
  if (!ADMIN_PASSWORD) return; // без ADMIN_PASSWORD администратор не создаётся
  db.users.push({ id: id(), login: ADMIN_LOGIN, name: 'Администратор', ...hashPassword(ADMIN_PASSWORD), role: 'admin', unit: 'Командование',
    service: true, minor: false, parentName: '', consentAt: new Date().toISOString(), consentVersion: CONSENT_VERSION,
    createdAt: new Date().toISOString(), tgId: null });
  dirty = true;
}
function purgeSessions() {
  const now = Date.now();
  for (const [t, s] of Object.entries(db.sessions)) if (s.exp < now) { delete db.sessions[t]; dirty = true; }
}

const json = (status, data) => new Response(JSON.stringify(data), { status, headers: { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' } });
const store = () => getStore({ name: 'vsks', consistency: 'strong' });
const MIME = { pdf: 'application/pdf', jpg: 'image/jpeg', jpeg: 'image/jpeg', png: 'image/png', gif: 'image/gif', webp: 'image/webp', mp4: 'video/mp4',
  webm: 'video/webm', mp3: 'audio/mpeg', m4a: 'audio/mp4', txt: 'text/plain; charset=utf-8', md: 'text/plain; charset=utf-8', csv: 'text/csv; charset=utf-8',
  doc: 'application/msword', docx: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  ppt: 'application/vnd.ms-powerpoint', pptx: 'application/vnd.openxmlformats-officedocument.presentationml.presentation',
  xls: 'application/vnd.ms-excel', xlsx: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet', zip: 'application/zip' };

async function load(s) {
  const r = await s.getWithMetadata('db', { type: 'json' });
  db = Object.assign(emptyDb(), r ? r.data : SEED);
  for (const c of db.competitions) { c.kind = c.kind || 'competition'; c.tactic = c.tactic || { text: '', stages: [] }; }
  dirty = !r; pendingDeletes = [];
  ensureAdmin(); purgeSessions();
  return r ? r.etag : null;
}
// запись с проверкой версии: если кто-то успел записать раньше — запрос выполняется заново на свежих данных
async function withDb(s, work) {
  for (let attempt = 0; attempt < 5; attempt++) {
    const etag = await load(s);
    const result = await work();
    if (!dirty) return result;
    const w = await s.setJSON('db', db, etag ? { onlyIfMatch: etag } : { onlyIfNew: true });
    if (w.modified) { for (const k of pendingDeletes) await s.delete('files/' + k); return result; }
  }
  throw new HttpError(503, 'Сервер занят, повторите');
}

async function upload(request, url, s) {
  const name = (str(url.searchParams.get('name'), 200) || 'file').split(/[\\\\/]/).pop().replace(/[\\\\/:*?"<>|]+/g, '_');
  const ext = (/\\.[^.]+$/.exec(name) || [''])[0].toLowerCase();
  if (!SAFE_EXT.test(ext)) return json(400, { error: 'Такой тип файла не поддерживается' });
  const buf = Buffer.from(await request.arrayBuffer());
  if (!buf.length) return json(400, { error: 'Пустой файл' });
  if (buf.length > MAX_UPLOAD) return json(413, { error: 'На Netlify файл должен быть не больше 5 МБ. Большие файлы добавляйте ссылкой.' });
  const fileId = id();
  await s.set('files/' + fileId, buf, { metadata: { name, ext: ext.slice(1) } });
  let text = ''; try { text = extractFromBuffer(buf, ext); } catch {}
  const m = await withDb(s, async () => {
    const user = currentUser({ headers: { authorization: request.headers.get('authorization') || '' } });
    if (!user) fail(401, 'Нужно войти');
    if (!isStaff(user)) fail(403, 'Доступно только командиру и инструкторам');
    const m = { id: fileId, title: str(url.searchParams.get('title'), 200) || name.replace(/\\.[^.]+$/, ''),
      folder: str(url.searchParams.get('folder'), 100) || 'Разное', description: str(url.searchParams.get('description'), 2000),
      ext: ext.slice(1), size: buf.length, file: name, text, createdAt: new Date().toISOString() };
    db.materials.push(m); saveDb(); return m;
  }).catch(async e => { await s.delete('files/' + fileId); throw e; });
  return json(200, { material: { ...m, href: '/files/' + m.id + '/' + encodeURIComponent(name) } });
}

export default async (request, context) => {
  const url = new URL(request.url);
  const { pathname } = url;
  const s = store();
  try {
    const fm = /^\\/files\\/([a-f0-9]{16})\\/[^/]+$/.exec(pathname);
    if (fm) {
      const f = await s.getWithMetadata('files/' + fm[1], { type: 'arrayBuffer' });
      if (!f) return new Response('Не найдено', { status: 404 });
      return new Response(f.data, { headers: { 'Content-Type': MIME[f.metadata.ext] || 'application/octet-stream',
        'Content-Disposition': "inline; filename*=UTF-8''" + encodeURIComponent(f.metadata.name), 'Cache-Control': 'private, max-age=3600' } });
    }
    if (request.method === 'POST' && pathname === '/api/materials/upload') return await upload(request, url, s);
    const r = routes.find(x => x.method === request.method && x.re.test(pathname));
    if (!r) return json(404, { error: 'Не найдено' });
    const m = pathname.match(r.re); const params = {};
    r.keys.forEach((k, i) => { params[k] = decodeURIComponent(m[i + 1]); });
    let body = {};
    if (['POST', 'PUT', 'PATCH', 'DELETE'].includes(request.method)) {
      const t = await request.text();
      if (t.length > 1e6) fail(413, 'Слишком большой запрос');
      try { body = t ? JSON.parse(t) : {}; } catch { fail(400, 'Ошибка запроса'); }
    }
    const req = { headers: { authorization: request.headers.get('authorization') || '' },
      socket: { remoteAddress: context.ip || request.headers.get('x-nf-client-connection-ip') || '' } };
    const result = await withDb(s, async () => {
      let user = null;
      if (!r.opts.public) {
        user = currentUser(req);
        if (!user) fail(401, 'Нужно войти');
        if (r.opts.staff && !isStaff(user)) fail(403, 'Доступно только командиру и инструкторам');
        if (r.opts.admin && user.role !== 'admin') fail(403, 'Доступно только командиру');
      }
      const res = await r.handler(req, body, user, params);
      if (request.method !== 'GET') saveDb();
      return res;
    });
    return json(200, result);
  } catch (e) {
    if (!e.status) console.error(e);
    return json(e.status || 400, { error: e.status ? e.message : 'Ошибка запроса' });
  }
};

export const config = { path: ['/api/*', '/files/*'] };
`;

fs.rmSync(out, { recursive: true, force: true });
fs.mkdirSync(path.join(out, 'netlify', 'functions'), { recursive: true });
fs.cpSync(path.join(root, 'public'), path.join(out, 'public'), { recursive: true });
fs.writeFileSync(path.join(out, 'netlify', 'functions', 'api.mjs'), fn);
fs.copyFileSync(path.join(root, 'lib', 'extract.js'), path.join(out, 'netlify', 'functions', 'extract.cjs'));
fs.writeFileSync(path.join(out, 'package.json'), JSON.stringify({
  name: 'vsks-avangard-netlify', private: true, type: 'module',
  description: 'ШСО «Авангард» — версия для Netlify (собрано tools/build-netlify.js)',
  dependencies: { '@netlify/blobs': '^11.0.0' },
}, null, 2) + '\n');
fs.writeFileSync(path.join(out, 'netlify.toml'), `# ШСО «Авангард» — Netlify
[build]
  publish = "public"
  functions = "netlify/functions"

[functions]
  node_bundler = "esbuild"

[[headers]]
  for = "/*"
  [headers.values]
    X-Content-Type-Options = "nosniff"
    Referrer-Policy = "no-referrer"

[[headers]]
  for = "/*.html"
  [headers.values]
    Cache-Control = "no-cache"

[[headers]]
  for = "/metodichka/index.json"
  [headers.values]
    Cache-Control = "no-cache"
`);
fs.copyFileSync(path.join(root, 'НЕТЛИФАЙ.md'), path.join(out, 'README.md'));
console.log('Готово: ' + out);
