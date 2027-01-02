"""Звук «Дед Мороз ушёл час назад»: голос (стемы k.wav, d.wav) + всё остальное синтезировано здесь (звонок, гул, шаги, реле, холодильник, капли, замок, музыка).
python3 tools/mix_moroz.py → video/public/moroz/mix.wav (−14 LUFS, пик ≤ −1 дБ). Времена — по озвучке и shots.py."""
import subprocess, os, numpy as np
from scipy.signal import butter, sosfiltfilt, sosfilt, fftconvolve
H = os.path.normpath(os.path.dirname(os.path.abspath(__file__))+'/..')+'/'; SR = 48000; T = 1395/30; NS = int(T*SR); g = np.random.default_rng(7); db = lambda v: 10**(v/20); tt = np.arange(NS)/SR
def bp(x, lo=None, hi=None, o=2):
    if lo: x = sosfiltfilt(butter(o, lo, 'high', fs=SR, output='sos'), x, axis=0)
    if hi: x = sosfiltfilt(butter(o, hi, 'low', fs=SR, output='sos'), x, axis=0)
    return x
def read(p, ch=1): return np.frombuffer(subprocess.run(['ffmpeg', '-v', 'error', '-i', p, '-ac', str(ch), '-ar', str(SR), '-f', 'f32le', '-'], capture_output=True, check=True).stdout, 'f4').astype(float).reshape(-1, ch).squeeze()
def ir(d, rt, lo, hi, seed, pre=.012): r = np.random.default_rng(seed); n = int(d*SR); x = bp(r.normal(size=(n, 2)), lo, hi)*np.exp(-np.arange(n)/(rt*SR))[:, None]; x[:int(pre*SR)] = 0; return x/np.sqrt((x**2).sum(0))
HALL, STAIR = ir(.5, .07, 200, 5500, 1), ir(1.9, .42, 180, 4200, 2, .022)
def rev(x, I, k): x = x if x.ndim == 2 else np.stack([x, x], 1); return x+k*np.stack([fftconvolve(x[:, c], I[:, c])[:len(x)] for c in (0, 1)], 1)
FX, MU, BED, LOG = np.zeros((NS+4*SR, 2)), np.zeros((NS+4*SR, 2)), np.zeros((NS+4*SR, 2)), []
def put(t, x, lv, pan=0, room=None, k=.35, bus=None, fi=.002, fo=.02):
    """lv — пик, dBFS; room — помещение (HALL, STAIR)."""
    b = FX if bus is None else bus; x = np.asarray(x, float).copy(); x *= db(lv)/max(1e-9, np.abs(x).max()); a, z = int(fi*SR), int(fo*SR); x[:a] *= np.linspace(0, 1, a); x[-z:] *= np.linspace(1, 0, z); x = np.stack([x*(1-max(0, pan)*.6), x*(1+min(0, pan)*.6)], 1)
    if room is not None: x = rev(np.pad(x, ((0, len(room)), (0, 0))), room, k)
    i = int(round(t*SR)); x = x[:len(b)-i]; b[i:i+len(x)] += x; LOG.append((round(t, 2), lv))
def nz(d, lo=None, hi=None): return bp(g.normal(size=int(d*SR)), lo, hi)
def ax(d): return np.arange(int(d*SR))/SR
def keys(t, *ks): return np.interp(t, [k[0] for k in ks], [k[1] for k in ks])
# ---------- предметы ----------
def bell(d, tail=.9):
    m = int((d+tail)*SR); x = np.zeros(m); t = ax(.8); cup = sum(a*np.sin(2*np.pi*f*t+p)*np.exp(-t/r) for f, a, r, p in ((1870, 1, .30, 0), (1883, .7, .28, 1), (3120, .55, .16, 2), (4790, .35, .09, .4), (6900, .2, .05, 1.3), (935, .25, .2, .2)))
    for k in range(int(d*24)):
        i = max(0, int((k/24+g.normal(0, .0012))*SR)); q = cup*g.uniform(.55, 1)*(.25 if k else .8); x[i:i+len(q)] += q[:m-i]; c = g.normal(size=400)*np.exp(-np.arange(400)/70); x[i:i+400] += c*.25
    return x
