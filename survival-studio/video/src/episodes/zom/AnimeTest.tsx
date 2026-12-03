import React from "react";
import { AbsoluteFill, useCurrentFrame } from "remotion";
import { AnimeChar, A_ARTUR, A_ME, A_MISHA, A_ZOMBIE, NameCard } from "../../rig/Anime";
import { Room } from "../../scenes/ZomAnime";
import { useFonts } from "../../useFonts";

/* Пробный кадр аниме-стиля «30 этаж» */
export const AnimeTest: React.FC<{ v?: number }> = ({ v = 0 }) => {
  useFonts();
  const frame = useCurrentFrame();
  return (
    <AbsoluteFill style={{ background: "#05060A" }}>
      <Room id="rt" frame={frame} />
      <svg viewBox="0 0 1080 1920" width={1080} height={1920} style={{ position: "absolute", inset: 0 }}>
        {v === 0 && (<>
          <AnimeChar id="ar" x={800} y={1230} s={1.15} look={A_ARTUR} expr="smile" light={-1} bandage lookX={-0.6} />
          <AnimeChar id="mi" x={540} y={1440} s={1.0} look={A_MISHA} expr="neutral" light={1} lookX={0.4} />
          <AnimeChar id="me" x={280} y={1300} s={1.15} look={A_ME} expr="fear" light={1} sweat lookX={0.5} />
        </>)}
        {v === 1 && (<>
          <AnimeChar id="zz" x={540} y={900} s={2.4} look={A_ZOMBIE} expr="zombie" light={1} talk={0.6} />
        </>)}
        {v === 2 && (<>
          <AnimeChar id="me2" x={540} y={950} s={2.3} look={A_ME} expr="determined" light={1} talk={0.5} />
          <NameCard k={1} name="Я" sub="17 лет · старший" color="#2E6FD8" />
        </>)}
      </svg>
    </AbsoluteFill>
  );
};
