// Сеть для версии без сервера: прямые запросы и посредник на Netlify (netlify/edge-functions/relay.js)
// count — сколько байт прошло через Netlify: на бесплатном тарифе это число ограничено
export const relay = { on: false, count: () => {} };
export async function findRelay() { try { const r = await fetch("/relay/ping", { signal: AbortSignal.timeout(6000) }), j = await r.json(); relay.on = j.relay === 1; } catch { relay.on = false; } return relay.on; }
const via = (u) => "/relay?u=" + encodeURIComponent(u);
// Эти площадки браузеру сами не отвечают
const CLOSED = /(^|\.)(tiktokapis\.com|instagram\.com|facebook\.com)$|^oauth2\.googleapis\.com$/;
export function social(url, init) { if (!CLOSED.test(new URL(url).hostname)) return fetch(url, init); if (!relay.on) { if (/googleapis/.test(url)) return fetch(url, init); throw new Error("Нет посредника"); } relay.count(init?.body?.size || 0); return fetch(via(url), init); }

// Часы в отдельном потоке: в фоновой вкладке обычный таймер просыпается раз в минуту
let clock = null, n = 0; const due = new Map();
export function sleep(ms, signal) {
  clock ||= Object.assign(new Worker(URL.createObjectURL(new Blob(["onmessage=(e)=>setTimeout(()=>postMessage(e.data[0]),e.data[1])"], { type: "text/javascript" }))), { onmessage: ({ data }) => { due.get(data)?.(); due.delete(data); } });
  return new Promise((ok, no) => { if (signal?.aborted) return no(signal.reason); const id = ++n; due.set(id, ok); clock.postMessage([id, ms]); signal?.addEventListener("abort", () => { if (due.delete(id)) no(signal.reason); }, { once: true }); });
}
// Скачать с повторами. open: адрес открыт для всех сайтов, посредник не нужен
export async function grab(url, { as = "blob", signal, open = false, tries = 4, range } = {}) {
  if (!open && !relay.on) throw new Error("Для этого нужен посредник: выложи сайт на Netlify через GitHub");
  for (let i = 1; ; i++) {
    let status = 0; try { const r = await fetch(open ? url : via(url), { headers: range ? { range: `bytes=${range[0]}-${range[1]}` } : {}, signal: AbortSignal.any([AbortSignal.timeout(60000), ...(signal ? [signal] : [])]) }); status = r.status; if (r.ok) { const d = await r[as](); if (!open) relay.count(d.size || d.length || 0); return d; } } catch (e) { signal?.throwIfAborted(); }
    if (i >= tries || [400, 401, 403, 404, 410].includes(status)) throw Object.assign(new Error(status ? `Площадка ответила ошибкой ${status}` : "Связь прервалась"), { status }); await sleep(700 * 2 ** i, signal);
  }
}
// Несколько загрузок одновременно с сохранением порядка
export async function pool(list, job, width = 6) { const out = new Array(list.length); let i = 0; await Promise.all(Array.from({ length: Math.min(width, list.length) }, async () => { while (i < list.length) { const k = i++; out[k] = await job(list[k], k); } })); return out; }
