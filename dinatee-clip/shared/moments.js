// Поиск моментов: громкость → расшифровка → твои ИИ → оценка → заголовки.
// Этот файл работает и на сервере, и прямо в браузере
import { accept, describe, factsOf, headline } from "./post.js";
import { lengthRange, threshold } from "./preset.js";

export const STEP = 0.5; // шаг измерения громкости, секунды
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const median = (a) => { const s = [...a].sort((x, y) => x - y); return s[s.length >> 1] ?? 0; };

// Насколько каждый отрезок громче своего окружения (±45 с)
export function energy(db) { const r = Math.round(45 / STEP), out = []; let m = 0; for (let i = 0; i < db.length; i++) { if (i % 10 === 0) m = median(db.slice(Math.max(0, i - r), i + r)); out.push(Math.max(0, db[i] - Math.max(m, -60))); } return out.map((_, i) => (out[Math.max(0, i - 1)] + 2 * out[i] + out[Math.min(out.length - 1, i + 1)]) / 4); }
export function peaks(e, n, gap = 40) { const idx = e.map((v, i) => [v, i]).sort((a, b) => b[0] - a[0]), res = []; for (const [v, i] of idx) { if (res.length >= n || v <= 0) break; if (res.every((p) => Math.abs(p.t - i * STEP) >= gap)) res.push({ t: i * STEP, v }); } return res; }

// Подгоняем момент под разрешённую длину и границы фраз
export function fit({ start, end }, ranges, dur, words = []) {
  let len = end - start; const d = ([a, b]) => (len < a ? a - len : len > b ? len - b : 0), [lo, hi] = [...ranges].sort((a, b) => d(a) - d(b))[0];
  if (len < lo) { const add = lo - len; start -= add * 0.35; end += add * 0.65; } if (len > hi) end = start + hi;
  if (start < 0) { end -= start; start = 0; } if (end > dur) { start = Math.max(0, start - (end - dur)); end = dur; }
  // Начинаем за миг до слова и не обрываем фразу
  const near = (t, edge, w) => words.filter((x) => Math.abs(x[edge] - t) < w).sort((a, b) => Math.abs(a[edge] - t) - Math.abs(b[edge] - t))[0];
  const s = near(start, "s", 1.5), tail = words.filter((x) => Math.abs(x.e - end) < 2.5 && /[.!?…]$/.test(x.t)).sort((a, b) => Math.abs(a.e - end) - Math.abs(b.e - end))[0] || near(end, "e", 1);
  const a = s ? Math.max(0, s.s - 0.15) : start, b = tail ? Math.min(dur, tail.e + 0.3) : end; if (b - a >= lo * 0.95 && b - a <= hi * 1.02) { start = a; end = b; }
  return { start: +start.toFixed(2), end: +end.toFixed(2) };
}
const overlap = (a, b) => Math.max(0, Math.min(a.end, b.end) - Math.max(a.start, b.start)) / Math.min(a.end - a.start, b.end - b.start);
// Ответы нескольких охотников: близкие моменты сливаются, совпадение мнений поднимает балл
export function consensus(lists) {
  const out = [];
  for (const { by, moments } of lists) for (const m of moments) {
    const same = out.find((o) => overlap(o, m) > 0.5); if (!same) { out.push({ ...m, votes: [{ by, score: m.score }] }); continue; }
    if (same.votes.some((v) => v.by === by)) continue; if (m.score > same.score) Object.assign(same, { start: m.start, end: m.end, peak: m.peak, reason: m.reason, score: m.score }); same.votes.push({ by, score: m.score });
  }
  for (const o of out) o.score = clamp(Math.round(o.votes.reduce((a, v) => a + v.score, 0) / o.votes.length + 4 * (o.votes.length - 1)), 0, 100);
  return out;
}
const lines = (words) => { const out = []; let cur = null; for (const w of words) { if (!cur || w.s - cur.e > 1.2 || cur.n > 16 || /[.!?…]$/.test(cur.t)) { cur = { s: w.s, e: w.e, t: w.t, n: 1 }; out.push(cur); } else { cur.t += " " + w.t; cur.e = w.e; cur.n++; } } return out.map((l) => `[${l.s.toFixed(1)}] ${l.t}`).join("\n"); };

