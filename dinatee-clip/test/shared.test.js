import test from "node:test";
import assert from "node:assert/strict";
import { timeline, mapWords, groupWords, layout, coverCrop, dodge } from "../shared/compose.js";
import { DEFAULT_PRESET as D, merge, threshold, lengthRange } from "../shared/preset.js";
import { buildPlan, perDay, slotsFor, dayStart } from "../shared/plan.js";
import { createHypno, randomHypno, HYPNO_TYPES } from "../shared/hypno.js";

test("таймлайн: простой клип", () => {
  const tl = timeline({ start: 100, end: 130, peak: 115 }, D);
  assert.equal(tl.total, 30); assert.equal(tl.segs.length, 1); assert.equal(tl.peak, 15);
});
test("таймлайн: хук, пауза и ускорение складываются", () => {
  const p = merge(D, { hook: { on: true, seconds: 2 }, pause: { on: true, file: "x", at: 0.5, seconds: 3 }, fx: { speed: 1.25 } });
  const tl = timeline({ start: 100, end: 130, peak: 120 }, p);
  assert.ok(Math.abs(tl.total - (2 + 30 / 1.25 + 3)) < 1e-9);
  assert.ok(Math.abs(tl.pause.to - tl.pause.from - 3) < 1e-9);
  const w = mapWords([{ t: "пик", s: 120, e: 120.4 }], tl);
  assert.equal(w.length, 2, "слово из кульминации звучит и в хуке, и на своём месте");
  assert.ok(w[1].s > tl.pause.to);
});
test("субтитры режутся по паузам и точкам", () => {
  const g = groupWords([{ t: "да.", s: 0, e: 0.3 }, { t: "а", s: 0.4, e: 0.5 }, { t: "вот", s: 2, e: 2.2 }], 3);
  assert.deepEqual(g.map((x) => x.words.length), [1, 1, 1]);
});
test("раскладка: авто выбирает игру или залипалку", () => {
  assert.equal(layout(D, { hasGame: true }).mode, "game"); assert.equal(layout(D).mode, "hypno");
  const r = coverCrop(null, 1920, 1080, 1080, 864); assert.ok(Math.abs(r.w / r.h - 1.25) < 0.01 && r.x + r.w <= 1920);
  const face = coverCrop(null, 1920, 1080, 1080, 864, 1, { x: 0.8, y: 0.4 }); assert.ok(Math.abs(face.x + face.w - 1920) <= 2, "кадр едет за лицом, но не выходит за край"); const mid = coverCrop(null, 1920, 1080, 1080, 1920, 1, { x: 0.6, y: 0.4 }); assert.ok(Math.abs(mid.x + mid.w / 2 - 1152) <= 2);
  const g = coverCrop(null, 1920, 1080, 1080, 1056), d = dodge(g, { x: 0.01, y: 0.4, w: 0.25, h: 0.2 }, 1920, 1080); assert.ok(d.x >= 0.26 * 1920 && d.x + d.w <= 1920, "вебка не видна в игре"); assert.equal(dodge(g, { x: 0.3, y: 0.3, w: 0.4, h: 0.4 }, 1920, 1080).x, g.x);
  const s = coverCrop({ x: 0.7, y: 0.7, w: 0.3, h: 0.3 }, 1920, 1080, 1080, 864); assert.ok(s.x >= 1344 && s.x + s.w <= 1920 && s.y + s.h <= 1080);
});
test("строгость и длина", () => {
  assert.equal(threshold({ strict: "custom", minScore: 42 }), 42); assert.deepEqual(lengthRange({ lengths: [] }), [[10, 70]]);
});
const now = Date.UTC(2027, 0, 1, 6), acc = (o) => ({ id: 1, enabled: true, perDay: 2, channels: [5], from: 10, to: 22, gap: 60, ...o });
test("план: прогрев по этапам", () => {
  const a = acc({ warmup: { on: true, since: now, stages: [{ days: 7, perDay: 1 }, { days: 7, perDay: 2 }, { days: 0, perDay: 3 }] } });
  assert.deepEqual([0, 6, 7, 13, 14, 29].map((d) => perDay(a, now + d * 864e5, 180)), [1, 1, 2, 2, 3, 3]);
});
test("план: слоты в окне и не чаще заданного", () => {
  for (const o of [{ perDay: 6 }, { perDay: 4, from: 20, to: 2 }]) for (let d = 0; d < 20; d++) {
    const a = acc(o), day = now + d * 864e5, s = slotsFor(a, day, 180), z = dayStart(day, 180), to = a.to <= a.from ? a.to + 24 : a.to;
    assert.equal(s.length, o.perDay); s.forEach((x, i) => { assert.ok(x >= z + a.from * 36e5 && x <= z + to * 36e5); if (i) assert.ok(x - s[i - 1] >= 60 * 6e4); });
  }
});
test("план: лучшие клипы первыми, без повторов, пустые слоты видны", () => {
  const clips = [1, 2, 3].map((id) => ({ id, channelId: 5, status: "ready", score: id * 10, created: id })), plan = buildPlan({ accounts: [acc({})], clips, now, days: 3 });
  assert.equal(plan.length, 6); assert.deepEqual(plan.map((p) => p.clipId), [3, 2, 1, null, null, null]);
  const again = buildPlan({ accounts: [acc({})], clips, posts: [{ accountId: 1, clipId: 3, at: plan[0].at }], now, days: 1 });
  assert.deepEqual(again.map((p) => p.clipId), [2]);
});
test("залипалки: одинаковый seed даёт одинаковую картинку, координаты конечны", () => {
  const log = (cfg) => { const a = [], c = new Proxy({ globalAlpha: 1, createLinearGradient: () => ({ addColorStop() {} }) }, { get: (o, k) => (k in o ? o[k] : (...v) => { v.forEach((n) => typeof n === "number" && assert.ok(Number.isFinite(n), cfg.type)); a.push(k, ...v); }), set: (o, k, v) => ((o[k] = v), true) }); const h = createHypno(cfg); h.step(60 * 40); h.draw(c, 0, 0, 100, 100); return JSON.stringify(a); };
  for (const type of Object.keys(HYPNO_TYPES)) { const cfg = { ...randomHypno(9), type, params: {} }; assert.equal(log(cfg), log(cfg)); }
  for (let i = 0; i < 40; i++) log(randomHypno(i));
});
test("надпись без ИИ: законченная фраза у кульминации, а не обрывок", async () => {
  const { phrase } = await import("../shared/moments.js"), say = (t, s) => t.split(" ").map((x, i) => ({ t: x, s: s + i * 0.3, e: s + i * 0.3 + 0.25 })), words = [...say("одним из.", 0), ...say("сейчас я открою эту дверь.", 2), ...say("там вся команда ест пиццу!", 9), ...say("стоп стоп стоп стоп!", 11)];
  assert.equal(phrase({ start: 0, end: 15, peak: 10, words }), "Вся команда ест пиццу!"); assert.equal(phrase({ start: 0, end: 15, peak: 3, words: words.slice(0, 7) }), "Сейчас я открою эту дверь"); assert.equal(phrase({ start: 0, end: 5, peak: 3, words: [] }), "");
});
test("надпись без ИИ: хвост чужой фразы не берём, длинную режем по смыслу", async () => {
  const { phrase } = await import("../shared/moments.js"), { toWords } = await import("../shared/ai.js"), say = (t, s) => t.split(" ").map((x, i) => ({ t: x, s: s + i * 0.3, e: s + i * 0.3 + 0.25 }));
  assert.equal(phrase({ start: 0, end: 20, peak: 1, words: [...say("смешного.", 0), ...say("Так, пробуем.", 1), ...say("Прядки, друзья, пока у нас нет локации и мы её ищем по всему городу.", 3)] }), "", "незаконченный кусок не годится: лучше без надписи");
  assert.equal(phrase({ start: 0, end: 20, peak: 4, words: say("Я хочу коротко сказать о том, что я пропагандирую каждый день.", 1) }), "Я пропагандирую каждый день", "обрывок перед «что» не годится");
  assert.deepEqual(toWords({ words: [{ word: "что", start: 1, end: 1.2 }, { word: "-то", start: 1.2, end: 1.3 }, { word: "вот", start: 1.4, end: 1.5 }, { word: "-", start: 1.5, end: 1.6 }] }).map((w) => [w.t, w.e]), [["что-то", 1.3], ["вот", 1.5], ["-", 1.6]]);
});

