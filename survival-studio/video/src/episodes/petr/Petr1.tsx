import React from "react";
import { AbsoluteFill, Audio, interpolate, staticFile, useCurrentFrame } from "remotion";
import { useFonts } from "../../useFonts";
import { Defs, INK, blink, clamp, ip, lerp, outB, outC, rng, wob } from "./lib";
import { Boot, Sentry, SentryBack, Tsar } from "./Body";
import { Decree, Lock } from "./Props";
import { Breath, City, Drift, Gate, Ground, Sky, Snow } from "./Bg";
import { breathe, Cam, DUR, F, hit, punch, Subs, talk, walk } from "./engine";

/* «Часовой Петра Первого». f — кадр внутри плана, g — общий кадр. */
type S = React.FC<{ f: number; g: number }>;
const Shad: React.FC<{ rx: number; ry: number; y: number }> = ({ rx, ry, y }) => <ellipse cx={0} cy={y} rx={rx} ry={ry} fill="url(#shad)" />;
const REST = { h: [-196, 300] as [number, number], k: "rest" as const }, HOLD = { h: [176, 236] as [number, number], k: "fist" as const, b: 1, r: -60 }, GUN = { x: 214, y: 196, r: -86 };
const NO = { h: [0, 0] as [number, number], k: "rest" as const };
/** тень великана: шляпа, голова, плечи */
const Giant: React.FC<{ x: number; y: number; k: number; o: number }> = ({ x, y, k, o }) => <path transform={`translate(${x},${y}) scale(${k})`} opacity={o} fill="#0a1434" d="M-300,-170 C-240,-250 -150,-262 -140,-250 C-130,-350 -80,-380 0,-380 C80,-380 130,-350 140,-250 C150,-262 240,-250 300,-170 C250,-130 200,-110 176,-104 C186,0 170,110 150,160 C240,190 290,280 310,420 L380,1700 H-380 L-310,420 C-290,280 -240,190 -150,160 C-170,110 -186,0 -176,-104 C-200,-110 -250,-130 -300,-170 Z" />;
const Puff: React.FC<{ x: number; y: number; q: number; k?: number }> = ({ x, y, q, k = 1 }) => q < 0 || q > 16 ? null : <g opacity={1 - q / 16}>{(() => { const r = rng(7); return Array.from({ length: 16 }, (_, i) => { const a = Math.PI * (1 + r()), v = (60 + r() * 130) * k, t = outC(q / 16); return <circle key={i} cx={x + Math.cos(a) * v * t * 1.6} cy={y + Math.sin(a) * v * t + q * q * 0.5 * k} r={(6 + r() * 15) * k * (1 - q / 24)} fill="#fff" stroke="#7d9cc6" strokeWidth={3} />; }); })()}</g>;

const S01: S = ({ f, g }) => { const gx = ip(f, [14, 19], [-0.1, 0.75]), yaw = ip(f, [18, 30], [-0.12, 0.5]), sh = ip(f, [0, 44], [640, 70], outC), fear = ip(f, [22, 32], [0, 1]);
  return <Cam f={g} y={lerp(930, 900, f / 48)} x={lerp(530, 560, f / 48)} z={lerp(1.14, 1.3, f / 48)}><Sky /><Gate f={g} /><Giant x={540 + sh} y={560} k={1.12} o={0.5} />
    <g transform="translate(540,1010)"><Shad rx={330} ry={54} y={676} /><Sentry id="a" p={{ f: g, br: breathe(f, 0.2), hr: yaw * 3, face: { gx, gy: -0.25 * fear, yaw, pitch: -0.35 * fear, lid: Math.max(0.12 - 0.12 * fear, blink(f, [0.27])), brow: fear * 1.1, browA: -0.5 * fear - 0.1, iris: lerp(1, 0.78, fear), wide: 1 + 0.08 * fear, mouth: fear > 0.5 ? { kind: "wavy" } : { curve: -0.25 }, f: g }, L: REST, R: HOLD, gun: GUN, legs: true }} /></g>
    <g style={{ mixBlendMode: "multiply" }}><Giant x={540 + sh} y={560} k={1.12} o={0.34} /></g><Drift dx={lerp(0, -30, f / 48)} /><Breath x={600} y={960} f={f} per={34} /></Cam>; };

