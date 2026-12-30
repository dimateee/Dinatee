import React from "react";
import { AbsoluteFill, Audio, interpolate, random, staticFile, useCurrentFrame } from "remotion";
import { Karaoke, Word } from "../../captions/Karaoke";
import data from "../../captions/podval2b.words.json";
import { Grain } from "../../ui/Grain";
import { Icon, IconName } from "../../ui/Icons";
import { useFonts } from "../../useFonts";
import { SRYV } from "../../style/palette";
import { ALL_IN, Bubble, Cam, guestEntry, lerpCam, NameTag, PodvalState, PodvalWorld, toScreen, W_FLOOR, W_GROUND } from "../../scenes/Podval";

/*
 * «Подвал на восьмерых». Серия 2 (ветка TikTok) — «Впускаем». Тётя Света с детьми входит за 2 минуты до удара,
 * удар, правила первых часов на десятерых; ночью у Сони приступ — ингалятор на 5 этаже. Выбор «сейчас / ждём».
 */
export const FPS = 30;
const WORDS = (data as { words: Word[] }).words;
const VOICE_END = WORDS[WORDS.length - 1].end, TAIL = 1.6;
export const PODVAL2B_FRAMES = Math.round((VOICE_END + TAIL) * FPS);
const norm = (s: string) => s.toLowerCase().replace(/ё/g, "е").replace(/[^a-zа-я0-9-]/g, "");
const W = (w: string, n = 1) => {
  let k = 0;
  for (const x of WORDS) if (norm(x.word) === norm(w) && ++k === n) return x.start;
  throw new Error(`Слово «${w}» #${n} не найдено`);
};
const idxOf = (w: string, n = 1) => {
  let k = 0;
  for (let i = 0; i < WORDS.length; i++) if (norm(WORDS[i].word) === norm(w) && ++k === n) return i;
  throw new Error(`Слово «${w}» #${n} не найдено`);
};
const REPL: [string, number, string][] = [["шестьдесят", 1, "60"], ["два", 1, "2"], ["три", 1, "3"], ["семь", 1, "7"], ["десять", 2, "10"], ["сто.", 1, "100."],
  ["семь", 2, "7"], ["десять", 3, "10"], ["семь", 3, "7"]];
const CW = (() => {
  const out = WORDS.map((w) => ({ ...w }));
  for (const [w, n, t] of REPL) { try { out[idxOf(w, n)].word = t; } catch { /* нет слова */ } }
  return out;
})();
const ACC: [string, number, "yellow" | "red"][] = [
  ["«впускаем».", 1, "yellow"], ["минуты.", 1, "red"], ["десять.", 1, "yellow"], ["ноль.", 1, "red"], ["сутки.", 1, "yellow"], ["пыль.", 1, "red"],
  ["дня.", 1, "yellow"], ["очереди.", 1, "yellow"], ["свистом.", 1, "red"], ["этаже.", 1, "red"], ["опасная.", 1, "red"], ["«сейчас»", 1, "red"], ["«ждём».", 1, "yellow"],
];
const ACCENTS = Object.fromEntries(ACC.flatMap(([w, n, c]) => { try { return [[idxOf(w, n), c]]; } catch { return []; } })) as Record<number, "yellow" | "red">;

const ramp = (t: number, a: number, len = 0.35) => Math.min(1, Math.max(0, (t - a) / len));

/* ---------- Ключевые моменты ---------- */
const tOpen = W("засов", 1), tDoor = W("пороге"), tTwo = W("две"), tIn = W("дверь", 1) - 0.2, tTen = W("десять", 1), tZina = W("зина"), tCat = W("барсик");
const tZero = W("ноль."), tLamp = W("лампа"), tTorch = W("включаем"), tR1 = W("правило", 1), tOut = W("снаружи"), tR2 = W("правило", 2), tVit = W("витя", 2),
  tEnough = W("хватит"), tR3 = W("правило", 3), tBatt = W("батарейки"), tR4 = W("правило", 4), tVoice = W("оставайтесь"), tSeven = W("семь", 1),
  tDays = W("двое"), tNight = W("ночь."), tWheeze = W("соня", 2), tBag = W("света", 2), tPale = W("бледнеет"), tInh = W("ингалятор"), tFloor5 = W("пятом"),
  tUpper = W("верхние"), tDust = W("пыль", 2), tLater = W("через", 3), tAttack = W("приступ"), tChoice = W("идешь"), tWrite = W("пиши:"), tNext = W("следующая");

