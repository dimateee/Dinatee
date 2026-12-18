import React from "react";
import { AbsoluteFill, Audio, random, staticFile, useCurrentFrame } from "remotion";
import { useFonts } from "../../useFonts";
import qr from "./qr_matrix.json";

/*
 * Анимированная QR-открытка для Киры: гирлянда зажигается, подарок трясётся и открывается, из него вылетает QR,
 * модули проявляются волной от центра, снег/салют — только ПОЗАДИ карточки (чтобы код читался). Код держится до конца.
 * qr_matrix.json — в .gitignore (в нём личная ссылка).
 */
const FPS = 30;
export const KIRAQR_FRAMES = 15 * FPS;
const N = (qr as { n: number }).n, M = (qr as { m: number[][] }).m;
const HAND = "Caveat";
const sm = (x: number) => { const c = Math.min(1, Math.max(0, x)); return c * c * (3 - 2 * c); };
const ease = (x: number) => 1 - Math.pow(1 - Math.min(1, Math.max(0, x)), 3);
const springy = (x: number) => { const c = Math.min(1, Math.max(0, x)); return 1 - Math.exp(-7 * c) * Math.cos(10 * c); };
const heartPath = (s: number) => `M 0 ${12 * s} C ${-30 * s} ${-10 * s} ${-18 * s} ${-34 * s} 0 ${-18 * s} C ${18 * s} ${-34 * s} ${30 * s} ${-10 * s} 0 ${12 * s} Z`;

const CX = 540, CY = 1040, CARD = 840, QUIET = 2, CELL = (CARD - 60) / (N + 2 * QUIET);
const T_TITLE = 0.9, T_SHAKE = 2.2, T_POP = 3.5, T_QR = 4.2, T_TEXT = 5.8;

