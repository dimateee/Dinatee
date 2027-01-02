"""Звук «Часовой Петра Первого»: голос + всё остальное синтезировано здесь (вьюга, снег, замок, барабан, клавесин). Чужих записей нет.
python3 tools/mix_petr.py → video/public/petr/mix.wav (−14 LUFS, TP ≤ −1). Времена берутся из words.json."""
import subprocess, os, json, numpy as np
from scipy.signal import butter, sosfiltfilt, sosfilt, fftconvolve
H = os.path.normpath(os.path.dirname(os.path.abspath(__file__)) + '/..') + '/'; SR = 48000; EP = H + 'episodes/petr-1/'
J = json.load(open(EP + 'words.json')); T = J['duration']; P = J['phrases']; NS = int(T * SR); g = np.random.default_rng(5); db = lambda v: 10 ** (v / 20); tt = np.arange(NS) / SR
W = lambda ph, k=0: [w for w in json.load(open(EP + 'words_base.json'))['words'] if w['phrase'] == ph][k]['start']
# события sfx.py записаны в секундах анимации; warp.json переводит их в секунды нынешнего диктора
AW = np.array(json.load(open(EP + 'warp.json'))); PM = lambda t: np.interp(t, AW[:, 0], AW[:, 1]) + np.maximum(0, np.asarray(t) - AW[-1, 0])
SEC = np.array([0, 14.1, 20, 20.95, 21.7, 22.58, 23.64, 27.02, 28.3, 33.7, 36.3, 42, 48.2, 48.42, 48.85, 49.3, 50.92, AW[-1, 0]]); MM = lambda t: np.interp(t, SEC, PM(SEC))   # музыка: темп ровный внутри раздела
def bp(x, lo=None, hi=None, o=2):
    if lo: x = sosfiltfilt(butter(o, lo, 'high', fs=SR, output='sos'), x, axis=0)
    if hi: x = sosfiltfilt(butter(o, hi, 'low', fs=SR, output='sos'), x, axis=0)
    return x
def read(p): return np.frombuffer(subprocess.run(['ffmpeg', '-v', 'error', '-i', p, '-ac', '1', '-ar', str(SR), '-f', 'f32le', '-'], capture_output=True, check=True).stdout, 'f4').astype(float)
def ir(d, rt, lo, hi, seed): r = np.random.default_rng(seed); n = int(d * SR); x = bp(r.normal(size=(n, 2)), lo, hi) * np.exp(-np.arange(n) / (rt * SR))[:, None]; x[:int(.014 * SR)] = 0; return x / np.sqrt((x ** 2).sum(0))
YARD = ir(.9, .14, 250, 5500, 2)
def rev(x, I, k): x = x if x.ndim == 2 else np.stack([x, x], 1); return x + k * np.stack([fftconvolve(x[:, c], I[:, c])[:len(x)] for c in (0, 1)], 1)
FX = np.zeros((NS + 4 * SR, 2)); MU = np.zeros_like(FX)
def put(t, x, lv, pan=0., bus=None, room=.18):
    t = float(PM(t) if bus is None else MM(t))
    x = np.asarray(x, float); x = x / (np.abs(x).max() + 1e-9) * db(lv); n = min(len(x), int(.02 * SR)); x = x.copy(); x[:int(.002 * SR)] *= np.linspace(0, 1, int(.002 * SR)); x[-n:] *= np.linspace(1, 0, n)
    y = np.stack([x * (1 - max(0, pan)), x * (1 + min(0, pan))], 1); y = rev(np.pad(y, ((0, int(.5 * SR)), (0, 0))), YARD, room) if room else y
    i = max(0, int(t * SR)); b = FX if bus is None else bus; m = min(len(y), len(b) - i); b[i:i + m] += y[:m]
ax = lambda d: np.arange(int(d * SR)) / SR
nz = lambda d, lo=None, hi=None: bp(g.normal(size=int(d * SR)), lo, hi)
def crunch(d=.34, lo=500, hi=7000):  # снег под сапогом: рой зёрен + низкий удар
    t = ax(d); x = np.zeros(len(t))
    for i in np.sort(g.integers(0, int(len(t) * .75), 90)): n = int(g.uniform(.002, .009) * SR); x[i:i + n] += g.normal(size=n)[:len(x) - i] * np.exp(-np.arange(n) / (n * .3)) * g.uniform(.2, 1) * np.sin(np.pi * min(1, i / (len(t) * .75)) ** .6)
    return bp(x, lo, hi) + .9 * np.sin(2 * np.pi * (58 + 40 * np.exp(-t / .02)) * t) * np.exp(-t / .06) * .35