// Надпись без ИИ: короткая законченная фраза поближе к кульминации, восклицания и вопросы в приоритете
export function phrase(m) {
  const all = []; let cur = []; for (const w of m.words.filter((w) => w.s >= m.start && w.e <= m.end)) { cur.push(w); if (/[.!?…]$/.test(w.t)) { all.push(cur); cur = []; } } if (cur.length) all.push(cur);
  // Со строчной буквы начинается хвост фразы, которую клип обрезал
  const len = Math.max(1, m.end - m.start), rate = (l) => (/[!?]$/.test(l.at(-1).t) ? 0.35 : 0) - (/^\p{Ll}/u.test(l[0].t) ? 0.5 : 0) - Math.abs((l[0].s + l.at(-1).e) / 2 - m.peak) / len - (new Set(l.map((w) => w.t.toLowerCase())).size < l.length * 0.7 ? 1 : 0), top = (list) => list.sort((a, b) => rate(b) - rate(a))[0];
  let best = top(all.filter((l) => l.length >= 3 && l.length <= 8 && l.map((w) => w.t).join("").length >= 10));
  // Коротких фраз нет: берём начало длинной, по возможности до запятой, и не обрываем на предлоге
  if (!best) { best = (top(all.filter((l) => l.length > 8).map((l) => l.slice(0, 7))) || (all[0] || [])).slice(0, 7); const comma = best.findLastIndex((w) => /,$/.test(w.t)); if (comma >= 2) best = best.slice(0, comma + 1); while (best.length > 3 && /^(и|а|но|в|во|на|с|со|к|у|о|об|по|за|из|от|до|для|что|как|не|ни|я|ну|или|же|бы|the|a|an|to|of|and|in|on|i)$/i.test(best.at(-1).t)) best = best.slice(0, -1); }
  return best.map((w) => w.t).join(" ").replace(/[.,…]+$/, "").replace(/^./u, (x) => x.toUpperCase());
}

