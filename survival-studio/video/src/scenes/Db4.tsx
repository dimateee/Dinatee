import React from "react";
import { random } from "remotion";
import { HeroPose } from "../rig/Hero";
import { Creature, Fortress, Rings } from "./Db";

/*
 * «40 дБ», серия 4 «Книга»: новые кадры — морда твари анфас, книга, пол (ковёр/паркет), «ухо твари», ливень по крыше,
 * дверь архива, архив, щель двери. Экранные координаты 1080×1920, если не сказано иное.
 */

/** Кисть ближней руки Figure (взрослый / ребёнок) в координатах персонажа. */
export const figHand = (pose: HeroPose, kid = false) => {
  const d = kid ? { thigh: 54, shin: 50, ankle: 8, upper: 42, fore: 38, y: -74 } : { thigh: 78, shin: 72, ankle: 10, upper: 62, fore: 56, y: -106 };
  const R = (x: number, y: number, a: number) => { const r = (a * Math.PI) / 180; return [x * Math.cos(r) - y * Math.sin(r), x * Math.sin(r) + y * Math.cos(r)]; };
  let [x, y] = R(0, 12, pose.armL.wr); [x, y] = R(x, y + d.fore, pose.armL.el); [x, y] = R(x, y + d.upper, pose.armL.sh);
  [x, y] = R(x + 8, y + d.y + 4, pose.torso);
  return { x: pose.x + x, y: pose.y * ((d.thigh + d.shin + d.ankle) / 120) + y };
};

