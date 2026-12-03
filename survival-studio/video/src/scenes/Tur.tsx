import React from "react";
import { random } from "remotion";

/*
 * «Без компаса» — мультяшные детальные фоны: летний лес, аллея флагов, этап с верёвками, болото, пьедестал.
 */
const LN = "#1E1418";
const SVG: React.FC<{ children: React.ReactNode }> = ({ children }) => (
  <svg viewBox="0 0 1080 1920" width={1080} height={1920} style={{ position: "absolute", inset: 0 }}>{children}</svg>
);

export const SkyDay: React.FC<{ id: string; frame: number; cloudy?: number }> = ({ id, frame, cloudy = 0 }) => (
  <g>
    <defs><linearGradient id={`${id}-sky`} x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor={cloudy > 0.5 ? "#8A9AB0" : "#5AA8F0"} /><stop offset="1" stopColor={cloudy > 0.5 ? "#C8D0DA" : "#CDEBFF"} /></linearGradient></defs>
    <rect x={-100} y={-100} width={1280} height={1300} fill={`url(#${id}-sky)`} />
    {[[140, 220, 1], [620, 160, 1.3], [960, 300, 0.9], [380, 380, 0.8]].map(([cx, cy, s], i) => {
      const x = ((cx + frame * 0.4 * (1 + i * 0.3)) % 1300) - 100;
      return (<g key={i} transform={`translate(${x}, ${cy}) scale(${s})`}>
        {[[-60, 10, 44], [-10, -14, 60], [50, 6, 46], [0, 20, 50]].map(([bx, by, r], j) => <circle key={j} cx={bx} cy={by} r={r} fill={cloudy > 0.5 ? "#B0B8C4" : "#FFFFFF"} stroke={LN} strokeWidth={4} />)}
        {[[-60, 10, 40], [-10, -14, 56], [50, 6, 42], [0, 20, 46]].map(([bx, by, r], j) => <circle key={`f${j}`} cx={bx} cy={by} r={r} fill={cloudy > 0.5 ? "#B0B8C4" : "#FFFFFF"} />)}
      </g>);
    })}
  </g>
);

/* Дерево: ствол + крона из кругов с объёмом */
export const Tree: React.FC<{ x: number; y: number; s: number; kind?: "oak" | "birch" | "pine"; frame: number; seed: number }> = ({ x, y, s, kind = "oak", frame, seed }) => {
  const sway = Math.sin(frame / 30 + seed) * 2;
  if (kind === "pine") return (
    <g transform={`translate(${x}, ${y}) scale(${s})`}>
      <rect x={-12} y={-80} width={24} height={80} fill="#5A3A22" stroke={LN} strokeWidth={4} />
      {[0, 1, 2, 3].map((i) => <path key={i} d={`M ${-110 + i * 20} ${-60 - i * 90} L 0 ${-230 - i * 90} L ${110 - i * 20} ${-60 - i * 90} Z`} fill={i % 2 ? "#2E6A3A" : "#2A5E34"} stroke={LN} strokeWidth={4} strokeLinejoin="round" transform={`rotate(${sway} 0 0)`} />)}
    </g>
  );
  const crown: [number, number, number][] = [[-70, -260, 80], [60, -270, 86], [0, -340, 96], [-40, -200, 70], [50, -200, 70], [-90, -320, 60], [90, -330, 60]];
  return (
    <g transform={`translate(${x}, ${y}) scale(${s})`}>
      <path d="M -18 0 L -12 -230 L 12 -230 L 18 0 Z" fill={kind === "birch" ? "#F2EEE6" : "#6A4428"} stroke={LN} strokeWidth={5} />
      {kind === "birch" && [-40, -90, -150, -200].map((by) => <rect key={by} x={-12} y={by} width={14} height={6} fill="#2A2A2A" />)}
      <g transform={`rotate(${sway} 0 -200)`}>
        {crown.map(([cx, cy, r], i) => <circle key={i} cx={cx} cy={cy} r={r + 5} fill={LN} />)}
        {crown.map(([cx, cy, r], i) => <circle key={`c${i}`} cx={cx} cy={cy} r={r} fill={kind === "birch" ? "#6FB84A" : "#3E8A3A"} />)}
        {crown.map(([cx, cy, r], i) => <circle key={`h${i}`} cx={cx - r * 0.25} cy={cy - r * 0.3} r={r * 0.55} fill={kind === "birch" ? "#9AD86A" : "#5AAA4A"} />)}
        {Array.from({ length: 8 }, (_, i) => <circle key={`d${i}`} cx={-80 + random(`lf${seed}${i}`) * 160} cy={-360 + random(`lg${seed}${i}`) * 180} r={6} fill="#C8F08A" opacity={0.7} />)}
      </g>
    </g>
  );
};

