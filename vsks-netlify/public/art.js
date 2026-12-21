'use strict';
/* Иконки, иллюстрация и небольшие эффекты интерфейса */

// Линейные иконки 24×24 (цвет берётся из currentColor)
const ICON_PATHS = {
  home: '<path d="M3 10.5 12 3l9 7.5V20a1 1 0 0 1-1 1h-5v-6H9v6H4a1 1 0 0 1-1-1z"/>',
  admin: '<path d="M4 21v-7M4 10V3M12 21v-9M12 8V3M20 21v-5M20 12V3M1 14h6M9 8h6M17 16h6"/>',
  clock: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',
  check: '<rect x="3" y="3" width="18" height="18" rx="3"/><path d="m8 12 3 3 5-6"/>',
  shield: '<path d="M12 3 20 6v6c0 5-3.5 8-8 9-4.5-1-8-4-8-9V6z"/><path d="m9 12 2 2 4-4"/>',
  award: '<circle cx="12" cy="9" r="6"/><path d="M8.5 14 7 22l5-3 5 3-1.5-8"/>',
  calendar: '<rect x="3" y="5" width="18" height="16" rx="2"/><path d="M3 10h18M8 3v4M16 3v4"/>',
  flag: '<path d="M5 21V4M5 4h11l-2 4 2 4H5"/>',
  book: '<path d="M4 19V5a2 2 0 0 1 2-2h13v16H6a2 2 0 0 0-2 2 2 2 0 0 0 2 2h13"/><path d="M8 7h7"/>',
  camera: '<path d="M3 8a2 2 0 0 1 2-2h2l2-2h6l2 2h2a2 2 0 0 1 2 2v10a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/><circle cx="12" cy="13" r="4"/>',
  users: '<circle cx="9" cy="8" r="4"/><path d="M2 21v-1a6 6 0 0 1 6-6h2a6 6 0 0 1 6 6v1M16 4a4 4 0 0 1 0 8M22 21v-1a6 6 0 0 0-4-5.6"/>',
  user: '<circle cx="12" cy="8" r="4"/><path d="M4 21v-1a7 7 0 0 1 7-7h2a7 7 0 0 1 7 7v1"/>',
  help: '<circle cx="12" cy="12" r="9"/><path d="M9.5 9a2.5 2.5 0 1 1 3.5 2.3c-.6.3-1 .9-1 1.6V14M12 17.5v.01"/>',
  logout: '<path d="M15 3h4a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2h-4M10 17l-5-5 5-5M5 12h12"/>',
  plus: '<path d="M12 5v14M5 12h14"/>',
  info: '<circle cx="12" cy="12" r="9"/><path d="M12 11v6M12 7.5v.01"/>',
  alert: '<path d="M12 3 2 20h20z"/><path d="M12 10v4M12 17v.01"/>',
  library: '<path d="M4 4h4v16H4zM10 4h4v16h-4z"/><path d="m16 5.5 3.6-1 3.4 14.6-3.6 1z"/>',
  search: '<circle cx="11" cy="11" r="7"/><path d="m20 20-4-4"/>',
};
function icon(name, cls) {
  const s = document.createElement('span');
  s.className = 'ico ' + (cls || '');
  s.setAttribute('aria-hidden', 'true');
  s.innerHTML = `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">${ICON_PATHS[name] || ''}</svg>`;
  return s;
}

// Иллюстрация: вертолёт со спасателем на тросе
const ART = {
  helicopter: `<svg viewBox="0 0 220 150" class="art-heli" aria-hidden="true">
    <g class="heli-body">
      <g class="rotor"><rect x="40" y="18" width="140" height="4" rx="2" fill="currentColor"/></g>
      <rect x="107" y="18" width="6" height="16" fill="currentColor"/>
      <path d="M60 40 Q62 32 80 32 L150 32 Q178 32 182 58 L182 66 Q182 74 172 74 L76 74 Q60 74 60 60 Z" fill="#f26a1b"/>
      <path d="M150 36 Q172 38 176 58 L150 58 Z" fill="#cfe3ff"/>
      <rect x="90" y="40" width="16" height="13" rx="2" fill="#cfe3ff"/><rect x="114" y="40" width="16" height="13" rx="2" fill="#cfe3ff"/>
      <rect x="60" y="57" width="122" height="5" fill="#fff" opacity=".9"/>
      <path d="M60 46 L18 40 L14 34 L8 34 L12 52 L60 58 Z" fill="#f26a1b"/>
      <rect x="84" y="74" width="4" height="10" fill="currentColor"/><rect x="150" y="74" width="4" height="10" fill="currentColor"/>
      <rect x="74" y="84" width="92" height="4" rx="2" fill="currentColor"/>
      <circle cx="80" cy="50" r="7" fill="#fff"/><path d="M80 45 L84 53 L76 53 Z" fill="#1f4fbf"/>
      <g class="rope"><line x1="120" y1="74" x2="120" y2="128" stroke="currentColor" stroke-width="1.5" stroke-dasharray="3 2"/>
        <circle cx="120" cy="131" r="5" fill="#f26a1b"/><rect x="115" y="135" width="10" height="12" rx="3" fill="currentColor"/></g>
    </g></svg>`,
};
function art(name, cls) {
  const s = document.createElement('span');
  s.className = 'art ' + (cls || '');
  s.innerHTML = ART[name] || ''; // только статические SVG из этого файла
  return s;
}

// Пустое состояние и загрузка
function empty(text, iconName = 'info') {
  const el = document.createElement('div');
  el.className = 'empty';
  el.append(icon(iconName, 'empty-ico'), document.createElement('div'));
  el.lastChild.textContent = text;
  return el;
}
function loader() {
  const el = document.createElement('div');
  el.className = 'loader';
  el.append(document.createElement('i'));
  return el;
}

const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

// Лёгкая «волна» от нажатия на кнопку
document.addEventListener('pointerdown', e => {
  const b = e.target.closest('.btn, .seg button, .tabs button');
  if (!b || reduceMotion) return;
  const r = b.getBoundingClientRect(); const s = Math.max(r.width, r.height) * 2;
  const rip = document.createElement('span');
  rip.className = 'ripple';
  rip.style.cssText = `width:${s}px;height:${s}px;left:${e.clientX - r.left - s / 2}px;top:${e.clientY - r.top - s / 2}px`;
  b.append(rip); setTimeout(() => rip.remove(), 500);
});

// Плавный счёт чисел в показателях
function countUp(root) {
  if (reduceMotion) return;
  root.querySelectorAll('.stat').forEach(el => {
    const m = el.textContent.match(/^(\d+)(.*)$/); if (!m) return;
    const target = +m[1], rest = m[2]; if (!target) return;
    const t0 = performance.now(), dur = 500;
    const tick = now => {
      const k = Math.min(1, (now - t0) / dur);
      el.textContent = Math.round(target * (1 - Math.pow(1 - k, 3))) + rest;
      if (k < 1) requestAnimationFrame(tick);
    };
    requestAnimationFrame(tick);
  });
}