const S02: S = ({ f, g }) => { const ax = F(2.70) - F(1.58), a = ip(f, [ax - 2, ax + 3], [0, 1], outB), z = lerp(1.2, 1.34, f / 30) + a * 0.5;
  return <Cam f={g} x={540} y={lerp(1010, 1030, Math.min(1, f / 30)) + a * 110} z={z} r={a * -3} sh={hit(f, ax, 16)}><Sky /><g transform="translate(540,960) scale(2.6) translate(-420,-980)"><Gate f={g} lamp={false} /></g><rect x={-200} y={-200} width={1500} height={2400} fill="#1a0c14" opacity={0.28} /><g transform={`translate(540,930) scale(1.5) rotate(${-1.5 + Math.sin(f * 0.16) * 0.7})`}><path d="M-196,-270 L220,-276 L230,280 L-190,312 Z" fill="#000" opacity={0.35} /><Decree axe={a} f={f} /></g></Cam>; };

const Icicle: React.FC<{ x: number; y: number; k: number }> = ({ x, y, k }) => <path d={`M${x - 11},${y} L${x},${y + 56 * k} L${x + 11},${y} Z`} fill="url(#ice)" stroke={INK} strokeWidth={4.5} strokeLinejoin="round" />;
const S03: S = ({ f, g }) => { const sh = wob(f, 2.2) * 2.6;
  return <Cam f={g} x={540} y={lerp(962, 950, f / 34)} z={lerp(1.72, 1.84, f / 34)}><Sky /><Gate f={g} lampX={250} /><g transform={`translate(${540 + sh},1010)`}><Sentry id="a" p={{ f: g, br: breathe(f, 0.3), hr: wob(f, 2.1, 1) * 1.3, face: { gx: wob(f, 0.5) * 0.25, gy: -0.1, yaw: -0.1, lid: Math.max(0.16, blink(f, [0.55])), low: 0.18, brow: 0.5, browA: -0.9, mouth: { kind: "grit", open: 0.3 + 0.3 * Math.sin(f * 2.4) }, f: g }, L: REST, R: HOLD, gun: GUN, legs: false }} /><g transform={`translate(-5,${-196})`}><Icicle x={-18} y={118} k={ip(f, [0, 20], [0.7, 1.1])} /><Icicle x={8} y={120} k={ip(f, [4, 26], [0.3, 0.75])} /></g></g>
    <g stroke="#eaf7ff" strokeWidth={7} fill="none" strokeLinecap="round" opacity={ip(f, [16, 19, 30, 34], [0, 0.95, 0.95, 0.6])}>{["M300,640 l34,44 l-22,30 l46,52", "M780,620 l-38,52 l26,34 l-40,40", "M330,980 l38,-20 l10,-34", "M764,940 l-30,-28 l8,-30"].map((d, i) => <path key={i} d={d} strokeDasharray={170} strokeDashoffset={ip(f, [15 + i * 2, 21 + i * 2], [170, 0], outC)} />)}</g><Breath x={560} y={965} f={f} per={20} k={0.9} /></Cam>; };

const S04: S = ({ f, g }) => <Cam f={g} x={540} y={1070} z={lerp(1.04, 1.18, f / 34)}><g transform="translate(540,960) scale(2.1) translate(-540,-985)"><Gate f={g} lamp={false} /></g><rect x={-200} y={-200} width={1500} height={2400} fill="#1a0c14" opacity={0.2} />
  {[-1, 1].map((s) => <g key={s} transform={`translate(${540 + s * 62},690)`}><path d="M-44,0 a44,44 0 1 1 88,0 a44,44 0 1 1 -88,0" fill="none" stroke={INK} strokeWidth={34} /><path d="M-44,0 a44,44 0 1 1 88,0 a44,44 0 1 1 -88,0" fill="none" stroke="#8397a8" strokeWidth={20} /></g>)}
  <g transform={`translate(540,${880}) rotate(${Math.exp(-f / 12) * Math.sin(f * 0.55) * 9} 0 -150) scale(1.5)`}><Lock /></g></Cam>;