/* Лес (летний, солнечный или пасмурный), тропинка уходит вдаль */
export const Forest: React.FC<{ id: string; frame: number; cloudy?: number; swamp?: number; path?: boolean }> = ({ id, frame, cloudy = 0, swamp = 0, path = true }) => (
  <SVG>
    <SkyDay id={id} frame={frame} cloudy={cloudy} />
    <defs>
      <linearGradient id={`${id}-gr`} x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#5A9A3A" /><stop offset="1" stopColor="#2E5A22" /></linearGradient>
      <linearGradient id={`${id}-sw`} x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#6A7A3A" /><stop offset="1" stopColor="#3A4A22" /></linearGradient>
      <linearGradient id={`${id}-ray`} x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#FFF8C0" stopOpacity={0.4} /><stop offset="1" stopColor="#FFF8C0" stopOpacity={0} /></linearGradient>
    </defs>
    {Array.from({ length: 12 }, (_, i) => <Tree key={`f${i}`} x={-40 + i * 100} y={980} s={0.55} kind={i % 3 === 0 ? "pine" : i % 3 === 1 ? "birch" : "oak"} frame={frame} seed={i} />)}
    <rect x={-100} y={960} width={1280} height={1000} fill={`url(#${id}-gr)`} />
    {swamp > 0 && (<g opacity={swamp}>
      <ellipse cx={540} cy={1260} rx={520} ry={160} fill={`url(#${id}-sw)`} stroke={LN} strokeWidth={5} />
      {Array.from({ length: 10 }, (_, i) => { const p = ((frame / 50 + i / 10) % 1); return <circle key={i} cx={200 + i * 70} cy={1240 + (i % 3) * 30} r={4 + p * 14} fill="none" stroke="#A8B86A" strokeWidth={3} opacity={1 - p} />; })}
      {[[260, 1200], [760, 1180], [880, 1300], [380, 1320]].map(([cx, cy], i) => <g key={i}><path d={`M ${cx} ${cy} l -6 -60 M ${cx} ${cy} l 8 -70 M ${cx} ${cy} l 18 -50`} stroke="#4A6A2A" strokeWidth={5} /><ellipse cx={cx + 8} cy={cy - 74} rx={6} ry={16} fill="#6A4A2A" stroke={LN} strokeWidth={3} /></g>)}
    </g>)}
    {path && <path d="M 470 960 L 610 960 L 900 1920 L 180 1920 Z" fill="#C8A46A" stroke={LN} strokeWidth={5} />}
    {path && Array.from({ length: 14 }, (_, i) => <ellipse key={i} cx={480 + random(`pt${i}`) * 140 + (i * 20)} cy={1000 + i * 66} rx={10 + i} ry={4 + i * 0.4} fill="#A88450" />)}
    {[[-120, 1500, 1.4], [1180, 1560, 1.5], [-60, 1900, 1.9], [1140, 1950, 2.0]].map(([x, y, s], i) => <Tree key={`n${i}`} x={x} y={y} s={s} kind={i % 2 ? "birch" : "oak"} frame={frame} seed={20 + i} />)}
    {Array.from({ length: 16 }, (_, i) => <path key={`g${i}`} d={`M ${random(`gx${i}`) * 1080} ${1100 + random(`gy${i}`) * 800} l -8 -26 m 8 26 l 2 -30 m -2 30 l 10 -24`} stroke="#2A5A1E" strokeWidth={4} />)}
    {cloudy < 0.5 && [0, 1, 2].map((i) => <path key={`r${i}`} d={`M ${200 + i * 260} -100 L ${300 + i * 260} -100 L ${520 + i * 200} 1920 L ${380 + i * 200} 1920 Z`} fill={`url(#${id}-ray)`} opacity={0.5 + 0.2 * Math.sin(frame / 20 + i)} />)}
  </SVG>
);

