// Тяжёлые модели живут в отдельном потоке: распознавание речи (GigaAM для русского и английского, Whisper для остальных) и поиск лиц (YuNet)
import { env, pipeline } from "@huggingface/transformers";
import * as ort from "onnxruntime-web/webgpu";
import wasm from "onnxruntime-web/ort-wasm-simd-threaded.asyncify.wasm?url";
import mjs from "onnxruntime-web/ort-wasm-simd-threaded.asyncify.mjs?url";
import yunet from "../../../assets/models/face_detection_yunet_2023mar.onnx?url";
import { GIGAAM, readVocab, recognize } from "../../../shared/gigaam.js";
import { faces, look } from "./look.js";
import { pieces } from "./sound.js";

const abs = (u) => new URL(u, self.location.href).href;
env.allowLocalModels = false; ort.env.wasm.wasmPaths = { wasm: abs(wasm), mjs: abs(mjs) }; ort.env.wasm.numThreads = self.crossOriginIsolated ? Math.min(8, Math.max(1, navigator.hardwareConcurrency - 1 || 1)) : 1;
// Хранилище моделей иногда просит подождать: пробуем ещё несколько раз
const tough = async (u, o) => { for (let i = 0; ; i++) { const r = await fetch(u, o).catch((e) => { if (i >= 4) throw e; }); if (r && (i >= 4 || ![429, 500, 502, 503, 504].includes(r.status))) return r; await new Promise((ok) => setTimeout(ok, 1500 * 2 ** i)); } };
env.fetch = tough; let asr = null, face = null, giga = null;

/* ---------- GigaAM: точный слух для русского и английского ---------- */
// Файлы модели скачиваются один раз и остаются в браузере. Начатый файл не сохраняем: он битый
async function fetchModel(note) {
  const box = await caches.open("dinatee-models").catch(() => null), out = {}; let got = 0; const say = () => note(`Скачиваю модель речи, это один раз: ${Math.round(got / 1e6)} из ${Math.round(GIGAAM.bytes / 1e6)} МБ`);
  for (const [k, f] of Object.entries(GIGAAM.files)) {
    const url = GIGAAM.base + f, old = await box?.match(url); if (old) { out[k] = new Uint8Array(await old.arrayBuffer()); got += out[k].length; continue; }
    for (let i = 0; ; i++) { const had = got; try { const r = await tough(url); if (!r.ok) throw new Error("fetch " + r.status); const parts = []; let n = 0, told = 0; for (const rd = r.body.getReader(); ; ) { const { done, value } = await rd.read(); if (done) break; parts.push(value); n += value.length; got += value.length; if (got - told > 2e6) { told = got; say(); } } const whole = new Uint8Array(n); let at = 0; for (const p of parts) { whole.set(p, at); at += p.length; } const size = +r.headers.get("content-length"); if (size && !r.headers.get("content-encoding") && size !== n) throw new Error("fetch: файл пришёл не целиком"); out[k] = whole; await box?.put(url, new Response(whole)).catch(() => {}); break; } catch (e) { got = had; if (i >= 2) throw e; } }
  }
  return out;
}
async function loadGiga(note) {
  if (giga) return giga; await asr?.run.dispose?.(); asr = null; note("Включаю распознавание речи"); const f = await fetchModel(note), run = {}; note("Включаю распознавание речи");
  for (const k of ["encoder", "decoder", "joint"]) { const s = await ort.InferenceSession.create(f[k], { executionProviders: ["wasm"], graphOptimizationLevel: "all" }); run[k] = (q) => s.run(q); f[k] = null; }
  return (giga = { run, Tensor: ort.Tensor, vocab: readVocab(new TextDecoder().decode(f.vocab)) });
}
const clear = (lang) => GIGAAM.langs.includes(lang || "ru");
async function sttGiga(audio, note) {
  const m = await loadGiga(note), list = pieces(audio), words = []; for (const [i, [a, b]] of list.entries()) { note(`Распознаю речь${list.length > 1 ? `, кусок ${i + 1} из ${list.length}` : ""}`); const at = a / 16000; words.push(...(await recognize(audio.subarray(a, b), m)).map((w) => ({ ...w, s: +(w.s + at).toFixed(2), e: +(w.e + at).toFixed(2) }))); } return { words, gpu: false };
}