const S05: S = ({ f, g }) => { const L1 = 7, L2 = 25, a = ip(f, [-6, L1], [1, 0]), b = f < 12 ? 0 : Math.sin(Math.PI * ip(f, [12, L2], [0, 1])), adv = ip(f, [12, L2], [0, 1]), sk = hit(f, L1, 18) + hit(f, L2, 24);
  return <Cam f={g} sh={sk} y={960} z={1}><Sky /><g transform="translate(0,-380)"><City f={g} /></g><g transform="translate(540,985)">
    <ellipse cx={-230} cy={10} rx={300} ry={46} fill="url(#shad)" /><ellipse cx={lerp(200, 250, adv)} cy={lerp(-50, 60, adv)} rx={300 - b * 60} ry={46} fill="url(#shad)" />
    <Boot x={-170} y={-a * 210} s={-1} tall k={2.5} /><Boot x={lerp(150, 190, adv)} y={lerp(-60, 50, adv) - b * 230} s={1} tall k={lerp(2.35, 2.62, adv)} r={-b * 8} />
    <g transform={`translate(${wob(f, 0.25) * 8},${-a * 60 - b * 40})`}><path d="M-620,-1500 C-560,-900 -520,-700 -470,-540 C-300,-486 -160,-510 0,-494 C160,-476 320,-510 480,-550 C540,-800 580,-1100 640,-1500 Z" fill="url(#cloak)" stroke={INK} strokeWidth={16} /><path d="M-620,-1500 C-560,-900 -520,-700 -470,-540 C-300,-486 -160,-510 0,-494 C160,-476 320,-510 480,-550 C540,-800 580,-1100 640,-1500 Z" fill="url(#wv)" /><path d="M-320,-1400 C-300,-900 -280,-700 -260,-500 M-60,-1400 C-50,-900 -50,-700 -40,-480 M260,-1400 C250,-900 230,-700 220,-490" fill="none" stroke="#150c20" strokeWidth={14} opacity={0.6} /></g>
    <Puff x={-240} y={20} q={f - L1} k={1.8} /><Puff x={270} y={70} q={f - L2} k={2.1} /></g></Cam>; };

const S06: S = ({ f, g }) => { const w = walk(f + 10, { z0: 3.1, step: 0.36, per: 17, n: 3, t0: 0, hor: 980, C: 900, S: 1.42 });
  return <Cam f={g} x={540} y={940} z={lerp(1.02, 1.08, f / 34)}><Sky /><City f={g} dx={-f * 0.3} /><g transform={`translate(${700 + w.sway * 9},${w.y - 1126 * w.s}) scale(${w.s})`}><Shad rx={420} ry={60} y={1126} /><Tsar id="b" p={{ f: g, hid: 1, cloak: "closed", lean: w.sway * 1.4, hy: -w.bob * 10, br: breathe(f, 0.2), face: { lid: 0.15, browA: 1, yaw: -0.1 }, L: NO, R: NO, step: { ...w.step, lx: w.step.lx - (w.sway * 9) / w.s, rx: w.step.rx - (w.sway * 9) / w.s } }} /></g>
    <Snow f={g + 400} /><g transform={`translate(${236 + wob(f, 0.9) * 3},1440) scale(1.02)`}><SentryBack br={breathe(f, 0.3)} hr={ip(f, [0, 20], [-3, 5])} /></g></Cam>; };