def sock(): t = ax(.22); return np.sin(2*np.pi*(62+40*np.exp(-t/.012))*t)*np.exp(-t/.045)+.5*nz(.22, 120, 900)*np.exp(-t/.03)+.10*nz(.22, 1500, 5000)*np.exp(-((t-.05)/.04)**2)
def barefoot(): t = ax(.26); return .8*nz(.26, 250, 2600)*np.exp(-t/.018)+.5*np.sin(2*np.pi*95*t)*np.exp(-t/.03)+.35*nz(.26, 1800, 6500)*np.exp(-((t-.075)/.028)**2)
def thud(f=90, d=.35, n=.5): t = ax(d); return np.sin(2*np.pi*(f+f*.8*np.exp(-t/.015))*t)*np.exp(-t/(d*.25))+n*nz(d, 80, 1400)*np.exp(-t/.035)
def relay(): t = ax(.20); x = nz(.20, 900, 9000)*np.exp(-t/.004); i = int(.011*SR); x[i:] += .6*nz(.20, 500, 6000)[:-i]*np.exp(-t[:-i]/.007); return x+.5*np.sin(2*np.pi*170*t)*np.exp(-t/.03)
def crackle(d=.32): x = np.zeros(int(d*SR)); [x.__setitem__(slice(i, i+300), x[i:i+300]+bp(g.normal(size=300), 1500, None)*np.exp(-np.arange(300)/50)*g.uniform(.2, 1)) for i in g.integers(0, len(x)-320, 26)]; return x+.18*np.sign(np.sin(2*np.pi*100*ax(d)))*g.uniform(.3, 1, len(x))*(np.sin(2*np.pi*13*ax(d)) > 0)
def drop(f=950): t = ax(.18); return np.sin(2*np.pi*np.cumsum(f*(1+1.1*(t/.05).clip(0, 1)))/SR)*np.exp(-t/.022)+.15*nz(.18, 2000, 8000)*np.exp(-t/.004)
def cloth(d): t = np.linspace(0, 1, int(d*SR)); e = np.interp(t, np.linspace(0, 1, 9), np.r_[0, g.uniform(.3, 1, 7), 0]); return nz(d, 900, 6500)*e*(1+.5*np.interp(t, np.linspace(0, 1, 60), g.normal(size=60)))
def breath(d, inh=True): t = np.linspace(0, 1, int(d*SR)); x = nz(d, 500 if inh else 300, 5200 if inh else 2600); return x*np.sin(np.pi*t**(.7 if inh else .45))**2
def heart(): t = ax(.5); a = lambda s: np.where(t > s, np.sin(2*np.pi*(46+26*np.exp(-np.clip(t-s, 0, 1)/.02))*(t-s))*np.exp(-np.clip(t-s, 0, 1)/.055), 0); return a(0)+.7*a(.17)
def metal(fs, d=.25, r=.03): t = ax(d); return sum(a*np.sin(2*np.pi*f*t+i)*np.exp(-t/(r*q)) for i, (f, a, q) in enumerate(fs))+.5*nz(d, 2500, 10000)*np.exp(-t/.005)
def boom(d=2.2, f0=82, f1=34): t = ax(d); f = f1+(f0-f1)*np.exp(-t/.08); return np.tanh(1.8*np.sin(2*np.pi*np.cumsum(f)/SR)*np.exp(-t/(d*.3)))+.35*nz(d, 60, 1500)*np.exp(-t/.06)
# ---------- фон ----------
hum = sum(a*np.sin(2*np.pi*f*tt+p) for f, a, p in ((50, .8, 0), (100, 1, 1), (150, .3, 2), (200, .35, .5), (400, .06, .1))); hum /= np.abs(hum).max()
peepm = np.zeros(NS)
for a, b in ((0, 1.6), (4.15, 8.05), (30.35, 33.2), (40.75, 46.5)): peepm = np.maximum(peepm, np.clip(np.minimum(tt-a+.03, b-tt+.03)/.06, 0, 1))
flat_on = keys(tt, (20.60, 1), (20.66, .2), (20.72, 1), (20.80, .3), (20.86, 1), (20.90, 1), (20.915, 0))
room = nz(T, 70, 650); room /= np.abs(room).max(); stair = nz(T, 60, 380); stair = stair/np.abs(stair).max()*(1+.3*np.sin(tt*.9)); wind = nz(T, 250, 900)*(.6+.4*np.sin(tt*.7+1)*np.sin(tt*.31)); wind /= np.abs(wind).max()
bed = hum*db(-41)*flat_on*(1-peepm)+room*db(-33)*(1-.55*(tt > 20.9))*(1-peepm)+stair*db(-27)*peepm+hum*db(-43)*peepm+wind*db(-40)*(tt > 20.9)*(1-peepm*.5)
BED[:NS] += np.stack([bed, np.roll(bed, 331)], 1)
fr_ = (np.sin(2*np.pi*50*tt)+.8*np.sin(2*np.pi*100*tt+.4)+.45*np.sin(2*np.pi*148.5*tt)+.25*np.sin(2*np.pi*297*tt))*(1+.15*np.sin(2*np.pi*7.3*tt))+.35*room/room.std(); fe = keys(tt, (22.83, 0), (22.87, .55), (23.70, .6), (23.76, 1), (24.48, 1), (24.56, 1.3), (24.66, .12), (24.74, 0)); BED[:NS] += (fr_/np.abs(fr_).max()*fe*db(-15))[:, None]
# ---------- события ----------
put(0, bell(.30), -17, .35, STAIR, .5); put(2.06, bell(.62), -14.5, .1, HALL, .35); put(2.30, cloth(.35), -32); put(2.46, breath(.32), -31)
[put(a, sock(), l, p, HALL, .25) for a, l, p in ((2.72, -22, -.1), (3.02, -20, .1), (3.34, -19, -.05))]; put(3.74, thud(120, .25, .8), -20, .1, HALL); put(3.60, cloth(.45), -31)
put(5.30, cloth(.30), -27, 0, STAIR); put(5.71, thud(70, .45, .9), -13, 0, STAIR, .5); put(5.74, cloth(.4), -27, 0, STAIR)
put(9.25, cloth(.45), -31); put(9.98, breath(.35, False), -33); put(10.95, nz(.02, 4000, 9000), -44)
put(12.90, breath(.55, False), -28); put(13.10, cloth(.4), -33)
put(13.97, boom(1.6, 64, 38), -17); [put(a, drop(f), l, -.2, HALL, .5) for a, f, l in ((16.09, 900, -21), (16.69, 1120, -15), (17.16, 980, -19))]
put(18.15, sock(), -30, 0, HALL); put(19.52, cloth(.5), -29); put(20.42, breath(.4), -30)
put(20.58, crackle(), -22, 0, HALL); put(20.895, relay(), -9, 0, HALL, .5); put(20.90, boom(1.8, 70, 36), -12); put(22.17, relay(), -15, -.2, HALL, .5); put(23.11, relay(), -14, .2, HALL, .5)
put(24.52, thud(75, .4, .4), -15, -.1, HALL); [put(24.50+i*.045, metal(((2650+170*i, 1, 1), (4100, .5, .6)), .12, .018), -27-i*2, .1, HALL) for i in range(4)]
[put(a, barefoot(), l, p, STAIR, .7) for a, l, p in ((26.12, -24, -.25), (26.46, -21, -.05), (26.78, -23, .1))]; put(27.30, cloth(.35), -33, 0, STAIR)      # за дверью шлёпают босые ступни
[put(a, breath(d, i), l) for a, d, i, l in ((28.45, .42, True, -31), (29.86, .55, False, -30), (33.12, .40, True, -28), (34.50, .45, False, -29), (36.52, .42, True, -30), (38.52, .5, True, -30))]
put(33.58, cloth(.75), -24); put(33.95, thud(95, .2, .5), -29)
[put(34.75+i*.80-.012*i*i, heart(), -17+min(i, 3)*.8) for i in range(5)]; put(34.83, boom(2.0, 56, 31), -15)
put(37.02, cloth(.5), -28); [put(37.35+i*.07, nz(.05, 1800, 6000), -36) for i in range(4)]; put(37.84, metal(((1850, 1, 1), (3350, .6, .7), (5200, .3, .5))), -21, .15, HALL); [put(37.97+i*.085, metal(((1250+90*i, 1, .6), (2900, .6, .4)), .1, .02), -27, .15, HALL) for i in range(4)]; put(38.36, metal(((720, 1, 1.2), (1540, .9, 1), (3100, .5, .6)), .3), -13, .15, HALL, .5)
put(41.66, nz(.5, 1500, 5000)*np.sin(np.linspace(0, np.pi, int(.5*SR)))**2, -38, 0, STAIR); put(43.66, boom(2.6, 84, 33), -7); [put(a, barefoot(), l, p, STAIR, .6) for a, l, p in ((44.02, -24, .1), (44.24, -25, -.1))]
put(46.18, bell(.32, .02), -7.5, .2, STAIR, .4)
# ---------- музыка: своя, шкатулка в миноре поверх низкого тона; к 38,6 с исчезает ----------
def box_(f): t = ax(2.2); return sum(a*np.sin(2*np.pi*f*k*t)*np.exp(-t/r) for k, a, r in ((1, 1, .75), (2.01, .35, .35), (3.98, .22, .14), (6.1, .08, .05)))*np.minimum(1, t/.002)
N = dict(A4=440, C5=523.25, D5=587.33, E5=659.26, F5=698.46, Gs4=415.3, B4=493.88, A5=880, E4=329.63, C6=1046.5, B5=987.77)
def tune(t0, seq, lv, det=1.0, beat=.44):
    for i, n in enumerate(seq):
        if n: put(t0+i*beat+g.normal(0, .008), box_(N[n]*det), lv-(2 if i % 3 else 0), .25*(-1)**i, STAIR, .45, MU)
