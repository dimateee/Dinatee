// Слух для русской и английской речи: модель GigaAM v4 (лицензия MIT). Сразу ставит знаки, заглавные буквы и цифры.
// Здесь расчёты без привязки к месту работы: сеансы модели и тип Tensor приходят снаружи
export const GIGAAM = { id: "gigaam-v4", langs: ["ru", "en"], base: "https://huggingface.co/istupakov/gigaam-v4-onnx/resolve/8dc5855a691fb7f77081a46bf74c33980647c137/", files: { encoder: "v4_rnnt_encoder.int8.onnx", decoder: "v4_rnnt_e2e_decoder.int8.onnx", joint: "v4_rnnt_e2e_joint.int8.onnx", vocab: "v4_rnnt_e2e_vocab.txt" }, bytes: 252.6e6 };
const N = 320, HOP = 160, BINS = N / 2 + 1, MEL = 64, RATE = 16000, FRAME = 0.04, MANY = 10, HID = 320;

/* ---------- Звук в картинку частот ---------- */
let T = null;
function tables() {
  if (T) return T; const win = Float32Array.from({ length: N }, (_, i) => 0.5 - 0.5 * Math.cos((2 * Math.PI * i) / N)), cos = new Float32Array(N), sin = new Float32Array(N); for (let i = 0; i < N; i++) { cos[i] = Math.cos((2 * Math.PI * i) / N); sin[i] = Math.sin((2 * Math.PI * i) / N); }
  const mel = (f) => 2595 * Math.log10(1 + f / 700), hz = (m) => 700 * (10 ** (m / 2595) - 1), top = mel(RATE / 2), pts = Array.from({ length: MEL + 2 }, (_, i) => hz((top * i) / (MEL + 1))), bank = [];
  for (let m = 0; m < MEL; m++) { const [a, b, c] = pts.slice(m, m + 3), row = []; for (let k = 0; k < BINS; k++) { const f = (k * RATE) / N, v = Math.max(0, Math.min((f - a) / (b - a), (c - f) / (c - b))); if (v > 0) row.push([k, v]); } bank.push(row); }
  return (T = { win, cos, sin, bank });
}
export function melOf(x) {
  const { win, cos, sin, bank } = tables(), n = x.length < N ? 0 : Math.floor((x.length - N) / HOP) + 1, out = new Float32Array(MEL * n), a = new Float32Array(BINS), b = new Float32Array(BINS), p = new Float64Array(BINS), h = N / 2;
  for (let t = 0; t < n; t++) {
    const o = t * HOP; a[0] = x[o] * win[0]; a[h] = x[o + h] * win[h]; b[0] = b[h] = 0; for (let i = 1; i < h; i++) { const l = x[o + i] * win[i], r = x[o + N - i] * win[N - i]; a[i] = l + r; b[i] = l - r; } // чётная и нечётная половины: вдвое меньше умножений
    for (let k = 0; k < BINS; k++) { let re = 0, im = 0; for (let i = 0, j = 0; i <= h; i++) { re += a[i] * cos[j]; im += b[i] * sin[j]; j += k; if (j >= N) j -= N; } p[k] = re * re + im * im; }
    for (let m = 0; m < MEL; m++) { let s = 0; for (const [k, v] of bank[m]) s += p[k] * v; out[m * n + t] = Math.log(Math.min(1e9, Math.max(1e-9, s))); }
  }
  return { data: out, frames: n };
}

/* ---------- Из кусочков слов в слова ---------- */
export const readVocab = (text) => text.split("\n").map((l) => l.replace(/\r$/, "")).filter(Boolean).map((l) => l.slice(0, l.lastIndexOf(" ")).replaceAll("▁", " "));
// pieces — кусочки с пробелом перед новым словом, times — когда каждый прозвучал, sure — уверенность от 0 до 1
export function joinPieces(pieces, times, sure = [], end = Infinity) {
  const out = []; pieces.forEach((p, i) => {
    const t = p.trim(), w = out.at(-1), fresh = p.startsWith(" ") || !w; if (!t) { if (p.startsWith(" ")) out.space = true; return; }
    if ((fresh || out.space) && !(w && /^[.,!?…:;%»)]+$/.test(t))) out.push({ t, s: times[i], e: times[i] + 0.12, p: [sure[i] ?? 1] }); else { w.t += t; if (/[\p{L}\p{N}]/u.test(t)) w.e = times[i] + 0.12; w.p.push(sure[i] ?? 1); } out.space = false;
  });
  // Слово длится до следующего, но не дольше, чем его можно выговорить: паузы остаются паузами
  return out.map((w, i) => { const next = out[i + 1]?.s ?? end, n = w.t.replace(/[^\p{L}\p{N}]/gu, "").length, e = Math.min(next, Math.max(w.e, w.s + 0.09 * n + 0.08), end); return { t: w.t, s: +w.s.toFixed(2), e: +Math.max(w.s + 0.05, e).toFixed(2), p: +(w.p.reduce((a, b) => a + b, 0) / w.p.length).toFixed(2) }; });
}

/* ---------- Распознавание ---------- */
// run: { encoder, decoder, joint } — функции вида (входы) => выходы, Tensor — тип данных той же библиотеки
export async function recognize(x, { run, Tensor, vocab }) {
  if (x.length < 1600) return []; const { data, frames } = melOf(x), enc = await run.encoder({ audio_signal: new Tensor("float32", data, [1, MEL, frames]), length: new Tensor("int64", BigInt64Array.of(BigInt(frames)), [1]) });
  const e = enc.encoded, D = e.dims[1], L = Math.min(e.dims[2], Number(enc.encoded_len.data[0])), blank = vocab.length - 1, pieces = [], times = [], sure = [], zero = () => new Tensor("float32", new Float32Array(HID), [1, 1, HID]); let last = blank, h = zero(), c = zero(), dec = null, next = null, n = 0;
  for (let t = 0; t < L; ) {
    if (!dec) { const r = await run.decoder({ x: new Tensor("int64", BigInt64Array.of(BigInt(last)), [1, 1]), "h.1": h, "c.1": c }); dec = new Tensor("float32", Float32Array.from(r.dec.data), [1, HID, 1]); next = [r.h, r.c]; }
    const f = new Float32Array(D); for (let i = 0; i < D; i++) f[i] = e.data[i * e.dims[2] + t]; const j = (await run.joint({ enc: new Tensor("float32", f, [1, D, 1]), dec })).joint.data; let k = 0; for (let i = 1; i < j.length; i++) if (j[i] > j[k]) k = i;
    if (k !== blank) { let s = 0; for (const v of j) s += Math.exp(v - j[k]); pieces.push(vocab[k]); times.push(t * FRAME); sure.push(1 / s); last = k; [h, c] = next; dec = null; if (++n < MANY) continue; }
    t++; n = 0;
  }
  return joinPieces(pieces, times, sure, x.length / RATE);
}