/* Гости: со ступенек (как в кадре «стоят на лестнице») — в подвал */
const ENTRIES: Record<string, number> = { ...ALL_IN, sveta: guestEntry(tIn, 1790), misha: guestEntry(tIn + 0.25, 1860), sonya: guestEntry(tIn + 0.5, 1910) };

/* ---------- Камера ---------- */
const WIDE: Cam = { x: 1000, y: 760, z: 0.72 };
const HOUSE: Cam = { x: 1050, y: 120, z: 0.46 };
const CAM: [number, Cam][] = [
  [0, { x: 1760, y: 830, z: 1.25 }], [tDoor, { x: 1800, y: 780, z: 1.35 }], [tIn, { x: 1250, y: 860, z: 0.95 }], [tTen, { x: 1000, y: 820, z: 0.82 }],
  [tZina, { x: 430, y: 860, z: 1.2 }], [tCat, { x: 480, y: 950, z: 1.8 }],
  [tZero, WIDE], [tR1, { x: 800, y: 600, z: 0.8 }], [tR2, { x: 860, y: 870, z: 1.15 }], [tR3, { x: 1150, y: 860, z: 1.1 }], [tBatt, { x: 380, y: 870, z: 1.25 }],
  [tR4, { x: 1010, y: 880, z: 1.3 }], [tSeven, { x: 900, y: 800, z: 0.95 }],
  [tNight, { x: 720, y: 920, z: 1.7 }], [tBag, { x: 770, y: 880, z: 1.35 }], [tInh, { x: 1500, y: 300, z: 0.62 }], [tFloor5, { x: 1835, y: -560, z: 1.0 }],
  [tUpper, HOUSE], [tAttack, { x: 720, y: 920, z: 1.75 }], [tChoice, { x: 860, y: 860, z: 0.9 }],
];
const MOVE = 1.3;
const camAt = (t: number): Cam => {
  let cur = CAM[0][1];
  for (let i = 1; i < CAM.length; i++) { const [ta, c] = CAM[i]; if (t < ta) break; cur = lerpCam(cur, c, (t - ta) / MOVE); }
  if (t >= tZero && t < tZero + 1.6) {
    const k = 1 - (t - tZero) / 1.6, f = Math.round(t * FPS);
    cur = { ...cur, x: cur.x + (random(`sx${f}`) - 0.5) * 40 * k, y: cur.y + (random(`sy${f}`) - 0.5) * 30 * k };
  }
  return cur;
};

const stateAt = (t: number): PodvalState => ({
  siren: t < tZero ? 0.35 : 0, film: 1, tape: 1, bags: 1, oilcloth: 1, buckets: 1, pots: 1, bath: 1, toilet: 1,
  doorClosed: t < tOpen ? 1 : t < tIn + 1.5 ? 1 - ramp(t, tOpen, 0.5) : ramp(t, tIn + 1.5, 0.4),
  knock: t < tOpen ? 1 : 0, guests: t < tIn ? 1 : 0,
  power: t < tLamp ? 1 : 0, plaster: t >= tZero && t < tZero + 3 ? 1 - (t - tZero) / 3 : 0,
  torches: ramp(t, tTorch, 0.2), groundDust: ramp(t, tOut - 0.3, 1.2), radio: ramp(t, tVoice - 1.2, 0.4),
  vityaPhone: t >= tVit && t < tR3, zinaJar: (t >= tZina && t < tCat) || (t >= tBatt && t < tR4),
  sonyaWheeze: t >= tWheeze && t < tChoice ? 1 : 0, svetaBag: t >= tBag && t < tUpper ? (t >= tPale ? 2 : 1) : 0,
});
const shelterLabel = (t: number) => {
  if (t < tZero) {
    const s = Math.max(0, Math.round(interpolate(t, [tTwo, tZero], [120, 0], { extrapolateLeft: "clamp", extrapolateRight: "clamp" })));
    return { label: "ДО УДАРА", value: `${String(Math.floor(s / 60)).padStart(2, "0")}:${String(s % 60).padStart(2, "0")}`, red: true };
  }
  if (t >= tNight) return { label: "В ПОДВАЛЕ", value: "НОЧЬ 1", red: false };
  const h = Math.max(1, Math.round(interpolate(t, [tZero, tSeven, tNight], [1, 7, 12], { extrapolateRight: "clamp" })));
  return { label: "В ПОДВАЛЕ", value: `${h} Ч`, red: false };
};

