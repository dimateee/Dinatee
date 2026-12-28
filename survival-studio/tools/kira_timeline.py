# Использование: python3 kira_timeline.py beats.npy out.json video/public <preset>
# Раскладка фото Киры по битам песни (librosa beats .npy → kira_timeline.json). p16 (рюмка) убрана по просьбе владельца.
import json, sys, numpy as np
from PIL import Image
bt = np.load(sys.argv[1]); out = sys.argv[2]; pub = sys.argv[3]
def snap(t): return float(bt[np.argmin(np.abs(bt - t))])
def P(n, w=1, note=None): return {"src": f"kira/p{n}.jpg", "w": w, "note": note}
def V(n, w=1): return {"src": f"kira/v{n}.mp4", "w": w, "video": True}
PRESETS = {
 # «МАЯК X — Украсть тебя», 123 BPM, 181.25 с
 "ukrast": (181.25, "audio/kira_song.mp3", [
  ("intro", "title", "", 0.0, 16.0, [{"src": "", "w": 4.0}, dict(P(45, 6.0, "28.10.2025")), dict(V(2), w=3.9), dict(P(69), w=2.1)]),
  ("A", "single", "как всё начиналось ♡", 16.0, 48.3, [P(2), P(12), P(13), P(14), P(9), V(1, 2), P(3), P(4), P(18), P(27), P(29), P(54), P(61), P(62), P(63)]),
  ("C", "full", "и самые нежные", 48.3, 68.3, [P(21), P(23), P(35), P(33), P(41)]),
  ("B", "pile", "мы — самые смешные", 68.3, 98.0, [P(65), V(3, 2), P(57), P(58), P(66), P(90), P(94), P(47), P(46), P(52), P(32), P(26), P(74), P(81)]),
  ("S", "full", "помнишь лето? ☀", 98.0, 112.0, [P(71), P(72), P(93), P(68)]),
  ("A2", "single", "с тобой всё — по-особенному", 112.0, 134.3, [P(56), P(51), P(42), P(87), P(83), P(95), P(89), P(82), P(43), P(98)]),
  ("F", "pile", "впереди — ещё больше", 134.3, 166.0, [P(40), P(39), P(35), P(33), P(41), P(23), P(21), P(2), P(9), P(18), P(65), P(57), P(66), P(69), P(12), P(14)]),
 ]),
 # Минутная версия для сторис: кусок «Сансары» с 252.2 с (конец бриджа → дроп на 7.2 с → финал), (total, audio, secs, audioStart, fade)
 "story": (60.0, "audio/kira_sansara.mp3", [
  ("intro", "title", "", 0.0, 7.2, [{"src": "", "w": 2.6}, dict(P(45, 4.6, "28.10.2025"))]),
  ("A", "single", "как всё начиналось ♡", 7.2, 19.3, [P(2), P(12), P(13), P(14), P(18)]),
  ("C", "full", "и самые нежные", 19.3, 29.0, [P(35), P(33), P(41), P(56)]),
  ("B", "pile", "мы — самые смешные", 29.0, 38.7, [P(65), P(57), P(58), P(66), P(47), P(61)]),
  ("S", "full", "помнишь лето? ☀", 38.7, 43.5, [P(71), P(69)]),
  ("F", "pile", "впереди — ещё больше", 43.5, 49.5, [P(40), P(21), P(23), P(9), P(96)]),
 ], 252.2, 3.0),
 # «Баста — Сансара», ~99 BPM, 6:03; монтаж до конца громкой части (310.7 с), дальше открытка и затухание
 "sansara": (336.0, "audio/kira_sansara.mp3", [
  ("intro", "title", "", 0.0, 26.3, [{"src": "", "w": 6.0}, dict(P(45, 9.0, "28.10.2025")), dict(V(2), w=6.5), dict(P(69), w=4.5)]),
  ("A", "single", "как всё начиналось ♡", 26.3, 77.2, [P(2), P(12), P(13), P(14), P(9), V(1, 2), P(3), P(4), P(18), P(27)]),
  ("B", "pile", "мы — самые смешные", 77.2, 134.5, [P(29), P(54), P(61), P(62), P(63), P(65), V(3, 2), P(57), P(58), P(66), P(90), P(94), P(47), P(46), P(52), P(32), P(26), P(74), P(81)]),
  ("C", "full", "и самые нежные", 134.5, 179.4, [P(21), P(23), P(35), P(33), P(41), P(40), P(51), P(56)]),
  ("S", "full", "помнишь лето? ☀", 179.4, 200.5, [P(71), P(72), P(93), P(68)]),
  ("A2", "single", "с тобой всё — по-особенному", 200.5, 230.6, [P(42), P(87), P(83), P(95), P(89), P(82), P(43)]),
  ("BR", "full", "просто мы", 230.6, 259.4, [P(98), P(96), P(39), P(47)]),
  ("F", "pile", "впереди — ещё больше", 259.4, 310.7, [P(40), P(35), P(33), P(41), P(23), P(21), P(2), P(9), P(18), P(65), P(57), P(66), P(69), P(12), P(14), P(56), P(61), P(47), P(58), P(96)]),
 ]),
}
PR = PRESETS[sys.argv[4] if len(sys.argv) > 4 else "ukrast"]
TOTAL, AUDIO, SECS = PR[:3]
ASTART, FADE = (PR[3], PR[4]) if len(PR) > 3 else (0.0, 8.0)
bt = bt - ASTART; bt = bt[(bt >= 0) & (bt <= TOTAL)]
items = []
for key, kind, label, a, b, its in SECS:
    a = 0.0 if a == 0 else snap(a); b = snap(b); W = sum(i["w"] for i in its); t = a
    for k, it in enumerate(its):
        t1 = b if k == len(its) - 1 else snap(t + (b - a) * it["w"] / W)
        src = it["src"]; land = False
        if src.endswith(".jpg"):
            w, h = Image.open(f"{pub}/{src}").size; land = w > h
        elif src.endswith("v3.mp4"): land = True
        items.append({"sec": key, "kind": kind, "label": label, "src": src, "video": bool(it.get("video")), "land": land, "note": it.get("note"), "t0": round(t, 3), "t1": round(t1, 3), "idx": k})
        t = t1
json.dump({"items": items, "end": items[-1]["t1"], "total": TOTAL, "audio": AUDIO, "audioStart": ASTART, "fade": FADE, "beats": [round(float(x), 3) for x in bt]}, open(out, "w"), ensure_ascii=False)
print(len(items), items[-1]["t1"])