test("описание и хэштеги собираются сами, без ИИ", async () => {
  const { MAX_TAGS, accept, describe, factsOf, headline, rewrite } = await import("../shared/post.js");
  const f = { title: "Один против пяти", text: "Сейчас зайду один против пяти. Открываю дверь, а там вся команда ест пиццу! Ну смешно же.", author: "kasha_live", platform: "twitch", game: "Counter-Strike" }, a = describe(f), b = describe(f, 1);
  assert.equal(a.caption, "Один против пяти. Смешно или нет?"); assert.deepEqual(a.tags, ["kasha_live", "cs2", "юмор", "стрим", "стример"]); assert.notEqual(a.caption, b.caption); assert.deepEqual(describe(f), a);
  // Похожие слова не сбивают: «который» — не кот, «ржавый» — не смех, «шутер» — не шутка, одно упоминание мамы — не тема
  assert.deepEqual(describe({ title: "Тот самый звук", text: "Ржавый шутер, который мама купила", platform: "link" }).tags, ["клип", "моменты", "видео", "рекомендации"]);
  // Вопрос в заголовке уже есть, раздел «Общение» — не игра, мусорное имя файла в текст не попадает
  assert.equal(describe({ title: "Кто украл мой алмаз?" }).caption, "Кто украл мой алмаз?"); assert.ok(describe({ title: "Тихий вечер", platform: "kick", game: "Just Chatting" }).tags.includes("общение"));
  for (const bad of ["VID_20260102_123344", "IMG_2231.mov", "twitch.tv/videos/12", "Запись экрана 2026-01-02", "последнее видео"]) assert.equal(headline(bad), "", bad); assert.equal(headline("kasha_live: башня без урона, часть 2", "kasha_live"), "башня без урона");
  // Совсем пустой клип тоже получает текст, чужой язык остаётся без русского вопроса
  assert.match(describe({ author: "my nick", platform: "twitch", lang: "ru" }).caption, /^Момент с канала my nick\. \p{Lu}/u); assert.ok(describe({ lang: "ru" }).caption); assert.equal(describe({ title: "No me lo esperaba", lang: "es" }).caption, "No me lo esperaba."); assert.match(describe({ title: "I did not expect it", lang: "ru" }).caption, /^I did not expect it\. [A-Z]/); assert.ok(new Set(["Дверь", "Окно", "Стол", "Лампа", "Ковёр", "Шкаф"].map((t) => describe({ title: t + " на месте" }).caption.split(". ")[1])).size > 2);
  for (let n = 0; n < 12; n++) { const x = describe(f, n); assert.ok(x.caption && x.tags.length === MAX_TAGS && x.tags.every((t) => /^[\p{L}\p{N}_]+$/u.test(t)) && new Set(x.tags).size === MAX_TAGS); }
  // Ответ ИИ: решётки из текста уходят к хэштегам, лишние отрезаются, пустое место заполняется
  assert.deepEqual(accept({ text: "Вот это дверь. #стрим #юмор", tags: ["#кс 2", "стрим", "a", "b", "c", "d"] }, f), { caption: "Вот это дверь.", tags: ["кс2", "стрим", "a", "b", "c"] }); assert.deepEqual(accept({ text: "", tags: [] }, f), a);
  const ai = { team: () => [1], first: async (_, go) => ({ value: await go({}) }), ask: async (_, role, x) => ({ captions: [{ id: 1, text: `${role} ${x.channel} ${x.game} ${x.not_like}`, tags: [] }] }) };
  assert.equal((await rewrite(f, 1, "старое", ai)).caption, "caption kasha_live Counter-Strike старое"); assert.deepEqual(await rewrite(f, 1, "", { ...ai, first: async () => ({ value: null, errors: ["нет связи"] }) }), b);
  assert.equal(factsOf({ title: "x" }, { platform: "link", name: "Мои видео" }, { title: "y" }).author, ""); assert.equal(factsOf({}, { platform: "link", name: "Мои видео" }, { by: "bob" }).author, "bob");
});
