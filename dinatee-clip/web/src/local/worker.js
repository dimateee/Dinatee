// Тяжёлые модели живут в отдельном потоке: распознавание речи (Whisper) и поиск лиц (YuNet)
import { env, pipeline } from "@huggingface/transformers";
import * as ort from "onnxruntime-web/webgpu";
import wasm from "onnxruntime-web/ort-wasm-simd-threaded.asyncify.wasm?url";
import mjs from "onnxruntime-web/ort-wasm-simd-threaded.asyncify.mjs?url";
import yunet from "../../../assets/models/face_detection_yunet_2023mar.onnx?url";
import { faces, look } from "./look.js";
import { pieces } from "./sound.js";

const abs = (u) => new URL(u, self.location.href).href;
env.allowLocalModels = false; ort.env.wasm.wasmPaths = { wasm: abs(wasm), mjs: abs(mjs) }; ort.env.wasm.numThreads = self.crossOriginIsolated ? Math.min(8, Math.max(1, navigator.hardwareConcurrency - 1 || 1)) : 1;
// Хранилище моделей иногда просит подождать: пробуем ещё несколько раз
env.fetch = async (u, o) => { for (let i = 0; ; i++) { const r = await fetch(u, o).catch((e) => { if (i >= 4) throw e; }); if (r && (i >= 4 || ![429, 500, 502, 503, 504].includes(r.status))) return r; await new Promise((ok) => setTimeout(ok, 1500 * 2 ** i)); } };
let asr = null, face = null;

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
async function find({ frames, w, h }) {
  face ||= await ort.InferenceSession.create(abs(yunet), { executionProviders: ["wasm"] }); const N = 640, k = N / Math.max(w, h), nw = Math.round(w * k), nh = Math.round(h * k), a = new OffscreenCanvas(w, h), b = new OffscreenCanvas(N, N), ga = a.getContext("2d"), gb = b.getContext("2d", { willReadFrequently: true });
  return look(frames, w, h, async (f) => {
    ga.putImageData(new ImageData(f, w, h), 0, 0); gb.fillStyle = "#000"; gb.fillRect(0, 0, N, N); gb.drawImage(a, 0, 0, nw, nh); const d = gb.getImageData(0, 0, N, N).data, x = new Float32Array(3 * N * N); for (let i = 0; i < N * N; i++) { x[i] = d[i * 4 + 2]; x[N * N + i] = d[i * 4 + 1]; x[2 * N * N + i] = d[i * 4]; }
    return faces(await face.run({ input: new ort.Tensor("float32", x, [1, 3, N, N]) }), N, k);
  });
}
const OPS = { stt, look: find, ready: async ({ model }, note) => ({ gpu: (await load(model || "small", note)).gpu }) };
self.onmessage = async ({ data: { id, op, ...q } }) => { try { postMessage({ id, r: await OPS[op](q, (stage) => postMessage({ id, stage })) }); } catch (e) { const t = String(e?.message || e); postMessage({ id, error: /fetch|network|load file|could not locate/i.test(t) ? "модель речи не скачалась с huggingface.co, поэтому клипы без субтитров. Проверь интернет и добавь видео ещё раз" : t.slice(0, 200) }); } };