/* ---------- Морда твари анфас: корона перепонок, пасть, слюна ---------- */
export const CreatureFront: React.FC<{ frame: number; x?: number; y?: number; s?: number; mouth: number; flare: number; rot?: number }> = ({ frame, x = 540, y = 900, s = 1, mouth: m, flare, rot = 0 }) => {
  const br = Math.sin(frame / 9), n = 17, J = 210 * m;
  const tooth = (tx: number, ty: number, w: number, h: number, up: boolean, k: string) =>
    <path key={k} d={`M ${tx - w} ${ty} Q ${tx - w * 0.3} ${ty + (up ? -h : h) * 0.6} ${tx + w * 0.12} ${ty + (up ? -h : h)} Q ${tx + w * 0.5} ${ty + (up ? -h : h) * 0.5} ${tx + w} ${ty} Z`} fill="url(#cfTooth)" stroke="#4A4436" strokeWidth={2} />;
  return (
    <g transform={`translate(${x} ${y}) rotate(${rot}) scale(${s})`}>
      <defs>
        <radialGradient id="cfSkin" cx="0.62" cy="0.62" r="0.75"><stop offset="0" stopColor="#7A6A5C" /><stop offset="0.35" stopColor="#3E4248" /><stop offset="0.8" stopColor="#15181C" /><stop offset="1" stopColor="#07080A" /></radialGradient>
        <radialGradient id="cfMaw" cx="0.5" cy="0.4" r="0.65"><stop offset="0" stopColor="#050203" /><stop offset="0.55" stopColor="#3A0A0E" /><stop offset="1" stopColor="#9A2A26" /></radialGradient>
        <linearGradient id="cfTooth" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#F2ECD8" /><stop offset="1" stopColor="#A89A78" /></linearGradient>
        <linearGradient id="cfFin" x1="0" y1="1" x2="0" y2="0"><stop offset="0" stopColor="#3A080C" /><stop offset="0.45" stopColor="#C23A30" /><stop offset="0.85" stopColor="#FF8A6E" /><stop offset="1" stopColor="#FFD2BE" /></linearGradient>
      </defs>
      {/* корона перепонок: дальний ряд темнее, ближний — светится */}
      {[0, 1].map((row) => Array.from({ length: n - row * 3 }, (_, i) => {
        const N = n - row * 3, a = -112 + (224 / (N - 1)) * i, len = (330 + (i % 3) * 46 - row * 70) * (0.62 + 0.38 * flare);
        const q = Math.sin(frame / 1.6 + i * 1.7 + row) * 3.4 * flare, w = 44 - row * 8;
        return (
          <g key={`${row}-${i}`} transform={`rotate(${a + q}) translate(0 -120)`} opacity={row ? 1 : 0.62}>
            <path d={`M ${-w * 0.4} 0 C ${-w} ${-len * 0.45} ${-w * 0.7} ${-len * 0.9} 0 ${-len} C ${w * 0.7} ${-len * 0.9} ${w} ${-len * 0.45} ${w * 0.4} 0 Z`} fill="url(#cfFin)" stroke="#FFB49E" strokeWidth={3} strokeOpacity={0.7} />
            <path d={`M 0 0 L 0 ${-len * 0.94} M 0 ${-len * 0.2} Q ${-w * 0.6} ${-len * 0.5} ${-w * 0.35} ${-len * 0.82} M 0 ${-len * 0.2} Q ${w * 0.6} ${-len * 0.5} ${w * 0.35} ${-len * 0.82} M 0 ${-len * 0.45} Q ${-w * 0.4} ${-len * 0.65} ${-w * 0.2} ${-len * 0.88}`}
              stroke="#5A0E12" strokeWidth={4} fill="none" opacity={0.75} />
          </g>
        );
      }))}
      {/* шея с жилами */}
      <path d={`M -170 160 Q -230 520 -300 900 L 300 900 Q 230 520 170 160 Z`} fill="#0E1013" />
      {[-120, -60, 0, 60, 120].map((v, i) => <path key={i} d={`M ${v} 230 Q ${v * 1.3 + br * 4} 540 ${v * 1.7} 900`} stroke="#2E3338" strokeWidth={22 - Math.abs(v) * 0.05} fill="none" opacity={0.8} />)}
      {/* нижняя челюсть */}
      <g transform={`translate(0 ${J})`}>
        <path d="M -168 88 Q -176 210 -92 292 Q 0 346 92 292 Q 176 210 168 88 Q 0 190 -168 88 Z" fill="url(#cfSkin)" stroke="#0A0B0D" strokeWidth={4} filter="url(#dbSkin)" />
        <path d="M -60 300 Q 0 326 60 300" stroke="#9CB4D8" strokeWidth={5} fill="none" opacity={0.35} />
      </g>
      {/* пасть */}
      {m > 0.02 && (
        <g>
          <path d={`M -160 84 Q 0 60 160 84 Q ${178 + 10 * m} ${110 + J * 0.6} 130 ${150 + J} Q 0 ${206 + J} -130 ${150 + J} Q ${-178 - 10 * m} ${110 + J * 0.6} -160 84 Z`} fill="url(#cfMaw)" />
          <path d={`M -70 ${150 + J} Q -50 ${96 + J * 0.72} 0 ${100 + J * 0.7} Q 50 ${96 + J * 0.72} 70 ${150 + J} Q 0 ${186 + J} -70 ${150 + J} Z`} fill="#A83A3C" opacity={0.85} />
          <path d={`M 0 ${108 + J * 0.7} L 0 ${166 + J}`} stroke="#5A1418" strokeWidth={5} opacity={0.7} />
          {/* щёчные перепонки */}
          {[-1, 1].map((d) => <path key={d} d={`M ${d * 158} 86 Q ${d * (150 - 26 * m)} ${110 + J * 0.5} ${d * 132} ${146 + J}`} stroke="#8E2A2A" strokeWidth={16} fill="none" opacity={0.85} />)}
          {/* нити слюны */}
          {[-88, -34, 42, 96].map((v, i) => <path key={i} d={`M ${v} 104 Q ${v + 12 * Math.sin(frame / 5 + i)} ${110 + J * 0.5} ${v * 0.9} ${138 + J}`} stroke="#DDE8F2" strokeWidth={4 - i * 0.4} fill="none" opacity={0.55} />)}
          {Array.from({ length: 11 }, (_, i) => tooth(-140 + i * 28, 82 - Math.abs(i - 5) * 0.8, 13, (i % 2 ? 46 : 72) * (0.6 + 0.4 * Math.min(1, m * 2)), false, `u${i}`))}
          {Array.from({ length: 10 }, (_, i) => tooth(-122 + i * 27, 166 + J - Math.abs(i - 4.5) * 5, 12, (i % 2 ? 60 : 40) * (0.6 + 0.4 * Math.min(1, m * 2)), true, `d${i}`))}
        </g>
      )}
      {/* череп без глаз */}
      <path d="M -168 96 Q -214 -20 -178 -130 Q -130 -262 0 -270 Q 130 -262 178 -130 Q 214 -20 168 96 Q 96 60 0 66 Q -96 60 -168 96 Z" fill="url(#cfSkin)" stroke="#08090B" strokeWidth={5} filter="url(#dbSkin)" />
      {/* глазницы, затянутые кожей */}
      {[-1, 1].map((d) => (
        <g key={d}>
          <path d={`M ${d * 34} -66 Q ${d * 60} -118 ${d * 122} -96 Q ${d * 150} -60 ${d * 116} -34 Q ${d * 70} -24 ${d * 34} -66 Z`} fill="#050608" opacity={0.85} />
          <path d={`M ${d * 44} -66 Q ${d * 80} -84 ${d * 126} -66`} stroke="#5A5148" strokeWidth={5} fill="none" opacity={0.9} />
          {[0, 1, 2, 3].map((k) => <path key={k} d={`M ${d * (58 + k * 18)} -78 l ${d * 3} 20`} stroke="#3A342E" strokeWidth={4} opacity={0.9} />)}
          <path d={`M ${d * 30} -92 Q ${d * 84} -146 ${d * 150} -104`} stroke="#8A7C6C" strokeWidth={7} fill="none" opacity={0.5} />
          <path d={`M ${d * 150} -10 Q ${d * 168} 30 ${d * 146} 74`} stroke="#8A7C6C" strokeWidth={6} fill="none" opacity={0.4} />
        </g>
      ))}
      {/* носовые щели, морщины лба, гребень */}
      <path d="M -16 -8 Q -26 14 -14 34 M 16 -8 Q 26 14 14 34" stroke="#050608" strokeWidth={11} fill="none" strokeLinecap="round" />
      {[-170, -205, -236].map((v, i) => <path key={i} d={`M ${-92 + i * 22} ${v} Q 0 ${v - 22} ${92 - i * 22} ${v}`} stroke="#0A0B0D" strokeWidth={6} fill="none" opacity={0.6} />)}
      <path d="M 0 -262 L 0 -112" stroke="#0A0B0D" strokeWidth={6} opacity={0.5} />
      {/* мокрые блики: холодный слева, тёплый от свечи справа */}
      <path d="M -170 -110 Q -128 -240 -20 -256" stroke="#A9C2E8" strokeWidth={9} fill="none" opacity={0.55} strokeLinecap="round" />
      <path d="M 176 -90 Q 200 -10 166 84" stroke="#FFC98A" strokeWidth={8} fill="none" opacity={0.6} strokeLinecap="round" />
      {[[-96, -160, 40], [60, -190, 30], [-130, 20, 26], [70, 20, 22]].map(([bx, by, bw], i) => <path key={i} d={`M ${bx} ${by} q ${bw * 0.5} -8 ${bw} 2`} stroke="#F2F6FF" strokeWidth={5} fill="none" opacity={0.35 + 0.15 * Math.sin(frame / 6 + i * 2)} strokeLinecap="round" />)}
    </g>
  );
};