/* Аллея флагов регионов перед стартом */
export const FlagAlley: React.FC<{ frame: number }> = ({ frame }) => (
  <SVG>
    <SkyDay id="fa" frame={frame} />
    {Array.from({ length: 10 }, (_, i) => <Tree key={i} x={-40 + i * 120} y={1000} s={0.7} kind={i % 2 ? "oak" : "birch"} frame={frame} seed={i} />)}
    <rect x={-100} y={980} width={1280} height={1000} fill="#4A8A34" />
    <path d="M 480 980 L 600 980 L 1000 1920 L 80 1920 Z" fill="#9A9AA2" stroke={LN} strokeWidth={5} />
    {Array.from({ length: 10 }, (_, i) => <path key={i} d={`M ${480 - i * 44} ${980 + i * 96} L ${600 + i * 44} ${980 + i * 96}`} stroke="#7A7A84" strokeWidth={3} />)}
    {Array.from({ length: 7 }, (_, i) => {
      const k = 1 - i / 7, s = 0.3 + k * 1.1, wave = Math.sin(frame / 8 + i) * 6;
      const cols = [["#F4F4F4", "#2A5ACF", "#D42A2A"], ["#D42A2A", "#F4D26A", "#D42A2A"], ["#2A8A4A", "#F4F4F4", "#2A5ACF"]][i % 3];
      return [-1, 1].map((sd) => {
        const x = 540 + sd * (60 + k * k * 520), y = 980 + k * k * 900;
        return (<g key={`${i}${sd}`} transform={`translate(${x}, ${y}) scale(${s})`}>
          <path d="M 0 0 L 0 -420" stroke="#8A8A94" strokeWidth={6} />
          <path d={`M 0 -420 Q ${70 + wave} -440 ${80 + wave} -380 L ${70 + wave} -60 Q 30 -40 0 -60 Z`} fill={cols[0]} stroke={LN} strokeWidth={5} />
          <path d={`M 0 -300 L ${76 + wave} -300 L ${74 + wave} -200 L 0 -200 Z`} fill={cols[1]} />
          <path d={`M 0 -200 L ${74 + wave} -200 L ${70 + wave} -60 Q 30 -40 0 -60 Z`} fill={cols[2]} />
          <rect x={16} y={-380} width={40} height={50} rx={6} fill="#D42A2A" stroke="#F4D26A" strokeWidth={3} />
        </g>);
      });
    })}
  </SVG>
);

/* Стартовая надувная арка и этап с верёвками */
export const StartArch: React.FC<{ frame: number; flash?: number }> = ({ frame, flash = 0 }) => (
  <SVG>
    <SkyDay id="sa" frame={frame} cloudy={0.3} />
    {Array.from({ length: 10 }, (_, i) => <Tree key={i} x={-40 + i * 120} y={1060} s={0.85} kind={i % 3 ? "oak" : "birch"} frame={frame} seed={i} />)}
    <rect x={-100} y={1040} width={1280} height={1000} fill="#4E8E36" />
    {/* верёвочный этап на заднем плане */}
    <path d="M 120 1060 L 120 640 M 960 1060 L 960 640 M 100 660 L 980 660" stroke="#C8C8D0" strokeWidth={16} />
    {Array.from({ length: 7 }, (_, i) => <path key={i} d={`M ${180 + i * 120} 660 Q ${200 + i * 120} 860 ${240 + i * 120} 1060`} stroke="#D42A2A" strokeWidth={4} fill="none" />)}
    <rect x={300} y={560} width={560} height={80} fill="#2A2238" stroke={LN} strokeWidth={4} />
    <text x={580} y={612} textAnchor="middle" fontFamily="Inter Display" fontWeight={900} fontSize={34} fill="#FFFFFF">КУБОК КОНДРАТЬЕВА</text>
    {/* арка */}
    <path d="M 60 1500 L 60 900 Q 60 760 200 760 L 880 760 Q 1020 760 1020 900 L 1020 1500 L 900 1500 L 900 920 Q 900 880 860 880 L 220 880 Q 180 880 180 920 L 180 1500 Z" fill="#D9408A" stroke={LN} strokeWidth={6} />
    <path d="M 90 1480 L 90 910 Q 90 790 210 790 L 870 790" stroke="#FF9ACA" strokeWidth={14} fill="none" opacity={0.7} strokeLinecap="round" />
    <path d="M 300 760 L 780 760 L 780 880 L 300 880 Z" fill="#2E4AD0" stroke={LN} strokeWidth={5} />
    <text x={540} y={848} textAnchor="middle" fontFamily="Inter Display" fontWeight={900} fontSize={84} fill="#FFFFFF" style={{ letterSpacing: 8 }}>СТАРТ</text>
    {[-1, 1].map((sd) => <g key={sd} transform={`translate(${540 + sd * 380}, 1500)`}><path d="M -40 0 L 40 0 L 30 -30 L -30 -30 Z" fill="#2A5ACF" stroke={LN} strokeWidth={4} /></g>)}
    <rect x={-100} y={1500} width={1280} height={500} fill="#3E7A2A" />
    {flash > 0 && <rect width={1080} height={1920} fill="#FFFFFF" opacity={flash} />}
  </SVG>
);

