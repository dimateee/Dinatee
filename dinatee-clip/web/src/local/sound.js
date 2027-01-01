// Обработка звука без браузерных функций: эти расчёты проверяются обычными тестами
export const join = (parts) => { const r = new Float32Array(parts.reduce((a, p) => a + p.length, 0)); let i = 0; for (const p of parts) { r.set(p, i); i += p.length; } return r; };

// Громкость по шагам, в децибелах: та же шкала, что на сервере
export function meter(step) {
  const sum = [], cnt = [];
  return { add(ch, rate, t) { const n = ch[0].length; for (let i = 0; i < n; i++) { const k = Math.floor((t + i / rate) / step); if (k < 0) continue; let v = 0; for (const c of ch) v += c[i]; v /= ch.length; sum[k] = (sum[k] || 0) + v * v; cnt[k] = (cnt[k] || 0) + 1; } }, done: () => Array.from(sum, (s, i) => 10 * Math.log10((s || 0) / (cnt[i] || 1) + 1e-9)) };
}

// Ускорение без изменения голоса (WSOLA): куски звука сдвигаются туда, где волна совпадает с предыдущим
export function stretch(channels, speed, rate = 48000) {
  if (speed === 1) return channels; const win = Math.round(rate * 0.04), hop = win >> 1, seek = Math.round(rate * 0.01), len = channels[0].length, out = Math.round(len / speed), mono = channels.length > 1 ? channels[0].map((v, i) => (v + channels[1][i]) / 2) : channels[0];
  const res = channels.map(() => new Float32Array(out + win)), w = Float32Array.from({ length: win }, (_, i) => 0.5 - 0.5 * Math.cos((2 * Math.PI * i) / win)); let prev = 0;
  for (let o = 0; o < out; o += hop) {
    const want = Math.round(o * speed); let best = want;
    if (o) { let top = -Infinity; for (let d = -seek; d <= seek; d += 4) { const p = want + d; if (p < 0 || p + hop >= len) continue; let c = 0, e = 1e-9; for (let i = 0; i < hop; i += 8) { const a = mono[p + i]; c += a * (mono[prev + hop + i] || 0); e += a * a; } c /= Math.sqrt(e); if (c > top) { top = c; best = p; } } }
    for (const [k, c] of channels.entries()) for (let i = 0; i < win && best + i < len; i++) res[k][o + i] += c[best + i] * (o === 0 && i < hop ? 1 : w[i]); prev = best;
  }
  return res.map((r) => r.subarray(0, out));
}

// Громкость по стандарту площадок (BS.1770): фильтр слуха, затем средняя громкость без тихих мест
function biquad(x, [b0, b1, b2, a1, a2]) { const y = new Float32Array(x.length); let x1 = 0, x2 = 0, y1 = 0, y2 = 0; for (let i = 0; i < x.length; i++) { const v = b0 * x[i] + b1 * x1 + b2 * x2 - a1 * y1 - a2 * y2; x2 = x1; x1 = x[i]; y2 = y1; y1 = v; y[i] = v; } return y; }
export function lufs(channels, rate = 48000) { // коэффициенты даны для 48 кГц
  const k = channels.map((c) => biquad(biquad(c, [1.53512485958697, -2.69169618940638, 1.19839281085285, -1.69065929318241, 0.73248077421585]), [1, -2, 1, -1.99004745483398, 0.99007225036621])), n = Math.round(rate * 0.4), hop = n >> 2, pow = [];
  for (let i = 0; i + n <= k[0].length; i += hop) { let s = 0; for (const c of k) for (let j = i; j < i + n; j++) s += c[j] * c[j]; pow.push(s / n); }
  const db = (p) => -0.691 + 10 * Math.log10(p + 1e-12), mean = (l) => l.reduce((a, b) => a + b, 0) / l.length, loud = pow.filter((p) => db(p) > -70); if (!loud.length) return -Infinity;
  const gate = db(mean(loud)) - 10; return db(mean(loud.filter((p) => db(p) > gate)));
}
// Ограничитель: пики не выходят за потолок, громкость меняется плавно
export function limit(channels, top = 0.89, rate = 48000) {
  const b = Math.round(rate * 0.005), n = Math.ceil(channels[0].length / b), need = new Float32Array(n + 1).fill(1);
  for (let k = 0; k < n; k++) { let p = 0; for (const c of channels) for (let i = k * b, e = Math.min(c.length, i + b); i < e; i++) p = Math.max(p, Math.abs(c[i])); need[k] = p > top ? top / p : 1; }
  const g = need.map((_, k) => Math.min(need[Math.max(0, k - 1)], need[k], need[Math.min(n, k + 1)])); for (let k = 1; k <= n; k++) g[k] = Math.min(g[k], g[k - 1] + 0.03); for (let k = n - 1; k >= 0; k--) g[k] = Math.min(g[k], g[k + 1] + 0.25);
  for (const c of channels) for (let i = 0; i < c.length; i++) { const k = Math.floor(i / b), f = i / b - k; c[i] *= g[k] * (1 - f) + g[k + 1] * f; } return channels;
}
// Громкость под площадки: −14 LUFS, но не усиливаем тишину до шума
export function level(channels, target = -14) { const l = lufs(channels); if (!Number.isFinite(l)) return channels; const k = 10 ** (Math.min(20, target - l) / 20); for (const c of channels) for (let i = 0; i < c.length; i++) c[i] *= k; return limit(channels); }

// Делим запись на куски до 29 секунд по самым тихим местам, чтобы не резать слова. Тишину пропускаем
export function pieces(x, rate = 16000) {
  const res = [], f = rate / 10, rms = Array.from({ length: Math.ceil(x.length / f) }, (_, i) => { let s = 0; const e = Math.min(x.length, (i + 1) * f); for (let j = i * f; j < e; j++) s += x[j] * x[j]; return Math.sqrt(s / f); });
  for (let a = 0; a < rms.length; ) { let b = Math.min(rms.length, a + 290); if (b < rms.length) { let m = b; for (let i = a + 200; i < b; i++) if (rms[i] < (rms[m] ?? Infinity)) m = i; b = m; } if (Math.max(...rms.slice(a, b)) > 0.006) res.push([a * f, Math.min(x.length, b * f)]); a = Math.max(b, a + 1); }
  return res;
}