/* ---------- Книга ---------- */
export const Book: React.FC<{ x: number; y: number; r?: number; s?: number; open?: number; frame?: number }> = ({ x, y, r = 0, s = 1, open = 0, frame = 0 }) => (
  <g transform={`translate(${x} ${y}) rotate(${r}) scale(${s})`}>
    {open > 0.02 ? (
      <g>
        {[-1, 1].map((d) => (
          <g key={d} transform={`rotate(${d * (62 - 52 * open)}) scale(${d} 1)`}>
            <path d="M 0 -34 L 52 -40 L 52 34 L 0 36 Z" fill="#7A2A26" stroke="#2E0E0C" strokeWidth={3} />
            <path d="M 2 -30 Q 26 -40 48 -34 L 48 30 Q 26 24 2 32 Z" fill="#EFE6D0" stroke="#A89A78" strokeWidth={1.4} />
            {[-20, -10, 0, 10, 20].map((v) => <path key={v} d={`M 8 ${v} Q 26 ${v - 6} 42 ${v - 2}`} stroke="#8A7E66" strokeWidth={1.6} fill="none" opacity={0.7} />)}
          </g>
        ))}
        {[0, 1, 2].map((i) => { const a = Math.sin(frame / 2 + i * 2) * 34; return <path key={i} d={`M 0 -32 Q ${a * 0.6} ${-52 - i * 4} ${a} -64 L ${a * 1.1} 4 Q ${a * 0.4} 14 0 32 Z`} fill={i % 2 ? "#F6EFDC" : "#DDD2B8"} stroke="#A89A78" strokeWidth={1} opacity={0.92} />; })}
      </g>
    ) : (
      <g>
        <rect x={-38} y={-50} width={76} height={100} rx={5} fill="#7A2A26" stroke="#2E0E0C" strokeWidth={3} />
        <rect x={30} y={-46} width={10} height={92} fill="#E6DCC4" /><path d="M 33 -46 V 46 M 37 -46 V 46" stroke="#A89A78" strokeWidth={1} />
        <rect x={-38} y={-50} width={13} height={100} fill="#5A1C1A" /><rect x={-18} y={-34} width={40} height={52} rx={3} fill="none" stroke="#D8B25A" strokeWidth={2.4} />
        <path d="M -8 -18 H 14 M -8 -8 H 14" stroke="#D8B25A" strokeWidth={3} />
      </g>
    )}
  </g>
);

/* ---------- Кадр «пол»: ковёр глотает, паркет бьёт. hit — секунды от удара (<0 — летит) ---------- */
export const FloorHit: React.FC<{ frame: number; kind: "carpet" | "parquet"; hit: number }> = ({ frame, kind, hit }) => {
  const wood = kind === "parquet", H = 1000, fall = hit < 0 ? Math.max(0, 1 + hit / 0.35) : 1;
  const bounce = hit > 0 ? Math.exp(-hit * 7) * Math.abs(Math.sin(hit * 13)) * (wood ? 90 : 14) : 0;
  const by = -120 + (H + 26 + 120) * fall * fall - bounce;
  return (
    <g>
      <defs>
        <linearGradient id="fhBg" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#0B0D12" /><stop offset="1" stopColor={wood ? "#2E2018" : "#2A1416"} /></linearGradient>
        <linearGradient id="fhWood" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#B07A46" /><stop offset="0.35" stopColor="#7A4E2A" /><stop offset="1" stopColor="#1E120A" /></linearGradient>
        <linearGradient id="fhRug" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#B2403A" /><stop offset="0.4" stopColor="#7A2424" /><stop offset="1" stopColor="#1E0A0C" /></linearGradient>
      </defs>
      <rect width={1080} height={1920} fill="url(#fhBg)" />
      {/* размытые стеллажи и свет свечи вдалеке */}
      <g filter="url(#dbBlur14)">{Array.from({ length: 26 }, (_, i) => <rect key={i} x={-30 + i * 46} y={470 + ((i * 37) % 60)} width={30} height={560} fill={["#33405A", "#5A3A32", "#3A5240", "#5A5038"][i % 4]} opacity={0.65} />)}
        {[560, 760, 960].map((y) => <rect key={y} x={-20} y={y} width={1120} height={20} fill="#0A0806" />)}</g>
      <circle cx={860} cy={900} r={330} fill="url(#dbCandle)" opacity={0.9 + 0.1 * Math.sin(frame / 3)} />
      {/* поверхность в перспективе */}
      <path d={`M -200 ${H} L 1280 ${H} L 1700 1960 L -620 1960 Z`} fill={wood ? "url(#fhWood)" : "url(#fhRug)"} />
      {wood ? (<>
        {Array.from({ length: 13 }, (_, i) => <path key={i} d={`M ${-140 + i * 113} ${H} L ${-520 + i * 178} 1960`} stroke="#1A0E06" strokeWidth={7} opacity={0.75} />)}
        {Array.from({ length: 24 }, (_, i) => { const y = H + 14 + (i % 8) * (i % 8) * 13 + 10, x = -60 + ((i * 197) % 1180); return <path key={i} d={`M ${x} ${y} q 60 ${6 + i % 5} 130 -2`} stroke="#3E2412" strokeWidth={4} fill="none" opacity={0.6} />; })}
        <path d={`M -200 ${H + 3} L 1280 ${H + 3}`} stroke="#FFD9A0" strokeWidth={5} opacity={0.6} />
      </>) : (<>
        {Array.from({ length: 760 }, (_, i) => { const q = random(`rg${i}`), y = H + q * q * 640, x = -80 + random(`rx${i}`) * 1240, h = 18 + q * 44, dent = hit > 0 && Math.abs(x - 540) < 190 && y < H + 140 ? 0.35 : 1;
          return <path key={i} d={`M ${x} ${y} q ${Math.sin(i) * 7} ${-h * 0.6 * dent} ${Math.sin(i * 2.1) * 9} ${-h * dent}`} stroke={["#D8605A", "#A83A36", "#7E2826", "#E8A05A"][i % 9 === 0 ? 3 : i % 3]} strokeWidth={4 + q * 5} strokeLinecap="round" opacity={0.75} />; })}
      </>)}
      {/* тень и книга */}
      <ellipse cx={540} cy={H + 62} rx={90 + 150 * fall} ry={12 + 20 * fall} fill="#000" opacity={0.6 * fall} filter="url(#dbBlur6)" />
      <Book x={540} y={by} r={hit < 0 ? -80 + 70 * fall : 90 + Math.exp(-hit * 6) * Math.sin(hit * 24) * (wood ? 14 : 4)} s={3.1} />
      {/* пыль и щепки от паркета */}
      {hit > 0 && Array.from({ length: wood ? 40 : 10 }, (_, i) => { const a = Math.PI * (1.02 + 0.96 * random(`fd${i}`)), v = 260 + 520 * random(`fv${i}`), d = v * Math.min(1, hit) * (1 - 0.35 * hit);
        return <circle key={i} cx={540 + Math.cos(a) * d * 1.3} cy={H + 60 + Math.sin(a) * d * 0.7 + 300 * hit * hit} r={(wood ? 9 : 5) * (1 - 0.5 * hit)} fill={wood ? "#E8C79A" : "#C98A7A"} opacity={Math.max(0, 0.8 - hit * 0.8)} />; })}
      {hit > 0 && <Rings x={540} y={H + 40} db={wood ? 65 : 28} age={hit} scale={wood ? 2.1 : 1.5} />}
    </g>
  );
};

