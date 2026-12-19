// Собирает каталог встроенной методички: public/metodichka/index.json
//
//   node tools/build-metodichka.js --yadisk <публичная ссылка Яндекс Диска> [--cache <папка>]
//     Файлы остаются на Яндекс Диске (сайт открывает их в просмотрщике Диска).
//     PDF, DOCX и PPTX временно скачиваются, чтобы извлечь текст для поиска.
//     Фотографии собираются в альбомы по папкам — одна карточка на папку.
//
//   node tools/build-metodichka.js --local <папка>
//     Файлы копируются на сайт в public/metodichka/files (для небольших подборок).
//     Подпапки первого уровня — разделы: <папка>/Первая помощь/УМК 2025.pdf → раздел «Первая помощь».
//
// Нужен curl; для PDF — pdftotext (poppler-utils); для сканов в режиме --local — tesseract (tesseract-ocr-rus).
'use strict';
const fs = require('fs');
const os = require('os');
const path = require('path');
const crypto = require('crypto');
const { spawnSync } = require('child_process');
const { extractText } = require('../lib/extract');

const args = process.argv.slice(2);
const opt = name => { const i = args.indexOf(name); return i >= 0 ? args[i + 1] : null; };
const OUT = path.join(__dirname, '..', 'public', 'metodichka');

const TEXT_EXT = new Set(['.pdf', '.docx', '.pptx', '.xlsx', '.odt', '.odp', '.txt', '.md']);
const IMAGE_EXT = new Set(['.jpg', '.jpeg', '.png', '.webp', '.heic']);
const SKIP = /(^|\/)(\.|~\$|thumbs\.db$|desktop\.ini$)/i;

const tidy = s => s.replace(/_+/g, ' ').replace(/\s+/g, ' ').trim();
const stripNum = s => tidy(s).replace(/^\d+\.\s*/, '');
const hash = s => crypto.createHash('sha1').update(s).digest('hex').slice(0, 10);

function curlJson(url) {
  const r = spawnSync('curl', ['-sSfL', '--retry', '3', url], { encoding: 'utf8', maxBuffer: 64 << 20 });
  if (r.status !== 0) throw new Error('curl: ' + (r.stderr || r.status));
  return JSON.parse(r.stdout);
}
function curlFile(url, dest) {
  fs.mkdirSync(path.dirname(dest), { recursive: true });
  const r = spawnSync('curl', ['-sSfL', '--retry', '3', '-o', dest + '.part', url], { stdio: ['ignore', 'ignore', 'inherit'] });
  if (r.status !== 0) throw new Error('не скачан: ' + dest);
  fs.renameSync(dest + '.part', dest);
}
// Текст для поиска: в многоязычных инструкциях оставляем русские фрагменты, длину ограничиваем
const MAX_TEXT = 200000;
function compactText(text) {
  if (!text) return '';
  const cyr = (text.match(/[а-яё]/gi) || []).length, lat = (text.match(/[a-z]/gi) || []).length;
  if (cyr > 500 && lat > cyr * 0.3) {
    const parts = text.match(/[\s\S]{1,300}(?=\s|$)/g) || [];
    text = parts.filter(p => { const c = (p.match(/[а-яё]/gi) || []).length; return c > 0.4 * (p.match(/\p{L}/gu) || [1]).length; }).join(' ');
  }
  return text.replace(/\s+/g, ' ').trim().slice(0, MAX_TEXT);
}
// Сканы и картинки: распознаём текст, если установлен tesseract с русским языком (не больше 30 страниц)
function ocrText(file, ext) {
  if (spawnSync('tesseract', ['--version']).status !== 0) return '';
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'ocr-'));
  try {
    let images = [file];
    if (ext === '.pdf') {
      if (spawnSync('pdftoppm', ['-r', '200', '-l', '30', '-png', file, path.join(tmp, 'p')], { timeout: 300000 }).status !== 0) return '';
      images = fs.readdirSync(tmp).filter(f => f.endsWith('.png')).sort().map(f => path.join(tmp, f));
    }
    return images.map(img => {
      const r = spawnSync('tesseract', [img, '-', '-l', 'rus+eng'], { encoding: 'utf8', timeout: 180000, maxBuffer: 16 << 20 });
      return r.status === 0 ? r.stdout : '';
    }).join(' ');
  } finally { fs.rmSync(tmp, { recursive: true, force: true }); }
}
function pdfPages(file) {
  const r = spawnSync('pdfinfo', [file], { encoding: 'utf8', timeout: 20000 });
  const m = r.status === 0 && /Pages:\s+(\d+)/.exec(r.stdout);
  return m ? Number(m[1]) : 0;
}