// Всё, что зависит от места работы, приходит снаружи: на сервере это ffmpeg, в браузере WebCodecs.
// patience — до какой длины (в секундах) расшифровывать запись целиком, spots — сколько громких мест слушать на один будущий клип. loudness() — громкость по шагам STEP, hear(a, b, stage) — слова отрезка со своим отсчётом времени, ai — команда из shared/ai.js
export async function findMoments({ duration: dur, audio, loudness, hear: listenTo, ai: { team, all, first, ask }, patience = { local: 1200, cloud: 2400, spots: 2 } }, channel, { stage = () => {}, warn = () => {} } = {}) {
  const ranges = lengthRange(channel), limit = channel.limit || Infinity, want = Math.min(limit, Math.max(3, Math.round(dur / 180)));
  stage("Слушаю звук", 0.02);
  const e = audio ? energy(await loudness()) : [], loud = peaks(e, Math.max(8, want * 3)), top = Math.max(1, ...e);
  const at2 = (t) => (e[Math.round(t / STEP)] || 0) / top;

  /* Расшифровка. Длинные записи распознаём не целиком, а вокруг громких мест: так дешевле */
  let words = []; const heard = [], hear = team("stt");
  const listen = async (a, b, stageAt) => {
    heard.push([a, b]); const r = await listenTo(a, b, (t) => stage(t, stageAt)); if (!r.value) { warn(r.errors.join("; ")); return false; }
    words.push(...r.value.map((w) => ({ t: w.t, s: w.s + a, e: w.e + a }))); return true;
  };
  if (audio && hear.length) {
    // Встроенный слух работает на обычном процессоре, поэтому длинные записи он слушает экономнее
    const local = hear[0].provider === "local", whole = channel.fullText || dur <= (local ? patience.local : patience.cloud), few = local && !team("finder").length, half = Math.max(30, clamp(24, ...ranges[0]) * 0.7 + 6);
    let win = []; if (whole) for (let t = 0; t < dur; t += 900) win.push([t, Math.min(dur, t + 900)]);
    else { for (const p of loud.slice(0, local ? Math.min(12, Math.ceil(want * patience.spots)) : want * 2).sort((a, b) => a.t - b.t)) { const a = Math.max(0, p.t - (few ? half : 70)), b = Math.min(dur, p.t + (few ? half : 50)), l = win.at(-1); if (l && a <= l[1] && b - l[0] < 900) l[1] = b; else win.push([l ? Math.max(a, l[1]) : a, b]); } win = win.filter(([a, b]) => b - a > 5); }
    for (const [i, [a, b]] of win.entries()) { const p = 0.08 + (0.42 * i) / win.length; stage(`Расшифровываю речь, часть ${i + 1} из ${win.length}`, p); if (!(await listen(a, b, p))) break; }
  }

  /* Охотники */
  let found = []; const inRange = (m) => m.end > m.start && m.start >= 0 && m.start < dur;
  if (words.length && team("finder").length) {
    const lists = new Map();
    for (let a = 0; a < dur; a += 780) {
      const part = words.filter((w) => w.s >= a && w.s < a + 900); if (part.length < 15) continue; stage("Ищу моменты", 0.52 + 0.2 * (a / dur));
      const r = await all("finder", { transcript: lines(part), loud_moments: loud.filter((p) => p.t >= a && p.t < a + 900).slice(0, 12).map((p) => Math.round(p.t)), lengths: ranges, duration: Math.round(dur) }); r.errors.forEach(warn);
      for (const { ai, value } of r.answers) { const l = lists.get(ai.id) || { by: ai.name, moments: [] }; l.moments.push(...value.moments.filter(inRange).map((m) => ({ ...m, score: clamp(m.score, 0, 100) }))); lists.set(ai.id, l); }
    }
    found = consensus([...lists.values()]);
  }
  // Звука нет или он ровный: берём моменты равномерно по записи
  const spots = Math.max(1, Math.min(want, Math.floor(dur / 45))), even = Array.from({ length: spots }, (_, i) => ({ t: (dur * (i + 0.6)) / spots, v: 0 }));
  // Без охотников (или если все промолчали из-за ошибок) опираемся на громкость
  if (!found.length) {
    const rate = (a, b) => words.filter((w) => w.s >= a && w.s < b).length / Math.max(1, b - a), base = words.length / Math.max(1, dur);
    found = (loud.length ? loud : even).map((p) => { const [lo, hi] = ranges[0], len = Math.min(dur, clamp(24, lo, hi)), start = Math.max(0, p.t - len * 0.6), m = { start, end: Math.min(dur, start + len), peak: p.t }; return { ...m, score: Math.round(48 + 34 * (p.v / top) + clamp(18 * (rate(m.start, m.end) / (base || 1) - 0.6), 0, 18)), reason: "Громкий момент", votes: [] }; });
  }
  let list = []; for (const m of found.sort((a, b) => b.score - a.score)) { const f = { ...m, ...fit(m, ranges, dur, words) }; if (f.end - f.start < 5 || list.some((x) => overlap(x, f) > 0.35)) continue; f.peak = m.peak > f.start && m.peak < f.end ? m.peak : f.start + STEP * e.slice(Math.round(f.start / STEP), Math.round(f.end / STEP)).reduce((b, v, i, a) => (v > a[b] ? i : b), 0); list.push(f); }
  list = list.slice(0, Math.min(60, limit * 3)); list.forEach((m, i) => { m.n = i + 1; m.words = words.filter((w) => w.s >= m.start - 5 && w.e <= m.end + 5); m.text = m.words.filter((w) => w.s >= m.start && w.e <= m.end).map((w) => w.t).join(" "); });
  const brief = (l) => ({ clips: l.map((m) => ({ id: m.n, title: m.title, text: m.text.slice(0, 1500), seconds: Math.round(m.end - m.start) })) });
  const batches = (l, n = 12) => Array.from({ length: Math.ceil(l.length / n) }, (_, i) => l.slice(i * n, i * n + n));

  /* Судьи */
  const withText = list.filter((m) => m.text);
  if (withText.length && team("judge").length) for (const b of batches(withText)) { stage("Ставлю баллы", 0.76); const r = await all("judge", brief(b)); r.errors.forEach(warn); for (const m of b) { const s = r.answers.flatMap(({ ai, value }) => value.scores.filter((x) => x.id === m.n).slice(0, 1).map((x) => ({ by: ai.name, score: clamp(Math.round(x.score), 0, 100), why: x.why }))); if (s.length) { m.judges = s; m.score = Math.round(s.reduce((a, x) => a + x.score, 0) / s.length); } } }
  const min = threshold(channel); let good = list.filter((m) => m.score >= min).sort((a, b) => b.score - a.score).slice(0, limit);

  // Отобранным моментам, которые ещё не слушали, тоже нужны субтитры
  const total = words.length, blank = hear.length && audio ? good.filter((m) => !m.words.length && !heard.some(([a, b]) => m.start >= a && m.end <= b)) : [];
  for (const [i, m] of blank.entries()) { stage(`Пишу субтитры, клип ${i + 1} из ${blank.length}`, 0.8 + (0.05 * i) / blank.length); const a = Math.max(0, m.start - 5); words = []; if (!(await listen(a, Math.min(dur, m.end + 5), 0.8))) break; const f = fit(m, ranges, dur, words); if (!good.some((x) => x !== m && overlap(x, f) > 0.35)) Object.assign(m, f); if (m.peak <= m.start || m.peak >= m.end) m.peak = (m.start + m.end) / 2; m.words = words; m.text = words.filter((w) => w.s >= m.start && w.e <= m.end).map((w) => w.t).join(" "); }

  /* Заголовки и подписи */
  const talk = good.filter((m) => m.text);
  for (const b of batches(talk)) { stage("Придумываю заголовки", 0.86); const t = await first("titler", (ai) => ask(ai, "titler", brief(b))); t.errors?.forEach(warn); t.value?.titles.forEach((x) => { const m = b.find((m) => m.n === x.id); if (m && x.title.trim()) m.title = x.title.trim().slice(0, 90); }); }
  for (const m of good) m.title ||= channel.title || phrase(m);
  // Подпись и хэштеги есть у каждого клипа: пишет ИИ, а без него текст собирается сам
  const rec = channel.about || {}, facts = (m) => factsOf(m, channel, rec), { author, game, source } = facts({}), from = { channel: author, game, video: headline(source, author) };
  if (team("caption").length) for (const b of batches(talk)) { stage("Пишу описания", 0.9); const c = await first("caption", (ai) => ask(ai, "caption", { ...from, ...brief(b) })); c.errors?.forEach(warn); c.value?.captions.forEach((x) => { const m = b.find((m) => m.n === x.id); if (m) Object.assign(m, accept(x, facts(m))); }); }
  for (const m of good) if (!m.caption) Object.assign(m, describe(facts(m)));
  return { duration: dur, moments: good, found: list.length, words: total || words.length, level: at2(0) };
}
