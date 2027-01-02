// Выкладка без ключей: сервис готовит клип и зовёт вовремя, а кнопку «Опубликовать» в соцсети жмёт человек
import { useEffect, useState } from "react";
import { Check, Copy, Download, ExternalLink, Share2, Undo2, WandSparkles } from "lucide-react";
import { DEMO, media } from "./api.js";
import { ClipPic } from "./canvas.jsx";
import { Chan, Field, Logo, Modal, dayName, hm, platformName, useApp } from "./ui.jsx";
import { HAND, text } from "../../shared/social.js";

export const fileName = (c) => `${(c.title || "Клип").replace(/[\\/:*?"<>|\n]+/g, "").trim().slice(0, 80) || "Клип"}.mp4`;
export const waiting = (S) => S.posts.filter((p) => p.status === "hand" && S.clips.some((c) => c.id === p.clipId) && S.accounts.some((a) => a.id === p.accountId)).sort((a, b) => a.at - b.at);
// Список «Пора выложить» на главной и в плане
export function HandList() {
  const { S, openHand } = useApp(), list = waiting(S), [all, setAll] = useState(false); if (!list.length) return null;
  return <section className="col"><h2>Пора выложить <span className="dim">{list.length}</span></h2><div className="card list due">{(all ? list : list.slice(0, 3)).map((p) => { const a = S.accounts.find((x) => x.id === p.accountId), c = S.clips.find((x) => x.id === p.clipId); return <div key={p.id}><Logo p={a.platform} size={34} /><div className="grow col" style={{ gap: 5 }}><b className="up">{c.title || "Без заголовка"}</b><div className="row wrap sm dim" style={{ gap: 8 }}><Chan c={S.channels.find((x) => x.id === c.channelId)} /><span>{a.handle}</span><span>{dayName(p.at, S.tz)}, {hm(p.at, S.tz)}</span></div></div><button className="btn pri mini" onClick={() => openHand(p.id)}>Выложить</button></div>; })}</div>{list.length > 3 && <button className="btn mini" style={{ justifySelf: "start" }} onClick={() => setAll(!all)}>{all ? "Свернуть" : `Ещё ${list.length - 3}`}</button>}</section>;
}
export function HandModal({ post: p, close }) {
  const { S, act, say } = useApp(), a = S.accounts.find((x) => x.id === p.accountId), c = S.clips.find((x) => x.id === p.clipId), name = platformName(a.platform), [file, setFile] = useState(null), [went, setWent] = useState(false), [think, setThink] = useState(false), words = text(c), phone = matchMedia("(pointer: coarse)").matches;
  // Файл нужен до нажатия: окно «Поделиться» браузер открывает только сразу после касания
  useEffect(() => { if (DEMO || !phone || !navigator.canShare) return; let live = true; fetch(media.clip(c)).then((r) => r.blob()).then((b) => { const f = new File([b], fileName(c), { type: "video/mp4" }); if (live && navigator.canShare({ files: [f] })) setFile(f); }).catch(() => {}); return () => { live = false; }; }, [c.id, c.rendered]);
  const copy = async (quiet) => { if (!words) return; try { await navigator.clipboard.writeText(words); if (!quiet) say("Текст скопирован"); } catch { if (!quiet) say("Браузер не дал скопировать. Выдели текст и скопируй вручную", true); } };
  const fresh = async () => { setThink(true); await act("POST", `/clips/${c.id}/describe`, {}); setThink(false); };
  const save = () => { const l = document.createElement("a"); l.href = media.clip(c) + (media.clip(c).startsWith("blob:") ? "" : "&dl=1"); l.download = fileName(c); l.click(); };
  const open = () => { copy(true); if (DEMO) say("В демо файла нет, на рабочем сайте клип скачается"); else save(); window.open(HAND[a.platform], "_blank", "noopener"); setWent(true); };
  const share = () => { copy(true); navigator.share({ files: [file] }).then(() => setWent(true)).catch((e) => e.name !== "AbortError" && say("Не получилось открыть. Скачай клип кнопкой ниже", true)); };
  const done = async () => { if (await act("POST", `/posts/${p.id}/done`, {}, "Отмечено: вышел")) close(); }, later = async () => { if (await act("DELETE", "/posts/" + p.id, null, "Клип вернулся в очередь")) close(); };
  return <Modal close={close} label={`Выложить в ${name}`}><div className="row" style={{ paddingRight: 44, gap: 12 }}><Logo p={a.platform} size={32} /><h2 className="cut">{name} {a.handle}</h2></div>
    <div className="hand"><div>{DEMO ? <ClipPic clip={c} S={S} live size={150} /> : <video key={c.rendered} src={media.clip(c)} poster={media.thumb(c)} controls playsInline loop />}</div><div className="col" style={{ alignContent: "start" }}><Field label="Текст поста"><textarea id="hand-text" className="in" readOnly placeholder="Текста нет, придумай свой" value={words} onFocus={(e) => e.target.select()} /></Field><div className="row wrap" style={{ gap: 8 }}>{words && <button className="btn mini" onClick={() => copy()}><Copy />Скопировать</button>}<button className="btn mini" disabled={think} onClick={fresh}><WandSparkles />{think ? "Придумываю" : "Другой вариант"}</button></div></div></div>
    {file ? <button className="btn hot" onClick={share}><Share2 />Отправить в {name}</button> : <button className="btn hot" onClick={open}><ExternalLink />Скачать клип и открыть {name}</button>}
    <p className="sm dim">{file ? `Откроется список приложений, выбери ${name}.` : `Перетащи скачанный файл на страницу ${name}.`}{words && " Текст уже скопирован, вставь его в описание."}</p>
    {file && <button className="btn mini" style={{ justifySelf: "start" }} onClick={save}><Download />Скачать клип</button>}
    <div className="row wrap sp"><button className="btn" onClick={later}><Undo2 />Не сейчас</button><button className={"btn " + (went ? "pri" : "")} onClick={done}><Check />Готово, выложил</button></div></Modal>;
}