/* Пьедестал 2–1–3 с флагами */
export const Podium: React.FC<{ frame: number; confetti?: number }> = ({ frame, confetti = 0 }) => (
  <SVG>
    <rect width={1080} height={1920} fill="#2346B8" />
    {Array.from({ length: 30 }, (_, i) => <path key={i} d={`M ${random(`ps${i}`) * 1080} ${random(`pt${i}`) * 1100} q 40 -30 80 0`} stroke="#F4F4F4" strokeWidth={5} fill="none" opacity={0.25} />)}
    <rect x={0} y={1500} width={1080} height={420} fill="#1A1A24" />
    {[[400, 1250, 280, "1"], [100, 1340, 300, "2"], [680, 1390, 300, "3"]].map(([x, y, w, n]) => (
      <g key={String(n)}>
        <rect x={Number(x)} y={Number(y)} width={Number(w)} height={1520 - Number(y)} fill="#F4F4F4" stroke={LN} strokeWidth={6} />
        <rect x={Number(x)} y={Number(y)} width={Number(w)} height={34} fill="#2A5ACF" />
        <text x={Number(x) + Number(w) / 2} y={Number(y) + 150} textAnchor="middle" fontFamily="Inter Display" fontWeight={900} fontSize={110} fill="#2A5ACF">{n}</text>
      </g>
    ))}
    {confetti > 0 && Array.from({ length: 60 }, (_, i) => {
      const x = random(`cx${i}`) * 1080, y = ((random(`cy${i}`) * 1920 + frame * (4 + random(`cv${i}`) * 4)) % 2000) - 80;
      return <rect key={i} x={x} y={y} width={14} height={8} fill={["#F2C437", "#D42A2A", "#2A5ACF", "#F4F4F4", "#4AC86A"][i % 5]} transform={`rotate(${frame * 6 + i * 40} ${x} ${y})`} opacity={confetti} />;
    })}
  </SVG>
);

