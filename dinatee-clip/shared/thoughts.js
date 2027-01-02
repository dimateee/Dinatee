// Отбор моментов по смыслу, без платных ИИ. Клип начинается с начала мысли и кончается её концом.
// Балл складывается из шести вещей: начало, конец, живость, содержание, одна тема и чистота речи
const L = "\\p{L}\\p{N}", any = "\\p{L}*", words = (list, flags = "iu") => new RegExp(`^(?:${list})$`, flags), clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
export const bare = (t) => t.toLowerCase().replaceAll("ё", "е").replace(new RegExp(`^[^${L}]+|[^${L}]+$`, "gu"), "");
const END = /[.!?…]["»”)]*$/, CUT = /(?:…|\.{2,})["»”)]*$/;

/* ---------- Слова ---------- */
// Слова-паразиты: в надпись не берём, с них клип не начинаем
const FILL = words("ну|вот|как бы|типа|короче|э+|м+|а+|эм+|хм+|угу|ага|ах|ой|ох|так|да|значит|вообще|собственно|слушай|слушайте|смотри|смотрите|наверное|скажем|просто|там|кстати|well|so|like|um+|uh+|yeah|okay|ok|ок|окей|right|basically|actually|mhm|mm-hmm|oh|ah");
// С таких слов начинается хвост чужой фразы
const TAIL = words("и|а|но|или|либо|что|чтобы|чтоб|который|которая|которое|которые|которого|которой|которых|которым|которыми|которую|котором|потому|поэтому|то|также|тоже|где|когда|если|хотя|зато|причем|иначе|чем|ведь|же|бы|and|but|or|because|which|that|then|also|where|when|than");
const VAGUE = words("он|она|они|оно|это|его|ее|их|ему|ей|им|ним|них|там|тут|тот|та|те|такой|такая|такие|этот|эта|эти|туда|оттуда|he|she|they|it|this|those|these|him|her|them|there");
// На таких словах фраза не кончается
const HANG = words("и|а|но|в|во|на|с|со|к|ко|у|о|об|обо|по|за|из|от|до|для|при|под|над|про|без|через|между|что|чтобы|как|не|ни|я|ты|мы|вы|он|она|они|ну|или|же|бы|ли|это|этот|эта|эти|эту|этого|тот|та|те|тех|который|которая|которые|где|когда|если|то|мой|моя|мое|мои|твой|свой|свои|свою|наш|наши|ваш|ваши|очень|самый|самая|самое|самые|какой|какая|какие|какой-то|какая-то|какие-то|какое-то|вот|там|типа|потому|есть|будет|еще|уже|все|весь|всю|вся|the|a|an|to|of|and|in|on|at|for|with|my|your|his|her|our|their|i|is|are|was|were|be|that|this|but|or|if|so|very");
const STOP = words(`${HANG.source.slice(4, -2)}|${VAGUE.source.slice(4, -2)}|${TAIL.source.slice(4, -2)}|${FILL.source.slice(4, -2)}|меня|мне|мной|тебя|тебе|нас|нам|вас|вам|себя|себе|был|была|было|были|быть|можно|нужно|надо|может|могу|можем|чего|чем|кто|какой-нибудь|что-то|как-то|где-то|когда-то|кого|сейчас|потом|тогда|здесь|только|даже|больше|просто|раз|нет|этом|этим|этой|получается|почти|действительно|соответственно|конечно|кажется|какие-то|таки|как-раз|всего|всех|такое|таких|того|том|тем|которые|you|me|we|us|do|does|did|have|has|had|not|no|can|could|would|just|get|got|what|who|how|they|as|from|by|about|up|out`);
// Сильные слова: удивление, спор, деньги, опасность, оценка
const HOT = new RegExp(`^(?:никогда|никто|впервые|невероятн|ужас|кошмар|жест(?:ь|и)$|жестк|шок|безум|сумасш|гениальн|лучш|худш|сам(?:ый|ая|ое|ые|ого|ую|ой)$|единственн|секрет|правд|вран|врет|врешь|обман|ошиб|проблем|умер|умир|убил|убий|погиб|смерт|страш|бо(?:юсь|ишься|ялся)$|ненавиж|обожаю|любл|люби(?:т|мый|мая|мое)|бесит|позор|стыд|скандал|увол|бросил|развел|деньг|денег|миллион|миллиард|тысяч|рубл|доллар|бесплатн|полици|тюрьм|драк|удар|сломал|потерял|выигра|проигра|побед|оказал(?:ось|ся|ась)|внезапно|вдруг|неожидан|смешн|ржу|ржем|ржал|(?:ха-?){2,}|ахах|важн|главн|запомни|признаюсь|мечта|крут|классн|кайф|огонь$|дурак|идиот|туп(?:ой|ая|ые|о)$|бред|блин|капец|офиг|охрен|пипец|нифига|фига|черт|боже|господи|невозможн|опасн|запрет|запрещ|нельзя|спор(?:им|ю|ить)$|предал|измен|любов|секс|боль|больно|кров|взорв|взрыв|пожар|украл|укра|спас|помоги|внимани|лоша?ра|never|nobody|insane|crazy|best|worst|secret|truth|lie|liar|mistake|die|dead|killed|scared|hate|love|million|thousand|money|police|suddenly|funny|lol|important|impossible|dangerous|wtf|omg|damn|hell|shocking|unbelievable|wrong)`, "u");
export const RUDE = /(?:^|[^\p{L}])(?:на|по|за|о|от|до|вы|пере|при|раз|рас|у|об|под|ни|не|с|съ|въ|изъ|отъ)?(?:ху[йеяюи]|пизд|п[еи]зд|еб(?:а|у|ы|л|н|и|е|ё|о)|ёб|бл[яе](?:т|д)|бляд|сук(?:а|и|е|у|ой|ин)|мудак|мудил|долбо|гандон|залуп|муд[ао]|говн|срат|срал|высра|наср|обоср|fuck|shit|bitch|cunt)/iu;
const TALE = new RegExp("^(?:помню|однажды|случай|случая|истори|расска|прихож|захож|выхож|говорю|говорит|спрашива|отвеча|прикинь|представь|представля|оказал|в итоге|итоге|думаю|думал|пришел|пришла|поехал|встретил|remember|once|story|imagine|turned|said|told)", "u");
const ADDR = words("ты|тебе|тебя|вы|вам|вас|твой|ваш|ребят|ребята|друзья|чат|представь|представьте|прикинь|прикиньте|знаешь|знаете|хочешь|хотите|смотри|смотрите|you|your|guys|chat|imagine|listen"), ASKW = words("кто|что|где|когда|почему|зачем|как|сколько|какой|какая|какое|какие|куда|откуда|чей|чего|чем|кого|кому|неужели|разве|who|what|where|when|why|how|which"), WRAP = words("вот|итоге|поэтому|получается|значит|всё|все|так|вывод|поняли|понял|so|finally|thats|that's");
const stem = (t) => (t.length > 5 ? t.slice(0, Math.max(4, Math.min(6, t.length - 2))) : t);

