import { createContext, useContext, useEffect, useRef, useState } from "react";
import { ChevronRight, X } from "lucide-react";
import { PLATFORMS } from "../../shared/preset.js";

export const Ctx = createContext(null);
export const useApp = () => useContext(Ctx);
export const COLORS = { tiktok: "#35d6e0", youtube: "#ff4a4a", instagram: "#ff6ac1", telegram: "#4aa8ff", webhook: "#c9ccd4", twitch: "#a97bff", kick: "#55e06a", link: "#ffb03a" };
const SHORT = { tiktok: "TT", youtube: "YT", instagram: "IG", telegram: "TG", webhook: "↗", twitch: "TW", kick: "KI", link: "▶" };
export const plural = (n, a, b, c) => { const m = n % 100, k = n % 10; return m > 10 && m < 20 ? c : k === 1 ? a : k > 1 && k < 5 ? b : c; };
export const clipsN = (n) => `${n} ${plural(n, "клип", "клипа", "клипов")}`;
// Время всегда показываем в часовом поясе сервера (по умолчанию Москва)
const loc = (ts, tz) => new Date(ts + tz * 6e4), p2 = (n) => String(n).padStart(2, "0");
export const hm = (ts, tz) => { const d = loc(ts, tz); return `${p2(d.getUTCHours())}:${p2(d.getUTCMinutes())}`; };
export const dayName = (ts, tz) => loc(ts, tz).toLocaleDateString("ru-RU", { weekday: "long", day: "numeric", month: "long", timeZone: "UTC" });
export const dur = (s) => { s = Math.round(s || 0); const h = Math.floor(s / 3600), m = Math.floor((s % 3600) / 60); return h ? `${h} ч ${m} мин` : m ? `${m} мин ${s % 60} с` : `${s} с`; };

export const Ava = ({ name, platform, color }) => <span className="ava" style={{ background: color || COLORS[platform] || "#ccc" }}>{(name || "?").replace(/^[@#]/, "")[0]?.toUpperCase()}{platform && <small>{SHORT[platform]}</small>}</span>;
export const Toggle = ({ on, set, label }) => <button type="button" role="switch" aria-checked={!!on} aria-label={label} className={"tog" + (on ? " on" : "")} onClick={(e) => { e.stopPropagation(); set(!on); }} />;
export const Seg = ({ value, set, items, lite }) => <div className={"seg" + (lite ? " lite" : "")}>{items.map(([v, n]) => <button type="button" key={v} aria-pressed={v === value} className={v === value ? "on" : ""} onClick={() => set(v)}>{n}</button>)}</div>;
export function Slider({ label, value, set, min, max, step = 1, show = (v) => v, done }) { return <label className="sl"><span>{label}</span><output>{show(value)}</output><input type="range" aria-label={label} min={min} max={max} step={step} value={value} style={{ "--p": `${((value - min) / (max - min)) * 100}%` }} onChange={(e) => set(+e.target.value)} onPointerUp={done} onKeyUp={done} /></label>; }
export const Field = ({ label, children }) => <label className="f"><span>{label}</span>{children}</label>;
export const Num = ({ value, set, min = 0, max = 99 }) => <div className="row"><button type="button" className="btn sq mini" aria-label="Меньше" onClick={() => set(Math.max(min, value - 1))}>−</button><b style={{ minWidth: 24, textAlign: "center" }}>{value}</b><button type="button" className="btn sq mini" aria-label="Больше" onClick={() => set(Math.min(max, value + 1))}>+</button></div>;
export const Line = ({ label, on, set }) => <div className="row sp"><span>{label}</span><Toggle on={on} set={set} label={label} /></div>;
export function Section({ icon: I, title, on, set, children }) { const [open, setOpen] = useState(false); return <div className={"acc" + (open ? " open" : "")}><div className="h"><button type="button" aria-expanded={open} className="row grow" style={{ minHeight: 50, textAlign: "left", fontWeight: 600 }} onClick={() => setOpen(!open)}><I />{title}</button>{set && <Toggle on={on} set={(v) => { set(v); if (v) setOpen(true); }} label={title} />}<button type="button" aria-label={open ? "Свернуть" : "Развернуть"} onClick={() => setOpen(!open)} style={{ width: 32, height: 44, display: "grid", placeItems: "center" }}><ChevronRight className="chev" style={{ margin: 0 }} /></button></div>{open && <div className="body">{children}</div>}</div>; }
export function Modal({ close, big, children, label }) {
  const ref = useRef(null); useEffect(() => { const back = document.activeElement, k = (e) => e.key === "Escape" && close(); addEventListener("keydown", k); ref.current?.focus(); return () => { removeEventListener("keydown", k); back?.focus?.(); }; }, []);
  return <div className={"modal" + (big ? " big" : "")} onPointerDown={(e) => e.target === e.currentTarget && close()}><div role="dialog" aria-modal="true" aria-label={label} tabIndex={-1} ref={ref} style={{ outline: 0 }}><button className="x" aria-label="Закрыть" onClick={close}><X /></button>{children}</div></div>;
}
// Удаление в два нажатия вместо системного окна
export function Confirm({ children, ask = "Точно удалить?", go, className = "btn" }) { const [s, set] = useState(false); useEffect(() => { if (s) { const t = setTimeout(() => set(false), 3500); return () => clearTimeout(t); } }, [s]); return <button type="button" className={className + (s ? " hot" : "")} onClick={() => (s ? (set(false), go()) : set(true))}>{s ? ask : children}</button>; }
export const Job = ({ j }) => { const { act } = useApp(); return <div className="card col" style={{ gap: 8 }}><div className="row sp"><b>{j.title}</b><span className={"tag " + ({ done: "g", fail: "r" }[j.status])}>{{ done: "Готово", fail: "Ошибка", run: `${Math.round((j.progress || 0) * 100)} %`, wait: "В очереди", stop: "Остановлено" }[j.status]}</span></div>{j.status === "run" && <div className="bar"><i style={{ width: `${(j.progress || 0) * 100}%` }} /></div>}<div className="row sp"><span className={"sm " + (j.status === "fail" ? "red" : "dim")}>{j.error || (j.status !== "stop" && j.result) || j.stage || (j.status === "wait" ? "Ждёт своей очереди" : "")}</span>{["run", "wait"].includes(j.status) && <button className="btn mini" onClick={() => act("DELETE", "/jobs/" + j.id, null, "Останавливаю")}>Остановить</button>}</div>{j.warnings?.map((w, i) => <span key={i} className="sm amb">{w}</span>)}</div>; };
export const platformName = (p) => PLATFORMS[p] || { twitch: "Twitch", kick: "Kick", link: "Файлы и ссылки" }[p] || p;