const Sky: React.FC<{ frame: number }> = ({ frame }) => (
  <AbsoluteFill style={{ background: "radial-gradient(ellipse at 50% 35%, #2A3870 0%, #141C42 55%, #070B1C 100%)" }}>
    <svg viewBox="0 0 1080 1920" width={1080} height={1920} style={{ position: "absolute", inset: 0 }}>
      <defs><filter id="qb"><feGaussianBlur stdDeviation="16" /></filter></defs>
      {Array.from({ length: 24 }, (_, i) => {
        const x = random(`qx${i}`) * 1080, y = 200 + random(`qy${i}`) * 1650, r = 30 + random(`qr${i}`) * 80;
        return <circle key={i} cx={x + Math.sin(frame / 80 + i) * 20} cy={y} r={r} fill={["#FFC86A", "#FF7A8A", "#8AE0A0", "#C8A0FF"][i % 4]} opacity={0.1 + 0.08 * Math.sin(frame / 22 + i)} filter="url(#qb)" />;
      })}
    </svg>
  </AbsoluteFill>
);
const Garland: React.FC<{ t: number; frame: number }> = ({ t, frame }) => {
  const cols = ["#FF4A5A", "#FFD24A", "#4AD88A", "#4AB0FF", "#FF8AD0"];
  return (
    <svg viewBox="0 0 1080 1920" width={1080} height={1920} style={{ position: "absolute", inset: 0 }}>
      <defs><filter id="qg"><feGaussianBlur stdDeviation="10" /></filter></defs>
      <path d="M -40 70 Q 95 190 230 80 T 500 80 T 770 80 T 1040 80 T 1310 80" fill="none" stroke="#24321F" strokeWidth={5} />
      {Array.from({ length: 12 }, (_, i) => {
        const x = 20 + i * 94, y = 74 + 62 * Math.sin(((x + 40) / 270) * Math.PI) ** 2;
        const lit = sm((t - 0.15 - i * 0.07) / 0.15), tw = 0.55 + 0.45 * (0.5 + 0.5 * Math.sin(frame / 6 - i * 0.9));
        const on = lit * tw, c = cols[i % 5];
        return (<g key={i} transform={`translate(${x}, ${y + 14}) rotate(${Math.sin(frame / 25 + i) * 6})`}>
          <circle r={32} fill={c} opacity={0.6 * on} filter="url(#qg)" />
          <rect x={-7} y={-18} width={14} height={11} rx={2} fill="#3A3A40" />
          <ellipse rx={11} ry={16} cy={4} fill={c} opacity={0.25 + 0.75 * on} />
          <ellipse rx={3.5} ry={6} cx={-3} cy={-1} fill="#FFFFFF" opacity={0.8 * on} />
        </g>);
      })}
    </svg>
  );
};
const Snow: React.FC<{ frame: number; n: number; seed: string; big?: boolean }> = ({ frame, n, seed, big }) => (
  <svg viewBox="0 0 1080 1920" width={1080} height={1920} style={{ position: "absolute", inset: 0, pointerEvents: "none" }}>
    {Array.from({ length: n }, (_, i) => {
      const sp = (big ? 2.6 : 1.1) + random(`${seed}v${i}`) * 2, r = (big ? 4 : 1.5) + random(`${seed}r${i}`) * (big ? 5 : 3.5);
      const y = ((random(`${seed}y${i}`) * 2000 + frame * sp) % 2000) - 40, x = random(`${seed}x${i}`) * 1080 + Math.sin(frame / (28 + (i % 17)) + i) * 24;
      return <circle key={i} cx={x} cy={y} r={r} fill="#FFFFFF" opacity={0.5 + 0.4 * random(`${seed}o${i}`)} />;
    })}
  </svg>
);
const Hearts: React.FC<{ frame: number; k: number }> = ({ frame, k }) => (
  <svg viewBox="0 0 1080 1920" width={1080} height={1920} style={{ position: "absolute", inset: 0, opacity: k }}>
    {Array.from({ length: 16 }, (_, i) => {
      const p = (frame / 170 + random(`hh${i}`)) % 1, x = 60 + random(`hx${i}`) * 960 + Math.sin(frame / 18 + i) * 30, y = 1960 - p * 2100;
      return <path key={i} transform={`translate(${x}, ${y}) rotate(${Math.sin(frame / 15 + i) * 15})`} d={heartPath(0.6 + random(`hs${i}`) * 0.9)} fill={i % 2 ? "#FF5A7A" : "#FFB0C4"} opacity={0.7 * Math.sin(p * Math.PI)} />;
    })}
  </svg>
);
const Fireworks: React.FC<{ t: number }> = ({ t }) => (
  <svg viewBox="0 0 1080 1920" width={1080} height={1920} style={{ position: "absolute", inset: 0 }}>
    {Array.from({ length: 14 }, (_, j) => {
      const t0 = T_POP + 2.4 + j * 0.75, side = j % 2 ? 1 : -1;
      const cx = 540 + side * (300 + random(`fx${j}`) * 180), cy = 380 + random(`fy${j}`) * 1250, c = ["#FFD24A", "#FF7AA0", "#8AE0FF", "#FFFFFF", "#C8A0FF"][j % 5];
      const p = (t - t0) / 1.5;
      if (p <= 0 || p >= 1) return null;
      return <g key={j}>{Array.from({ length: 30 }, (_, i) => {
        const a = (i / 30) * Math.PI * 2, r = 210 * Math.sqrt(p) * (0.7 + 0.3 * random(`fr${j}${i}`));
        return <circle key={i} cx={cx + Math.cos(a) * r} cy={cy + Math.sin(a) * r + 120 * p * p} r={6 * (1 - p) + 2} fill={c} opacity={(1 - p) * 0.85} />;
      })}</g>;
    })}
  </svg>
);
/* подарок: трясётся, крышка улетает, искры */
const Gift: React.FC<{ t: number }> = ({ t }) => {
  const appear = springy((t - 0.4) / 0.8), shake = t < T_POP ? Math.sin(t * 40) * 7 * sm((t - T_SHAKE) / (T_POP - T_SHAKE)) : 0;
  const lidK = ease((t - T_POP) / 0.7), gone = sm((t - T_POP - 0.6) / 0.6);
  if (gone >= 1) return null;
  const y = CY + 160 + gone * 500;
  return (
    <svg viewBox="0 0 1080 1920" width={1080} height={1920} style={{ position: "absolute", inset: 0 }}>
      <g transform={`translate(${CX}, ${y}) scale(${appear}) rotate(${shake})`} opacity={1 - gone}>
        <rect x={-230} y={-200} width={460} height={380} rx={18} fill="#D42A4A" stroke="#7A1230" strokeWidth={8} />
        <rect x={-36} y={-200} width={72} height={380} fill="#F2C437" />
        <rect x={-230} y={-60} width={460} height={60} fill="#F2C437" opacity={0.9} />
        {Array.from({ length: 10 }, (_, i) => <circle key={i} cx={-200 + (i % 5) * 95 + (i > 4 ? 45 : 0)} cy={i > 4 ? 110 : -140} r={10} fill="#FFFFFF" opacity={0.35} />)}
        <g transform={`translate(${lidK * 320}, ${-200 - lidK * 520}) rotate(${lidK * 70})`}>
          <rect x={-255} y={-70} width={510} height={80} rx={14} fill="#E8385A" stroke="#7A1230" strokeWidth={8} />
          <rect x={-36} y={-70} width={72} height={80} fill="#F2C437" />
          <path d="M 0 -70 C -120 -190 -170 -80 0 -70 C 170 -80 120 -190 0 -70 Z" fill="#F2C437" stroke="#C8962A" strokeWidth={6} />
        </g>
      </g>
      {t >= T_POP && t < T_POP + 1.3 && Array.from({ length: 40 }, (_, i) => {
        const p = (t - T_POP) / 1.3, a = -Math.PI * (0.05 + 0.9 * random(`ga${i}`)), r = 120 + 520 * ease(p) * (0.5 + 0.5 * random(`gr${i}`));
        const x = CX + Math.cos(a) * r, yy = CY - 40 + Math.sin(a) * r + 400 * p * p;
        return i % 3 ? <rect key={i} x={x} y={yy} width={16} height={9} fill={["#F2C437", "#FF5A7A", "#4AB0FF", "#FFFFFF", "#4AD88A"][i % 5]} transform={`rotate(${p * 720 + i * 30} ${x} ${yy})`} opacity={1 - p} />
          : <path key={i} transform={`translate(${x}, ${yy}) scale(${1.4 * (1 - p)})`} d="M 0 -14 L 4 -4 L 14 0 L 4 4 L 0 14 L -4 4 L -14 0 L -4 -4 Z" fill="#FFF6C0" opacity={1 - p} />;
      })}
    </svg>
  );
};
/* QR-карточка: вылетает из подарка, переворачивается, модули проявляются волной */
const QRCard: React.FC<{ t: number; frame: number }> = ({ t, frame }) => {
  const k = springy((t - T_POP - 0.1) / 1.0);
  if (k <= 0) return null;
  const flip = (1 - ease((t - T_POP - 0.1) / 0.9)) * 180, y = CY + (1 - ease((t - T_POP) / 0.9)) * 260;
  const back = flip > 90;
  const x0 = CX - CARD / 2 + 30 + QUIET * CELL, y0 = CY - CARD / 2 + 30 + QUIET * CELL, c = (N - 1) / 2;
  const beat = 0.5 + 0.5 * Math.cos(((t % 0.9) / 0.9) * Math.PI * 2);
  return (
    <div style={{ position: "absolute", left: 0, top: y - CY, width: 1080, height: 1920, transform: `perspective(1800px) rotateY(${flip}deg) scale(${0.25 + 0.75 * Math.min(1, k)})`, transformOrigin: `${CX}px ${CY}px` }}>
      <svg viewBox="0 0 1080 1920" width={1080} height={1920} style={{ position: "absolute", inset: 0 }}>
        <defs>
          <filter id="cs" x="-20%" y="-20%" width="140%" height="140%"><feDropShadow dx="0" dy="22" stdDeviation="26" floodColor="#000" floodOpacity="0.5" /></filter>
          <linearGradient id="gold" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stopColor="#FFE6A0" /><stop offset="0.5" stopColor="#E8B84A" /><stop offset="1" stopColor="#FFE6A0" /></linearGradient>
        </defs>
        <rect x={CX - CARD / 2 - 10} y={CY - CARD / 2 - 10} width={CARD + 20} height={CARD + 20} rx={50} fill="url(#gold)" filter="url(#cs)" />
        {back ? (
          <g>
            <rect x={CX - CARD / 2} y={CY - CARD / 2} width={CARD} height={CARD} rx={42} fill="#D42A4A" />
            {Array.from({ length: 36 }, (_, i) => <path key={i} transform={`translate(${CX - 360 + (i % 6) * 144}, ${CY - 360 + Math.floor(i / 6) * 144})`} d={heartPath(1.2)} fill="#FF7A94" opacity={0.6} />)}
          </g>
        ) : (
          <g>
            <rect x={CX - CARD / 2} y={CY - CARD / 2} width={CARD} height={CARD} rx={42} fill="#FFFFFF" />
            {M.map((row, r) => row.map((v, q) => {
              if (!v) return null;
              const d = Math.hypot(r - c, q - c) / (c * 1.42);
              const s = springy((t - T_QR - d * 0.9) / 0.35);
              if (s <= 0) return null;
              const finder = (r < 7 && q < 7) || (r < 7 && q >= N - 7) || (r >= N - 7 && q < 7);
              const sz = CELL * Math.min(1.04, s);
              return <rect key={`${r}-${q}`} x={x0 + q * CELL + (CELL - sz) / 2} y={y0 + r * CELL + (CELL - sz) / 2} width={sz + 0.6} height={sz + 0.6} rx={finder ? 0 : 0} fill={finder ? "#5A0E24" : "#7A1230"} />;
            }))}
            {(() => {
              const hs = springy((t - T_QR - 0.6) / 0.5);
              if (hs <= 0) return null;
              return (<g transform={`translate(${CX}, ${CY})`}>
                <rect x={-CELL * 3.6} y={-CELL * 3.6} width={CELL * 7.2} height={CELL * 7.2} rx={26} fill="#FFFFFF" transform={`scale(${hs})`} />
                <path d={heartPath(2.0 * hs * (1 + 0.07 * beat))} transform="translate(0, 6)" fill="#E8325A" />
                <ellipse cx={-14} cy={-14} rx={9} ry={6} fill="#FFFFFF" opacity={0.6 * hs} />
              </g>);
            })()}
          </g>
        )}
        {/* искорки по периметру — снаружи кода */}
        {!back && Array.from({ length: 14 }, (_, i) => {
          const a = (i / 14) * Math.PI * 2 + frame / 120, rr = CARD * 0.62;
          const tw = 0.5 + 0.5 * Math.sin(frame / 5 + i * 2.1), x = CX + Math.cos(a) * rr, yy = CY + Math.sin(a) * rr;
          return <path key={i} transform={`translate(${x}, ${yy}) scale(${(0.6 + 0.8 * tw) * sm((t - T_QR - 1) / 0.6)})`} d="M 0 -16 L 4 -4 L 16 0 L 4 4 L 0 16 L -4 4 L -16 0 L -4 -4 Z" fill="#FFF3B0" opacity={0.9 * tw} />;
        })}
      </svg>
    </div>
  );
};
const Text: React.FC<{ k: number; top: number; size: number; color?: string; children: React.ReactNode; wipe?: boolean }> = ({ k, top, size, color = "#FFFFFF", children, wipe }) => k <= 0 ? null : (
  <div style={{ position: "absolute", left: 30, right: 30, top, textAlign: "center", fontFamily: HAND, fontWeight: 700, fontSize: size, lineHeight: 1.0, color,
    opacity: wipe ? 1 : Math.min(1, k), transform: wipe ? undefined : `translateY(${(1 - ease(k)) * 30}px)`,
    clipPath: wipe ? `inset(-20% ${100 - Math.min(1, k) * 100}% -20% 0)` : undefined, textShadow: "0 0 26px rgba(255,160,190,.85), 0 4px 0 rgba(0,0,0,.3)" }}>{children}</div>
);
const SmallHeart: React.FC<{ s: number; color?: string }> = ({ s, color = "#FF4A6A" }) => (
  <svg width={70 * s} height={64 * s} viewBox="-36 -38 72 56" style={{ display: "inline-block", verticalAlign: "middle", marginLeft: 12, filter: "drop-shadow(0 0 14px rgba(255,60,100,.8))" }}><path d={heartPath(1.4)} fill={color} /></svg>
);