const S07: S = ({ f, g }) => <Cam f={g} x={540} y={lerp(640, 610, f / 40)} z={lerp(1.28, 1.62, ip(f, [0, 40], [0, 1], outC))} r={lerp(-1.5, 1, f / 40)}><Sky /><g transform="translate(0,-60)"><City f={g} dx={-30} /></g><g transform="translate(540,830)"><Tsar id="b" p={{ f: g, hid: 1, cloak: "closed", br: breathe(f, 0.16) * 1.6, hr: wob(f, 0.12) * 1.2, face: { lid: Math.max(0.1, blink(f, [0.5])), browA: 1, gx: ip(f, [20, 25], [0.4, -0.3]), gy: 0.3, yaw: ip(f, [22, 34], [0.12, -0.1]), pitch: 0.3, f: g }, L: NO, R: NO, legs: false }} /><Breath x={60} y={-170} f={f} per={30} k={1.1} /></g></Cam>;

const S08: S = ({ f, g }) => { const s1 = 3, s2 = F(10.49) - F(9.62), up = ip(f, [-2, 5], [0, 1], outB), m = talk("C", g, 1.1), q = ip(f, [s2 - 4, s2 + 4], [0, 1]);
  return <Cam f={g} x={lerp(540, 540, q)} y={lerp(930, 912, q)} z={lerp(1.2, 1.46, q) + punch(f, s1, 0.1)} sh={hit(f, s1, 12)}><Sky /><Gate f={g} /><g transform={`translate(540,1010)`}><Shad rx={330} ry={54} y={676} /><Sentry id="a" p={{ f: g, br: breathe(f, 0.34), lean: lerp(-2.5, 0, q), hr: lerp(-4, 3, q) + wob(f, 1.9) * 0.8, hat: { dy: -hit(f, s1, 16) }, face: { gx: 0.15, gy: -0.5, yaw: lerp(0.22, 0.05, q), pitch: -0.5, lid: blink(f, [0.72]), brow: 1, browA: lerp(0.7, -0.7, q), iris: 0.82, wide: 1.06, mouth: { ...m, curve: -0.3 }, f: g }, L: { h: [lerp(-190, -236, up), lerp(290, -36, up)], k: up > 0.4 ? "open" : "rest", b: -1, s: -1, r: up > 0.4 ? 0 : 0 }, R: HOLD, gun: GUN }} /></g><Drift /><Breath x={590} y={980} f={f} per={24} k={1.1} /></Cam>; };

const S09: S = ({ f, g }) => <Cam f={g} x={540} y={600} z={1.5 + punch(f, 3, 0.12)} sh={hit(f, 3, 10)}><Sky /><g transform="translate(0,-60)"><City f={g} dx={-10} /></g><g transform="translate(540,830)"><Tsar id="b" p={{ f: g, hid: 1, cloak: "closed", br: breathe(f, 0.2) * 1.5, hr: ip(f, [2, 8, 16, 24], [0, -5, 4, 0]), face: { lid: blink(f, [0.1]), browA: -0.9, gy: -0.2, yaw: ip(f, [2, 8, 16, 24], [0, -0.3, 0.3, 0]), mouth: talk("P", g), f: g }, L: NO, R: NO, legs: false }} /><Breath x={50} y={-170} f={f} per={22} k={1.2} /></g></Cam>;
const S10: S = ({ f, g }) => { const sh = wob(f, 2.4) * 4;
  return <Cam f={g} x={540} y={lerp(962, 952, f / 54)} z={lerp(1.0, 1.07, f / 54)}><Sky /><City f={g} dx={20} /><g transform={`translate(${690 + sh},560) scale(.86)`}><Shad rx={420} ry={60} y={1126} /><Tsar id="b" p={{ f: g, hid: 1, cloak: "closed", lean: -1.5, br: breathe(f, 0.4) * 1.4, hr: 5 + wob(f, 2.2, 1) * 0.8, face: { lid: blink(f, [0.5, 1.4]), browA: 0.4, gx: -0.6, gy: 0.7, yaw: -0.45, pitch: 0.8, mouth: talk("P", g), f: g }, L: NO, R: NO }} /><Breath x={-10} y={-120} f={f} per={26} dir={-1} k={1.2} /></g>
    <g transform="translate(262,1010) scale(.76)"><Shad rx={330} ry={54} y={676} /><Sentry id="a" p={{ f: g, br: breathe(f, 0.3), hr: -7, face: { gx: 0.85, gy: -0.8, yaw: 0.75, pitch: -1, lid: blink(f, [0.9]), brow: 1, browA: -0.7, iris: 0.8, wide: 1.06, mouth: { kind: "wavy" }, f: g }, L: REST, R: { ...HOLD, h: [176, 250] }, gun: { ...GUN, r: -80 } }} /></g><Drift y={110} /></Cam>; };