/* ---------- «Ухо твари»: чёрный мир, видны только звуки. merge 0…1 — большой звук накрывает маленький ---------- */
export const EarView: React.FC<{ frame: number; t: number; cough: number; bang: number; merge: number }> = ({ frame, t, cough, bang, merge }) => {
  const lines = 46;
  const wave = (cx: number, cy: number, amp: number, col: string, seed: number, k: number) => (
    <g opacity={k}>
      {Array.from({ length: 5 }, (_, i) => { const p = (t * 0.7 + i / 5) % 1; const R = 40 + p * amp;
        return <path key={i} d={Array.from({ length: 73 }, (_, a) => { const th = (a / 72) * Math.PI * 2, w = R * (1 + 0.05 * Math.sin(a * 0.9 + frame / 3 + seed) + 0.04 * Math.sin(a * 2.3 - frame / 4)); return `${a ? "L" : "M"} ${(cx + Math.cos(th) * w).toFixed(1)} ${(cy + Math.sin(th) * w).toFixed(1)}`; }).join(" ") + " Z"}
          fill="none" stroke={col} strokeWidth={(1 - p) * 16 + 2} opacity={(1 - p) * 0.95} />; })}
      <circle cx={cx} cy={cy} r={30} fill={col} filter="url(#dbGlow)" />
    </g>
  );
  return (
    <g>
      <rect width={1080} height={1920} fill="#050204" />
      {/* жилки перепонок по краям: смотрим изнутри */}
      {Array.from({ length: lines }, (_, i) => { const a = (i / lines) * Math.PI * 2, r0 = 760 + 60 * Math.sin(i * 3.1), x = 540 + Math.cos(a) * r0 * 0.86, y = 900 + Math.sin(a) * r0 * 1.3;
        return <path key={i} d={`M ${540 + Math.cos(a) * 1400} ${900 + Math.sin(a) * 1700} Q ${x + 60 * Math.sin(i + frame / 14)} ${y} ${x} ${y}`} stroke="#7A1E22" strokeWidth={10 + (i % 3) * 5} fill="none" opacity={0.55} strokeLinecap="round" />; })}
      <ellipse cx={540} cy={900} rx={700} ry={1080} fill="none" stroke="#C23A30" strokeWidth={90} opacity={0.12 + 0.05 * Math.sin(frame / 6)} filter="url(#dbBlur14)" />
      {/* силуэты из звука: еле заметный зал */}
      <g stroke="#5A2A30" strokeWidth={3} fill="none" opacity={0.6}>{[210, 480, 750].map((x) => <path key={x} d={`M ${x} 620 h 170 v 620 h -170 Z M ${x} 780 h 170 M ${x} 940 h 170 M ${x} 1100 h 170`} />)}</g>
      {cough > 0 && wave(310, 1010, 170, "#F2C94C", 3, cough * (1 - 0.85 * merge))}
      {bang > 0 && wave(760, 800, 320 + 620 * merge + 200 * bang, "#FF3B30", 9, Math.min(1, bang * 2))}
    </g>
  );
};

