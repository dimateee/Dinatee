'use strict';
/* Иллюстрации (SVG) и визуальные эффекты: конфетти, «волна» от нажатия, счётчики */

const ART = {
  // Вертолёт с вращающимся винтом и спасателем на тросе
  helicopter: `<svg viewBox="0 0 220 150" class="art art-heli" aria-hidden="true">
    <g class="heli-body">
      <g class="rotor"><rect x="40" y="18" width="140" height="5" rx="2.5" fill="#1b2a4a"/><rect x="108" y="10" width="5" height="20" rx="2" fill="#1b2a4a"/></g>
      <rect x="106" y="22" width="9" height="12" fill="#1b2a4a"/>
      <path d="M60 40 Q62 32 80 32 L150 32 Q178 32 182 58 L182 66 Q182 74 172 74 L76 74 Q60 74 60 60 Z" fill="#f07a1a"/>
      <path d="M150 36 Q172 38 176 58 L150 58 Z" fill="#bfe3ff"/>
      <rect x="90" y="40" width="16" height="14" rx="3" fill="#bfe3ff"/><rect x="114" y="40" width="16" height="14" rx="3" fill="#bfe3ff"/>
      <rect x="60" y="56" width="122" height="6" fill="#1d4fa3"/>
      <path d="M60 46 L18 40 L14 34 L8 34 L12 52 L60 58 Z" fill="#f07a1a"/>
      <circle cx="11" cy="38" r="9" fill="none" stroke="#1b2a4a" stroke-width="2" class="tail-rotor"/>
      <rect x="84" y="74" width="4" height="10" fill="#1b2a4a"/><rect x="150" y="74" width="4" height="10" fill="#1b2a4a"/>
      <rect x="74" y="84" width="92" height="4" rx="2" fill="#1b2a4a"/>
      <circle cx="80" cy="50" r="7" fill="#fff"/><path d="M80 45 L84 53 L76 53 Z" fill="#1d4fa3"/>
      <g class="rope"><line x1="120" y1="74" x2="120" y2="128" stroke="#1b2a4a" stroke-width="1.5" stroke-dasharray="3 2"/>
        <circle cx="120" cy="131" r="5" fill="#f07a1a"/><rect x="115" y="135" width="10" height="12" rx="3" fill="#1d4fa3"/></g>
    </g></svg>`,

  lifebuoy: `<svg viewBox="0 0 100 100" class="art" aria-hidden="true">
    <circle cx="50" cy="50" r="38" fill="none" stroke="#fff" stroke-width="20"/>
    <circle cx="50" cy="50" r="38" fill="none" stroke="#f04e3e" stroke-width="20" stroke-dasharray="29.8 29.8" transform="rotate(-22 50 50)"/>
    <circle cx="50" cy="50" r="48" fill="none" stroke="#1b2a4a" stroke-width="2" opacity=".25"/>
    <circle cx="50" cy="50" r="28" fill="none" stroke="#1b2a4a" stroke-width="2" opacity=".25"/></svg>`,

  firstaid: `<svg viewBox="0 0 100 100" class="art" aria-hidden="true">
    <rect x="36" y="14" width="28" height="14" rx="4" fill="none" stroke="#1b2a4a" stroke-width="5"/>
    <rect x="10" y="24" width="80" height="62" rx="12" fill="#ef4444"/>
    <rect x="43" y="38" width="14" height="36" rx="3" fill="#fff"/><rect x="32" y="49" width="36" height="14" rx="3" fill="#fff"/></svg>`,

  knot: `<svg viewBox="0 0 120 100" class="art" aria-hidden="true">
    <path d="M5 70 C30 70 40 20 60 20 C82 20 82 60 60 60 C40 60 45 30 70 34 C95 38 95 80 115 80" fill="none" stroke="#f59e0b" stroke-width="9" stroke-linecap="round"/>
    <path d="M5 70 C30 70 40 20 60 20 C82 20 82 60 60 60 C40 60 45 30 70 34 C95 38 95 80 115 80" fill="none" stroke="#fff" stroke-width="2" stroke-dasharray="4 6" stroke-linecap="round" opacity=".7"/></svg>`,

  medal: `<svg viewBox="0 0 100 110" class="art" aria-hidden="true">
    <path d="M30 4 L46 44 L34 48 L18 8 Z" fill="#1d4fa3"/><path d="M70 4 L54 44 L66 48 L82 8 Z" fill="#ef4444"/>
    <circle cx="50" cy="70" r="30" fill="#fbbf24"/><circle cx="50" cy="70" r="22" fill="#f59e0b"/>
    <path d="M50 55 L54.5 64.5 L65 65.5 L57 72.5 L59.5 83 L50 77.5 L40.5 83 L43 72.5 L35 65.5 L45.5 64.5 Z" fill="#fff7d6"/></svg>`,

  calendar: `<svg viewBox="0 0 100 100" class="art" aria-hidden="true">
    <rect x="10" y="18" width="80" height="72" rx="12" fill="#fff" stroke="#1b2a4a" stroke-width="3"/>
    <path d="M10 30 Q10 18 22 18 L78 18 Q90 18 90 30 L90 38 L10 38 Z" fill="#8b5cf6"/>
    <rect x="28" y="8" width="6" height="18" rx="3" fill="#1b2a4a"/><rect x="66" y="8" width="6" height="18" rx="3" fill="#1b2a4a"/>
    <circle cx="30" cy="54" r="5" fill="#22c55e"/><circle cx="50" cy="54" r="5" fill="#f07a1a"/><circle cx="70" cy="54" r="5" fill="#cbd5e1"/>
    <circle cx="30" cy="72" r="5" fill="#cbd5e1"/><circle cx="50" cy="72" r="5" fill="#0ea5e9"/><circle cx="70" cy="72" r="5" fill="#cbd5e1"/></svg>`,

  waves: `<svg viewBox="0 0 1200 60" preserveAspectRatio="none" class="waves" aria-hidden="true">
    <path class="w1" d="M0 30 Q150 0 300 30 T600 30 T900 30 T1200 30 T1500 30 T1800 30 L1800 60 L0 60 Z"/>
    <path class="w2" d="M0 40 Q150 15 300 40 T600 40 T900 40 T1200 40 T1500 40 T1800 40 L1800 60 L0 60 Z"/></svg>`,
};
function art(name, cls) {
  const wrap = document.createElement('span');
  wrap.className = 'art-wrap ' + (cls || '');
  wrap.innerHTML = ART[name] || ''; // только наши статические SVG-строки
  return wrap;
}