export const KiraQR: React.FC = () => {
  useFonts();
  const frame = useCurrentFrame();
  const t = frame / FPS;
  const hk = springy((t - T_TITLE - 1.0) / 0.6);
  return (
    <AbsoluteFill style={{ background: "#070B1C", overflow: "hidden" }}>
      <Sky frame={frame} />
      <Hearts frame={frame} k={sm((t - T_QR) / 1.0)} />
      <Fireworks t={t} />
      <Snow frame={frame} n={110} seed="a" />
      <Garland t={t} frame={frame} />
      <Text k={(t - T_TITLE) / 1.0} top={200} size={160} wipe>
        Для Киры{hk > 0 && <span style={{ display: "inline-block", transform: `scale(${hk * (1 + 0.06 * Math.sin(t * 7))})` }}><SmallHeart s={1.4} /></span>}
      </Text>
      <Text k={(t - T_TITLE - 1.4) / 0.7} top={385} size={66} color="#FFE6EE">у меня для тебя подарок</Text>
      <Gift t={t} />
      <QRCard t={t} frame={frame} />
      <Text k={(t - T_TEXT) / 0.7} top={1505} size={74} color="#FFFFFF">наведи камеру ✦ там видео</Text>
      <Text k={(t - T_TEXT - 0.5) / 0.7} top={1610} size={96}>С Новым годом!<SmallHeart s={0.9} /></Text>
      <Text k={(t - T_TEXT - 1.0) / 0.7} top={1730} size={56} color="#FFC8D6">28.10.2025 — и это только начало</Text>
      {/* крупный снег только по краям, не над кодом */}
      <div style={{ position: "absolute", inset: 0, clipPath: `polygon(0 0, 100% 0, 100% 100%, 0 100%, 0 ${(CY + CARD / 2 + 20) / 19.2}%, ${(CX - CARD / 2 - 20) / 10.8}% ${(CY + CARD / 2 + 20) / 19.2}%, ${(CX - CARD / 2 - 20) / 10.8}% ${(CY - CARD / 2 - 20) / 19.2}%, ${(CX + CARD / 2 + 20) / 10.8}% ${(CY - CARD / 2 - 20) / 19.2}%, ${(CX + CARD / 2 + 20) / 10.8}% ${(CY + CARD / 2 + 20) / 19.2}%, 0 ${(CY + CARD / 2 + 20) / 19.2}%)` }}>
        <Snow frame={frame} n={26} seed="b" big />
      </div>
      <AbsoluteFill style={{ background: "#000", opacity: 1 - sm(t / 0.6), pointerEvents: "none" }} />
      <Audio src={staticFile("audio/kira_music.wav")} volume={(f) => Math.min(1, f / 15) * (1 - sm((f / FPS - 13.3) / 1.6))} />
    </AbsoluteFill>
  );
};
