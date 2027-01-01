// Запись по ссылке. Целиком её не качаем: сначала только звук, потом картинка вокруг найденных моментов.
// Четырёхчасовой эфир так весит около полугигабайта вместо пяти
import { parseMedia } from "../../../shared/hls.js";
import { grab, pool, sleep } from "./net.js";
import { PAD, cutRaw, loudness, open, pcm, picture } from "./video.js";

const list = async (u, signal) => parseMedia(await grab(u, { as: "text", signal }), u);
const inits = new Map(), initOf = (u, signal) => { if (!inits.has(u)) { const p = grab(u, { signal }); inits.set(u, p); p.catch(() => inits.delete(u)); if (inits.size > 40) inits.delete(inits.keys().next().value); } return inits.get(u); };
export const lengthOf = async (urls, signal) => { const l = await list(urls.audio, signal); return { duration: l.duration, ended: l.ended }; };

// range — часть записи в секундах. Время внутри результата считается от её начала
export async function openTape(urls, { range = [0, Infinity], signal, onProgress = () => {} } = {}) {
  const [al, vl] = await Promise.all([list(urls.audio, signal), list(urls.video, signal)]), segs = al.segs.filter((s) => s.from + s.dur > range[0] && s.from < range[1]); if (!segs.length) throw new Error("Запись пустая"); const zero = segs[0].from, end = segs.at(-1).from + segs.at(-1).dur;
  // Звук собираем блоками по пять минут: обрыв эфира внутри записи не собьёт время остальных
  const groups = []; for (const s of segs) { const g = groups.at(-1); if (!g || g.length >= 30 || s.jump || s.init !== g[0].init) groups.push([s]); else g.push(s); }
  let done = 0, lost = 0; const got = new Map(); await pool(segs, async (s) => { try { got.set(s, await grab(s.url, { range: s.range, signal })); } catch (e) { signal?.throwIfAborted(); lost++; if (lost > 5 && lost > segs.length / 10) throw e; } onProgress(++done / segs.length); });
  const parts = []; for (const g of groups) { const have = g.filter((s) => got.has(s)); if (!have.length) continue; const blob = new Blob([...(g[0].init ? [await initOf(g[0].init, signal)] : []), ...have.map((s) => got.get(s))]), src = await open(blob, true).catch(() => null); if (src?.a) parts.push({ src, from: have[0].from - zero, to: g.at(-1).from + g.at(-1).dur - zero }); } got.clear();
  if (!parts.length) throw new Error("Звук записи не читается"); const duration = end - zero;
  // Картинка нужного отрезка: куски подряд плюс точное место их начала на общей шкале
  async function piece(a, b, say) {
    const mid = (a + b) / 2 + zero, at = vl.segs.find((s) => s.from + s.dur > mid) || vl.segs.at(-1), need = vl.segs.filter((s) => s.init === at.init && s.from + s.dur > a + zero && s.from < b + zero); let k = 0; const data = await pool(need, async (s) => { const d = await grab(s.url, { range: s.range, signal }); say?.(++k / need.length); return d; }, 4);
    const src = await open(new Blob([...(at.init ? [await initOf(at.init, signal)] : []), ...data])), rough = need[0].from - zero, p = parts.find((x) => rough >= x.from - 1 && rough < x.to), exact = p ? p.from + src.t0 - p.src.t0 : rough; return { src, from: Math.abs(exact - rough) < 2 ? exact : rough };
  }
  return {
    duration, sound: true, loudness: (say) => loudness(parts.map((p) => ({ src: p.src, from: p.from })), duration, say, signal),
    async wave(a, b) { const out = new Float32Array(Math.round((b - a) * 16000)); for (const p of parts) { const f = Math.max(a, p.from), t = Math.min(b, p.to); if (t - f < 0.05) continue; const [w] = await pcm(p.src, f - p.from, t - p.from, 16000, 1), at = Math.round((f - a) * 16000); out.set(w.subarray(0, Math.max(0, out.length - at)), at); } return out; },
    async cut(m, say) { const p = await piece(Math.max(0, m.start - PAD), Math.min(duration, m.end + PAD), say); try { const r = await cutRaw(p.src, { start: m.start - p.from, end: m.end - p.from }); return { raw: r.raw, from: r.from + p.from }; } finally { p.src.close(); } },
    async frame(t) { const p = await piece(t, t + 0.5); try { return await picture(p.src, 0.5); } finally { p.src.close(); } },
    close() { parts.forEach((p) => p.src.close()); },
  };
}
// Пишем эфир, пока он идёт, и отдаём готовые части. Рекламные вставки пропускаем
export async function recordLive(url, { minutes, onPart, signal }) {
  let last = -1, parts = [], len = 0, init = null, fails = 0, out = 0; const flush = () => { if (len > 20) { out++; onPart(new Blob([...(init ? [init.blob] : []), ...parts])); } parts = []; len = 0; };
  for (;;) {
    let l; try { l = await list(url, signal); fails = 0; } catch (e) { if (signal.aborted) break; if (++fails > 4 || e.status === 404) break; await sleep(3000, signal).catch(() => {}); continue; }
    for (const s of l.segs) { if (s.n <= last || signal.aborted) continue; last = s.n; if (s.ad) continue; if (s.init && s.init !== init?.url) { flush(); const b = await grab(s.init, { signal }).catch(() => null); init = b && { url: s.init, blob: b }; if (!b) continue; } else if (s.jump && !s.init) flush(); const d = await grab(s.url, { range: s.range, signal, tries: 3 }).catch(() => null); if (d) { parts.push(d); len += s.dur; } if (len >= minutes * 60) flush(); }
    if (l.ended || signal.aborted) break; await sleep(2500, signal).catch(() => {});
  }
  flush(); return out;
}