// Раздел — тема: «1. Презентации/…» → «Презентации»; «2. Материал для презентаций/Альпинизм/…» → «Альпинизм»
// с подписью «Материал для презентаций»; файлы прямо в папке верхнего уровня → «Прочее»
const RENAME = { 'пожарка': 'Пожарная безопасность', 'асп, чс': 'АСР, ЧС' };
function placeOf(rel) {
  const dirs = rel.split('/').slice(0, -1).map(stripNum);
  if (!dirs.length) return { folder: 'Прочее', sub: '' };
  if (/^презентации$/i.test(dirs[0])) return { folder: 'Презентации', sub: dirs.slice(1).join(' / ') };
  if (dirs.length === 1) return { folder: 'Прочее', sub: dirs[0] };
  const topic = RENAME[dirs[1].toLowerCase()] || dirs[1];
  return { folder: topic, sub: dirs.length > 2 ? dirs.slice(2).join(' / ') : dirs[0] };
}

function writeIndex(items, source) {
  fs.mkdirSync(OUT, { recursive: true });
  const order = f => f === 'Прочее' ? 99 : ['Презентации', 'Первая помощь', 'Альпинизм'].indexOf(f) + 1 || 9;
  items.sort((a, b) => order(a.folder) - order(b.folder) || a.folder.localeCompare(b.folder, 'ru') ||
    (a.kind === 'album') - (b.kind === 'album') || a.title.localeCompare(b.title, 'ru', { numeric: true }));
  fs.writeFileSync(path.join(OUT, 'index.json'), JSON.stringify({ builtAt: new Date().toISOString(), source, items }));
  const withText = items.filter(i => i.text).length;
  console.log(`\nГотово: ${items.length} карточек, с текстом для поиска: ${withText}. Файл: public/metodichka/index.json`);
}