/** два героя: часовой слева целится снизу вверх, царь нависает */
const AIM = (k: number, j = 0) => ({ L: { h: [40, 244 + j] as [number, number], k: "fist" as const, b: -1, r: 10 }, R: { h: [176, 92 + j] as [number, number], k: "fist" as const, b: 1, r: 40 }, gun: { x: 62, y: 222 + j, r: -49 + k, front: "both" as const } });
export const S23: S = ({ f, g }) => { const ad = ip(f, [0, 20], [60, 0], outC), j = wob(f, 2.9) * 3;
  return <Cam f={g} x={540} y={lerp(900, 890, f / 33)} z={lerp(1.0, 1.1, f / 33)}><Sky /><City f={g} dx={20} /><g transform={`translate(${822 + ad},560) scale(.82)`}><Shad rx={420} ry={60} y={1126} /><Tsar id="b" p={{ f: g, br: breathe(f, 0.2), lean: -2, hr: 6, face: { lid: Math.max(0.2, blink(f, [0.9])), browA: 1.1, brow: -0.1, gx: -0.7, gy: 0.75, yaw: -0.5, pitch: 0.7, mouth: { curve: -0.5 }, f: g }, L: { h: [-236, 436], k: "fist" }, R: { h: [236, 436], k: "fist" } }} /></g>
    <g transform="translate(262,1066) scale(.84)"><Shad rx={330} ry={54} y={676} /><Sentry id="a" p={{ f: g, br: breathe(f, 0.34), lean: -3, hr: -7 + wob(f, 2.3) * 0.7, face: { gx: 0.8, gy: -0.85, yaw: 0.65, pitch: -1, lid: blink(f, [0.3]), brow: 1, browA: -1, iris: 0.72, wide: 1.1, mouth: { kind: "grit", open: 0.35 + 0.3 * Math.sin(f * 2.3) }, f: g }, ...AIM(0, j) }} /></g><Drift y={130} /></Cam>; };

export const SHOTS: [number, S][] = [[0, S01], [1.58, S02], [3.58, S03], [4.72, S04], [5.87, S05], [7.14, S06], [8.27, S07], [9.64, S08], [11.24, S09], [12.32, S10], [14.14, S10]];
export const CUTS = SHOTS.map((s) => F(s[0]));
export const PETR1_FRAMES = F(DUR), PETR_TEST = F(14.1);
export const Petr1: React.FC<{ withAudio: boolean }> = ({ withAudio }) => {
  useFonts(); const g = useCurrentFrame(); let i = CUTS.length - 1; while (i > 0 && g < CUTS[i]) i--; const Sh = SHOTS[i][1];
  return <AbsoluteFill style={{ backgroundColor: "#183a74" }}><svg viewBox="0 0 1080 1920" width={1080} height={1920}><Defs /><Sh f={g - CUTS[i]} g={g} /><Snow f={g} /></svg>
    <AbsoluteFill style={{ background: "radial-gradient(ellipse 75% 62% at 50% 46%, rgba(0,0,0,0) 60%, rgba(10,8,30,.42) 100%)" }} /><Subs cuts={CUTS} />{withAudio && <Audio src={staticFile("petr/mix.wav")} />}</AbsoluteFill>;
};
void interpolate; void clamp; void Ground;
