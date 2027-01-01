"""Звук теста движения «Дед Мороз»: всё синтезировано здесь (звонок, гул прихожей, гирлянда, шаги в носках, вдох).
python3 tools/mix_moroz_test.py <длина с> <кадр звонка> <кадры касания через запятую> <выход.wav>"""
import sys, subprocess, numpy as np
from scipy.signal import butter, sosfiltfilt, fftconvolve
T, BELL, ST, OUT = float(sys.argv[1]), int(sys.argv[2])/30, [int(x)/30 for x in sys.argv[3].split(',')], sys.argv[4]; SR = 48000; n = int(T*SR); g = np.random.default_rng(3); db = lambda v: 10**(v/20)
bp = lambda x, lo, hi: sosfiltfilt(butter(2, [lo, hi], 'band', fs=SR, output='sos'), x)
def bell(d=.62):
    """Старый электрический звонок: молоточек 24 раза в секунду бьёт по чашке."""
    m = int((d+.9)*SR); x = np.zeros(m); t = np.arange(int(.8*SR))/SR; cup = sum(a*np.sin(2*np.pi*f*t+p)*np.exp(-t/r) for f, a, r, p in ((1870, 1, .30, 0), (1883, .7, .28, 1), (3120, .55, .16, 2), (4790, .35, .09, .4), (6550, .2, .05, 3)))
    for k in range(int(d*24)): i = int((k/24+g.normal(0, .0012))*SR); i = max(0, i); q = cup*g.uniform(.55, 1)*(.25 if k else 1); x[i:i+len(q)] += q[:m-i]; c = g.normal(size=400)*np.exp(-np.arange(400)/70); x[i:i+400] += c*.5
    return x
def step(k):
    m = int(.22*SR); t = np.arange(m)/SR; return np.sin(2*np.pi*(62+40*np.exp(-t/.012))*t)*np.exp(-t/.045)+.5*bp(g.normal(size=m), 120, 900)*np.exp(-t/.03)+.10*bp(g.normal(size=m), 1500, 5000)*np.exp(-((t-.05)/.04)**2)
m = np.zeros((n+SR*2, 2))
def put(t, x, lv, pan=0): x = x*db(lv)/np.abs(x).max(); i = int(t*SR); m[i:i+len(x)] += np.stack([x*(1-pan*.5), x*(1+pan*.5)], 1)[:len(m)-i]
t = np.arange(n)/SR; hum = sum(a*np.sin(2*np.pi*f*t+p) for f, a, p in ((50, 1, 0), (100, .8, 1), (150, .25, 2), (200, .2, .5))); room = bp(g.normal(size=n), 60, 700); put(0, hum/np.abs(hum).max()*.5+room/np.abs(room).max(), -33)
put(BELL, bell(), -9, .1); [put(a-.01, step(i), -17-(4 if i == len(ST)-1 else 0), -.15 if i % 2 else .15) for i, a in enumerate(ST)]
b = int(.55*SR); br = bp(g.normal(size=b), 700, 4200)*np.sin(np.linspace(0, np.pi, b))**2; put(BELL+.36, br, -27)
ir = g.normal(size=(int(.45*SR), 2))*np.exp(-np.arange(int(.45*SR))/(.09*SR))[:, None]; wet = np.stack([fftconvolve(m[:, c], ir[:, c])[:len(m)] for c in (0, 1)], 1); m = m+wet/np.abs(wet).max()*np.abs(m).max()*.22
m = m[:n]; m[-int(.25*SR):] *= np.linspace(1, 0, int(.25*SR))[:, None]; m *= db(-3)/np.abs(m).max(); subprocess.run(['ffmpeg', '-v', 'error', '-y', '-f', 'f32le', '-ar', '48000', '-ac', '2', '-i', '-', OUT], input=m.astype('f4').tobytes(), check=True); print('ok', round(20*np.log10(np.abs(m).max()), 1))