async function load(model, note) {
  const id = `onnx-community/whisper-${model}_timestamped`; if (asr?.id === id) return asr; await asr?.run.dispose?.(); asr = null;
  const got = new Map(), progress_callback = (p) => { if (p.status !== "progress" || !p.total) return; got.set(p.file, [p.loaded, p.total]); const [a, b] = [...got.values()].reduce((s, x) => [s[0] + x[0], s[1] + x[1]], [0, 0]); if (b > 5e6) note(`Скачиваю модель речи, это один раз: ${Math.round(a / 1e6)} из ${Math.round(b / 1e6)} МБ`); };
  const make = (o) => pipeline("automatic-speech-recognition", id, { progress_callback, ...o }); note("Включаю распознавание речи");
  // На видеокарте быстрее. Если её нет (браузер изображает её программой) или она не справилась, считаем на процессоре
  const card = await navigator.gpu?.requestAdapter().catch(() => null); if (card && !(card.info?.isFallbackAdapter ?? card.isFallbackAdapter)) try { const run = await make({ device: "webgpu", dtype: { encoder_model: "fp32", decoder_model_merged: "q4" } }); await run(new Float32Array(16000), { language: "en", max_new_tokens: 2 }); return (asr = { id, run, gpu: true }); } catch (e) { console.warn("Видеокарта не подошла:", e); got.clear(); }
  return (asr = { id, run: await make({ device: "wasm", dtype: "q8" }), gpu: false });
}
// На музыке и шуме модель иногда «слышит» заученные фразы из чужих субтитров
const FAKE = /субтитр\S*\s+(сделал|создавал|делал|подогнал)|редактор субтитров|корректор\s+[а-яё]\.|продолжение следует|dimatorzok|спасибо за просмотр|подписывайтесь на (мой |наш )?канал|amara\.org|thanks for watching/i;
async function stt({ audio, model, lang }, note) {
  if (clear(lang)) return sttGiga(audio, note);
  // Предел слов не даёт модели зациклиться на «эээ», а длинные повторы букв сокращаем
  const m = await load(model || "small", note), list = pieces(audio), words = [];
  for (const [i, [a, b]] of list.entries()) {
    note(`Распознаю речь${list.length > 1 ? `, кусок ${i + 1} из ${list.length}` : ""}`);
    const r = await m.run(audio.slice(a, b), { language: lang || "ru", task: "transcribe", return_timestamps: "word", max_new_tokens: Math.round(30 + ((b - a) / 16000) * 7) }), at = a / 16000, end = b / 16000;
    const w = (r.chunks || []).map((c) => ({ t: c.text.trim().replace(/(.)\1{3,}/gu, "$1$1$1"), s: at + (c.timestamp[0] ?? 0), e: Math.min(end, at + (c.timestamp[1] ?? c.timestamp[0] + 0.4)) })).filter((x) => x.t && x.s < end);
    if (FAKE.test(r.text) && w.length < 12) continue; // повтор одного и того же слова по кругу тоже ошибка модели
    words.push(...w.filter((x, k) => !(k > 3 && [1, 2, 3, 4].every((d) => w[k - d].t === x.t))));
  }
  return { words, gpu: m.gpu };
}
async function finder(w, h) {
  face ||= await ort.InferenceSession.create(abs(yunet), { executionProviders: ["wasm"] }); const N = 640, k = N / Math.max(w, h), nw = Math.round(w * k), nh = Math.round(h * k), a = new OffscreenCanvas(w, h), b = new OffscreenCanvas(N, N), ga = a.getContext("2d"), gb = b.getContext("2d", { willReadFrequently: true });
  return async (f) => {
    ga.putImageData(new ImageData(f, w, h), 0, 0); gb.fillStyle = "#000"; gb.fillRect(0, 0, N, N); gb.drawImage(a, 0, 0, nw, nh); const d = gb.getImageData(0, 0, N, N).data, x = new Float32Array(3 * N * N); for (let i = 0; i < N * N; i++) { x[i] = d[i * 4 + 2]; x[N * N + i] = d[i * 4 + 1]; x[2 * N * N + i] = d[i * 4]; }
    return faces(await face.run({ input: new ort.Tensor("float32", x, [1, 3, N, N]) }), N, k);
  };
}
const find = async ({ frames, w, h }) => look(frames, w, h, await finder(w, h));
// Лица на каждом кадре, в долях кадра
async function seek({ frames, w, h }) { const see = await finder(w, h), res = []; for (const f of frames) res.push((await see(f)).slice(0, 8).map((b) => [b[0] / w, b[1] / h, b[2] / w, b[3] / h, b[4]])); return res; }
const OPS = { stt, look: find, faces: seek, ready: async ({ model, lang }, note) => (clear(lang) ? (await loadGiga(note), { gpu: false }) : { gpu: (await load(model || "small", note)).gpu }) };
self.onmessage = async ({ data: { id, op, ...q } }) => { try { postMessage({ id, r: await OPS[op](q, (stage) => postMessage({ id, stage })) }); } catch (e) { const t = String(e?.message || e); postMessage({ id, error: /fetch|network|load file|could not locate|ERR_|не целиком/i.test(t) ? "модель речи не скачалась с huggingface.co, поэтому клипы без субтитров. Проверь интернет и добавь видео ещё раз" : t.slice(0, 200) }); } };
