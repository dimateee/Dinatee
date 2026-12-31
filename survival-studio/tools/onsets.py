"""Начала фраз — по настоящему звуку, а не по Whisper (он ошибается до 0,4 с, LESSONS Б40).

python3 tools/onsets.py voice.wav words.json   — правит words.json на месте, печатает сдвиги > 0,1 с."""
import json, subprocess, sys
import numpy as np
wav, wj = sys.argv[1:3]
SR, H = 16000, 80
x = np.frombuffer(subprocess.run(["ffmpeg", "-v", "error", "-i", wav, "-ac", "1", "-ar", str(SR), "-f", "f32le", "-"], capture_output=True, check=True).stdout, "f4").astype(float)
q = 20 * np.log10(np.sqrt(np.convolve(x ** 2, np.ones(H * 2) / (H * 2), "same")[::H]) + 1e-7)
q = q < np.percentile(q, 95) - 24
D = json.load(open(wj)); W = D["words"]
for i, w in enumerate(W):
    if i and W[i - 1]["word"][-1] not in ".!?:;,—…»": continue
    j = int((w["start"] * .4 + w["end"] * .6) * SR / H); run = 0
    lim = int(((W[i - 1]["start"] + W[i - 1]["end"]) / 2 if i else 0) * SR / H)
    while j > lim:
        run = run + 1 if q[min(j, len(q) - 1)] else 0
        if run >= 9:
            s = round((j + run) * H / SR, 3)
            if abs(s - w["start"]) > .1: print(f"{w['word']:14s} {w['start']:.2f} -> {s:.2f}")
            if i and W[i - 1]["end"] > s: W[i - 1]["end"] = round(s - .02, 3)
            w["start"] = s; w["end"] = max(w["end"], round(s + .08, 3)); break
        j -= 1
bad = [(a["word"], b["word"]) for a, b in zip(W, W[1:]) if b["start"] <= a["start"]]
json.dump(D, open(wj, "w"), ensure_ascii=False, indent=1); print("немонотонно:", bad)
