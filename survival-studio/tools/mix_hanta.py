"""Сведение «Хантавируса»: голос + партитура + эффекты по кадрам анимации (шаги — из contacts.json).
python3 tools/mix_hanta.py <каталог звуков CC0> <music.wav> <contacts.json> <голос.wav> <выход.wav>
Записи: FSD50K/Freesound, только CC0 (номера ниже). Синтез: метла, лапки, удары, вихри."""
import sys, json, subprocess, numpy as np
from scipy.signal import butter, sosfiltfilt, sosfilt, fftconvolve
W, MUS, CON, VO, OUT = sys.argv[1:6]; SR = 48000; END = 92.66; NS = int(END*SR); g = np.random.default_rng(7)
db = lambda x: 10**(x/20)
def bp(x, lo=None, hi=None, o=2):
    if lo: x = sosfiltfilt(butter(o, lo, 'high', fs=SR, output='sos'), x, axis=0)
    if hi: x = sosfiltfilt(butter(o, hi, 'low', fs=SR, output='sos'), x, axis=0)
    return x
def read(p, ch=1, ss=0, d=None, rate=1.0):
    a = ['ffmpeg', '-v', 'error', '-ss', str(ss)]+(['-t', str(d)] if d else [])+['-i', p, '-ac', str(ch)]+(['-af', f'asetrate={int(48000*rate)},aresample=48000'] if rate != 1 and False else [])+['-ar', '48000', '-f', 'f32le', '-']
    x = np.frombuffer(subprocess.run(a, capture_output=True).stdout, 'f4').astype(float).reshape(-1, ch)
    if rate != 1: n = int(len(x)/rate); x = np.stack([np.interp(np.arange(n)*rate, np.arange(len(x)), x[:, c]) for c in range(ch)], 1)
    return x[:, 0] if ch == 1 else x
