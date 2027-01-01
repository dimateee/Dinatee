// Нарисованная «запись стрима»: нужна, чтобы настроить монтаж до первой настоящей записи
import { rng } from "./hypno.js";
const LOOKS = [["#3a1420", "#ff9a5a", "#15151b", "#2b1a14", "#e9b48d"], ["#102038", "#5ab4ff", "#2b4f7a", "#5b3a22", "#f0c3a0"], ["#221038", "#c07bff", "#3d2b5c", "#111114", "#d9a07a"], ["#0f2a26", "#5affc4", "#1d3b36", "#8a4b1e", "#f3cdb0"]];
export function drawCam(c, x, y, w, h, t, seed = 1) {
  const [room, lamp, hoodie, hair, skin] = LOOKS[seed % LOOKS.length], r = rng(seed * 77), o = r() * 9;
  c.save(); c.beginPath(); c.rect(x, y, w, h); c.clip(); c.translate(x + w / 2, y + h / 2); const s = Math.max(w / 1600, h / 900); c.scale(s, s);
  let g = c.createLinearGradient(-800, -450, 800, 450); g.addColorStop(0, room); g.addColorStop(1, "#0b0910"); c.fillStyle = g; c.fillRect(-900, -900, 1800, 1800);
  const E = (px, py, rx, ry, f, a = 0) => { c.fillStyle = f; c.beginPath(); c.ellipse(px, py, rx, ry, a, 0, 7); c.fill(); };
  const lampX = seed % 2 ? 470 : -470; g = c.createRadialGradient(lampX, -130, 10, lampX, -130, 620); g.addColorStop(0, lamp); g.addColorStop(0.25, lamp + "88"); g.addColorStop(1, lamp + "00"); c.globalAlpha = 0.75 + 0.03 * Math.sin(t * 3); c.fillStyle = g; c.fillRect(-900, -900, 1800, 1800); c.globalAlpha = 1;
  c.fillStyle = "#00000055"; c.fillRect(-lampX - 210, -190, 420, 16); for (let i = 0; i < 8; i++) { c.fillStyle = ["#00000066", lamp + "66", "#ffffff22"][i % 3]; const bh = 70 + r() * 60; c.fillRect(-lampX - 190 + i * 34, -190 - bh, 24 + r() * 8, bh); }
  c.fillStyle = "#1a1014"; c.fillRect(lampX - 8, -60, 16, 420); c.fillStyle = "#fff1d6"; c.beginPath(); c.moveTo(lampX - 50, -210); c.lineTo(lampX + 50, -210); c.lineTo(lampX + 78, -60); c.lineTo(lampX - 78, -60); c.fill();
  // Кресло и человек
  c.fillStyle = "#08080b"; c.beginPath(); c.roundRect(-190, -150, 380, 700, 90); c.fill();
  const bob = Math.sin(t * 2.1 + o) * 9 + Math.sin(t * 5.3) * 3, tilt = Math.sin(t * 1.3 + o) * 0.05; c.fillStyle = hoodie; c.beginPath(); c.moveTo(-330, 520); c.bezierCurveTo(-320, 230, -190, 190, -80, 165); c.lineTo(80, 165); c.bezierCurveTo(190, 190, 320, 230, 330, 520); c.fill(); E(0, 180, 92, 34, "#00000044");
  c.translate(0, bob); c.rotate(tilt); c.fillStyle = skin; c.fillRect(-46, 90, 92, 92); E(0, 112, 62, 26, "#00000033"); E(0, 0, 112, 140, skin);
  c.fillStyle = hair; c.beginPath(); c.moveTo(-122, 10); c.bezierCurveTo(-150, -190, 150, -190, 122, 10); c.bezierCurveTo(110, -60, 60, -84, 10, -70); c.bezierCurveTo(-50, -60, -100, -66, -122, 10); c.fill();
  const blink = (t * 0.9 + o) % 3.1 < 0.12 ? 1 : 11; for (const e of [-42, 42]) { E(e, 2, 17, blink, "#fff"); if (blink > 2) E(e + Math.sin(t * 0.9) * 5, 3, 8, 9, "#16121a"); c.fillStyle = hair; c.fillRect(e - 22, -32 + Math.sin(t * 4) * 2, 44, 8); }
  E(0, 64, 26, 5 + 15 * Math.abs(Math.sin(t * 7.3) * Math.sin(t * 2.7)), "#5b1c22"); c.strokeStyle = "#0b0b0f"; c.lineWidth = 22; c.beginPath(); c.arc(0, -14, 134, Math.PI * 1.04, Math.PI * 1.96); c.stroke(); for (const e of [-126, 126]) { c.fillStyle = "#0b0b0f"; c.beginPath(); c.roundRect(e - 24, -42, 48, 96, 20); c.fill(); E(e, 6, 7, 22, lamp); }
  c.rotate(-tilt); c.translate(0, -bob); c.strokeStyle = "#0a0a0d"; c.lineWidth = 20; c.beginPath(); c.moveTo(-620, 460); c.lineTo(-380, 210); c.lineTo(-170, 190); c.stroke(); c.fillStyle = "#121217"; c.beginPath(); c.roundRect(-190, 120, 84, 130, 36); c.fill(); c.fillStyle = "#ff3b3b"; c.fillRect(-176, 226, 56, 5);
  g = c.createLinearGradient(0, 300, 0, 450); g.addColorStop(0, "#00000000"); g.addColorStop(1, `hsla(${200 + 60 * Math.sin(t)} 90% 60% / .22)`); c.fillStyle = g; c.fillRect(-900, 300, 1800, 160); c.restore();
}
export function drawGame(c, x, y, w, h, t, seed = 1) {
  c.save(); c.beginPath(); c.rect(x, y, w, h); c.clip(); c.translate(x, y); const u = h / 100, W = w / u; c.scale(u, u);
  const g = c.createLinearGradient(0, 0, 0, 100); g.addColorStop(0, "#1b2a5c"); g.addColorStop(0.7, "#e8746a"); g.addColorStop(1, "#ffc27a"); c.fillStyle = g; c.fillRect(0, 0, W, 100); c.fillStyle = "#ffe9b8"; c.beginPath(); c.arc(W * 0.7, 56, 11, 0, 7); c.fill();
  for (const [sp, base, amp, col] of [[4, 62, 14, "#4a3a72"], [11, 72, 10, "#2f2853"]]) { c.fillStyle = col; c.beginPath(); c.moveTo(0, 100); for (let i = 0; i <= W + 4; i += 4) { const q = (i + t * sp) * 0.06 + seed; c.lineTo(i, base - amp * Math.abs(Math.sin(q) * Math.cos(q * 0.43))); } c.lineTo(W, 100); c.fill(); }
  c.fillStyle = "#17132e"; c.fillRect(0, 86, W, 14); c.fillStyle = "#3df2b0"; c.fillRect(0, 85, W, 1.4);
  const sp = 42; for (let i = 0; i < 9; i++) { const k = i * 38 + 30 - ((t * sp) % 38); const id = Math.floor((t * sp) / 38) + i; const bh = 7 + ((id * 7919) % 9); c.fillStyle = "#ff3d6e"; c.fillRect(k, 85 - bh, 6, bh); c.fillStyle = "#ffe14a"; c.beginPath(); c.arc(k + 22, 60 - ((id * 31) % 14), 2, 0, 7); c.fill(); }
  const ph = ((t * sp + 8) % 38) / 38, jump = Math.sin(Math.PI * Math.min(1, Math.max(0, (ph - 0.35) / 0.6))) * 24; c.translate(30, 80 - jump); c.rotate(jump ? t * 5 : 0); c.fillStyle = "#fff"; c.fillRect(-5, -5, 10, 10); c.fillStyle = "#17132e"; c.fillRect(0.5, -2, 1.6, 3); c.fillRect(3, -2, 1.6, 3); c.restore();
}