/* ---------- Дождь ---------- */
export const Rain: React.FC<{ frame: number; k: number; angle?: number; floor?: number }> = ({ frame, k, angle = 8, floor = 1500 }) => k <= 0 ? null : (
  <g>
    {[0, 1, 2].map((l) => (
      <g key={l} filter={l === 2 ? "url(#dbBlur6)" : undefined} opacity={[0.45, 0.7, 0.5][l]}>
        {Array.from({ length: Math.round([150, 90, 26][l] * k) }, (_, i) => {
          const sp = [46, 74, 120][l], len = [50, 95, 210][l], y = ((random(`ry${l}${i}`) * 2300 + frame * sp) % 2300) - 260, x = random(`rnx${l}${i}`) * 1400 - 120 - y * Math.tan((angle * Math.PI) / 180);
          return <line key={i} x1={x} y1={y} x2={x - len * Math.tan((angle * Math.PI) / 180)} y2={y + len} stroke="#BFD4F0" strokeWidth={[2, 3.4, 8][l]} strokeLinecap="round" />;
        })}
      </g>
    ))}
    {Array.from({ length: Math.round(60 * k) }, (_, i) => { const c = Math.floor(frame / 7 + random(`rs${i}`) * 9), ph = (frame / 7 + random(`rs${i}`) * 9) % 1, x = random(`rsx${i}-${c}`) * 1080, y = floor + random(`rsy${i}-${c}`) * 60;
      return <path key={i} d={`M ${x - 16 * ph} ${y - 14 * ph} Q ${x} ${y - 30 * ph} ${x + 16 * ph} ${y - 14 * ph}`} stroke="#DDE8F8" strokeWidth={3} fill="none" opacity={1 - ph} />; })}
  </g>
);

const sm01 = (x: number) => { const q = Math.min(1, Math.max(0, x)); return q * q * (3 - 2 * q); };
/* Крыша библиотеки под ливнем, молния, твари на улице задирают головы */
export const RoofStorm: React.FC<{ frame: number; t: number; f: number; k: number; bolt: number }> = ({ frame, t, f, k, bolt }) => {
  const z = 1.42 - 0.2 * sm01(f / 3);
  return (
    <g>
      <g transform={`translate(540 960) scale(${z}) translate(-540 ${-760 - 110 * sm01(f / 3)})`}>
        <Fortress frame={frame} t={t} storm />
        {bolt > 0 && <g opacity={bolt}>
          <rect x={-700} y={-300} width={2600} height={2600} fill="#BFD4FF" opacity={0.28} />
          <path d="M 860 40 L 820 190 L 868 200 L 800 380 L 846 388 L 770 560" stroke="#FFFFFF" strokeWidth={9} fill="none" filter="url(#dbGlow)" strokeLinejoin="round" />
        </g>}
        {/* вода стекает с карниза */}
        {Array.from({ length: 16 }, (_, i) => { const ph = (frame / 11 + random(`dr${i}`)) % 1; return <rect key={i} x={256 + i * 37} y={552 + ph * 720} width={3} height={40} fill="#BFD4F0" opacity={0.6 * k} />; })}
        <g opacity={k}>{Array.from({ length: 26 }, (_, i) => { const c = Math.floor(frame / 5 + i * 0.37), ph = (frame / 5 + i * 0.37) % 1, x = 250 + random(`sp${i}-${c}`) * 580; return <g key={i} opacity={1 - ph}><path d={`M ${x - 9 * ph} ${478 - 14 * ph} l -3 -6 M ${x + 9 * ph} ${478 - 14 * ph} l 3 -6 M ${x} ${476 - 20 * ph} v -7`} stroke="#E6F0FF" strokeWidth={3} strokeLinecap="round" /></g>; })}</g>
      </g>
      <Rain frame={frame} k={k} floor={1640} />
    </g>
  );
};

/* ---------- Рука, сжимающая ручку (крупно). Точка (0,0) — середина ручки ---------- */
export const GripHand: React.FC<{ sleeve?: string; s?: number }> = ({ sleeve = "#3E4A36", s = 1 }) => (
  <g transform={`scale(${s})`}>
    <defs>
      <linearGradient id="ghSkin" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stopColor="#F0C4A4" /><stop offset="0.6" stopColor="#CF9878" /><stop offset="1" stopColor="#8E5E48" /></linearGradient>
      <linearGradient id="ghSl" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stopColor="#66785A" /><stop offset="0.4" stopColor={sleeve} /><stop offset="1" stopColor="#161C14" /></linearGradient>
    </defs>
    <path d="M 120 60 Q 240 170 420 420 L 640 420 L 640 180 Q 420 40 236 -46 Z" fill="url(#ghSl)" stroke="#0E120C" strokeWidth={5} />
    <path d="M 150 40 Q 190 -10 240 -30 M 172 74 Q 220 20 272 0" stroke="#0E120C" strokeWidth={6} fill="none" opacity={0.6} />
    <path d="M -96 -44 Q -40 -92 60 -84 Q 170 -78 214 -24 Q 230 40 168 84 Q 96 104 20 78 Q -70 66 -96 -44 Z" fill="url(#ghSkin)" stroke="#5E3A2C" strokeWidth={5} />
    {[0, 1, 2, 3].map((i) => (
      <g key={i} transform={`translate(${-92 + i * 47} ${-30 + i * 3}) rotate(${-6 + i * 3})`}>
        <path d="M -20 -26 Q -24 -52 2 -54 Q 28 -52 26 -24 L 24 62 Q 20 88 0 88 Q -22 86 -22 58 Z" fill="url(#ghSkin)" stroke="#5E3A2C" strokeWidth={4.5} />
        <path d="M -14 14 Q 2 20 18 14 M -13 38 Q 2 44 17 38" stroke="#8E5E48" strokeWidth={3.4} fill="none" />
        <path d="M -8 66 Q 2 60 12 66 L 11 80 Q 2 85 -7 80 Z" fill="#F6D8C4" opacity={0.85} />
        <path d="M -10 -40 Q 0 -46 12 -40" stroke="#FFE3D0" strokeWidth={4} fill="none" opacity={0.6} />
      </g>
    ))}
    <path d="M 96 -70 Q 30 -120 -44 -104 Q -72 -96 -62 -72 Q -20 -70 40 -36 Z" fill="url(#ghSkin)" stroke="#5E3A2C" strokeWidth={5} />
    <path d="M -58 -92 Q -44 -100 -30 -98 L -32 -82 Q -46 -80 -58 -84 Z" fill="#F6D8C4" />
  </g>
);