def crack(): t = ax(.16); x = nz(.16, 1800, 11000) * np.exp(-t / .006); i = int(.018 * SR); x[i:] += .6 * nz(.16, 1200, 9000)[:-i] * np.exp(-t[:-i] / .012); return x
def metal(fs, d=.8, r=.18): t = ax(d); return sum(a * np.sin(2 * np.pi * f * t + i) * np.exp(-t / (r * q)) for i, (f, a, q) in enumerate(fs)) + .5 * nz(d, 2500, 11000) * np.exp(-t / .006)
def thud(f=70, d=.45, n=.5): t = ax(d); return np.sin(2 * np.pi * np.cumsum(f * (1 + 1.1 * np.exp(-t / .018))) / SR) * np.exp(-t / (d * .25)) + n * nz(d, 80, 1600) * np.exp(-t / .03)
def boom(d=2.2, f0=90, f1=36): t = ax(d); f = f1 + (f0 - f1) * np.exp(-t / .08); return np.tanh(1.8 * np.sin(2 * np.pi * np.cumsum(f) / SR) * np.exp(-t / (d * .3))) + .3 * nz(d, 60, 1500) * np.exp(-t / .06)
def whoosh(d=.45, a=400, b=5000): t = np.linspace(0, 1, int(d * SR)); return nz(d, a, b) * np.sin(np.pi * t ** 1.6) ** 2
def cloth(d): t = np.linspace(0, 1, int(d * SR)); return nz(d, 700, 6000) * np.interp(t, np.linspace(0, 1, 9), np.r_[0, g.uniform(.3, 1, 7), 0])
def breath(d, out=True): t = np.linspace(0, 1, int(d * SR)); return nz(d, 300 if out else 600, 3000 if out else 6000) * np.sin(np.pi * t ** .5) ** 2
def chatter(d): x = np.zeros(int(d * SR)); [x.__setitem__(slice(i, i + 500), x[i:i + 500] + bp(g.normal(size=500), 1400, 6500) * np.exp(-np.arange(500) / 60) * g.uniform(.5, 1)) for i in range(0, len(x) - 600, int(SR / 15))]; return x
exec(open(H + 'episodes/petr-1/sfx.py').read())
# ---------- вьюга ----------
gust = np.interp(tt, np.arange(0, T + 2, 1.3), g.uniform(.35, 1, len(np.arange(0, T + 2, 1.3)))); a = bp(g.normal(size=NS), 180, 900); b = bp(g.normal(size=NS), 500, 2400) * np.interp(tt, np.arange(0, T + 2, .9), g.uniform(.1, 1, len(np.arange(0, T + 2, .9)))) ** 2
whist = np.sin(2 * np.pi * np.cumsum(620 + 130 * (gust - .6) + 30 * np.sin(2 * np.pi * .31 * tt)) / SR) * gust ** 4 * .25
BED = np.stack([a * gust + b + whist, np.roll(a, 900) * gust + np.roll(b, 1400) + whist * .8], 1) * CALM[:, None]
# ---------- музыка: клавесин, барабан, низкие струнные ----------
def harps(f, d=1.1): t = ax(d); return sum(np.sin(2 * np.pi * f * k * (1 + .0006 * k * k) * t) * np.exp(-t / (.62 / k ** .8)) / k ** .75 for k in range(1, 11)) * np.minimum(1, t / .0015) + .05 * nz(d, 3000, 9000) * np.exp(-t / .004)
def snare(s=1.): t = ax(.2); return (.55 * np.sin(2 * np.pi * 188 * t) * np.exp(-t / .03) + nz(.2, 1400, 8500) * np.exp(-t / .045)) * s
def tom(): return thud(82, .5, .25)
NOTE = lambda n: 440 * 2 ** ((('C C# D D# E F F# G G# A A# B'.split().index(n[:-1]) - 9) + 12 * (int(n[-1]) - 4)) / 12)
MUSIC()
def lufs(x): return float(subprocess.run(['ffmpeg', '-hide_banner', '-f', 'f32le', '-ar', str(SR), '-ac', '2', '-i', '-', '-af', 'ebur128', '-f', 'null', '-'], input=x.astype('f4').tobytes(), capture_output=True).stderr.decode().rsplit('I:', 1)[1].split('LUFS')[0])
fit = lambda x: np.pad(x, (0, max(0, NS - len(x))))[:NS]; V = np.zeros((NS, 2))
for q, lv, rm, pan in (('n', -16, .0, 0), ('c', -16.2, .16, -.12), ('p', -15.6, .18, .12)):
    x = bp(fit(read(EP + f'voice/{q}.wav')), 70); x = x + .18 * bp(x, 2500, 6500); y = np.stack([x * (1 - max(0, pan)), x * (1 + min(0, pan))], 1); y = rev(y, YARD, rm) if rm else y; V += y * db(lv - lufs(y))
v1 = V.mean(1); e = np.sqrt(np.maximum(1e-10, sosfilt(butter(1, 6, 'low', fs=SR, output='sos'), v1 ** 2))); act = np.clip((20 * np.log10(e / np.percentile(e, 95)) + 26) / 18, 0, 1); act = np.clip(sosfiltfilt(butter(1, 3.5, 'low', fs=SR, output='sos'), act), 0, 1)[:, None]
M, F_ = MU[:NS], FX[:NS]; M = M * db(-27 - lufs(M)); M = M - bp(M, 300, 3200) * .28 * act; BED = BED * db(-36 - lufs(BED)); mix = V + M * db(-5 * act) + F_ * db(-2.5 * act) + BED * db(-3 * act)
OUT = H + 'video/public/petr/mix.wav'; os.makedirs(os.path.dirname(OUT), exist_ok=True); raw = mix.astype('f4').tobytes(); gn = -14 - lufs(mix)
for _ in range(3):
    subprocess.run(['ffmpeg', '-v', 'error', '-y', '-f', 'f32le', '-ar', str(SR), '-ac', '2', '-i', '-', '-af', f'volume={gn:.2f}dB,aresample=192000,alimiter=limit=0.84:attack=3:release=60:level=0,aresample=48000', '-c:a', 'pcm_s16le', OUT], input=raw, check=True)
    p = subprocess.run(['ffmpeg', '-hide_banner', '-i', OUT, '-af', 'ebur128=peak=true', '-f', 'null', '-'], capture_output=True).stderr.decode(); I = float(p.rsplit('I:', 1)[1].split('LUFS')[0]); gn += -14 - I
print('итог', I, 'LUFS, TP', p.rsplit('Peak:', 1)[1].split('\n')[0].strip(), '| голос', round(lufs(V), 1), 'музыка под голосом', round(lufs(M * db(-5 * act)) - lufs(V), 1), 'эффекты', round(lufs(F_), 1))