// Иллюстрированное пустое состояние
const EMPTY_ART = ['lifebuoy', 'knot', 'firstaid', 'medal', 'calendar'];
let emptyIdx = 0;
function empty(text) {
  const el = document.createElement('div');
  el.className = 'empty';
  el.append(art(EMPTY_ART[emptyIdx++ % EMPTY_ART.length], 'float'), document.createElement('div'));
  el.lastChild.textContent = text;
  return el;
}
function loader() {
  const el = document.createElement('div');
  el.className = 'loader';
  el.append(art('lifebuoy', 'spin'));
  return el;
}

// Конфетти — для «Зачёт», «Был», «Еду», «Выполнено»
const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
let lastPointer = { x: innerWidth / 2, y: innerHeight / 2 };
document.addEventListener('pointerdown', e => { lastPointer = { x: e.clientX, y: e.clientY }; }, true);
function confetti(x = lastPointer.x, y = lastPointer.y, count = 26) {
  if (reduceMotion) return;
  const colors = ['#f07a1a', '#1d4fa3', '#22c55e', '#fbbf24', '#ec4899', '#8b5cf6', '#0ea5e9'];
  for (let i = 0; i < count; i++) {
    const p = document.createElement('i');
    p.className = 'confetti';
    const angle = Math.random() * Math.PI * 2, dist = 60 + Math.random() * 90;
    p.style.cssText = `left:${x}px;top:${y}px;background:${colors[i % colors.length]};` +
      `--dx:${Math.cos(angle) * dist}px;--dy:${Math.sin(angle) * dist - 40}px;--r:${Math.random() * 720 - 360}deg;` +
      `border-radius:${Math.random() > .5 ? '50%' : '2px'};animation-delay:${Math.random() * 60}ms`;
    document.body.append(p);
    setTimeout(() => p.remove(), 1100);
  }
  if (window.Telegram && Telegram.WebApp && Telegram.WebApp.HapticFeedback) Telegram.WebApp.HapticFeedback.impactOccurred('light');
}

// Волна от нажатия на кнопку
document.addEventListener('pointerdown', e => {
  const b = e.target.closest('.btn, .seg button, .nav button, .tabs button, .cell-btn');
  if (!b || reduceMotion) return;
  const r = b.getBoundingClientRect(); const s = Math.max(r.width, r.height) * 2;
  const rip = document.createElement('span');
  rip.className = 'ripple';
  rip.style.cssText = `width:${s}px;height:${s}px;left:${e.clientX - r.left - s / 2}px;top:${e.clientY - r.top - s / 2}px`;
  b.append(rip); setTimeout(() => rip.remove(), 600);
});

// Плавный счёт чисел в карточках
function countUp(root) {
  if (reduceMotion) return;
  root.querySelectorAll('.stat').forEach(el => {
    const m = el.textContent.match(/^(\d+)(.*)$/); if (!m) return;
    const target = +m[1], rest = m[2]; if (!target) return;
    const t0 = performance.now(), dur = 700;
    const tick = now => {
      const k = Math.min(1, (now - t0) / dur), e = 1 - Math.pow(1 - k, 3);
      el.textContent = Math.round(target * e) + rest;
      if (k < 1) requestAnimationFrame(tick);
    };
    requestAnimationFrame(tick);
  });
}
