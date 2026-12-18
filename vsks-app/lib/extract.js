// Извлечение текста из файлов для поиска по методичке. Без внешних библиотек:
// .docx / .pptx / .xlsx / .odt разбираются как ZIP с XML, .pdf — через pdftotext (если установлен), .txt/.md — как есть.
'use strict';
const zlib = require('zlib');
const { spawnSync } = require('child_process');
const fs = require('fs');
const os = require('os');
const path = require('path');

const MAX_TEXT = 300000; // символов на файл — достаточно для поиска

function readZipEntries(buf) {
  // ищем запись «конец центрального каталога»
  let eocd = -1;
  for (let i = buf.length - 22; i >= Math.max(0, buf.length - 65557); i--) {
    if (buf.readUInt32LE(i) === 0x06054b50) { eocd = i; break; }
  }
  if (eocd < 0) return new Map();
  const count = buf.readUInt16LE(eocd + 10);
  let p = buf.readUInt32LE(eocd + 16);
  const entries = new Map();
  for (let n = 0; n < count && p + 46 <= buf.length; n++) {
    if (buf.readUInt32LE(p) !== 0x02014b50) break;
    const method = buf.readUInt16LE(p + 10), compSize = buf.readUInt32LE(p + 20);
    const nameLen = buf.readUInt16LE(p + 28), extraLen = buf.readUInt16LE(p + 30), commentLen = buf.readUInt16LE(p + 32);
    const local = buf.readUInt32LE(p + 42);
    const name = buf.toString('utf8', p + 46, p + 46 + nameLen);
    entries.set(name, { method, compSize, local });
    p += 46 + nameLen + extraLen + commentLen;
  }
  return { entries, read(name) {
    const e = entries.get(name); if (!e) return null;
    const lp = e.local; if (buf.readUInt32LE(lp) !== 0x04034b50) return null;
    const start = lp + 30 + buf.readUInt16LE(lp + 26) + buf.readUInt16LE(lp + 28);
    const data = buf.subarray(start, start + e.compSize);
    try { return e.method === 8 ? zlib.inflateRawSync(data) : e.method === 0 ? data : null; } catch { return null; }
  } };
}

function xmlToText(xml) {
  return xml
    .replace(/<\/(w:p|a:p|text:p|text:h)>/g, '\n').replace(/<(w:tab|w:br|a:br|text:tab|text:line-break)[^>]*\/>/g, ' ')
    .replace(/<\/(si|c)>/g, '\n')
    .replace(/<[^>]+>/g, '')
    .replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&apos;/g, "'")
    .replace(/&#(\d+);/g, (_, d) => String.fromCodePoint(+d)).replace(/&amp;/g, '&');
}

function fromOffice(buf, ext) {
  const zip = readZipEntries(buf); if (!zip.entries) return '';
  const names = [...zip.entries.keys()];
  let parts = [];
  if (ext === '.docx') parts = ['word/document.xml', ...names.filter(n => /^word\/(header|footer|footnotes)\d*\.xml$/.test(n))];
  else if (ext === '.pptx') parts = names.filter(n => /^ppt\/slides\/slide\d+\.xml$/.test(n))
    .sort((a, b) => parseInt(a.match(/\d+/)) - parseInt(b.match(/\d+/)));
  else if (ext === '.xlsx') parts = ['xl/sharedStrings.xml'];
  else if (['.odt', '.odp', '.ods'].includes(ext)) parts = ['content.xml'];
  return parts.map(n => { const d = zip.read(n); return d ? xmlToText(d.toString('utf8')) : ''; }).join('\n');
}

function fromPdf(file) {
  const r = spawnSync('pdftotext', ['-q', '-enc', 'UTF-8', file, '-'], { encoding: 'utf8', timeout: 60000, maxBuffer: 64 * 1024 * 1024 });
  return r.status === 0 ? r.stdout : '';
}

// file — путь к файлу на диске
function extractText(file) {
  const ext = path.extname(file).toLowerCase();
  let text = '';
  try {
    if (ext === '.pdf') text = fromPdf(file);
    else if (['.docx', '.pptx', '.xlsx', '.odt', '.odp', '.ods'].includes(ext)) text = fromOffice(fs.readFileSync(file), ext);
    else if (['.txt', '.md', '.csv'].includes(ext)) text = fs.readFileSync(file, 'utf8');
  } catch { text = ''; }
  return text.replace(/\u0000/g, '').replace(/[ \t\u00a0]+/g, ' ').replace(/\s*\n\s*/g, '\n').trim().slice(0, MAX_TEXT);
}

// для загрузок из браузера: буфер → временный файл → текст
function extractFromBuffer(buf, ext) {
  const tmp = path.join(os.tmpdir(), 'vsks-' + process.pid + '-' + Date.now() + ext);
  try { fs.writeFileSync(tmp, buf); return extractText(tmp); } finally { fs.rmSync(tmp, { force: true }); }
}

module.exports = { extractText, extractFromBuffer };