/* Река (вид поперёк): дальний берег с баннером, течение, перила, ближний берег */
export const River: React.FC<{ frame: number; rails?: number; banner?: boolean }> = ({ frame, rails = 0, banner = true }) => (
  <SVG>
    <SkyDay id="rv" frame={frame} cloudy={0.2} />
    {Array.from({ length: 12 }, (_, i) => <Tree key={i} x={-40 + i * 100} y={820} s={0.6} kind={i % 3 === 0 ? "pine" : i % 3 === 1 ? "birch" : "oak"} frame={frame} seed={i + 3} />)}
    <rect x={-100} y={800} width={1280} height={140} fill="#5A9A3A" />
    {banner && (<g>
      <path d="M 700 900 L 700 700 M 1000 900 L 1000 700" stroke="#8A8A94" strokeWidth={8} />
      <rect x={690} y={680} width={320} height={70} fill="#2A2238" stroke={LN} strokeWidth={4} />
      <text x={850} y={727} textAnchor="middle" fontFamily="Inter Display" fontWeight={900} fontSize={30} fill="#FFE14A">ЭТАП 2 · ПЕРЕПРАВА</text>
    </g>)}
    <defs><linearGradient id="rv-w" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#4AA8D8" /><stop offset="1" stopColor="#1E5A9A" /></linearGradient></defs>
    <path d="M -100 920 Q 540 900 1180 930 L 1180 1470 Q 540 1440 -100 1480 Z" fill="url(#rv-w)" stroke={LN} strokeWidth={6} />
    {Array.from({ length: 18 }, (_, i) => {
      const row = i % 6, y = 960 + row * 85, x = ((i * 190 + frame * (3 + row * 0.8)) % 1400) - 160;
      return <path key={i} d={`M ${x} ${y} q 30 -14 60 0 t 60 0`} stroke="#BFE6FF" strokeWidth={5} fill="none" opacity={0.75} strokeLinecap="round" />;
    })}
    {[[180, 1120, 60], [860, 1240, 48], [520, 1360, 40]].map(([cx, cy, r], i) => <g key={i}>
      <ellipse cx={cx} cy={cy} rx={r} ry={r * 0.5} fill="#7A7A84" stroke={LN} strokeWidth={5} />
      <path d={`M ${cx - r - 20} ${cy + 6} q 20 -16 40 0 M ${cx + r - 20} ${cy + 6} q 20 -16 40 0`} stroke="#FFFFFF" strokeWidth={5} fill="none" opacity={0.8} />
    </g>)}
    {/* перила: столбы + верёвка */}
    <path d="M 140 1530 L 140 1260 M 920 900 L 920 760" stroke="#8A5A32" strokeWidth={18} strokeLinecap="round" />
    {rails > 0 && <path d={`M 140 1280 Q ${140 + 780 * rails * 0.5} ${1280 - 360 * rails * 0.5 + 60} ${140 + 780 * rails} ${1280 - 500 * rails}`} stroke="#E8762A" strokeWidth={10} fill="none" />}
    <path d="M -100 1450 Q 540 1420 1180 1460 L 1180 2000 L -100 2000 Z" fill="#C8A46A" stroke={LN} strokeWidth={6} />
    <rect x={-100} y={1600} width={1280} height={400} fill="#5A9A3A" />
    <path d="M -100 1600 Q 300 1580 600 1610 T 1180 1600" stroke={LN} strokeWidth={5} fill="none" />
    {Array.from({ length: 14 }, (_, i) => <ellipse key={i} cx={random(`rp${i}`) * 1080} cy={1480 + random(`rq${i}`) * 110} rx={10 + random(`rr${i}`) * 12} ry={6} fill="#9A8060" />)}
    {Array.from({ length: 12 }, (_, i) => <path key={`g${i}`} d={`M ${random(`rgx${i}`) * 1080} ${1640 + random(`rgy${i}`) * 260} l -8 -26 m 8 26 l 2 -30 m -2 30 l 10 -24`} stroke="#2A5A1E" strokeWidth={4} />)}
  </SVG>
);
/* Вода поверх погружённого героя */
export const WaterOver: React.FC<{ y: number; frame: number; x0?: number; x1?: number }> = ({ y, frame, x0 = -100, x1 = 1180 }) => {
  const pts = Array.from({ length: 25 }, (_, i) => { const x = x0 + (x1 - x0) * i / 24; return `${x} ${y + Math.sin(i * 1.3 + frame / 4) * 8}`; }).join(" L ");
  return (<g>
    <defs><linearGradient id="wo-g" gradientUnits="userSpaceOnUse" x1="0" y1="920" x2="0" y2="1470"><stop offset="0" stopColor="#4AA8D8" /><stop offset="1" stopColor="#1E5A9A" /></linearGradient></defs>
    <path d={`M ${pts} L ${x1} 1462 L ${x0} 1462 Z`} fill="url(#wo-g)" />
    <path d={`M ${pts}`} stroke="#BFE6FF" strokeWidth={6} fill="none" strokeLinecap="round" />
  </g>);
};
/* Брызги */
export const Splash: React.FC<{ x: number; y: number; k: number }> = ({ x, y, k }) => k <= 0 || k >= 1 ? null : (
  <g transform={`translate(${x}, ${y})`} opacity={1 - k}>
    {Array.from({ length: 12 }, (_, i) => { const a = -Math.PI * (0.1 + 0.8 * i / 11), r = 60 + 260 * k; return <circle key={i} cx={Math.cos(a) * r} cy={Math.sin(a) * r * 1.2 + 300 * k * k} r={18 - 10 * k} fill="#BFE6FF" stroke={LN} strokeWidth={3} />; })}
    <ellipse cx={0} cy={0} rx={120 + 180 * k} ry={30 + 30 * k} fill="none" stroke="#FFFFFF" strokeWidth={8} />
  </g>
);
/* Подъём: склон по диагонали, финишный флаг наверху */
export const Hill: React.FC<{ frame: number; dusk?: number }> = ({ frame, dusk = 0 }) => (
  <SVG>
    <SkyDay id="hl" frame={frame} cloudy={0.2} />
    {dusk > 0 && <rect x={-100} y={-100} width={1280} height={1300} fill="#FF8A3A" opacity={0.35 * dusk} />}
    <path d="M -100 900 Q 200 700 500 820 T 1180 760 L 1180 1200 L -100 1200 Z" fill="#7AAA6A" stroke={LN} strokeWidth={5} />
    <path d="M -100 2000 L -100 1500 L 1180 700 L 1180 2000 Z" fill="#4E8E36" stroke={LN} strokeWidth={6} />
    <path d="M -100 1800 L 1180 980 L 1180 1080 L -100 1980 Z" fill="#C8A46A" stroke={LN} strokeWidth={5} />
    {Array.from({ length: 12 }, (_, i) => <ellipse key={i} cx={i * 100} cy={1890 - i * 72} rx={14} ry={5} fill="#A88450" />)}
    {Array.from({ length: 7 }, (_, i) => <Tree key={i} x={60 + i * 150} y={1520 - i * 100} s={0.75} kind="pine" frame={frame} seed={i + 30} />)}
    <g transform="translate(960, 970)"><path d="M 0 0 L 0 -260" stroke="#8A8A94" strokeWidth={10} />
      <path d={`M 0 -260 L ${120 + Math.sin(frame / 6) * 8} -230 L 0 -190 Z`} fill="#D42A2A" stroke={LN} strokeWidth={5} />
      <text x={0} y={30} textAnchor="middle" fontFamily="Inter Display" fontWeight={900} fontSize={34} fill="#FFFFFF" stroke={LN} strokeWidth={2}>ФИНИШ</text></g>
  </SVG>
);
/* Куст (трясётся, когда в нём кто-то есть) */
export const Bush: React.FC<{ x: number; y: number; s: number; shake?: number; frame: number }> = ({ x, y, s, shake = 0, frame }) => {
  const dx = Math.sin(frame * 1.7) * 10 * shake;
  const blobs: [number, number, number][] = [[-140, -60, 90], [-50, -130, 110], [70, -120, 100], [150, -50, 90], [0, -40, 120]];
  return (<g transform={`translate(${x + dx}, ${y}) scale(${s}) rotate(${dx * 0.3})`}>
    {blobs.map(([bx, by, r], i) => <circle key={i} cx={bx} cy={by} r={r + 6} fill={LN} />)}
    {blobs.map(([bx, by, r], i) => <circle key={`b${i}`} cx={bx} cy={by} r={r} fill="#3E8A3A" />)}
    {blobs.map(([bx, by, r], i) => <circle key={`h${i}`} cx={bx - r * 0.25} cy={by - r * 0.3} r={r * 0.5} fill="#5AAA4A" />)}
    {shake > 0 && Array.from({ length: 6 }, (_, i) => { const p = ((frame / 14 + i / 6) % 1); return <ellipse key={`l${i}`} cx={-160 + i * 64 + p * 40} cy={-200 - p * 160} rx={12} ry={6} fill="#6AC84A" stroke={LN} strokeWidth={2} transform={`rotate(${p * 300} ${-160 + i * 64} ${-200 - p * 160})`} opacity={1 - p} />; })}
  </g>);
};
