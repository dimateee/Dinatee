"""Своя новогодняя мелодия (шкатулка + бубенцы + пэд + бас), 96 BPM, 32 такта + финальный аккорд ≈ 84 с.
python3 tools/xmas_music.py video/public/audio/kira_music.wav
Структура (такт = 2,5 с): 0–3 интро (шкатулка), 4–11 A (+бас, пэд), 12–19 B (+бубенцы, хлопки), 20–27 C (нежно),
28–31 финал, затем аккорд C до 84 с. Громкость −14 LUFS."""
import subprocess, sys
import numpy as np

SR = 48000; BPM = 96; BEAT = 60 / BPM; BAR = 4 * BEAT; TOTAL = 84.0
L = int(TOTAL * SR); out = np.zeros(L); rng = np.random.default_rng(12)
NOTE = {n: i for i, n in enumerate(["C", "C#", "D", "D#", "E", "F", "F#", "G", "G#", "A", "A#", "B"])}
def hz(n):  # "E5"
    return 440 * 2 ** ((NOTE[n[:-1]] + 12 * (int(n[-1]) + 1) - 69) / 12)

def add(t0, sig, amp=1.0):
    i0 = int(t0 * SR); n = min(len(sig), L - i0)
    if n > 0: out[i0:i0 + n] += sig[:n] * amp

def musicbox(f, dur=1.6):
    tt = np.arange(int(dur * SR)) / SR
    s = np.sin(2 * np.pi * f * tt) + 0.25 * np.sin(2 * np.pi * 3 * f * tt) * np.exp(-tt * 6) + 0.12 * np.sin(2 * np.pi * 4.2 * f * tt) * np.exp(-tt * 9)
    return s * np.exp(-tt * 3.2) * np.minimum(1, tt / 0.003)

def pad(freqs, dur):
    tt = np.arange(int(dur * SR)) / SR; s = np.zeros(len(tt))
    for f in freqs:
        for det in (-0.004, 0.004):
            ph = 2 * np.pi * f * (1 + det) * tt
            s += np.sin(ph) + 0.3 * np.sin(2 * ph) + 0.12 * np.sin(3 * ph)
    env = np.minimum(1, tt / 0.6) * np.minimum(1, (dur - tt) / 0.6)
    return s * env / len(freqs)

def bass(f, dur):
    tt = np.arange(int(dur * SR)) / SR
    return (np.sin(2 * np.pi * f * tt) + 0.2 * np.sin(4 * np.pi * f * tt)) * np.exp(-tt * 1.2) * np.minimum(1, tt / 0.01)

def jingle():
    n = int(0.22 * SR); tt = np.arange(n) / SR
    s = sum(np.sin(2 * np.pi * f * tt + rng.uniform(0, 6)) for f in (5200, 6300, 7400, 8900))
    return (s * 0.25 + rng.standard_normal(n) * 0.35) * np.exp(-tt * 28)

def clap():
    n = int(0.15 * SR); tt = np.arange(n) / SR; w = rng.standard_normal(n)
    w = w - np.convolve(w, np.ones(12) / 12, mode="same")
    return w * np.exp(-tt * 35)

def sparkle(up=True):
    seq = ["C6", "E6", "G6", "C7", "E7", "G7"]
    if not up: seq = seq[::-1]
    sig = np.zeros(int(1.4 * SR))
    for k, n in enumerate(seq):
        s = musicbox(hz(n), 1.0) * 0.5; i0 = int(k * 0.06 * SR); sig[i0:i0 + len(s)] += s[:len(sig) - i0]
    return sig

CH = [("C", ["C4", "E4", "G4"], "C2"), ("Am", ["A3", "C4", "E4"], "A1"), ("F", ["F3", "A3", "C4"], "F1"), ("G", ["G3", "B3", "D4"], "G1")]
P1 = [["E5", None, "G5", None, "C6", None, "B5", "G5"], ["A5", None, "C6", None, "E5", None, None, None],
      ["F5", "A5", "C6", None, "A5", None, "F5", None], ["G5", None, "B5", None, "D6", None, None, None]]