// Распознавание иногда рвёт слова: «25 -й», «5 ,5», «что -то». Собираем их и убираем одинокие знаки
export function tidy(list) {
  const out = []; for (const x of list) {
    const t = String(x.t ?? "").trim().replace(/^[–—-]+$/, "").replace(/(.)\1{4,}/gu, "$1$1$1"), p = out.at(-1); if (!t || !Number.isFinite(x.s) || !Number.isFinite(x.e)) continue;
    if (!/[\p{L}\p{N}]/u.test(t)) { if (p && /^[.,!?…:;%»")]+$/.test(t) && !END.test(p.t)) p.t += t; continue; }
    if (p && x.s - p.e < 0.6 && ((/^-[\p{L}\p{N}]/u.test(t) && /[\p{L}\p{N}]$/u.test(p.t)) || (/^[.,]\d/.test(t) && /\d$/.test(p.t)) || (/^[%°]/.test(t) && /\d$/.test(p.t)))) { Object.assign(p, { t: p.t + t, e: x.e }); continue; }
    out.push({ ...x, t });
  } return out;
}

/* ---------- Фразы ---------- */
// Граница: знак конца, долгая пауза или запятая с паузой внутри очень длинной фразы. firm — насколько ей можно верить
export function sentences(list) {
  const out = []; let a = 0; const add = (b, firm) => { const w = list.slice(a, b + 1); a = b + 1; if (w.length) out.push({ i: out.length, w, s: w[0].s, e: w.at(-1).e, firm, gap: (list[b + 1]?.s ?? w.at(-1).e + 9) - w.at(-1).e, ask: /\?["»”)]*$/.test(w.at(-1).t), loud: /!["»”)]*$/.test(w.at(-1).t) }); };
  list.forEach((w, i) => { const next = list[i + 1], gap = next ? next.s - w.e : 9, n = i - a + 1, long = w.e - list[a].s > 9; if (!next) add(i, END.test(w.t) && !CUT.test(w.t) ? 1 : 0.5); else if (CUT.test(w.t)) add(i, gap > 0.8 ? 0.6 : 0.4); else if (END.test(w.t)) add(i, 1); else if (gap > 1.1) add(i, gap > 2 ? 0.75 : 0.6); else if (n > 6 && long && /[,;:—]$/.test(w.t) && gap > 0.3) add(i, 0.35); });
  return out;
}
const lead = (w) => { let k = 0; while (k < Math.min(4, w.length - 2) && (FILL.test(bare(w[k].t)) || !bare(w[k].t)) && !/[.!?]$/.test(w[k].t)) k++; if (k < w.length - 2 && /^(как)$/.test(bare(w[k].t)) && /^(бы)$/.test(bare(w[k + 1].t))) k += 2; return k; };
const reps = (w) => { let n = 0; for (let i = 1; i < w.length; i++) if (bare(w[i].t) && (bare(w[i].t) === bare(w[i - 1].t) || (i > 1 && bare(w[i].t) === bare(w[i - 2].t)))) n++; return n; };

/* ---------- Оценка ---------- */
// energy(a, b) — насколько отрезок живее по звуку, чем остальная запись, от 0 до 1. Если звука нет, 0.5
function rate(S, i, j, { lo, hi, energy, shift, spread }) {
  const part = S.slice(i, j + 1), A = S[i], Z = S[j], w = part.flatMap((x) => x.w), k = lead(A.w), from = A.w[k].s, was = k ? A.w[k - 1].e : S[i - 1]?.e ?? -1, len = Z.e - from, b = w.map((x) => bare(x.t)), head = A.w.slice(k, k + 12), hb = head.map((x) => bare(x.t)), why = [];
  // Начало
  let hook = 0.35; const first = S.slice(i, i + 2).filter((x) => x.s - from < 5), q = first.some((x) => x.ask && x.w.length - (x === A ? k : 0) >= 3); if (q) { hook += 0.35; why.push("вопрос в начале"); } const hot1 = hb.filter((x) => HOT.test(x)).length; if (hot1) hook += 0.15 + 0.1 * Math.min(2, hot1); if (hb.some((x) => ADDR.test(x))) hook += 0.12; if (/\d/.test(hb.join(""))) hook += 0.1; if (hb.slice(0, 8).some((x) => TALE.test(x))) { hook += 0.15; why.push("история"); } if (A.loud) hook += 0.1;
  const prev = S[i - 1]; if (prev) hook -= 0.55 * (1 - prev.firm); if (TAIL.test(hb[0]) && !(ASKW.test(hb[0]) && A.ask)) hook -= 0.3; else if (VAGUE.test(hb[0])) hook -= 0.12; if (prev && prev.firm < 0.9 && /^\p{Ll}/u.test(head[0].t) && prev.gap < 2.5) hook -= 0.15; if (hb.length > 5 && hb.slice(0, 6).filter((x) => STOP.test(x)).length > 4) hook -= 0.12; if (A.w.length - k <= 2 && !A.ask && !A.loud) hook -= 0.15;
  // Конец
  const zb = bare(Z.w.at(-1).t), next = S[j + 1]; let end = 0.55 * Z.firm + 0.1; if (Z.gap > 0.5) end += 0.12; if (Z.loud || Z.ask) end += 0.1; if (Z.w.length <= 7 && Z.w.length > 1 && Z.firm === 1) end += 0.12; if (Z.w.slice(0, 3).some((x) => WRAP.test(bare(x.t)))) end += 0.06; if (HANG.test(zb) && !(Z.ask || Z.loud)) end -= 0.35; if (CUT.test(Z.w.at(-1).t)) end -= 0.25; if (next && next.s - Z.e < 1 && TAIL.test(bare(next.w[0].t))) end -= 0.14; if (next?.w && Z.ask && next.s - Z.e < 4) end -= 0.25; // вопрос без ответа
  // Живость
  const hot = b.filter((x) => HOT.test(x)).length, rude = w.filter((x) => RUDE.test(" " + x.t)).length, turns = part.filter((x) => x.w.length <= 8 && x.firm > 0.7).length, asks = part.filter((x) => x.ask).length, cries = part.filter((x) => x.loud).length, per = 30 / Math.max(12, len), en = energy(from, Z.e), sq = (v, h) => v / (v + h);
  const life = 0.27 * sq((hot + 0.7 * rude) * per, 2.2) + 0.2 * sq(asks * per, 0.9) + 0.13 * sq(cries * per, 0.9) + 0.15 * sq(turns * per, 2.5) + 0.12 * sq(b.filter((x) => TALE.test(x)).length * per, 1.5) + 0.42 * en; if (asks > 1 && turns > 2) why.push("живой диалог"); else if (hot * per > 2.5) why.push("сильные слова"); if (en > 0.68) why.push("эмоции в голосе");
  // Содержание: сколько слов со смыслом, нет ли каши из «ну, вот, как бы» и повторов
  const key = b.filter((x) => x && !STOP.test(x) && !/^\d+$/.test(x)), fill = b.filter((x) => FILL.test(x)).length / b.length, pace = w.length / len, sense = clamp(1.25 * (key.length / b.length) + 0.1 - 1.1 * Math.max(0, fill - 0.07) - 3 * Math.max(0, reps(w) / b.length - 0.03)) * clamp(pace / 1.6) * (pace > 4.6 ? 0.9 : 1);
  // Одна тема: слова повторяются внутри, а на границах тема меняется
  const seen = new Map(); part.forEach((x, n) => { for (const y of new Set(x.w.map((v) => bare(v.t)).filter((v) => v.length > 3 && !STOP.test(v)).map(stem))) seen.set(y, (seen.get(y) || new Set()).add(n)); }); const again = [...seen.values()].filter((x) => x.size > 1).length, topic = clamp(0.55 * sq(again, 2.5) + 0.3 * shift(i) + 0.3 * shift(j + 1));
  // Чистота: тишина и неуверенно услышанные слова
  const holes = w.reduce((a, x, n) => a + (n ? Math.max(0, x.s - w[n - 1].e - 0.8) : 0), 0) / len, sure = w.reduce((a, x) => a + (x.p ?? 0.9), 0) / w.length, rough = part.filter((x) => x.firm < 0.7).length / part.length, clean = clamp(1 - 1.5 * holes) * clamp((sure - 0.55) / 0.3) * (1 - 0.45 * rough);
  const best = spread ? [18, 42] : [lo, hi], fitness = len < best[0] ? 1 - 0.28 * ((best[0] - len) / Math.max(1, best[0] - lo + 1)) : len > best[1] ? 1 - 0.22 * ((len - best[1]) / Math.max(1, hi - best[1] + 1)) : 1;
  const sum = (0.2 * clamp(hook) + 0.19 * clamp(end) + 0.27 * clamp(life * 1.25) + 0.12 * sense + 0.1 * topic + 0.12 * clean) * fitness; if (topic > 0.6 && !why.length) why.push("одна тема целиком"); if (Z.firm === 1 && (!prev || prev.firm === 1)) why.push("законченная мысль");
  // Яркое кончилось, а клип тянется дальше: лучше закончить раньше
  let cold = 0; if (len > 15) { const at = from + len * 0.6, late = part.filter((x) => x.s >= at - 1), drop = energy(from, at) - energy(at, Z.e), warm = late.some((x) => x.ask || x.loud || x.w.some((v) => HOT.test(bare(v.t)))); cold = clamp(0.35 * Math.max(0, drop - 0.08), 0, 0.16) * (warm ? 0.45 : 1) + (warm ? 0 : 0.03); }
  return { sum: sum - cold, why, from: Math.max(from - 0.15, Math.min(from, was + 0.02)), parts: { hook, end, life, sense, topic, clean, fitness, cold } };
}

// Самые сильные законченные куски записи. loud(a, b) — живость звука, want — сколько нужно
export function thoughts(list, { ranges, dur, loud = () => 0.5, spread = false, blocks = null }) {
  const S = sentences(list), out = []; if (!S.length) return out;
  // Насколько меняется тема перед фразой i: сравниваем слова до и после
  const bag = S.map((x) => x.w.map((v) => bare(v.t)).filter((v) => v.length > 3 && !STOP.test(v)).map(stem)), memo = new Map(), shift = (i) => { if (i <= 0 || i >= S.length) return 1; if (memo.has(i)) return memo.get(i); const take = (k, d) => { const r = new Map(); let t = 0; for (; k >= 0 && k < S.length && t < 22; k += d) { t += S[k].e - S[k].s; for (const x of bag[k]) r.set(x, (r.get(x) || 0) + 1); } return r; }, a = take(i - 1, -1), b = take(i, 1); let dot = 0, na = 0, nb = 0; for (const [k, v] of a) { dot += v * (b.get(k) || 0); na += v * v; } for (const v of b.values()) nb += v * v; const r = clamp(1 - 2.2 * (dot / Math.sqrt(na * nb || 1)) + (S[i - 1].gap > 2 ? 0.2 : 0)); memo.set(i, r); return r; };
  for (const [lo, hi] of ranges) for (let i = 0; i < S.length; i++) for (let j = i; j < S.length; j++) {
    if (j > i && blocks && blocks(S[j - 1].e, S[j].s)) break; const from = S[i].w[lead(S[i].w)].s, len = S[j].e - from + 0.5; if (len > hi) break; if (len < lo) continue;
    const r = rate(S, i, j, { lo, hi, energy: loud, shift, spread }), next = S[j + 1]; out.push({ start: +Math.max(0, r.from).toFixed(2), end: +Math.min(dur, S[j].e + 0.4, next ? Math.max(S[j].e + 0.08, next.s - 0.06) : dur).toFixed(2), raw: r.sum, why: r.why, parts: r.parts, i, j });
  }
  return out.sort((a, b) => b.raw - a.raw);
}
// Балл от 0 до 100. Шкала подобрана на настоящих записях: 65 — крепкий законченный момент
export const grade = (raw) => Math.round(clamp(65 + (raw - 0.7) * 170, 5, 98));

/* ---------- Надпись на клипе ---------- */
// Слова без смысла внутри фразы убираем: «вот мы вот для ВК сняли 25 роликов» → «Мы для ВК сняли 25 роликов»
const HELLO = /^(?:привет|здравствуй|здарова|спасибо|пожалуйста|подписыва|подпиш|лайк|пока$|hello|hi$|thanks?$|subscribe)/u, INNER = words("ну|вот|типа|короче|э+|м+|эм+|значит|собственно|кстати|um+|uh+|like"), VERB = /(?:ть|ться|л|ла|ло|ли|лся|лась|лись|ет|ёт|ит|ут|ют|ат|ят|ешь|ёшь|ишь|ем|им|ете|ите|йте|тся|ться|ed|ing)$/u;
function trimWords(w) {
  let x = w.filter((v, i) => !INNER.test(bare(v.t)) && !(/^как$/i.test(bare(v.t)) && bare(w[i + 1]?.t || "") === "бы") && !(bare(v.t) === "бы" && bare(w[i - 1]?.t || "") === "как")); x = x.filter((v, i) => !(i && bare(v.t) === bare(x[i - 1].t)));
  while (x.length && (FILL.test(bare(x[0].t)) || /^(и|а|но|что|чтобы|потому|то|есть|ведь|же|and|but|so|because)$/.test(bare(x[0].t)))) x = x.slice(1); while (x.length > 2 && HANG.test(bare(x.at(-1).t)) && !/[!?]$/.test(x.at(-1).t)) x = x.slice(0, -1); return x;
}
// Самая цепкая короткая фраза клипа. Если ничего толкового не сказано, возвращает пустую строку: лучше без надписи, чем с мусором
export function phrase(m) {
  const list = tidy(m.words).filter((w) => w.s >= m.start - 0.05 && w.e <= m.end + 0.3), S = sentences(list), len = Math.max(1, m.end - m.start), all = [];
  for (const x of S) {
    const ends = x.w.flatMap((w, i) => (i === x.w.length - 1 || /[,;:—–]$/.test(w.t) ? [i] : [])), starts = [0, ...ends.slice(0, -1).map((i) => i + 1)], whole = x.firm === 1;
    for (const a of starts) for (const b of ends) { if (b < a || b - a > 13) continue; const part = x.w.slice(a, b + 1), w = trimWords(part); if (w.length < 2 || w.length > 10) continue; const t = w.map((v) => v.t).join(" ").replace(/["«»„“”]/g, ""); if (t.length < 8 || t.length > 56) continue; const after = x.w[b + 1]; all.push({ w, t, open: !!after && /^(что|чтобы|как|чем)$/.test(bare(after.t)), full: a === 0 && b === x.w.length - 1 && whole, tail: b === x.w.length - 1 && whole, cut: a > 0, x, last: part.at(-1) }); }
  }
  const rate = (c) => {
    const b = c.w.map((v) => bare(v.t)), key = b.filter((v) => v.length > 2 && !STOP.test(v) && !/^\d+$/.test(v)); if (!key.length || RUDE.test(" " + c.t) || b.some((v) => RUDE.test(" " + v)) || CUT.test(c.last.t)) return -9; if (new Set(b).size < b.length * 0.75) return -9;
    const sure = c.w.reduce((a, v) => a + (v.p ?? 0.9), 0) / c.w.length, mid = (c.w[0].s + c.last.e) / 2, hot = b.filter((v) => HOT.test(v)).length; let r = 0.1 * Math.min(4, key.length);
    if (c.tail && c.x.ask) r += b.length >= 3 ? 0.55 : 0.15; if (c.tail && c.x.loud) r += 0.2; r += 0.25 * Math.min(2, hot); if (/\d/.test(c.t)) r += 0.15; if (b.some((v) => ADDR.test(v))) r += 0.1; if (b.some((v) => VERB.test(v))) r += 0.12; if (c.full) r += 0.18; else if (!c.tail) r -= 0.08;
    if (TAIL.test(b[0]) && !(ASKW.test(b[0]) && c.x.ask)) r -= 0.5; if (VAGUE.test(b[0])) r -= 0.2; if (/^(как|какой|какая|какие|почему|зачем|сколько|кто|what|why|how|who)$/.test(b[0]) && !c.x.ask && !c.x.loud) r -= 0.15; if (c.cut && !c.tail) r -= 0.1; if (c.open) r -= 0.3; if (b.some((v) => HELLO.test(v))) r -= 0.45; if (c.cut && c.x.ask && c.tail && !ASKW.test(b[0]) && !ADDR.test(b[0])) r -= 0.65; if (b.length < 3) r -= 0.2; if (b.length > 6) r -= 0.05 * (b.length - 6); if (c.w.some((v, i) => i > 2 && /^(я|ты|он|она|мы|вы|они|это)$/.test(b[i]) && !/[,:;—]$/.test(c.w[i - 1].t) && !/^(что|как|когда|если|и|а|но|чем|где|который|которую|которые|кого|сколько)$/.test(b[i - 1]))) r -= 0.35; if (/^котор/.test(b[1] || "")) r -= 0.5; if (/[,;:—]/.test(c.t.slice(0, -1))) r -= 0.1; if (sure < 0.75) r -= 1.6 * (0.75 - sure) + 0.05; if (HANG.test(b.at(-1)) && !c.x.ask) r -= 0.3;
    return r - 0.22 * Math.min(1, Math.abs(mid - (m.peak ?? mid)) / len) + (mid - m.start < len * 0.4 ? 0.06 : 0);
  };
  const top = all.map((c) => [rate(c), c]).sort((a, b) => b[0] - a[0])[0]; if (!top || top[0] < 0.3) return "";
  const c = top[1], mark = c.tail && c.x.ask ? "?" : c.tail && c.x.loud ? "!" : ""; return c.t.replace(/[\s.,;:!?…—–-]+$/, "").replace(/^./u, (x) => x.toUpperCase()) + mark;
}
// Название клипа, которое придумал зритель, годится, только если это слова, а не «ффф» или «0000»
export const worthy = (t) => { const w = String(t || "").match(/\p{L}{2,}/gu) || []; return w.length >= 2 && w.join("").length >= 8 && !/(.)\1{3,}/u.test(t) && !RUDE.test(" " + t) && !/^(clip|клип|запись|видео|без названия|untitled)\b/iu.test(t.trim()); };

/* ---------- Паузы ---------- */
// Тихие места длиннее секунды вырезаем, чтобы клип не провисал. Если в паузе что-то происходит по звуку, оставляем
export function quiet(list, { start, end }, db, step) {
  const w = list.filter((x) => x.s >= start - 0.05 && x.e <= end + 0.3); if (!db?.length || w.length < 6) return []; const at = (a, b) => db.slice(Math.ceil(a / step), Math.max(Math.ceil(a / step) + 1, Math.floor(b / step))), voice = w.flatMap((x) => at(x.s, x.e)).sort((a, b) => a - b), mid = voice[voice.length >> 1] ?? -30, out = [];
  for (let i = 1; i < w.length; i++) { const a = w[i - 1].e + 0.3, b = w[i].s - 0.25; if (b - a < 0.75) continue; const x = at(w[i - 1].e + 0.1, w[i].s - 0.1); if (x.length && Math.max(...x) < mid - 8) out.push([+a.toFixed(2), +b.toFixed(2)]); } return out;
}

// Короткое видео берём почти целиком: начало с первого осмысленного слова, конец на последней законченной части фразы
export function trim(list, dur, most = 70) {
  const w = list.filter((x) => x.e <= Math.min(dur, most) + 0.3); if (w.length < 6) return { start: 0, end: Math.min(dur, most) }; const S = sentences(w), k = lead(S[0].w), edge = (i) => { const x = w[i], next = w[i + 1]; if (END.test(x.t) && !CUT.test(x.t)) return 1; if (!/[,;:—]$/.test(x.t) || !next || HANG.test(bare(x.t))) return 0; if (/^(кажется|думаю|наверное|конечно|говорю|знаю|считаю|понимаю|например|скажем)$/.test(bare(x.t)) || /^(что|чтобы|чтоб|котор.*|как|где|когда|если|чем|ли|бы|же)$/.test(bare(next.t))) return 0.1; return /^(и|а|но|потому|поэтому|плюс|или|также|хотя|зато|and|but|so|because)$/.test(bare(next.t)) ? 0.75 : next.s - x.e > 0.25 ? 0.6 : 0.3; };
  let best = w.length - 1, mark = HANG.test(bare(w.at(-1).t)) || CUT.test(w.at(-1).t) ? 0.35 : 0.6 + edge(w.length - 1) * 0.5; const from = S[0].w[k].s, all = w.at(-1).e - from; for (let i = w.length - 2; i > 3; i--) { const part = (w[i].e - from) / all; if (part < 0.55) break; const v = edge(i) && part * 0.55 + 0.5 * edge(i); if (v > mark) { mark = v; best = i; } }
  const next = w[best + 1]; return { start: +Math.max(0, from - 0.2, k ? S[0].w[k - 1].e + 0.02 : 0).toFixed(2), end: +Math.min(dur, w[best].e + 0.45, next ? Math.max(w[best].e + 0.08, next.s - 0.05) : dur).toFixed(2) };
}