const Card: React.FC<{ k: number; y: number; children: React.ReactNode; color?: string }> = ({ k, y, children, color = "#5AA9FF" }) => (
  <div style={{ position: "absolute", left: 90, right: 90, top: y, opacity: k, transform: `scale(${0.92 + 0.08 * k})`, padding: "22px 30px", borderRadius: 24,
    background: "rgba(14,17,24,0.92)", border: `4px solid ${color}`, boxShadow: `0 0 30px ${color}55`, display: "flex", flexDirection: "column", gap: 12, alignItems: "center" }}>{children}</div>
);
const Big: React.FC<{ c?: string; s?: number; children: React.ReactNode }> = ({ c = "#FFFFFF", s = 56, children }) => (
  <div style={{ fontFamily: "Inter Display", fontWeight: 900, fontSize: s, lineHeight: 1.05, color: c, textAlign: "center" }}>{children}</div>
);
const Stamp: React.FC<{ k: number; text: string; color: string; y: number; rot?: number; size?: number }> = ({ k, text, color, y, rot = -6, size = 60 }) => (
  <div style={{ position: "absolute", left: 0, right: 0, top: y, display: "flex", justifyContent: "center", opacity: k }}>
    <div style={{ transform: `rotate(${rot}deg) scale(${1.5 - 0.5 * k})`, border: `8px solid ${color}`, borderRadius: 16, padding: "6px 28px", background: "rgba(14,17,24,0.65)",
      fontFamily: "Inter Display", fontWeight: 900, fontSize: size, lineHeight: 1, color, textShadow: `0 0 20px ${color}88`, whiteSpace: "nowrap" }}>{text}</div>
  </div>
);
const Pill: React.FC<{ icon: IconName; text: string; color: string; hi?: number }> = ({ icon, text, color, hi = 0 }) => (
  <div style={{ display: "flex", alignItems: "center", gap: 12, padding: "10px 20px", borderRadius: 14, background: "rgba(14,17,24,0.86)", border: `3px solid ${color}`,
    transform: `scale(${1 + 0.12 * hi})`, boxShadow: hi > 0 ? `0 0 24px ${color}` : "none" }}>
    <Icon name={icon} color={color} size={38} />
    <div style={{ fontFamily: "JetBrains Mono", fontWeight: 700, fontSize: 40, lineHeight: 1, color: "#FFFFFF" }}>{text}</div>
  </div>
);

/* Окно квартиры тёти Светы: 5 этаж, у подъезда */
const WIN5 = { x: 1790, y: -680, w: 90, h: 120 };