// ---------- Яндекс Диск ----------
function fromYadisk(publicUrl, cacheDir) {
  const API = 'https://cloud-api.yandex.net/v1/disk/public/resources';
  const q = o => new URLSearchParams({ public_key: publicUrl, ...o }).toString();
  const files = [];
  (function ls(p) {
    for (let off = 0; ; ) {
      const d = curlJson(`${API}?${q({ path: p, limit: 200, offset: off })}`);
      const list = d._embedded.items;
      for (const it of list) it.type === 'dir' ? ls(it.path) : files.push({ path: it.path, size: it.size });
      off += list.length;
      if (off >= d._embedded.total || !list.length) break;
    }
  })('/');
  console.log(`Файлов на Диске: ${files.length}`);

  const base = publicUrl.replace(/\/+$/, '');
  const viewUrl = p => base + p.split('/').map(encodeURIComponent).join('/');
  const items = [];
  const albums = new Map();
  const seen = new Map(); // одинаковые файлы (имя+размер) показываем один раз

  for (const f of files) {
    const rel = f.path.replace(/^\/+/, '');
    if (SKIP.test(rel)) continue;
    const ext = path.extname(rel).toLowerCase();
    const { folder, sub } = placeOf(rel);
    if (IMAGE_EXT.has(ext)) {
      const dir = f.path.slice(0, f.path.lastIndexOf('/')) || '/';
      const a = albums.get(dir) || { folder, sub, dir, count: 0, size: 0 };
      a.count++; a.size += f.size; albums.set(dir, a);
      continue;
    }
    const name = path.basename(rel, path.extname(rel));
    const key = stripNum(name).replace(/^ИК\s+/i, '').toLowerCase() + '|' + f.size;
    if (seen.has(key)) continue;
    const item = { id: 'y-' + hash(rel), title: tidy(name), folder, sub, ext: ext.slice(1), size: f.size, pages: 0, href: viewUrl(f.path), text: '' };
    seen.set(key, item);
    if (TEXT_EXT.has(ext)) {
      const local = path.join(cacheDir, rel);
      try {
        if (!fs.existsSync(local) || fs.statSync(local).size !== f.size) {
          process.stdout.write(`скачиваю ${rel} (${(f.size / 1048576).toFixed(1)} МБ)… `);
          const link = curlJson(`${API}/download?${q({ path: f.path })}`).href;
          curlFile(link, local);
        } else process.stdout.write(`из кэша ${rel}… `);
        item.text = compactText(extractText(local));
        if (ext === '.pdf') item.pages = pdfPages(local);
        console.log(item.text ? `${item.text.length} симв.` : 'текста нет (скан?)');
      } catch (e) { console.log('ошибка: ' + e.message); }
    }
    items.push(item);
  }
  for (const a of albums.values()) {
    items.push({ id: 'y-' + hash(a.dir), kind: 'album', title: `Фотографии: ${a.folder}`, folder: a.folder, sub: a.sub,
      ext: 'album', count: a.count, size: a.size, pages: 0, href: viewUrl(a.dir), text: '' });
  }
  writeIndex(items, base);
}

// ---------- локальная папка ----------
function fromLocal(src) {
  const filesDir = path.join(OUT, 'files');
  fs.rmSync(OUT, { recursive: true, force: true });
  fs.mkdirSync(filesDir, { recursive: true });
  const walk = dir => fs.readdirSync(dir, { withFileTypes: true }).flatMap(e => {
    const p = path.join(dir, e.name);
    return SKIP.test(e.name) ? [] : e.isDirectory() ? walk(p) : [p];
  });
  const items = [];
  for (const file of walk(src).sort()) {
    const rel = path.relative(src, file).split(path.sep).join('/');
    const ext = path.extname(rel).toLowerCase();
    const id = hash(rel);
    const safe = tidy(path.basename(rel, ext)).replace(/[\\/:*?"<>|#%&{}$!'@+`=]+/g, '').slice(0, 80) || id;
    fs.mkdirSync(path.join(filesDir, id), { recursive: true });
    fs.copyFileSync(file, path.join(filesDir, id, safe + ext));
    // раздел — первая папка, подпапки — подпись; файлы без папки — в раздел «Материалы»
    const dirs = rel.split('/').slice(0, -1).map(stripNum);
    const folder = dirs[0] || 'Материалы', sub = dirs.slice(1).join(' / ');
    let text = TEXT_EXT.has(ext) ? compactText(extractText(file)) : '';
    if (!text && (ext === '.pdf' || IMAGE_EXT.has(ext))) text = compactText(ocrText(file, ext));
    items.push({ id: 'b-' + id, title: tidy(path.basename(rel, ext)), folder, sub, ext: ext.slice(1),
      size: fs.statSync(file).size, pages: ext === '.pdf' ? pdfPages(file) : 0,
      href: `/metodichka/files/${id}/${encodeURIComponent(safe + ext)}`, text });
    console.log(rel, text ? `${text.length} симв.` : '');
  }
  writeIndex(items, 'local');
}

if (opt('--yadisk')) fromYadisk(opt('--yadisk'), opt('--cache') || path.join(os.tmpdir(), 'metodichka-cache'));
else if (opt('--local')) fromLocal(opt('--local'));
else { console.error('Использование: --yadisk <ссылка> [--cache <папка>]  или  --local <папка>'); process.exit(1); }