P2 = [["E5", "G5", "E5", "C5", None, "G4", "C5", "E5"], ["A5", None, "G5", "E5", None, "C5", None, None],
      ["A5", None, "C6", "A5", None, "F5", "G5", "A5"], ["B5", None, "A5", None, "G5", None, None, None]]
P_END = ["B5", None, "D6", None, "B5", "G5", None, None]

for bar in range(32):
    t0 = bar * BAR; ci = bar % 4; name, chord, root = CH[ci]
    sec = "intro" if bar < 4 else "A" if bar < 12 else "B" if bar < 20 else "C" if bar < 28 else "F"
    phrase = P1 if (bar // 4) % 2 == 0 else P2
    mel = phrase[ci] if not (bar == 31) else P_END
    for k, n in enumerate(mel):
        if n is None: continue
        if sec == "C" and k % 2: continue  # нежная часть — реже
        add(t0 + k * BEAT / 2, musicbox(hz(n)), 0.32)
        if sec in ("B", "F"):  # терция ниже — гармония
            i = NOTE[n[:-1]]; o = int(n[-1]); h = [x for x in NOTE if NOTE[x] == (i - 4) % 12][0]
            add(t0 + k * BEAT / 2, musicbox(hz(h + str(o if i - 4 >= 0 else o - 1))), 0.14)
    if sec != "intro":
        add(t0, pad([hz(x) for x in chord], BAR + 0.3), 0.07 if sec != "C" else 0.09)
        add(t0, bass(hz(root), BAR), 0.22 if sec != "C" else 0.15)
        if sec != "C": add(t0 + 2 * BEAT, bass(hz(root), BAR / 2), 0.14)
    if sec in ("B", "F"):
        for k in range(8): add(t0 + k * BEAT / 2, jingle(), 0.10 if k % 2 else 0.16)
        for k in (1, 3): add(t0 + k * BEAT, clap(), 0.18)
    if sec == "A" and bar % 2 == 1:
        for k in (1, 3): add(t0 + k * BEAT, jingle(), 0.08)
for b in (4, 12, 20, 28): add(b * BAR - 0.5, sparkle(), 0.5)
# финал: аккорд C до конца + искры
tf = 32 * BAR
for n in ("C4", "E4", "G4", "C5", "E5", "G5", "C6"): add(tf, musicbox(hz(n), TOTAL - tf), 0.16)
add(tf, pad([hz(x) for x in ("C3", "E3", "G3", "C4")], TOTAL - tf), 0.08)
add(tf, sparkle(), 0.6); add(tf + 1.2, sparkle(False), 0.4)
for k in range(10): add(tf + k * BEAT / 2, jingle(), 0.1 * (1 - k / 10))
# лёгкая «комната»: простая реверберация
rev = np.zeros(L)
for d, g in ((0.031, 0.35), (0.047, 0.3), (0.071, 0.25), (0.113, 0.2), (0.173, 0.15), (0.29, 0.1)):
    i = int(d * SR); rev[i:] += out[:-i] * g
mix = out + rev * 0.6
fade = np.ones(L); fo = int(2.5 * SR); fade[-fo:] = np.linspace(1, 0, fo) ** 1.5; mix *= fade
mix = mix / (np.max(np.abs(mix)) + 1e-9) * 0.9
tmp = sys.argv[1] + ".raw"; mix.astype(np.float32).tofile(tmp)
subprocess.run(["ffmpeg", "-v", "error", "-y", "-f", "f32le", "-ar", str(SR), "-ac", "1", "-i", tmp, "-af", "loudnorm=I=-14:TP=-1.5:LRA=11", "-ar", str(SR), "-ac", "2", sys.argv[1]], check=True)
subprocess.run(["rm", "-f", tmp])
print(sys.argv[1], "ok")
