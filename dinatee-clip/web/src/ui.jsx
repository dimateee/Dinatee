import { createContext, useContext, useEffect, useRef, useState } from "react";
import { ChevronRight, Info, X } from "lucide-react";
import { PLATFORMS } from "../../shared/preset.js";

export const Ctx = createContext(null);
export const useApp = () => useContext(Ctx);
export const COLORS = { tiktok: "#35d6e0", youtube: "#ff4a4a", instagram: "#ff6ac1", telegram: "#4aa8ff", webhook: "#c9ccd4", twitch: "#a97bff", kick: "#55e06a", link: "#ffb03a" };
// Значки площадок: по ним сразу видно, откуда видео и куда выходит клип
const MARK = {
  tiktok: ["#050505", "M12.5 0h3.9c.1 1.5.7 3.1 1.8 4.2 1.1 1.1 2.7 1.6 4.2 1.8v4c-1.4 0-2.9-.4-4.2-1l-1.6-.9v8.8c-.1 1.4-.6 2.8-1.4 3.9-1.3 1.9-3.6 3.2-5.9 3.2-1.4.1-2.9-.3-4.1-1a7.6 7.6 0 0 1-3.6-7.2 7.5 7.5 0 0 1 8.7-6.7v4.5c-1-.3-2.1-.2-3 .4-.6.4-1.1 1-1.4 1.7-.2.5-.1 1.1-.1 1.6.2 1.7 1.8 3 3.5 2.9 1.1 0 2.2-.7 2.8-1.6.2-.3.4-.7.4-1.1V0Z"],
  youtube: ["#f0202d", "M8.2 5.2v13.6L19.4 12 8.2 5.2Z"], telegram: ["#2aa1e0", "M1.6 11.2 21.3 3.6c.9-.3 1.7.2 1.4 1.6l-3.4 15.8c-.2 1.1-.9 1.4-1.8.9l-5.1-3.8-2.5 2.4c-.3.3-.5.5-1 .5l.4-5.2 9.5-8.6c.4-.4-.1-.6-.6-.2L6.4 14.4l-5-1.6c-1.1-.3-1.1-1.1.2-1.6Z"],
  twitch: ["#9146ff", "M11.6 4.7h1.7v5.1h-1.7V4.7Zm4.7 0H18v5.1h-1.7V4.7ZM6 0 1.7 4.3v15.4h5.2V24l4.2-4.3h3.5l7.7-7.7V0H6Zm14.6 11.1-3.5 3.5h-3.4l-3 3v-3H6.9V1.7h13.7v9.4Z"], kick: ["#53fc18", "M3 2h6v5h2V5h2V2h7v6h-2v2h-2v4h2v2h2v6h-7v-3h-2v-2H9v5H3V2Z", "#071003"],
  instagram: ["linear-gradient(45deg,#ffb13d,#f5334f 45%,#a530d6)", "M7 2h10a5 5 0 0 1 5 5v10a5 5 0 0 1-5 5H7a5 5 0 0 1-5-5V7a5 5 0 0 1 5-5Zm0 2.2A2.8 2.8 0 0 0 4.2 7v10A2.8 2.8 0 0 0 7 19.8h10a2.8 2.8 0 0 0 2.8-2.8V7A2.8 2.8 0 0 0 17 4.2H7Zm5 3a4.8 4.8 0 1 1 0 9.6 4.8 4.8 0 0 1 0-9.6Zm0 2.2a2.6 2.6 0 1 0 0 5.2 2.6 2.6 0 0 0 0-5.2Zm5.1-3.7a1.2 1.2 0 1 1 0 2.4 1.2 1.2 0 0 1 0-2.4Z"],
  webhook: ["#5b606d", "M9 4 1.5 12 9 20l1.8-1.7L5 12l5.8-6.300L9 4Zm6 0-1.8 1.7L19 12l-5.8 6.300L15 20l7.5-8L15 4Z"], link: ["#d98a1c", "M4 4h16v16H4V4Zm5.5 4v8l6.5-4-6.5-4Z"],
};
export const Logo = ({ p, size = 22 }) => { const [bg, d, ink = "#fff"] = MARK[p] || MARK.link; return <span className="lg" aria-hidden="true" style={{ width: size, height: size, borderRadius: size * 0.28, background: bg }}><svg viewBox="0 0 24 24" width={size * 0.6} height={size * 0.6} fill={ink} fillRule="evenodd"><path d={d} /></svg></span>; };
// Подсказка у подписи: текст виден при наведении, по нажатию и с клавиатуры
export const Hint = ({ children }) => <button type="button" className="hint" aria-label={children} data-t={children} onClick={(e) => { e.preventDefault(); e.stopPropagation(); e.currentTarget.focus(); }}><Info /></button>;
export const plural = (n, a, b, c) => { const m = n % 100, k = n % 10; return m > 10 && m < 20 ? c : k === 1 ? a : k > 1 && k < 5 ? b : c; };
export const clipsN = (n) => `${n} ${plural(n, "клип", "клипа", "клипов")}`;
// Время всегда показываем в часовом поясе сервера (по умолчанию Москва)
const loc = (ts, tz) => new Date(ts + tz * 6e4), p2 = (n) => String(n).padStart(2, "0");
export const hm = (ts, tz) => { const d = loc(ts, tz); return `${p2(d.getUTCHours())}:${p2(d.getUTCMinutes())}`; };
export const dayName = (ts, tz) => loc(ts, tz).toLocaleDateString("ru-RU", { weekday: "long", day: "numeric", month: "long", timeZone: "UTC" });
export const dur = (s) => { s = Math.round(s || 0); const h = Math.floor(s / 3600), m = Math.floor((s % 3600) / 60); return h ? `${h} ч ${m} мин` : m ? `${m} мин ${s % 60} с` : `${s} с`; };

