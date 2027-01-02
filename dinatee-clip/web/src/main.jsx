import { StrictMode, useCallback, useEffect, useRef, useState } from "react";
import { createRoot } from "react-dom/client";
import { BadgeRussianRuble, BookOpen, Brain, CalendarDays, Clapperboard, House, LogOut, Menu, MonitorPlay, Orbit, PanelLeft, SlidersHorizontal } from "lucide-react";
import "@fontsource-variable/onest";
import "./style.css";
import { DEMO, LOCAL, api } from "./api.js";
import { Ctx, plural } from "./ui.jsx";
import { Channel, Channels, Home } from "./channels.jsx";
import { ClipModal, Clips } from "./clips.jsx";
import { Accounts, Plan } from "./plan.jsx";
import { Editor } from "./editor.jsx";
import { HypnoLab } from "./hypno.jsx";
import { AIs } from "./ais.jsx";
import { Offers } from "./offers.jsx";
import { Articles } from "./articles.jsx";
import { HandModal, waiting } from "./hand.jsx";

const ALL = [[null, [["home", "Главная", House]]], ["Монтаж", [["channels", "Каналы", MonitorPlay], ["clips", "Клипы", Clapperboard], ["plan", "Публикации", CalendarDays]]], ["Инструменты", [["ai", "Мои ИИ", Brain], ["editor", "Уникализация", SlidersHorizontal], ["hypno", "Залипалки", Orbit]]], ["Ещё", [["offers", "Рекламодатели", BadgeRussianRuble], ["articles", "Статьи", BookOpen]]]];
const QUICK = [["home", "Главная", House], ["channels", "Каналы", MonitorPlay], ["clips", "Клипы", Clapperboard], ["plan", "Публикации", CalendarDays]];
const PAGES = { home: Home, channels: Channels, channel: Channel, clips: Clips, plan: Plan, accounts: Accounts, ai: AIs, editor: Editor, hypno: HypnoLab, offers: Offers, articles: Articles };
// Telegram передаёт данные входа в адресе страницы. Забираем их до запуска навигации
const initData = new URLSearchParams(location.hash.slice(1)).get("tgWebAppData"); if (initData) { history.replaceState(null, "", "#home"); for (const e of ["web_app_ready", "web_app_expand"]) window.TelegramWebviewProxy?.postEvent(e, "{}"); }
// Возврат из соцсети в версии без сервера: код входа приходит в адресе страницы
let back = null; if (LOCAL && location.pathname.startsWith("/oauth/")) { const q = new URLSearchParams(location.search); back = { p: location.pathname.split("/")[2], code: q.get("code"), state: q.get("state") }; history.replaceState(null, "", "/#accounts"); }
const route = () => { const [p, id] = (location.hash.slice(1) || "home").split("-"); return { page: PAGES[p] ? p : "home", id }; };