/* Дверь архива: крупно ручка. push — толкают (визг), lift — приподнимают, open — щель */
export const DoorInsert: React.FC<{ frame: number; t: number; push: number; lift: number; open: number }> = ({ frame, t, push, lift, open }) => {
  const tr = Math.sin(frame * 2.9) * 5 * push;
  return (
    <g>
      <defs>
        <linearGradient id="diW" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stopColor="#4A3424" /><stop offset="0.5" stopColor="#6E4E34" /><stop offset="1" stopColor="#3A2818" /></linearGradient>
        <linearGradient id="diB" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#F6DE9A" /><stop offset="0.4" stopColor="#C2933E" /><stop offset="1" stopColor="#5A3E12" /></linearGradient>
      </defs>
      <rect width={1080} height={1920} fill="#0A0806" />
      <rect x={-10} y={0} width={96} height={1920} fill="#1E1610" /><rect x={70} y={0} width={14} height={1920} fill="#000" opacity={0.6} />
      <g transform={`translate(${tr + 60 * open} ${-46 * lift}) skewY(${-1.4 * open})`}>
        <rect x={96} y={-80} width={1040} height={2120} fill="url(#diW)" stroke="#120C06" strokeWidth={10} />
        {Array.from({ length: 34 }, (_, i) => <path key={i} d={`M ${120 + i * 31} -80 Q ${134 + i * 31 + 16 * Math.sin(i * 1.7)} 900 ${118 + i * 31} 2040`} stroke="#241608" strokeWidth={2 + (i % 4)} fill="none" opacity={0.4} />)}
        {[[230, 330, 720, 420], [230, 1180, 720, 640]].map(([x, y, w, h], i) => <g key={i}><rect x={x} y={y} width={w} height={h} fill="#000" opacity={0.18} /><path d={`M ${x} ${y + h} V ${y} H ${x + w}`} stroke="#120C06" strokeWidth={12} fill="none" /><path d={`M ${x} ${y + h} H ${x + w} V ${y}`} stroke="#A07A54" strokeWidth={8} fill="none" opacity={0.55} /></g>)}
        {/* табличка */}
        <g transform="translate(590 560)"><rect x={-190} y={-62} width={380} height={124} rx={10} fill="url(#diB)" stroke="#3A280A" strokeWidth={6} /><text x={0} y={26} textAnchor="middle" fontFamily="Inter Display" fontWeight={900} fontSize={76} fill="#2A1C06">АРХИВ</text></g>
        {/* латунная ручка */}
        <rect x={214} y={860} width={92} height={330} rx={26} fill="url(#diB)" stroke="#3A280A" strokeWidth={6} />
        <circle cx={260} cy={1130} r={15} fill="#120C06" /><path d="M 252 1130 L 246 1168 L 274 1168 L 268 1130 Z" fill="#120C06" />
        <g transform={`rotate(${4 + 6 * lift} 260 960)`}><path d="M 236 932 L 560 940 Q 600 944 596 974 Q 590 1000 556 994 L 236 990 Z" fill="url(#diB)" stroke="#3A280A" strokeWidth={6} /><path d="M 270 944 L 552 950" stroke="#FFF6D8" strokeWidth={8} opacity={0.7} strokeLinecap="round" /></g>
        <g transform={`translate(${470} ${962 + 6 * Math.sin(frame / 9)}) rotate(${4 - 5 * lift})`}><GripHand s={1.25} /></g>
      </g>
      {/* свет из щели */}
      {open > 0 && <rect x={84} y={0} width={64 * open} height={1920} fill="#000" />}
      {push > 0 && <Rings x={110} y={1000} db={60} age={t % 1.6} scale={2} label={false} />}
      {lift > 0 && <g opacity={Math.min(1, lift * 2)} transform={`translate(860 ${1010 - 60 * lift - 14 * Math.sin(frame / 5)})`} filter="url(#dbGlow)">
        <path d="M 0 -170 L 92 -52 L 38 -52 L 38 110 L -38 110 L -38 -52 L -92 -52 Z" fill="#3DDC84" stroke="#0A3A1E" strokeWidth={8} strokeLinejoin="round" /></g>}
      <circle cx={700} cy={760} r={760} fill="url(#dbCandle)" opacity={0.55 + 0.05 * Math.sin(frame / 3)} />
    </g>
  );
};
/* Петля крупно: ось сухая/ржавая, полотно приподнято — зазор, тихо */
export const HingeInsert: React.FC<{ frame: number; k: number }> = ({ frame, k }) => (
  <g>
    <rect width={1080} height={1920} fill="#1A120C" />
    <rect x={-20} y={0} width={500} height={1920} fill="#241810" /><rect x={560} y={0} width={560} height={1920} fill="url(#diW2)" />
    <defs><linearGradient id="diW2" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stopColor="#3A2818" /><stop offset="1" stopColor="#6E4E34" /></linearGradient>
      <linearGradient id="hgM" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stopColor="#3A3E44" /><stop offset="0.4" stopColor="#B8C0CA" /><stop offset="0.7" stopColor="#6A727C" /><stop offset="1" stopColor="#24282E" /></linearGradient></defs>
    {Array.from({ length: 14 }, (_, i) => <path key={i} d={`M ${600 + i * 40} 0 Q ${620 + i * 40} 960 ${596 + i * 40} 1920`} stroke="#1E1208" strokeWidth={4} fill="none" opacity={0.45} />)}
    {/* нижняя карта на косяке, верхняя — на двери, приподнята */}
    <g><rect x={190} y={960} width={330} height={300} rx={14} fill="url(#hgM)" stroke="#14161A" strokeWidth={6} /><rect x={466} y={960} width={108} height={300} rx={20} fill="url(#hgM)" stroke="#14161A" strokeWidth={6} />
      {[[260, 1030], [260, 1190], [390, 1110]].map(([x, y], i) => <g key={i}><circle cx={x} cy={y} r={26} fill="#4A5058" stroke="#14161A" strokeWidth={5} /><path d={`M ${x - 16} ${y} h 32`} stroke="#14161A" strokeWidth={7} transform={`rotate(${i * 40} ${x} ${y})`} /></g>)}</g>
    <rect x={500} y={880} width={40} height={120} fill="#D8DEE6" stroke="#14161A" strokeWidth={4} />
    <g transform={`translate(0 ${-54 * k})`}><rect x={560} y={640} width={330} height={300} rx={14} fill="url(#hgM)" stroke="#14161A" strokeWidth={6} /><rect x={466} y={640} width={108} height={312} rx={20} fill="url(#hgM)" stroke="#14161A" strokeWidth={6} />
      {[[690, 710], [690, 870], [820, 790]].map(([x, y], i) => <g key={i}><circle cx={x} cy={y} r={26} fill="#4A5058" stroke="#14161A" strokeWidth={5} /><path d={`M ${x - 16} ${y} h 32`} stroke="#14161A" strokeWidth={7} transform={`rotate(${i * 55} ${x} ${y})`} /></g>)}</g>
    {/* ржавчина осыпается */}
    {Array.from({ length: 16 }, (_, i) => { const ph = (frame / 26 + random(`hr${i}`)) % 1; return <circle key={i} cx={480 + random(`hx${i}`) * 90} cy={940 + ph * 620} r={5} fill="#B2622E" opacity={(1 - ph) * k} />; })}
    <circle cx={760} cy={800} r={700} fill="url(#dbCandle)" opacity={0.6} />
  </g>
);