export const Ava = ({ name, platform, color, small }) => <span className={"ava" + (small ? " s" : "")} style={{ background: color || COLORS[platform] || "#ccc" }}>{(name || "?").replace(/^[@#]/, "")[0]?.toUpperCase()}{platform && !small && <small><Logo p={platform} size={19} /></small>}</span>;
export const Toggle = ({ on, set, label }) => <button type="button" role="switch" aria-checked={!!on} aria-label={label} className={"tog" + (on ? " on" : "")} onClick={(e) => { e.stopPropagation(); set(!on); }} />;
export const Seg = ({ value, set, items, lite }) => <div className={"seg" + (lite ? " lite" : "")}>{items.map(([v, n]) => <button type="button" key={v} aria-pressed={v === value} className={v === value ? "on" : ""} onClick={() => set(v)}>{n}</button>)}</div>;
// Выключатель словом, как «Вкл» и «Выкл» в заголовках блоков
export const Pill = ({ on, set, label }) => <button type="button" role="switch" aria-checked={!!on} aria-label={label} className={"pill" + (on ? " on" : "")} onClick={(e) => { e.stopPropagation(); set(!on); }}>{on ? "Вкл" : "Выкл"}</button>;
export function Slider({ label, icon: I, value, set, min, max, step = 1, show = (v) => v, done }) { return <label className="sl"><span>{I && <I />}{label}</span><output>{show(value)}</output><input type="range" aria-label={label} min={min} max={max} step={step} value={value} style={{ "--p": `${((value - min) / (max - min)) * 100}%` }} onChange={(e) => set(+e.target.value)} onPointerUp={done} onKeyUp={done} /></label>; }
export const Field = ({ label, children }) => <label className="f"><span>{label}</span>{children}</label>;
export const Num = ({ value, set, min = 0, max = 99 }) => <div className="num"><button type="button" aria-label="Меньше" onClick={() => set(Math.max(min, value - 1))}>−</button><b>{value}</b><button type="button" aria-label="Больше" onClick={() => set(Math.min(max, value + 1))}>+</button></div>;
// Свой цвет у каждого канала: по нему видно, чей клип стоит в плане
const TINT = ["#2fc3cf", "#eda52c", "#cf8a58", "#9d7dff", "#4fd17c", "#ff7fae", "#5da4ff", "#d3cf57"];
export const tint = (id) => TINT[(Number(id) - 1 + TINT.length * 99) % TINT.length || 0];
export const Chan = ({ c }) => (c ? <span className="chn" style={{ "--c": tint(c.id) }}>{c.name}</span> : null);
export const Line = ({ label, name = label, on, set, hint }) => <div className="row sp">{label && <span className="row" style={{ gap: 6 }}>{label}{hint && <Hint>{hint}</Hint>}</span>}<Toggle on={on} set={set} label={name} /></div>;
// Раскрывающийся блок настроек. focus меняется, когда слой выбрали на кадре: блок открывается сам
export function Section({ icon: I, title, on, set, children, focus }) { const [open, setOpen] = useState(false), ref = useRef(null); useEffect(() => { if (focus) { setOpen(true); requestAnimationFrame(() => matchMedia("(min-width:1081px)").matches && ref.current?.scrollIntoView({ block: "nearest" })); } }, [focus]); return <div ref={ref} className={"acc" + (open ? " open" : "")}><div className="h"><button type="button" aria-expanded={open} className="row grow" onClick={() => setOpen(!open)}><I /><span>{title}</span></button>{set && <Pill on={on} set={(v) => { set(v); if (v) setOpen(true); }} label={title} />}<button type="button" className="chv" aria-label={open ? "Свернуть" : "Развернуть"} onClick={() => setOpen(!open)}><ChevronRight className="chev" /></button></div>{open && <div className="body">{children}</div>}</div>; }
export function Modal({ close, big, children, label }) {
  const ref = useRef(null); useEffect(() => { const back = document.activeElement, k = (e) => e.key === "Escape" && close(); addEventListener("keydown", k); ref.current?.focus(); return () => { removeEventListener("keydown", k); back?.focus?.(); }; }, []);
  return <div className={"modal" + (big ? " big" : "")} onPointerDown={(e) => e.target === e.currentTarget && close()}><div role="dialog" aria-modal="true" aria-label={label} tabIndex={-1} ref={ref} style={{ outline: 0 }}><button className="x" aria-label="Закрыть" onClick={close}><X /></button>{children}</div></div>;
}
// Удаление в два нажатия вместо системного окна
export function Confirm({ children, ask = "Точно удалить?", go, className = "btn" }) { const [s, set] = useState(false); useEffect(() => { if (s) { const t = setTimeout(() => set(false), 3500); return () => clearTimeout(t); } }, [s]); return <button type="button" className={className + (s ? " hot" : "")} onClick={() => (s ? (set(false), go()) : set(true))}>{s ? ask : children}</button>; }
export const Job = ({ j }) => { const { act } = useApp(); return <div className="card col" style={{ gap: 8 }}><div className="row sp"><b>{j.title}</b><span className={"tag " + ({ done: "g", fail: "r" }[j.status])}>{{ done: "Готово", fail: "Ошибка", run: `${Math.round((j.progress || 0) * 100)} %`, wait: "В очереди", stop: "Остановлено" }[j.status]}</span></div>{j.status === "run" && <div className="bar"><i style={{ width: `${(j.progress || 0) * 100}%` }} /></div>}<div className="row sp"><span className={"sm " + (j.status === "fail" ? "red" : "dim")}>{j.error || (j.status !== "stop" && j.result) || j.stage || (j.status === "wait" ? "Ждёт своей очереди" : "")}</span>{["run", "wait"].includes(j.status) && <button className="btn mini" onClick={() => act("DELETE", "/jobs/" + j.id, null, "Останавливаю")}>Остановить</button>}</div>{j.warnings?.map((w, i) => <span key={i} className="sm amb">{w}</span>)}</div>; };
export const platformName = (p) => PLATFORMS[p] || { twitch: "Twitch", kick: "Kick", link: "Файлы и ссылки" }[p] || p;