export const Podval2b: React.FC<{ withAudio?: boolean }> = ({ withAudio = true }) => {
  useFonts();
  const frame = useCurrentFrame();
  const t = frame / FPS;
  const cam = camAt(t);
  const st = stateAt(t);
  const scr = (x: number, y: number) => toScreen(cam, x, y);
  const win = (a: number, b: number, len = 0.3) => Math.min(ramp(t, a, len), 1 - ramp(t, b - len, len));
  const lab = shelterLabel(t);
  const flash = t >= tZero && t < tZero + 0.5 ? 1 - (t - tZero) / 0.5 : 0;
  const T = `translate(540 760) scale(${cam.z}) translate(${-cam.x} ${-cam.y})`;
  const people = t < tTen ? 7 : 10;
  const pop = t >= tTen && t < tTen + 0.5 ? 1 - (t - tTen) / 0.5 : 0;
  const house = win(tInh, tAttack, 0.4);
  return (
    <AbsoluteFill style={{ backgroundColor: "#07090D" }}>
      <PodvalWorld frame={frame} cam={cam} st={st} entries={ENTRIES} />
      {/* поверх мира: свист Сони, путь на 5 этаж, верхние этажи */}
      <svg viewBox="0 0 1080 1920" width={1080} height={1920} style={{ position: "absolute", inset: 0 }}>
        <g transform={T}>
          {st.sonyaWheeze ? [0, 1, 2].map((i) => {
            const ph = (frame / 14 + i / 3) % 1;
            return <path key={i} d={`M ${742 + ph * 60} ${W_FLOOR - 236 - ph * 30} q 10 -8 20 0 t 20 0 t 20 0`} stroke="#BFE3FF" strokeWidth={5} fill="none" strokeLinecap="round" opacity={(1 - ph) * 0.9} />;
          }) : null}
          {house > 0 && (
            <g opacity={house}>
              {/* верхние этажи — красная зона, подвал — зелёная */}
              <rect x={100} y={-740} width={1800} height={510} fill={SRYV.fail} opacity={0.22 * ramp(t, tUpper, 0.4)} />
              <rect x={60} y={600} width={1640} height={460} fill={SRYV.progress} opacity={0.16 * ramp(t, tUpper, 0.4)} />
              {/* пыль оседает на крышу */}
              {t >= tDust - 0.3 && Array.from({ length: 50 }, (_, k) => {
                const ph = (frame * 0.012 + random(`rd${k}`)) % 1;
                return <circle key={k} cx={60 + random(`rx${k}`) * 1900} cy={-1500 + ph * 760} r={7} fill="#C9BFAE" opacity={(1 - ph * 0.6) * ramp(t, tDust - 0.3, 0.6)} />;
              })}
              {/* путь: дверь подвала → подъезд → 5 этаж */}
              <path d={`M 1690 ${W_FLOOR - 120} L 1840 ${W_GROUND - 40} L 1840 ${WIN5.y + WIN5.h / 2}`} stroke="#E8C547" strokeWidth={14} strokeDasharray="34 24"
                strokeDashoffset={-frame * 4} fill="none" opacity={ramp(t, tInh + 0.5, 0.5)} />
              <rect x={WIN5.x - 12} y={WIN5.y - 12} width={WIN5.w + 24} height={WIN5.h + 24} fill="none" stroke="#E8C547" strokeWidth={10}
                opacity={0.6 + 0.4 * Math.sin(frame / 4)} />
              {/* ингалятор в окне */}
              <g transform={`translate(${WIN5.x + WIN5.w / 2} ${WIN5.y + WIN5.h / 2 + 10}) scale(1.4)`}>
                <rect x={-12} y={-30} width={24} height={44} rx={8} fill="#4A90D9" stroke="#1A2A40" strokeWidth={3} />
                <rect x={-12} y={10} width={34} height={16} rx={5} fill="#E6ECF5" stroke="#1A2A40" strokeWidth={3} />
              </g>
            </g>
          )}
        </g>
      </svg>
      {flash > 0 && <div style={{ position: "absolute", inset: 0, background: "#FFF3D6", opacity: 0.55 * flash }} />}
      {/* титул: решение зрителей */}
      <div style={{ position: "absolute", left: 0, right: 0, top: 300, display: "flex", flexDirection: "column", alignItems: "center", gap: 6,
        opacity: interpolate(t, [0, 0.15, tOpen - 0.3, tOpen + 0.1], [1, 1, 1, 0], { extrapolateRight: "clamp" }) }}>
        <div style={{ fontFamily: "JetBrains Mono", fontWeight: 700, fontSize: 36, letterSpacing: 10, color: "#9FE8BE" }}>СЕРИЯ 2 · ВЫ РЕШИЛИ</div>
        <Big s={130} c={SRYV.progress}>«ВПУСКАЕМ»</Big>
      </div>
      {/* реплики */}
      {(() => { const p = scr(1790, W_FLOOR - 52 * 4 - 330); return <NameTag x={Math.min(860, p.x)} y={p.y} text="ТЁТЯ СВЕТА + МИША, СОНЯ" k={win(tDoor, tIn)} color={SRYV.lamp} />; })()}
      {(() => { const p = scr(340, W_FLOOR - 360); return <Bubble x={p.x} y={p.y} text="В тесноте, да не в обиде!" k={win(tZina + 0.3, tCat + 0.2)} />; })()}
      {(() => { const p = scr(470, W_FLOOR - 120); return <NameTag x={p.x} y={p.y} text="МЕСТО ЗАНЯТО" k={win(tCat + 0.3, tZero)} color={SRYV.lamp} />; })()}
      {(() => { const p = scr(1020, W_FLOOR - 200); return <Bubble x={p.x} y={p.y} text="«Оставайтесь в укрытиях»" k={win(tVoice, tSeven)} />; })()}
      {(() => { const p = scr(790, W_FLOOR - 380); return <Bubble x={p.x} y={p.y} text="Ингалятор… он дома!" k={win(tPale, tInh)} />; })()}
      {/* правила */}
      <Stamp k={win(tR1 + 0.6, tR2, 0.2)} text="НЕ ОТКРЫВАТЬ 24 Ч" color={SRYV.fail} y={330} />
      <Card k={win(tVit, tR3)} y={300} color={SRYV.lamp}>
        <Big s={42} c="#C9D2E0">ВИТЯ СЧИТАЕТ</Big><Big s={58}>60 л ÷ (10 × 2 л) = <span style={{ color: SRYV.progress }}>3 дня</span></Big>
        <Big s={38} c="#C9D2E0">умываться — влажной тряпкой</Big>
      </Card>
      <Stamp k={win(tR3 + 0.6, tBatt, 0.2)} text="1 ФОНАРИК НА ВСЕХ" color={SRYV.lamp} y={330} />
      <Stamp k={win(tBatt, tR4, 0.2)} text="БАТАРЕЙКИ > ОГУРЦЫ" color={SRYV.lamp} y={330} rot={4} />
      <Card k={win(tSeven, tNight)} y={300}>
        <Big s={42} c="#C9D2E0">РАДИАЦИЯ СНАРУЖИ</Big>
        <Big s={60}>7 часов → <span style={{ color: SRYV.lamp }}>в 10 раз</span> меньше</Big>
        <div style={{ opacity: ramp(t, tDays, 0.3) }}><Big s={60}>2 суток → <span style={{ color: SRYV.progress }}>в 100 раз</span></Big></div>
      </Card>
      <Stamp k={win(tWheeze + 0.3, tBag, 0.2)} text="СОНЯ ДЫШИТ СО СВИСТОМ" color={SRYV.fail} y={330} size={50} />
      <Stamp k={win(tFloor5, tUpper, 0.2)} text="ИНГАЛЯТОР — 5 ЭТАЖ" color={SRYV.lamp} y={330} />
      <Stamp k={win(tUpper + 0.3, tLater, 0.2)} text="ВЕРХ — ЗАЩИТА ХУЖЕ" color={SRYV.fail} y={330} />
      <Card k={win(tLater, tAttack)} y={300} color={SRYV.fail}>
        <Big s={44} c="#C9D2E0">СЕЙЧАС — ПИК ПЫЛИ</Big>
        <Big s={58}>через 7 ч → <span style={{ color: SRYV.lamp }}>в 10 раз</span> слабее</Big>
      </Card>
      <Stamp k={win(tAttack, tChoice, 0.2)} text="ПРИСТУП НЕ ЖДЁТ" color={SRYV.fail} y={330} />
      {(() => { const p = scr(800, W_GROUND - 120); return <NameTag x={p.x} y={p.y} text="СНАРУЖИ ОСЕДАЕТ ПЫЛЬ" k={win(tOut, tR2)} color={SRYV.fail} />; })()}
      {/* HUD */}
      <div style={{ position: "absolute", left: 0, right: 0, top: 80, display: "flex", flexDirection: "column", alignItems: "center", gap: 14,
        opacity: ramp(t, tOpen, 0.3) * (1 - ramp(t, tChoice + 0.2, 0.4)) }}>
        <div style={{ display: "flex", alignItems: "center", gap: 16, padding: "12px 30px", borderRadius: 16, background: "rgba(14,17,24,0.9)",
          border: `4px solid ${lab.red ? SRYV.fail : SRYV.progress}` }}>
          <div style={{ fontFamily: "JetBrains Mono", fontWeight: 700, fontSize: 30, color: lab.red ? "#FF8A80" : "#9FE8BE", letterSpacing: 4 }}>{lab.label}</div>
          <div style={{ fontFamily: "JetBrains Mono", fontWeight: 700, fontSize: 60, lineHeight: 1, color: "#FFFFFF" }}>{lab.value}</div>
        </div>
        <div style={{ display: "flex", gap: 14 }}>
          <div style={{ transform: `scale(${1 + 0.3 * pop})` }}><Pill icon="house" text={String(people)} color={pop > 0 ? SRYV.progress : "#C9D2E0"} hi={pop} /></div>
          <Pill icon="bottle" text="60 л" color="#5AA9FF" hi={win(tR2, tR3)} />
          <Pill icon="alarm" text="3 дн" color={SRYV.lamp} hi={win(tEnough, tR3)} />
        </div>
      </div>
      {/* выбор */}
      <div style={{ position: "absolute", inset: 0, background: "rgba(7,9,13,0.6)", opacity: ramp(t, tChoice, 0.5) }} />
      <div style={{ position: "absolute", left: 0, right: 0, top: 300, display: "flex", flexDirection: "column", alignItems: "center", gap: 30, opacity: ramp(t, tChoice, 0.4) }}>
        <Big s={58}>ИНГАЛЯТОР НА 5 ЭТАЖЕ</Big>
        <div style={{ display: "flex", gap: 30 }}>
          {([["СЕЙЧАС", "пик пыли", SRYV.fail], ["ЖДЁМ 7 Ч", "приступ не ждёт", SRYV.lamp]] as const).map(([txt, sub, c], i) => {
            const k = ramp(t, tWrite + i * 0.7, 0.3);
            return <div key={txt} style={{ transform: `scale(${0.85 + 0.15 * k})`, opacity: 0.4 + 0.6 * k, padding: "22px 34px", borderRadius: 22, textAlign: "center",
              border: `6px solid ${c}`, background: `${c}22`, boxShadow: `0 0 30px ${c}66` }}>
              <div style={{ fontFamily: "Inter Display", fontWeight: 900, fontSize: 58, color: "#FFFFFF", lineHeight: 1 }}>{txt}</div>
              <div style={{ fontFamily: "JetBrains Mono", fontWeight: 700, fontSize: 26, color: "#C9D2E0", marginTop: 8 }}>{sub}</div>
            </div>;
          })}
        </div>
        <div style={{ opacity: ramp(t, tWrite, 0.3), fontFamily: "JetBrains Mono", fontWeight: 700, fontSize: 38, color: "#E8C547", letterSpacing: 2 }}>ПИШИ В КОММЕНТАРИЯХ ↓</div>
        <div style={{ opacity: ramp(t, tNext, 0.3), fontFamily: "JetBrains Mono", fontWeight: 700, fontSize: 32, color: "#C9D2E0" }}>СЕРИЯ 3 — С ВАШЕГО ОТВЕТА</div>
      </div>
      <Karaoke words={CW} accents={ACCENTS} pendingColor="#C3C8D2" />
      <Grain />
      {withAudio && <Audio src={staticFile("audio/podval2b_mix.wav")} />}
    </AbsoluteFill>
  );
};
