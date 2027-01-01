// План публикаций: чистая функция без базы и часов, чтобы её было легко проверить
const DAY = 864e5;
const hash = (s) => { let h = 2166136261; for (const c of s) h = Math.imul(h ^ c.charCodeAt(0), 16777619); return (h >>> 0) / 4294967296; };
// Начало суток в часовом поясе владельца (сдвиг в минутах, Москва = 180)
export const dayStart = (ts, tz) => Math.floor((ts + tz * 6e4) / DAY) * DAY - tz * 6e4;
export const dayKey = (ts, tz) => new Date(ts + tz * 6e4).toISOString().slice(0, 10);

// Сколько роликов в день на сутки day: этапы прогрева идут подряд, этап «0 дней» бессрочный
export function perDay(acc, day, tz) {
  if (!acc.warmup?.on) return acc.perDay || 0;
  let n = Math.round((dayStart(day, tz) - dayStart(acc.warmup.since || day, tz)) / DAY);
  for (const s of acc.warmup.stages || []) { if (!s.days || n < s.days) return s.perDay; n -= s.days; }
  return acc.warmup.stages?.at(-1)?.perDay ?? acc.perDay ?? 0;
}
export function slotsFor(acc, day, tz) {
  const n = perDay(acc, day, tz); if (!n) return [];
  const from = acc.from ?? 10; let to = acc.to ?? 22; if (to <= from) to += 24;
  const len = (to - from) * 60, gap = Math.min(acc.gap ?? 60, len / n), step = len / n, d0 = dayStart(day, tz), key = dayKey(day, tz);
  return Array.from({ length: n }, (_, i) => d0 + Math.round(from * 60 + i * step + hash(`${acc.id}:${key}:${i}`) * Math.max(0, step - gap)) * 6e4);
}
// posts: уже вышедшие, идущие и закреплённые вручную. Возвращает слоты на days суток
export function buildPlan({ accounts, clips, posts = [], now, days = 30, tz = 180 }) {
  const out = [];
  for (const acc of accounts) {
    if (!acc.enabled) continue;
    const mine = posts.filter((p) => p.accountId === acc.id), used = new Set(mine.map((p) => p.clipId));
    const queue = clips.filter((c) => c.status === "ready" && !used.has(c.id) && (c.accounts ? c.accounts.includes(acc.id) : (acc.channels || []).includes(c.channelId))).sort((a, b) => b.score - a.score || a.created - b.created);
    for (let d = 0; d < days; d++) {
      const day = dayStart(now, tz) + d * DAY, busy = mine.filter((p) => dayStart(p.at, tz) === day);
      let free = slotsFor(acc, day, tz);
      for (const b of busy) { if (!free.length) break; const i = free.reduce((m, s, j) => (Math.abs(s - b.at) < Math.abs(free[m] - b.at) ? j : m), 0); free.splice(i, 1); }
      for (const at of free) if (at > now) { const c = queue.shift(); out.push({ accountId: acc.id, clipId: c?.id ?? null, at }); }
    }
  }
  return out.sort((a, b) => a.at - b.at);
}