/* ---------- Архив: высокие полки с папками, узкая полоса света из двери ---------- */
export const Archive: React.FC<{ frame: number; slit: number; children?: React.ReactNode }> = ({ frame, slit, children }) => (
  <g>
    <defs><linearGradient id="arBeam" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stopColor="#FFD9A0" stopOpacity={0.75} /><stop offset="1" stopColor="#FFD9A0" stopOpacity={0} /></linearGradient>
      <linearGradient id="arBg" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stopColor="#2A2620" /><stop offset="1" stopColor="#0B0C10" /></linearGradient></defs>
    <rect width={1080} height={1920} fill="url(#arBg)" />
    <rect width={1080} height={1920} filter="url(#dbNoise)" opacity={0.12} />
    {/* стеллажи с папками */}
    {[250, 560, 870].map((x, j) => (
      <g key={j}><rect x={x} y={60} width={270} height={1330} fill="#15110D" stroke="#080604" strokeWidth={8} />
        {Array.from({ length: 7 }, (_, r) => <g key={r}><rect x={x} y={230 + r * 188} width={270} height={14} fill="#3A2E22" />
          {Array.from({ length: 6 }, (_, b) => { const h = 120 + ((b * 5 + r * 3 + j) % 4) * 10, c = ["#7A6A4A", "#5A6A5E", "#6A4A3E", "#8A7A56"][(b + r * 2 + j) % 4];
            return <g key={b} transform={`rotate(${(b + r + j) % 7 === 0 ? 7 : 0} ${x + 20 + b * 42} ${230 + r * 188})`}><rect x={x + 10 + b * 42} y={230 + r * 188 - h} width={36} height={h} fill={c} opacity={0.75 - j * 0.16} stroke="#120E08" strokeWidth={2} />
              <rect x={x + 15 + b * 42} y={230 + r * 188 - h + 22} width={26} height={34} fill="#D8CDB0" opacity={0.6 - j * 0.12} /></g>; })}</g>)}</g>))}
    {/* лестница-стремянка и висящая лампа (мертва) */}
    <path d="M 760 1400 L 830 560 M 850 1400 L 900 560 M 770 1290 H 856 M 780 1170 H 864 M 790 1050 H 872 M 800 930 H 878 M 810 810 H 886 M 820 690 H 892" stroke="#4A3828" strokeWidth={14} strokeLinecap="round" />
    <path d="M 470 0 V 250" stroke="#0A0806" strokeWidth={6} /><path d="M 420 300 Q 470 230 520 300 Z" fill="#2E3440" stroke="#0A0C10" strokeWidth={5} /><circle cx={470} cy={310} r={20} fill="#4A5058" />
    <rect x={0} y={1390} width={1080} height={530} fill="#120E0A" />
    {Array.from({ length: 9 }, (_, i) => <path key={i} d={`M ${i * 135} 1390 L ${-260 + i * 200} 1920`} stroke="#060504" strokeWidth={6} />)}
    {/* дверь слева со щелью */}
    <rect x={0} y={190} width={150} height={1200} fill="#2E2016" stroke="#0A0604" strokeWidth={8} /><rect x={150} y={180} width={16} height={1215} fill="#FFE3B0" opacity={0.95 * slit} filter="url(#dbGlow)" />
    {children}
    <path d={`M 160 190 L ${1080} 560 L 1080 1700 L 160 1390 Z`} fill="url(#arBeam)" opacity={0.34 * slit * (0.92 + 0.08 * Math.sin(frame / 3))} style={{ mixBlendMode: "screen" }} />
    {Array.from({ length: 44 }, (_, i) => { const x = 170 + ((random(`ax${i}`) * 900 + frame * (0.3 + random(`av${i}`) * 0.5)) % 900), y = 400 + ((random(`ay${i}`) * 1000 - frame * 0.4 + 4000) % 1000); return <circle key={i} cx={x} cy={y} r={1.6 + random(`ar${i}`) * 2.4} fill="#FFE3B8" opacity={0.6 * slit * (1 - (x - 170) / 1000)} />; })}
  </g>
);

