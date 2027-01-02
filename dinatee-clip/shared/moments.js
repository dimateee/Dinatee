// Поиск моментов: громкость → расшифровка → законченные мысли или твои ИИ → оценка → заголовки.
// Этот файл работает и на сервере, и прямо в браузере
import { accept, describe, factsOf, headline } from "./post.js";
import { lengthRange, threshold } from "./preset.js";
import { grade, phrase, quiet, thoughts, tidy, trim, worthy } from "./thoughts.js";
export { phrase };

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

// Делим запись на части примерно по две минуты. Границы ставим в тихих местах, чтобы не резать слова
function parts(dur, db, size = 120) { const out = []; for (let a = 0; a < dur - 1; ) { let b = a + size; if (b > dur - 30) b = dur; else if (db.length) { let best = Infinity; for (let i = Math.round((b - 12) / STEP), to = Math.round((b + 12) / STEP), at = b; i < to; i++) { const v = (db[i] ?? 0) + (db[i + 1] ?? 0); if (v < best) { best = v; at = (i + 1) * STEP; } b = at; } } out.push([a, b]); a = b; } return out; }

// Всё, что зависит от места работы, приходит снаружи: на сервере это ffmpeg, в браузере WebCodecs.
// patience.local — сколько миллисекунд встроенный слух может работать над одной записью: быстрый компьютер успеет прослушать её целиком, медленный возьмёт самые живые части.
// patience.cloud — до какой длины (в секундах) платный слух получает запись целиком. loudness() — громкость по шагам STEP, hear(a, b, stage) — слова отрезка со своим отсчётом времени, ai — команда из shared/ai.js
export async function findMoments({ duration: dur, audio, loudness, hear: listenTo, ai: { team, all, first, ask }, patience = {} }, channel, { stage = () => {}, warn = () => {} } = {}) {
  const wait = { local: 15 * 60e3, cloud: 2400, ...patience }, ranges = lengthRange(channel), free = !(channel.lengths || []).length, limit = channel.limit || Infinity, want = Math.min(limit, Math.max(3, Math.round(dur / 180)));
  stage("Слушаю звук", 0.02);
  const db = audio ? await loudness() : [], e = audio ? energy(db) : [], loud = peaks(e, Math.max(8, want * 3)), top = Math.max(1, ...e);
  // Насколько отрезок живее остальной записи: место его громких секунд среди всех
  const order = [...e].sort((a, b) => a - b), place = (v) => { let a = 0, b = order.length; while (a < b) { const m = (a + b) >> 1; order[m] < v ? (a = m + 1) : (b = m); } return order.length ? a / order.length : 0.5; };
  const alive = (a, b) => { const x = e.slice(Math.floor(a / STEP), Math.ceil(b / STEP)).sort((p, q) => q - p), n = Math.max(1, Math.round(x.length * 0.3)); return x.length ? 0.6 * place(x.slice(0, n).reduce((s, v) => s + v, 0) / n) + 0.4 * (x[0] / top) : 0.5; };

  /* Расшифровка */
  let words = [], deaf = false; const heard = [], hear = team("stt");
  const listen = async (a, b, stageAt, head) => {
    heard.push([a, b]); const r = await listenTo(a, b, (t) => stage(head && !/^(Скачиваю|Включаю)/.test(t) ? head : t, stageAt)); if (!r.value) { warn(r.errors.join("; ")); deaf = true; return null; }
    const got = tidy(r.value.map((w) => ({ ...w, s: w.s + a, e: w.e + a }))); words.push(...got); return got;
  };
  if (audio && hear.length) {
    const local = hear[0].provider === "local", list = parts(dur, db), alivest = [...list].sort((x, y) => alive(...y) - alive(...x)), clock = (t) => `${Math.floor(t / 60)}:${String(Math.round(t % 60)).padStart(2, "0")}`;
    const go = async (todo) => { for (const [i, [a, b]] of todo.entries()) { const p = 0.08 + 0.42 * (i / todo.length), head = list.length > 1 && `Слушаю речь: ${clock(a)} из ${clock(dur)}`; stage(head || "Слушаю речь", p); if (!(await listen(a, b, p, head))) return; } };
    if (channel.fullText || list.length < 3 || (!local && dur <= wait.cloud)) await go(list);
    else if (!local) await go(alivest.slice(0, Math.max(4, want * 2)).sort((x, y) => x[0] - y[0]));
    else { // Первую часть слушаем ради замера: сколько ещё успеем за отведённое время. Загрузку модели в замер не берём
      await go(alivest.slice(0, 1)); if (!deaf) { const t = Date.now(); await go(alivest.slice(1, 2)); const one = Math.max(1, Date.now() - t), n = Math.max(3, Math.floor(wait.local / one)); if (!deaf) await go(alivest.slice(2, n).sort((x, y) => x[0] - y[0])); if (n < list.length && !deaf) warn(`Запись длинная, поэтому прослушано ${Math.round((n / list.length) * 100)} % самых живых мест`); } }
    words.sort((a, b) => a.s - b.s);
  }
  // Между прослушанными частями есть пропуски: клип не должен через них перешагивать
  const gaps = heard.map((x) => x).sort((a, b) => a[0] - b[0]).flatMap(([, b], i, l) => (l[i + 1] && l[i + 1][0] - b > 0.1 ? [b] : [])), ideas = thoughts(words, { ranges, dur, loud: alive, spread: free, blocks: (a, b) => gaps.some((g) => g >= a - 0.5 && g <= b + 0.5) });

  /* Охотники */
  let found = []; const inRange = (m) => m.end > m.start && m.start >= 0 && m.start < dur;
  if (words.length && team("finder").length) {
    const lists = new Map();
    for (let a = 0; a < dur; a += 780) {
      const part = words.filter((w) => w.s >= a && w.s < a + 900); if (part.length < 15) continue; stage("Ищу моменты", 0.52 + 0.2 * (a / dur));
      const r = await all("finder", { transcript: lines(part), loud_moments: loud.filter((p) => p.t >= a && p.t < a + 900).slice(0, 12).map((p) => Math.round(p.t)), lengths: ranges, duration: Math.round(dur) }); r.errors.forEach(warn);
      for (const { ai, value } of r.answers) { const l = lists.get(ai.id) || { by: ai.name, moments: [] }; l.moments.push(...value.moments.filter(inRange).map((m) => ({ ...m, score: clamp(m.score, 0, 100) }))); lists.set(ai.id, l); }
    }
    // ИИ называет время примерно, а клип начинаем и кончаем ровно на границах фраз
    found = consensus([...lists.values()]).map((m) => { let best = null, mark = 0; for (const x of ideas) { const o = Math.min(x.end, m.end) - Math.max(x.start, m.start); if (o <= 0) continue; const v = o / (Math.max(x.end, m.end) - Math.min(x.start, m.start)) + 0.25 * x.raw; if (v > mark && o > 0.6 * (m.end - m.start)) { mark = v; best = x; } } return best ? { ...m, start: best.start, end: best.end, neat: true } : m; });
  }
  // Короткое видео или клип зрителей сами по себе один момент: берём его целиком, только без обрывков фраз по краям
  const short = dur <= 75 && free, talky = words.length / Math.max(1, heard.reduce((a, [x, y]) => a + y - x, 0) || dur) > 0.4;
  if (!found.length && (channel.keep || short)) {
    const near = ideas.length ? ideas : thoughts(words, { ranges: [[Math.min(8, dur * 0.5), 75]], dur, loud: alive, spread: true }), best = near.map((x) => [(1.15 * (x.end - x.start)) / dur + x.raw, x]).sort((a, b) => b[0] - a[0])[0]?.[1], whole = { ...trim(words, dur), raw: 0.6, why: ["короткое видео целиком"] }, m = best && best.end - best.start > 0.6 * Math.min(dur, 70) && best.raw > 0.55 ? best : whole;
    found = [{ ...m, neat: true, score: Math.max(66, grade(m.raw)), reason: m.why.join(", "), votes: [] }];
  }
  if (!found.length && talky) { const most = Math.max(3, Math.ceil(dur / 150)), pick = []; for (const m of ideas) { if (pick.length >= most) break; if (pick.every((x) => overlap(x, m) < 0.15)) pick.push(m); } found = pick.map((m) => ({ ...m, neat: true, score: grade(m.raw), reason: m.why.join(", "), votes: [] })); }
  // Речи почти нет, например в игре без голоса: опираемся на громкость. Звука нет или он ровный: берём моменты равномерно
  const spots = Math.max(1, Math.min(want, Math.floor(dur / 45))), even = Array.from({ length: spots }, (_, i) => ({ t: (dur * (i + 0.6)) / spots, v: 0 }));
  if (!found.length) {
    const rate = (a, b) => words.filter((w) => w.s >= a && w.s < b).length / Math.max(1, b - a), base = words.length / Math.max(1, dur);
    found = (loud.length ? loud : even).map((p) => { const [lo, hi] = ranges[0], len = Math.min(dur, clamp(24, lo, hi)), start = Math.max(0, p.t - len * 0.6), m = { start, end: Math.min(dur, start + len), peak: p.t }; return { ...m, score: Math.round(48 + 34 * (p.v / top) + clamp(18 * (rate(m.start, m.end) / (base || 1) - 0.6), 0, 18)), reason: "громкий момент", votes: [] }; });
  }
  let list = []; for (const m of found.sort((a, b) => b.score - a.score)) { const f = m.neat ? { ...m } : { ...m, ...fit(m, ranges, dur, words) }; if (f.end - f.start < 5 || list.some((x) => overlap(x, f) > 0.35)) continue; f.peak = m.peak > f.start && m.peak < f.end ? m.peak : f.start + STEP * e.slice(Math.round(f.start / STEP), Math.round(f.end / STEP)).reduce((b, v, i, a) => (v > a[b] ? i : b), 0); list.push(f); }
  list = list.slice(0, Math.min(60, limit * 3)); list.forEach((m, i) => { m.n = i + 1; m.words = words.filter((w) => w.s >= m.start - 5 && w.e <= m.end + 5); m.text = m.words.filter((w) => w.s >= m.start && w.e <= m.end).map((w) => w.t).join(" "); });
  const brief = (l) => ({ clips: l.map((m) => ({ id: m.n, title: m.title, text: m.text.slice(0, 1500), seconds: Math.round(m.end - m.start) })) });
  const batches = (l, n = 12) => Array.from({ length: Math.ceil(l.length / n) }, (_, i) => l.slice(i * n, i * n + n));

  /* Судьи */
  const withText = list.filter((m) => m.text);
  if (withText.length && team("judge").length) for (const b of batches(withText)) { stage("Ставлю баллы", 0.76); const r = await all("judge", brief(b)); r.errors.forEach(warn); for (const m of b) { const s = r.answers.flatMap(({ ai, value }) => value.scores.filter((x) => x.id === m.n).slice(0, 1).map((x) => ({ by: ai.name, score: clamp(Math.round(x.score), 0, 100), why: x.why }))); if (s.length) { m.judges = s; m.score = Math.round(s.reduce((a, x) => a + x.score, 0) / s.length); } } }
  const min = threshold(channel), best = list.sort((a, b) => b.score - a.score); let good = best.filter((m) => m.score >= min).slice(0, limit);
  // Совсем без клипа не оставляем: при обычном отборе берём лучшее из того, что есть
  if (!good.length && best.length && ["soft", "normal", undefined].includes(channel.strict) && best[0].score >= min - 25) { good = best.slice(0, 1); warn("Сильных моментов в записи не нашлось, поэтому взял один, лучший из того, что есть"); }

  // Отобранным моментам, которые ещё не слушали, тоже нужны субтитры
  const total = words.length, blank = hear.length && audio ? good.filter((m) => !m.words.length && !heard.some(([a, b]) => m.start >= a && m.end <= b)) : [];
  for (const [i, m] of blank.entries()) { stage(`Пишу субтитры, клип ${i + 1} из ${blank.length}`, 0.8 + (0.05 * i) / blank.length); const a = Math.max(0, m.start - 5); words = []; if (!(await listen(a, Math.min(dur, m.end + 5), 0.8))) break; const f = m.neat ? {} : fit(m, ranges, dur, words); if (!good.some((x) => x !== m && overlap(x, f) > 0.35)) Object.assign(m, f); if (m.peak <= m.start || m.peak >= m.end) m.peak = (m.start + m.end) / 2; m.words = words; m.text = words.filter((w) => w.s >= m.start && w.e <= m.end).map((w) => w.t).join(" "); }

  /* Заголовки и подписи */
  const talk = good.filter((m) => m.text);
  for (const b of batches(talk)) { stage("Придумываю заголовки", 0.86); const t = await first("titler", (ai) => ask(ai, "titler", brief(b))); t.errors?.forEach(warn); t.value?.titles.forEach((x) => { const m = b.find((m) => m.n === x.id); if (m && x.title.trim()) m.title = x.title.trim().slice(0, 90); }); }
  for (const m of good) m.title ||= (worthy(channel.title) && channel.title) || phrase(m);
  // Тихие паузы внутри клипа: монтаж их вырежет
  for (const m of good) { m.cuts = quiet(m.words, m, db, STEP); m.reason = String(m.reason || "").replace(/^./u, (x) => x.toUpperCase()); }
  // Подпись и хэштеги есть у каждого клипа: пишет ИИ, а без него текст собирается сам
  const rec = channel.about || {}, facts = (m) => factsOf(m, channel, rec), { author, game, source } = facts({}), from = { channel: author, game, video: headline(source, author) };
  if (team("caption").length) for (const b of batches(talk)) { stage("Пишу описания", 0.9); const c = await first("caption", (ai) => ask(ai, "caption", { ...from, ...brief(b) })); c.errors?.forEach(warn); c.value?.captions.forEach((x) => { const m = b.find((m) => m.n === x.id); if (m) Object.assign(m, accept(x, facts(m))); }); }
  for (const m of good) if (!m.caption) Object.assign(m, describe(facts(m)));
  return { duration: dur, moments: good, found: list.length, words: total || words.length, level: +((e[0] || 0) / top).toFixed(2) };
}