function Login({ done }) {
  const [pw, set] = useState(""), [err, setErr] = useState(""), [busy, setBusy] = useState(!!initData);
  useEffect(() => { if (initData) api("POST", "/login/telegram", { initData }).then(done).catch((e) => { setErr(e.message + ". Войди по паролю или добавь свой ID в TELEGRAM_ALLOWED_IDS"); setBusy(false); }); }, []);
  const go = async (e) => { e.preventDefault(); setBusy(true); setErr(""); try { await api("POST", "/login", { password: pw }); done(); } catch (x) { setErr(x.message); } setBusy(false); };
  return <div className="login"><form className="card col" style={{ width: "min(380px,100%)", padding: 26, gap: 16 }} onSubmit={go}><div className="logo" style={{ padding: 0 }}><i />DINATEE CLIP</div><label className="f"><span>Пароль</span><input id="password" className="in" type="password" autoComplete="current-password" autoFocus value={pw} onChange={(e) => set(e.target.value)} /></label>{err && <p className="sm red" role="alert">{err}</p>}<button className="btn hot" disabled={busy || !pw}>{busy ? "Входим…" : "Войти"}</button></form></div>;
}
function App() {
  const [S, setS] = useState(null), [fatal, setFatal] = useState(""), [auth, setAuth] = useState(true), [r, setR] = useState(route), [toast, setToast] = useState(null), [clip, setClip] = useState(null), [hand, setHand] = useState(null), [more, setMore] = useState(false), [slim, setSlim] = useState(() => { try { return localStorage.getItem("dinatee-slim") === "1"; } catch { return false; } }), timer = useRef(0), main = useRef(null);
  const load = useCallback(async () => { try { setS(await api("GET", "/state")); setAuth(true); } catch (e) { if (e.status === 401) setAuth(false); if (e.fatal) setFatal(e.message); } }, []);
  useEffect(() => { load(); const h = () => { setR(route()); setMore(false); main.current?.scrollTo(0, 0); }; addEventListener("hashchange", h); return () => removeEventListener("hashchange", h); }, []);
  const busy = S?.jobs.some((j) => ["run", "wait"].includes(j.status)) || S?.posts.some((p) => p.status === "sending");
  useEffect(() => { if (!auth) return; const t = setInterval(() => !document.hidden && load(), DEMO || LOCAL ? (busy ? 400 : 4000) : busy ? 2000 : 8000); return () => clearInterval(t); }, [busy, auth]);
  const say = (text, bad) => { clearTimeout(timer.current); setToast({ text, bad }); timer.current = setTimeout(() => setToast(null), bad ? 6000 : 2800); };
  // Выполнить действие, обновить данные и показать итог
  const act = async (method, path, body, ok) => { try { const x = await api(method, path, body); await load(); if (ok) say(ok); return x; } catch (e) { if (e.status === 401) setAuth(false); say(e.message, true); return null; } };
  useEffect(() => { if (!S || !back) return; const b = back; back = null; act("POST", "/oauth/" + b.p, b, "Аккаунт подключён"); }, [!!S]);
  if (!auth) return <Login done={load} />; if (fatal) return <div className="login" role="alert"><p style={{ maxWidth: 420, textAlign: "center" }}>{fatal}</p></div>; if (!S) return <div className="login dim">Загружаю…</div>;
  const Page = PAGES[r.page], on = (k) => (r.page === k || (r.page === "channel" && k === "channels") || (r.page === "accounts" && k === "plan") ? "on" : ""), fold = () => { setSlim(!slim); try { localStorage.setItem("dinatee-slim", slim ? "0" : "1"); } catch {} }, ready = S.clips.filter((c) => c.status === "ready").length, open = clip && S.clips.find((c) => c.id === clip), due = waiting(S), todo = hand && due.find((p) => p.id === hand);
  return <Ctx.Provider value={{ S, act, say, load, openClip: setClip, openHand: setHand, go: (h) => (location.hash = h) }}><div className={"app" + (slim ? " slim" : "")}>
    <nav className="side" aria-label="Разделы"><div className="logo"><i /><span>DINATEE CLIP</span><button aria-label={slim ? "Развернуть меню" : "Свернуть меню"} title={slim ? "Развернуть меню" : "Свернуть меню"} onClick={fold}><PanelLeft /></button></div>{ALL.map(([t, items], i) => <div key={i} style={{ display: "contents" }}>{t && <p>{t}</p>}{items.map(([k, n, I]) => <a key={k} href={"#" + k} className={"nav " + on(k)} title={slim ? n : undefined} aria-current={on(k) ? "page" : undefined}><I /><span>{n}</span>{k === "clips" && <b>{ready}</b>}{k === "ai" && <b>{S.ais.filter((a) => a.enabled).length}</b>}{k === "plan" && !!due.length && <b className="hotn" title="Ждут тебя">{due.length}</b>}</a>)}</div>)}<div className="grow" />{DEMO || LOCAL ? <div className="foot">{LOCAL ? "Видео режет твой компьютер. Пока вкладка открыта, работают эфиры и публикации по плану" : "Демо: данные вымышлены, изменения пропадут после обновления страницы"}</div> : <button className="nav" onClick={() => act("POST", "/logout", {}).then(() => setAuth(false))}><LogOut /><span>Выйти</span></button>}</nav>
    <header className="top"><div className="logo"><i />DINATEE CLIP</div><a className="count" href="#clips"><b>{ready}</b>{plural(ready, "клип", "клипа", "клипов")}</a></header>
    <main className="main" ref={main}><Page key={r.page + r.id} id={r.id} /></main>
    {more && <div className="sheet">{ALL.flatMap((x) => x[1]).filter(([k]) => !QUICK.some((q) => q[0] === k)).map(([k, n, I]) => <a key={k} href={"#" + k} className={"nav " + on(k)}><I />{n}</a>)}{DEMO && <span className="sm dim" style={{ gridColumn: "1/-1", padding: "4px 12px" }}>Демо с вымышленными данными</span>}</div>}
    <nav className="bottom" aria-label="Быстрые разделы">{QUICK.map(([k, n, I]) => <a key={k} href={"#" + k} className={on(k)}><I />{n}</a>)}<button className={more ? "on" : ""} aria-expanded={more} onClick={() => setMore(!more)}><Menu />Ещё</button></nav>
  </div>{open && <ClipModal key={open.id} clip={open} close={() => setClip(null)} />}{todo && <HandModal key={todo.id} post={todo} close={() => setHand(null)} />}{toast && <div className={"toast" + (toast.bad ? " r" : "")} role="status">{toast.text}</div>}</Ctx.Provider>;
}
createRoot(document.getElementById("root")).render(<StrictMode><App /></StrictMode>);
