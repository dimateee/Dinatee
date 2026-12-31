import React from "react";
import { AbsoluteFill, Img, staticFile } from "remotion";
import { useFonts } from "../../useFonts";

/** Обложка: кадр в высоком качестве (cover.py) + крупный запрет. wide — превью 16:9. */
export const HantaCover: React.FC<{ wide?: boolean }> = ({ wide = false }) => {
  useFonts();
  const TS = "0 6px 34px rgba(0,0,0,.8), 0 0 6px rgba(0,0,0,.6)";
  const t: React.CSSProperties = { fontFamily: "Oswald", fontWeight: 700, lineHeight: 0.98, textShadow: TS, whiteSpace: "nowrap" };
  return (
    <AbsoluteFill style={{ background: "#120b05" }}>
      <Img src={staticFile(wide ? "hanta/cover_wide.png" : "hanta/cover.png")} style={{ width: "100%", height: "100%", objectFit: "cover", ...(wide ? { transform: "scale(1.45)", transformOrigin: "299px 369px" } : {}) }} />
      <AbsoluteFill style={{ background: wide ? "linear-gradient(90deg, rgba(0,0,0,.72) 0%, rgba(0,0,0,.35) 45%, rgba(0,0,0,0) 65%)" : "linear-gradient(180deg, rgba(0,0,0,.55) 0%, rgba(0,0,0,.2) 38%, rgba(0,0,0,0) 52%, rgba(0,0,0,.5) 88%)" }} />
      {wide ? (
        <div style={{ position: "absolute", left: 56, top: 96 }}>
          <div style={{ ...t, fontSize: 130, color: "#fff" }}>НЕ БЕРИ</div>
          <div style={{ ...t, fontSize: 236, color: "#FF4B33", letterSpacing: 3 }}>ВЕНИК</div>
          <div style={{ ...t, marginTop: 30, fontSize: 58, color: "#FFC36B", letterSpacing: 2 }}>УБИЙЦА БЕЗ ИМЕНИ</div>
        </div>
      ) : (<>
        <div style={{ position: "absolute", left: 0, right: 0, top: 292, textAlign: "center" }}>
          <div style={{ ...t, fontSize: 190, color: "#fff" }}>НЕ БЕРИ</div>
          <div style={{ ...t, fontSize: 330, color: "#FF4B33", letterSpacing: 4 }}>ВЕНИК</div>
        </div>
        <div style={{ position: "absolute", left: 0, right: 0, top: 1486, textAlign: "center" }}>
          <div style={{ ...t, display: "inline-block", fontSize: 84, color: "#fff", background: "rgba(214,50,34,.94)", padding: "14px 34px 20px", borderRadius: 18, textShadow: "none", letterSpacing: 2 }}>УБИЙЦА БЕЗ ИМЕНИ</div>
        </div>
      </>)}
    </AbsoluteFill>
  );
};