/* Взгляд сквозь щель: края двери размыты, зал в просвете */
export const DoorSlit: React.FC<{ gap: number; children: React.ReactNode }> = ({ gap, children }) => {
  const x0 = 540 - gap / 2, x1 = 540 + gap / 2;
  return (
    <g>
      <defs><clipPath id="dsClip"><rect x={x0} y={0} width={Math.max(1, gap)} height={1920} /></clipPath>
        <linearGradient id="dsL" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stopColor="#060403" /><stop offset="1" stopColor="#3A2616" /></linearGradient>
        <linearGradient id="dsR" x1="1" y1="0" x2="0" y2="0"><stop offset="0" stopColor="#060403" /><stop offset="1" stopColor="#2E1E12" /></linearGradient></defs>
      <rect width={1080} height={1920} fill="#030303" />
      <g clipPath="url(#dsClip)">{children}</g>
      <rect x={-300} y={-40} width={x0 + 300 + 8} height={2000} fill="url(#dsL)" filter="url(#dbBlur6)" /><rect x={x1 - 8} y={-40} width={1100} height={2000} fill="url(#dsR)" filter="url(#dbBlur6)" />
      <rect x={x0 - 14} y={0} width={14} height={1920} fill="#C98A4A" opacity={0.5} filter="url(#dbBlur6)" /><rect x={x1} y={0} width={14} height={1920} fill="#C98A4A" opacity={0.35} filter="url(#dbBlur6)" />
    </g>
  );
};

/** Бегущая тварь: наклон вперёд, призраки-шлейф. */
export const CreatureRun: React.FC<{ x: number; y: number; s: number; frame: number; t: number; ghosts?: number; mouth?: number }> = ({ x, y, s, frame, t, ghosts = 3, mouth = 0.9 }) => (
  <g>
    {Array.from({ length: ghosts }, (_, i) => ghosts - i).map((g) => (
      <g key={g} opacity={0.16} transform={`translate(${-g * 70 * s} 0)`}><g transform={`translate(${x} ${y}) rotate(16) translate(${-x} ${-y})`}><Creature x={x} y={y} s={s} frame={frame - g} step={((t - g * 0.02) * 2.6) % 1} flare={1} turn={0.9} lean={1.6} mouth={mouth} boil={false} /></g></g>
    ))}
    <g transform={`translate(${x} ${y + 24 * s * Math.sin(t * 32)}) rotate(16) translate(${-x} ${-y})`}><Creature x={x} y={y} s={s} frame={frame} step={(t * 2.6) % 1} flare={1} turn={0.9} lean={1.6} mouth={mouth} boil={false} /></g>
  </g>
);

/** Летящие страницы */
export const Pages: React.FC<{ x: number; y: number; t: number; n?: number; s?: number }> = ({ x, y, t, n = 22, s = 1 }) => (
  <g>{Array.from({ length: n }, (_, i) => { const ph = (t * 0.55 + random(`pg${i}`)) % 1, a = -Math.PI * (0.15 + 0.7 * random(`pa${i}`)), v = (260 + 260 * random(`pv${i}`)) * s;
    return <g key={i} transform={`translate(${x + Math.cos(a) * v * ph + Math.sin(t * 3 + i) * 20} ${y + Math.sin(a) * v * ph + 380 * s * ph * ph}) rotate(${t * 190 * (i % 2 ? 1 : -1) + i * 40}) scale(${s} ${s * (0.35 + 0.65 * Math.abs(Math.sin(t * 5 + i)))})`} opacity={Math.min(1, (1 - ph) * 2.4)}>
      <path d="M -20 -26 L 18 -28 L 20 22 L 6 26 L -2 20 L -12 27 L -20 24 Z" fill="#EFE6D0" stroke="#A89A78" strokeWidth={1.4} /><path d="M -12 -16 H 12 M -12 -7 H 12 M -12 2 H 8" stroke="#8A7E66" strokeWidth={2} /></g>; })}</g>
);