FX = np.zeros((NS+SR*4, 2)); BED = np.zeros((NS+SR*4, 2)); WET = np.zeros((NS+SR*4, 2)); LOG = []
def put(t, x, lv=-18, pan=0, wet=0, fi=.004, fo=.03, bus=None, nm=''):
    """lv — пик в dBFS; wet — доля в реверберации."""
    x = np.asarray(x, float).copy(); 
    if not len(x) or abs(x).max() < 1e-6: print('ПУСТО', t, nm); return
    if nm in ('boom', 'удар', 'x10', 'есть', 'вниз'): lv -= 3
    x *= db(lv)/abs(x).max(); a, b = int(fi*SR), int(fo*SR); a = min(a, len(x)//2); b = min(b, len(x)//2)
    if a: x[:a] *= np.linspace(0, 1, a)
    if b: x[-b:] *= np.linspace(1, 0, b)
    i = int(t*SR); s0 = max(0, -i); i = max(0, i); x = x[s0:s0+len(FX)-i]; L, R = np.cos((pan+1)*np.pi/4)*1.414, np.sin((pan+1)*np.pi/4)*1.414
    y = np.stack([x*L, x*R], 1); (FX if bus is None else bus)[i:i+len(x)] += y
    if wet: WET[i:i+len(x)] += y*wet
    LOG.append((t, nm, lv))
def s(i, t, lv=-18, ss=0, d=None, rate=1.0, lo=None, hi=None, pan=0, wet=0, fi=.004, fo=.04, bus=None):
    x = read(f'{W}/{i}.wav', 1, ss, d, rate); x = bp(x, lo, hi) if lo or hi else x; put(t, x, lv, pan, wet, fi, fo, bus, str(i))
def bed(i, a, b, lv, ss=0, rate=1.0, lo=None, hi=None, fi=.4, fo=.5):
    x = read(f'{W}/{i}.wav', 1, ss, None, rate); x = bp(x, lo, hi) if lo or hi else x; n = int((b-a)*SR)
    if len(x) < n:   # петля с кроссфейдом
        k = min(int(.4*SR), len(x)//3); out = x.copy()
        while len(out) < n: w = np.linspace(0, 1, k); out = np.concatenate([out[:-k], out[-k:]*(1-w)+x[:k]*w, x[k:]])
        x = out
    x = x[:n]; r = np.sqrt((x**2).mean())+1e-9; x = np.clip(x*db(lv)/r, -db(lv+16), db(lv+16)); a_, b_ = int(fi*SR), int(fo*SR); x[:a_] *= np.linspace(0, 1, a_); x[-b_:] *= np.linspace(1, 0, b_)
    d = int(.011*SR); y = np.stack([x, np.roll(x, d)], 1); i0 = int(a*SR); BED[i0:i0+n] += y[:len(BED)-i0]
# ---------- синтез
def env(n, a, r): e = np.ones(n); k = int(a*SR); e[:k] = np.linspace(0, 1, k)**1.5; m = n-k; e[k:] = np.exp(-np.arange(m)/(r*SR)); return e
def broom(d=.5, hit=.35):
    n = int(d*SR); x = bp(g.normal(size=n), 900, 9500); t = np.arange(n)/SR; gr = 1+.9*np.interp(t, np.arange(0, d+.01, .006), g.random(len(np.arange(0, d+.01, .006)))**3)
    e = np.exp(-((t-hit*.9)/(.16*d/.5))**2)+.8*np.exp(-np.maximum(0, t-hit)/.06)*(t > hit); return x*gr*e
def patter(d, rate=22, sp=.4):
    """Коготки по доскам: пачки коротких щелчков."""
    n = int(d*SR); x = np.zeros(n+4000); t = 0
    while t < d:
        k = int(t*SR); m = int(.012*SR); f = g.uniform(1700, 3800); c = np.exp(-np.arange(m)/(.0016*SR))*np.sin(2*np.pi*f*np.arange(m)/SR)+.6*g.normal(size=m)*np.exp(-np.arange(m)/(.0008*SR)); lo = np.exp(-np.arange(m)/(.003*SR))*np.sin(2*np.pi*420*np.arange(m)/SR)
        x[k:k+m] += (c+.7*lo)*g.uniform(.35, 1); t += (1/rate)*g.uniform(1-sp, 1+sp)
    return bp(x[:n], 300, 9000)
def boom(d=1.8, f0=78, f1=33, cl=.35):
    n = int(d*SR); t = np.arange(n)/SR; f = f1+(f0-f1)*np.exp(-t/.07); x = np.sin(2*np.pi*np.cumsum(f)/SR)*np.exp(-t/(d*.3)); x = np.tanh(x*1.8); c = bp(g.normal(size=n), 60, 1800)*np.exp(-t/.05)*cl; return (x+c)*1.0
def whoosh(d=.5, up=True, lo=300, hi=6000, pk=.55):
    n = int(d*SR); t = np.linspace(0, 1, n); x = g.normal(size=n); out = np.zeros(n)
    for c in np.geomspace(lo, hi, 7): out += bp(x, c*.75, min(c*1.33, 20000))*np.exp(-((np.log(c/lo)/np.log(hi/lo)-(t/pk if up else 1-t))/.33)**2)
    return out*np.exp(-((t-pk)/.24)**2)
def riser(d=1.2): n = int(d*SR); t = np.linspace(0, 1, n); x = bp(g.normal(size=n), 1200, 9000)*t**3; f = 180*2**(t*1.6); return x+.25*np.sin(2*np.pi*np.cumsum(f)/SR)*t**2
def beep(d=.09, f=990): n = int(d*SR); return np.sin(2*np.pi*f*np.arange(n)/SR)*np.minimum(1, np.minimum(np.arange(n), n-np.arange(n))/(.004*SR))
def snap(): n = int(.09*SR); t = np.arange(n)/SR; return bp(g.normal(size=n), 700, 12000)*np.exp(-t/.007)+.5*np.sin(2*np.pi*240*t)*np.exp(-t/.02)
def flick(): x = np.zeros(int(.22*SR)); [x.__setitem__(slice(k, k+500), x[k:k+500]+bp(g.normal(size=500), 2000, None)*np.exp(-np.arange(500)/90)*a) for k, a in ((0, 1), (1900, .5), (3900, .8))]; n = len(x); return x+.22*np.sign(np.sin(2*np.pi*100*np.arange(n)/SR))*np.exp(-np.arange(n)/(.05*SR))
F = lambda t0, f: t0+(f-1)/24
C = json.load(open(CON))
# ================= 1. ХУК
put(0, boom(1.6), -9, nm='boom'); bed(434344 if False else 361414, 0, 7.7, -44, hi=900, fi=.02)
put(.02, patter(.5, 16), -24, .2, .3, nm='лапки'); s(273934, .10, -21, d=.55, pan=.15, wet=.3); put(F(0, 22), patter(.55, 30), -15, -.35, .3, nm='мышь бежит'); s(273934, F(0, 21), -17, ss=.64, d=.5, rate=1.1, pan=-.2, wet=.3)
put(F(0, 26)-.35, broom(.62, .35), -11, .1, .3, nm='метла'); put(1.40, whoosh(.5), -14, nm='вихрь')
put(F(1.62, 4)-.30, broom(.6, .33), -13, -.1, .3, nm='метла'); put(F(1.62, 26)-.35, broom(.7, .36), -8, .1, .35, nm='метла'); put(2.68, boom(1.5, 90, 36), -8, nm='boom')
s(361592, 2.66, -13, ss=.18, d=1.5, hi=160)
put(3.12, whoosh(.45), -17, nm='вихрь'); s(394732, 3.75, -20, ss=.25, d=1.6, rate=.80, hi=5200, wet=.15, fo=.4)
put(4.45, whoosh(.7, lo=120, hi=2600), -14, wet=.4, nm='внутрь пыли'); s(411761, 4.75, -30, ss=6, d=1.7, rate=.6, hi=500, wet=.5, fi=.3, fo=.4)
put(6.84, boom(1.7, 70, 30), -9, nm='boom'); put(6.35, riser(.5), -26, nm='рост')
# ================= 2. ПУСТЫНЯ
put(7.45, whoosh(.5), -16, nm='вихрь'); bed(361414, 7.6, 14.75, -36, ss=2, hi=1500); s(256862, 7.7, -30, ss=3, d=3.2, lo=250, fi=.6, fo=1)
for t, w in C['s06']: s(422743, 10.70+t-.02, -12, ss=.585, d=.31, rate=g.uniform(.86, 1.0)); put(10.70+t, boom(.3, 90, 50, .8), -20, nm='стопа')
for t, w in C['s06b']: s(422743, 11.66+t-.02, -18, ss=.585, d=.31, rate=g.uniform(.95, 1.1))
s(430712, 11.75, -27, d=.4); s(430712, 12.42, -27, d=.4, rate=.95)
bed(401547, 12.80, 14.75, -29, hi=1400, fi=.25, fo=.08); s(339136, 12.86, -20, d=1.15, rate=.62, hi=2200, pan=.3, fo=.5)
# ================= 3. УДУШЬЕ
bed(401547, 14.70, 16.82, -33, rate=.85, hi=420, fi=.05, fo=.08)
s(394732, 14.95, -14, ss=.3, d=.75, rate=.92, fo=.15); s(269423, 15.75, -17, ss=1.6, d=1.0, rate=.85, fo=.2); s(430712, 16.35, -18, d=.4, rate=.9)
put(16.62, whoosh(.45), -15, nm='вихрь'); bed(333395, 16.78, 21.7, -40, hi=2600, fi=.08)
for t, w in C['s09']: s(405112, 16.80+t, -22 if 'Female' in w else -20, ss=7.31, d=.22, rate=g.uniform(.95, 1.2), pan=-.4 if 'Male_01' in w else .4 if 'Female' in w else 0, wet=.5)
x = bp(g.normal(size=int(1.45*SR)), 500, 5200)*(1+.8*np.sin(2*np.pi*11*np.arange(int(1.45*SR))/SR)); put(16.80, x, -27, wet=.5, fi=.1, nm='каталка')
for i, t in enumerate((16.95, 17.42, 17.86, 18.12)): put(t, beep(.085), -25, .2, .35, nm='монитор')
put(18.32, beep(1.05, 990), -25, .2, .4, fo=.25, nm='линия'); put(18.32, boom(1.6), -9, nm='boom')
put(19.36, snap(), -20, wet=.3, nm='щелчок'); s(249931, 19.40, -20, ss=.62, d=.35); put(19.42, flick(), -22, nm='лампа'); bed(434344 if False else 361414, 19.4, 21.7, -52, hi=300)
# ================= 4. ВОДА
s(391949 if False else 411761, 21.68, -13, ss=.55, d=2.2, rate=.8, hi=1500, wet=.5, fi=.08, fo=.6); put(21.7, boom(1.6, 60, 30, .1), -12, nm='вниз'); s(411761, 22.5, -20, ss=8.6, d=1.3, rate=.75, hi=1200, wet=.5, fi=.1, fo=.4); put(21.66, bp(g.normal(size=int(2*SR)), 60, 240), -22, fi=.3, fo=.4, nm='толща')
# ================= 5. РАССЛЕДОВАНИЕ
bed(333395, 23.55, 26.8, -42, ss=3, hi=2200, fi=.05); s(332112, 23.66, -17, ss=.66, d=.5, wet=.2); s(332112, 24.05, -20, ss=1.3, d=.5, wet=.2); s(394732, 24.55, -25, ss=.35, d=.6, hi=4000)
put(26.55, whoosh(.45), -18, nm='вихрь')
for t in (F(26.74, 5), F(26.74, 9)): put(t, flick(), -18, -.3, .3, nm='лампа')
for t, p, l in ((F(27.86, 4), .3, -16), (F(27.86, 24), -.3, -15), (F(27.86, 25.5), .4, -18)): put(t, flick(), l, p, .4, nm='лампа')
for k in range(22): put(F(27.86, 27+k*.8), flick(), -25+g.uniform(-3, 2), g.uniform(-.8, .8), .4, nm='лампа')
bed(434344 if False else 361414, 26.7, 33.4, -50, hi=260)
for t, r in ((29.86, 1.0), (30.66, 1.12), (31.60, .9)): s(394795, t, -19, d=1.0, rate=r*.9, wet=.4)
for t in (30.07, 30.88, 31.74): put(t, boom(.9, 80, 40), -11, nm='удар'); s(406278, t, -16, rate=.6, wet=.3)
s(405320 if False else 332112, 32.25, -20, ss=1.7, d=1.1, wet=.2); s(394732, 32.75, -26, ss=.9, d=.9, rate=.8, hi=3000)
# ================= 6. КОСТЁР, ДОЖДЬ, НАШЕСТВИЕ
bed(248103, 33.35, 36.3, -40, fi=.2); s(418274, 33.4, -18, ss=8.8, d=2.9, fi=.1, fo=.2); s(422851, 33.7, -19, d=1.3); s(422851, 34.9, -20, d=1.2, rate=.9); bed(418274, 33.35, 36.2, -36, ss=9, lo=400)
s(240791, 36.14, -10, ss=.77, d=3.4, wet=.2, fo=1.4); bed(405460, 36.10, 37.7, -25, fi=.05, fo=.4); s(394071, 36.58, -11, ss=2.2, d=2.5, fi=.2, fo=1.2)
for k in range(26): s(406278, 37.45+k*.042+g.uniform(0, .02), -24+g.uniform(-4, 3), rate=g.uniform(1.4, 2.6), pan=g.uniform(-.7, .7))
s(143250, 37.75, -19, ss=1.5, d=1.0, pan=-.2); s(273934, 38.45, -24, d=.5, rate=1.15, pan=-.2)
for k in range(5): put(38.66+k*.02, patter(1.45, 46, .7), -21, (-.8, -.4, 0, .4, .8)[k], .1, fi=.1, fo=.2, nm='полчище')
for t, p, r in ((38.8, -.5, 1.0), (39.1, .5, 1.2), (39.45, -.2, .92), (39.7, .6, 1.3)): s(273934, t, -22, d=.55, rate=r, pan=p)
put(38.66, bp(g.normal(size=int(1.4*SR)), 40, 160), -18, fi=.3, fo=.3, nm='гул')
for k, f in enumerate((13, 14, 18, 19, 22, 23, 26, 28, 31)): put(F(39.96, f-6), patter(.28, 34), -20, (-.5, .5)[k % 2], .1, nm='сбегаются')
put(41.3, boom(1.6), -9, nm='x10'); put(40.7, riser(.6), -22, nm='рост')
for t, p in ((42.06, 0), (42.3, -.3), (42.55, .3), (42.85, .1)): put(t, patter(.5, 30), -17, p, .5, nm='под дверь')
s(389695, 42.02, -24, ss=1.34, d=1.1, rate=.8, wet=.4); s(273934, 42.7, -23, d=.5, rate=1.05, wet=.5)
# ================= 7. ЛОВУШКА, АНАЛИЗ, ЕСТЬ!
put(F(43.36, 11), snap(), -13, wet=.3, nm='ловушка'); s(406278, F(43.36, 10), -16, rate=.9, wet=.3); s(431533, F(43.36, 5), -20, d=.4) if False else None
s(394795, 44.72, -21, d=.8, rate=1.3, wet=.3); s(404477, 45.3, -25, ss=.12, d=.6, rate=1.4, wet=.3); put(45.35, riser(.5), -20, nm='рост')
put(45.88, boom(1.0, 95, 45), -9, nm='есть'); s(405112, 45.86, -15, ss=7.31, d=.25, rate=.7, wet=.3)
put(46.1, riser(.52), -15, nm='рост'); s(430977, 46.60, -7, d=3.2, fo=1.2); s(361592, 46.60, -9, ss=.18, d=2.2, hi=200); s(411761, 46.7, -23, ss=8.6, d=1.0, rate=.45, hi=900, wet=.3)
# ================= 8. МЫШЬ, СЛЕД, ВЗМАХ, ВДОХ
s(273934, 47.75, -22, d=.5, rate=1.1, wet=.3); s(332112, 47.95, -32, ss=1.7, d=1.0, lo=2500); put(48.62, patter(.75, 28), -17, .1, .35, fo=.4, nm='убегает')
put(50.15, whoosh(.55, lo=200, hi=3000), -17, nm='вихрь'); s(361414, 50.4, -28, ss=4, d=1.2, lo=400, fi=.3, fo=.3)
put(F(51.46, 9)-.36, broom(.72, .36), -5, 0, .35, nm='МЕТЛА'); put(F(51.46, 9), boom(1.2, 90, 38), -9, nm='удар'); put(F(51.46, 10), bp(g.normal(size=int(.8*SR)), 2500, 11000)*np.exp(-np.arange(int(.8*SR))/(.2*SR)), -20, fi=.02, nm='пыль')
for k in range(9): s(406278, F(51.46, 9)+.05+k*.045, -26, rate=g.uniform(2.2, 3.4), pan=g.uniform(-.8, 0))
s(394732, 52.62, -14, ss=.25, d=1.3, rate=.82, fo=.12); put(53.35, riser(.5), -20, nm='рост')
# ================= 9. ИМЯ, АРХИВ
put(53.80, boom(1.8, 60, 28), -10, nm='boom'); s(411761, 53.9, -27, ss=6, d=2.4, rate=.5, hi=600, wet=.4, fi=.3, fo=.5); put(56.64, boom(1.2, 60, 34, .1), -14, nm='boom')
for i in range(1, 10):
    t = F(57.24, -5+int(i*4.6))
    if t < 59.5: put(t, flick(), -14-i*.9, .3*(-1)**i, .6, nm='лампа'); s(406278, t, -20-i, rate=.5, wet=.7)
bed(361414, 57.2, 62.9, -46, hi=300); s(394795, 59.75, -25, d=.8, rate=1.7, wet=.3); s(404477, 60.95, -27, d=.6, rate=1.6, wet=.3); put(62.52, boom(1.2, 66, 34), -12, nm='boom')
t = 62.98; gp = .34
while t < 65.25: s(416619, t, -17, ss=.10, d=.10, rate=1.0+.1*(t > 64), wet=.2); t += gp; gp = max(.075, gp*.90)
for i in range(4): put(F(62.86, 14*(i+1)), whoosh(.3), -21, (-.5, .5)[i % 2], nm='смена')
put(65.3, boom(1.0, 70, 38), -12, nm='boom'); s(273934, 66.35, -27, d=.5, rate=.85, wet=.5); put(66.92, boom(1.6, 60, 28), -10, nm='boom')
# ================= 10. ЛАЙНЕР
bed(425074, 67.5, 73.05, -29, ss=1, hi=3500, fi=.25); s(420716, 67.72, -13, ss=.1, d=2.6, rate=.80, hi=1500, wet=.7, fi=.05, fo=1.2)
for f, l in ((12, -15), (19, -14), (28, -17)): s(432380, F(70.86, f)-.03, l, ss=2.51 if f != 19 else 5.23, d=.42, rate=1.22, pan=.1, wet=.25)
put(70.94, boom(.9, 70, 38), -15, nm='boom'); put(72.36, boom(1.5, 70, 30), -10, nm='boom')
# ================= 11. РОССИЯ
put(72.85, whoosh(.45), -19, nm='вихрь'); bed(427085, 72.95, 78.0, -33, ss=1.5, fi=.1); s(414710, 73.3, -24, ss=.5, d=2.2, pan=.4, fo=.5); put(76.32, patter(.7, 20), -17, -.2, .1, nm='полёвка'); s(273934, 76.7, -23, d=.5, rate=1.05, pan=-.1); put(76.38, boom(1.0, 70, 40), -14, nm='boom')
# ================= 12. ПРАВИЛА
for f in (6.5, 8.2): s(398919, F(79.10, f), -17, ss=1.40, d=.42, rate=1.15, wet=.3)
s(389695, F(79.10, 6), -18, ss=.55, d=.5, wet=.2); s(280205, F(79.10, 9), -18, ss=2.44, d=1.4, fo=.4); bed(427085, 79.4, 81.6, -30, ss=6, fi=.15); s(361414, 79.42, -28, ss=6, d=1.1, fi=.2, fo=.4)
for t, w in C['s42b']: s(405112, 80.35+t, -19, ss=7.31, d=.22, rate=.8); s(422743, 80.35+t, -25, ss=.585, d=.3, lo=1500)
put(81.32, whoosh(.4), -17, nm='вихрь'); s(332112, 81.55, -24, ss=1.7, d=.6, lo=900); put(F(81.45, 26), snap(), -13, .3, .2, nm='перчатка'); put(F(81.45, 31), snap(), -15, -.3, .2, nm='перчатка')
for f in (6, 15, 24): s(164685, F(83.15, f)-.06, -10, ss=.06, d=.42, rate=g.uniform(.96, 1.08), pan=-.2, wet=.2)
s(386438, 84.35, -22, ss=1.0, d=1.6, lo=1200, fi=.1, fo=.3); t = 84.5
while t < 85.7: s(416619, t, -19, ss=.10, d=.10, wet=.2); t += .167
x = bp(g.normal(size=int(2.0*SR)), 500, 4200); tt = np.arange(len(x))/SR; put(85.75, x*(abs(np.cos(2*np.pi*tt/1.55-.9))**1.3+.05), -21, 0, .15, fi=.05, fo=.2, nm='тряпка')
# ================= 13. ФИНАЛ
bed(427085, 87.7, 90.1, -31, ss=12, fi=.15, fo=.12)
for t, w in C['s46']: s(405112, 87.80+t, -18, ss=7.31, d=.22, rate=.75); s(422743, 87.80+t, -22, ss=.585, d=.3)
put(90.02, boom(1.6, 60, 28), -13, nm='boom'); s(389695, 90.16, -10, ss=.50, d=1.6, rate=.82, wet=.6, fo=.4); s(398919, 90.24, -16, ss=1.40, d=.6, rate=.8, wet=.6); bed(427085, 90.5, 92.66, -40, ss=15, fi=.5, fo=.1)
put(91.62, patter(.45, 16), -20, .3, .5, nm='лапки'); s(273934, 91.75, -18, d=.55, pan=.2, wet=.6); put(92.05, broom(.6, .45), -16, .1, .4, nm='метла к петле'); put(91.55, riser(1.1), -19, nm='рост')
# ---------- реверберация
n = int(1.6*SR); ir = np.stack([bp(g.normal(size=n), 180, 6500)*np.exp(-np.arange(n)/(.34*SR)) for _ in range(2)], 1); ir /= np.sqrt((ir**2).sum(0)); W_ = np.stack([fftconvolve(WET[:, c], ir[:, c])[:len(WET)] for c in (0, 1)], 1); FX += W_*.55
# ---------- музыка: вода — фильтр, паузы перед ударами
M = read(MUS, 2)[:NS]; M = M-.62*bp(M, None, 150)+.55*bp(M, 900, None);   # меньше гула, больше струн и гитары
M = np.pad(M, ((0, max(0, NS-len(M))), (0, 0))); T = np.arange(NS)/SR
Mb = bp(M, None, 420); k = np.interp(T, [21.6, 21.85, 23.4, 23.7], [0, 1, 1, 0])[:, None]; M = M*(1-k)+Mb*k*1.3
A = np.interp(T, [0, 3.3, 7.6, 7.8, 14.6, 18.3, 18.6, 19.3, 23.6, 29.7, 33.4, 36.2, 41.9, 42.1, 45.7, 45.84, 45.9, 46.55, 46.62, 47.6, 53.5, 57.2, 66.9, 67.2, 67.8, 77.9, 78.3, 87.8, 88, 92.66], [2, 0, 0, -1, 0, 1.5, -5, -2, 0, 1, 0, 1, 2.5, 0, 2, -14, 0, -3, 1, -1, 0, 1, 0, -9, 0, 0, -1, -1, -1, 2])
M *= db(A)[:, None]
V = read(VO); V = np.pad(V, (0, max(0, NS-len(V))))[:NS]; V = bp(V, 75, None); V = V+.25*bp(V, 2500, 6500)
e = np.sqrt(np.maximum(1e-9, sosfilt(butter(1, 6, 'low', fs=SR, output='sos'), V**2))); act = np.clip((20*np.log10(e/ (np.percentile(e, 95)))+26)/18, 0, 1); act = sosfiltfilt(butter(1, 3.5, 'low', fs=SR, output='sos'), act)
def lufs(x):
    p = subprocess.run(['ffmpeg', '-hide_banner', '-f', 'f32le', '-ar', '48000', '-ac', str(1 if x.ndim == 1 else 2), '-i', '-', '-af', 'ebur128', '-f', 'null', '-'], input=x.astype('f4').tobytes(), capture_output=True).stderr.decode(); return float(p.rsplit('I:', 1)[1].split('LUFS')[0])
V *= db(-16-lufs(V)); M *= db(-22.8-lufs(M))
mid = bp(M, 280, 3200); M = M-mid*(.30*act)[:, None]          # место для голоса в середине
mix = np.stack([V, V], 1)+M*db(-3.5*act)[:, None]+FX[:NS]*db(-4.5*act)[:, None]+BED[:NS]*db(-3*act)[:, None]
print('голос', round(lufs(V), 1), 'музыка', round(lufs(M), 1), 'эффекты', round(lufs(FX[:NS]), 1), 'фон', round(lufs(BED[:NS]), 1), 'событий', len(LOG))
mix[-int(.03*SR):] *= np.linspace(1, 0, int(.03*SR))[:, None]
raw = mix.astype('f4').tobytes(); I = ['ffmpeg', '-v', 'error', '-y', '-f', 'f32le', '-ar', '48000', '-ac', '2', '-i', '-']; gn = -14-lufs(mix)
for _ in range(3):
    subprocess.run(I+['-af', f'volume={gn:.2f}dB,alimiter=limit=0.84:attack=3:release=60:level=0', '-ar', '48000', '-c:a', 'pcm_s24le', OUT], input=raw, check=True); l = lufs(read(OUT, 2)); gn += -14-l
p = subprocess.run(['ffmpeg', '-hide_banner', '-i', OUT, '-af', 'ebur128=peak=true', '-f', 'null', '-'], capture_output=True).stderr.decode(); print('итог', p.rsplit('I:', 1)[1].split('\n')[0], 'TP', p.rsplit('Peak:', 1)[1].split('\n')[0], len(mix)/SR)
for nm, x in (('fx', FX), ('music', M), ('bed', BED), ('voice', np.stack([V, V], 1))): np.save(OUT[:-4]+f'_{nm}.npy', x[:NS].astype('f4')[::4])