tune(2.9, ['E5', None, 'C5', 'A4', None, 'B4', 'C5', None, 'Gs4', None, 'E4', None, 'E5', None, 'F5', 'E5', None, 'C5', 'B4', None, 'Gs4', None, 'A4'], -19)
tune(13.95, ['A4', None, None, 'E5', None, 'F5', None, 'E5', None, None, 'Gs4', None, 'A4', None, 'C5'], -21, .985, .46); tune(25.2, ['E5', None, None, None, 'F5', None, None, 'Gs4'], -25, .965, .62)
def drone(f, am, sp): return sum(np.sin(2*np.pi*f*k*(1+d)*tt+p)*a for k, d, a, p in ((1, 0, 1, 0), (1, .004, .8, 1), (2, -.003, .35, 2), (3, .002, .14, .3)))*(1+am*np.sin(2*np.pi*sp*tt))
E1 = keys(tt, (0, .55), (1.5, .5), (9, .55), (13.9, .5), (14.1, .8), (20.85, .9), (20.92, .25), (25.6, .55), (30.3, .8), (34.8, 1), (37.9, 1.1), (38.6, .3), (39.6, 0), (41.62, 0), (42.6, .55), (43.64, 1.1), (43.7, .8), (45.0, .9), (46.1, 1.1), (46.5, .9)); d1 = drone(55, .2, .13)*E1
E2 = keys(tt, (0, 0), (13.9, 0), (17.5, .25), (20.85, .4), (20.95, .1), (27, .3), (33.3, .5), (34.8, .9), (37.9, 1), (38.5, .2), (39.4, 0), (41.6, 0), (43.6, .9), (43.72, .35), (45, .6), (46.15, 1), (46.5, .8)); st = bp(sum(np.sin(2*np.pi*f*tt+3*np.sin(2*np.pi*.21*tt+i)) for i, f in enumerate((220, 233.1, 329.6, 311.1, 466.2))), 180, 2400)*E2
MU[:NS] += np.stack([d1/3*db(-15)+st/5*db(-20), np.roll(d1, 90)/3*db(-15)+np.roll(st, 700)/5*db(-20)], 1)
# ---------- голос ----------
fit = lambda x: np.pad(x, (0, max(0, NS-len(x))))[:NS]; k, d = fit(read(H+'episodes/moroz-1/voice/k.wav')), fit(read(H+'episodes/moroz-1/voice/d.wav')); k = bp(k, 75); k = k+.22*bp(k, 2500, 6500); kk = np.stack([k, k], 1)
win = lambda a, b: np.clip(np.minimum(tt-a, b-tt)/.02, 0, 1); near = d*win(6.2, 8.06); far = d*win(8.04, 9.8); wh = d*win(27.6, 33.3)
near = rev(bp(near, 170, 5200), STAIR, .28); far = rev(bp(far, 190, 2700)*1.15, STAIR, .30); wh = bp(wh, 210, 9000); wh = rev(wh+.35*bp(wh, 2500, 8000), STAIR, .16); wh = np.stack([wh[:, 0], np.roll(wh[:, 1], 14)*.92], 1)
def lufs(x): return float(subprocess.run(['ffmpeg', '-hide_banner', '-f', 'f32le', '-ar', str(SR), '-ac', '2', '-i', '-', '-af', 'ebur128', '-f', 'null', '-'], input=x.astype('f4').tobytes(), capture_output=True).stderr.decode().rsplit('I:', 1)[1].split('LUFS')[0])
kk *= db(-16-lufs(kk)); g0 = near+far; g0 *= db(-16.5-lufs(g0)); wh *= db(-17.5-lufs(wh)); V = kk+g0+wh; v1 = V.mean(1)
e = np.sqrt(np.maximum(1e-10, sosfilt(butter(1, 6, 'low', fs=SR, output='sos'), v1**2))); act = np.clip((20*np.log10(e/np.percentile(e, 95))+26)/18, 0, 1); act = np.clip(sosfiltfilt(butter(1, 3.5, 'low', fs=SR, output='sos'), act), 0, 1)[:, None]
M, F_, B = MU[:NS], FX[:NS], BED[:NS]; M = M*db(-30.5-lufs(M)+2.5); M = M-bp(M, 280, 3200)*.30*act; mix = V+M*db(-4*act)+F_*db(-3*act)+B*db(-3*act); print('голос', round(lufs(V), 1), 'музыка', round(lufs(M), 1), 'эффекты', round(lufs(F_), 1), 'фон', round(lufs(B), 1), 'событий', len(LOG))
OUT = H+'video/public/moroz/mix.wav'; os.makedirs(os.path.dirname(OUT), exist_ok=True); raw = mix.astype('f4').tobytes(); gn = -14-lufs(mix)
for _ in range(3): subprocess.run(['ffmpeg', '-v', 'error', '-y', '-f', 'f32le', '-ar', str(SR), '-ac', '2', '-i', '-', '-af', f'volume={gn:.2f}dB,aresample=192000,alimiter=limit=0.84:attack=3:release=60:level=0,aresample=48000', '-c:a', 'pcm_s24le', OUT], input=raw, check=True); gn += -14-lufs(read(OUT, 2))
p = subprocess.run(['ffmpeg', '-hide_banner', '-i', OUT, '-af', 'ebur128=peak=true', '-f', 'null', '-'], capture_output=True).stderr.decode(); print('итог', p.rsplit('I:', 1)[1].split('\n')[0], 'TP', p.rsplit('Peak:', 1)[1].split('\n')[0], len(mix)/SR)
x = read(OUT, 2).mean(1); r = [round(float(20*np.log10(np.sqrt((x[int(a*SR):int((a+.5)*SR)]**2).mean())+1e-9))) for a in np.arange(0, T-.5, .5)]; print('уровень по 0,5 с:', r)
q = (M-0)[:, 0]; print('музыка к голосу, дБ:', round(lufs(M*db(-4*act))-lufs(V), 1), '| тишина 40,6–41,6:', round(float(20*np.log10(np.sqrt((x[int(40.6*SR):int(41.55*SR)]**2).mean())+1e-9)), 1))
