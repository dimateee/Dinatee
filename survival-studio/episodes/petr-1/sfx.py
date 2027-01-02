# События звука «Часового» (исполняется внутри tools/mix_petr.py). Времена — кадры сцен и слова озвучки.
put(0.05, boom(1.6, 74, 38), -15); put(.1, whoosh(1.3, 120, 900), -24, .3)                         # наползает тень
put(1.60, cloth(.25), -27); put(W(1, 2) - .02, metal(((1180, 1, 1), (2790, .7, .8), (4630, .4, .5), (6900, .2, .3)), 1.1, .3), -15, .1); put(W(1, 2), boom(1.2, 90, 42), -14)  # «казнь»
put(3.60, chatter(1.0), -27); [put(a, crack(), l, p) for a, l, p in ((4.10, -17, -.4), (4.18, -22, .4), (4.30, -19, .3))]; put(3.7, breath(.5), -31)
[put(4.74 + d, metal(((640, 1, .5), (1520, .8, .4), (2900, .5, .3)), .5, .12), l, 0) for d, l in ((.0, -17), (.19, -24), (.38, -28))]  # замок качнулся
put(6.10, crunch(.42), -11, -.3); put(6.12, thud(52, .5, .3), -15); put(6.70, crunch(.46), -9, .3); put(6.72, thud(48, .6, .3), -13)
[put(a, crunch(.34), l, .15) for a, l in ((7.28, -20), (7.86, -18))]; put(8.30, whoosh(.8, 200, 1600), -28)
put(9.66, cloth(.3), -24); put(9.66, whoosh(.25), -26, -.3); put(11.26, cloth(.5), -27, .2); put(12.3, cloth(1.5), -30, .3); put(12.35, breath(.5), -33, .3)
CALM = np.interp(tt, PM([0, 35.5, 37.5, 38.5, 40.2, 42]), [1, 1, .15, .12, .5, 1])
def MUSIC():
    bt = .30; q = lambda b, n, lv, o=0: put(b, harps(NOTE(n)), lv, .25 * (-1) ** o, MU, .25)
    A = ['A4', 'E4', 'C5', 'E4', 'B4', 'E4', 'G#4', 'E4', 'A4', 'E4', 'C5', 'E5', 'D5', 'C5', 'B4', 'G#4']; B = ['F4', 'C4', 'A4', 'C4', 'E4', 'B3', 'G#4', 'B3', 'A4', 'C5', 'E5', 'A5', 'G#5', 'E5', 'B4', 'G#4']
    L = ['A2', 'A2', 'E2', 'E2', 'A2', 'A2', 'D3', 'E2']; L2 = ['F2', 'F2', 'E2', 'E2', 'A2', 'A2', 'E2', 'E2']; t = .15; i = 0
    while t < 14.1:
        bar = (i // 16) % 2; s = (A, B)[bar][i % 16]; q(t, s, -20 if i % 4 else -16, i)
        if i % 2 == 0: put(t, harps(NOTE((L, L2)[bar][(i % 16) // 2]), 1.4), -17, 0, MU, .25)
        if i % 8 in (0, 3, 4, 6, 7): put(t, snare(1 if i % 8 in (0, 4) else .55), -24 if i % 8 in (0, 4) else -30, .15, MU, .2)
        if i % 8 == 0: put(t, tom(), -17, 0, MU, .2)
        t += bt; i += 1
# ---------- 14–52 с ----------
def cock(): x = metal(((900, 1, .5), (2100, .8, .4), (3900, .5, .3)), .35, .07); return x
def boing(): t = ax(.5); return np.sin(2 * np.pi * np.cumsum(240 + 150 * np.sin(2 * np.pi * 9 * t) * np.exp(-t / .16)) / SR) * np.exp(-t / .16)
def glint(): t = ax(.9); return sum(np.sin(2 * np.pi * f * t) * np.exp(-t / r) for f, r in ((2637, .30), (3951, .22), (5274, .16)))
def heart(): t = ax(.5); a = lambda s: np.where(t > s, np.sin(2 * np.pi * (48 + 26 * np.exp(-np.clip(t - s, 0, 1) / .02)) * (t - s)) * np.exp(-np.clip(t - s, 0, 1) / .055), 0); return a(0) + .7 * a(.17)
def creak(d=1.0): t = ax(d); f = 190 + 120 * np.sin(np.pi * t / d) + 14 * g.normal(size=len(t)).cumsum() / 200; x = np.sign(np.sin(2 * np.pi * np.cumsum(f) / SR)) * (.4 + .6 * (np.sin(2 * np.pi * 17 * t) > -.2)); return bp(x, 300, 3200) * np.sin(np.pi * np.linspace(0, 1, len(t)) ** .7)
def slap(): t = ax(.3); return nz(.3, 300, 5000) * np.exp(-t / .016) + .9 * np.sin(2 * np.pi * (70 + 60 * np.exp(-t / .02)) * t) * np.exp(-t / .07)
put(14.40, crunch(.5), -7, .35); put(14.42, thud(44, .7, .35), -10); put(14.55, cloth(.3), -29)
put(15.20, cloth(.3), -25); put(15.36, whoosh(.24, 500, 4000), -23); put(15.50, metal(((700, 1, .4), (1700, .6, .3)), .3, .06), -22); put(15.95, cock(), -17, .1); put(17.48, cock(), -21)
put(19.0, cloth(.45), -30, .2); put(20.02, whoosh(.55, 300, 6000), -13, .2); put(20.06, cloth(.6), -17); put(20.05, boom(1.0, 110, 45), -14)
put(20.95, boing(), -22); put(21.0, cloth(.2), -28); put(21.72, whoosh(.2, 600, 5000), -25); put(21.96, glint(), -25)
put(22.58, boom(1.6, 96, 40), -11); put(23.24, whoosh(.18), -22); put(23.30, boing(), -25)
put(23.66, chatter(.95) * .5, -30); [put(23.7 + i * .11, metal(((1300 + 120 * (i % 3), 1, .3), (3100, .5, .2)), .12, .03), -31, .2) for i in range(8)]
put(24.64, chatter(1.15), -21); put(25.16, crack(), -20); put(25.45, metal(((2900, 1, .4), (4700, .7, .3)), .3, .05), -27, .2)
put(25.9, cloth(.3), -28); put(27.06, whoosh(.5, 150, 1800), -19); put(27.08, boom(1.0, 88, 44), -15)
put(28.26, whoosh(.25), -22, -.5); put(28.45, cloth(.2), -25, -.5); put(29.42, metal(((1180, 1, 1), (2790, .7, .8), (4630, .4, .5)), 1.0, .28), -17, -.3)
put(30.12, whoosh(.3, 200, 2500), -20, .5); put(31.78, boom(1.3, 80, 38), -14, .2)
put(32.90, crunch(.36), -15, .4); put(33.22, crunch(.4), -13, .3); put(33.25, metal(((2300, 1, .6), (3700, .6, .5), (6100, .3, .3)), .7, .16), -19, .2)
[put(a, heart(), l) for a, l in ((33.95, -15), (34.72, -14), (35.45, -14), (36.14, -12), (37.66, -19), (38.38, -20))]; put(34.1, breath(.5, False), -30); put(36.40, whoosh(.25), -25); put(37.55, breath(.7), -34, -.3)
put(38.70, cloth(1.2), -23, .2); put(39.2, whoosh(1.15, 90, 900), -18); put(40.05, whoosh(.25, 400, 5000), -14)
put(40.29, slap(), -4.5); put(40.29, boom(1.8, 100, 38), -8); put(40.62, crunch(.3), -19, -.3); put(40.95, thud(120, .2, .5), -24, -.3)
put(42.42, cloth(.25), -28, .2); put(44.82, slap(), -19, -.2); put(45.17, slap(), -15, -.2)
put(46.02, breath(.75), -19); put(46.86, creak(1.05), -19); put(46.9, metal(((640, 1, .5), (1520, .8, .4)), .4, .1), -21); put(47.70, thud(60, .5, .4), -14); [put(a, crunch(.34), -20, .2) for a in (47.42, 47.9, 48.2)]
put(48.5, cloth(.3), -28, .2); put(50.46, whoosh(.2), -26); put(50.72, boing(), -27); put(50.9, boom(1.1, 74, 36), -12); put(51.15, metal(((1180, 1, 1), (2790, .7, .8), (4630, .4, .5), (6900, .2, .3)), .8, .3), -15, .3); put(50.55, whoosh(1.3, 120, 900), -22, .3)
_m1 = MUSIC
def strings(t0, t1, notes, lv, trem=0., rise=0.):
    d1 = float(MM(t1) - MM(t0)); n = int(d1 * SR); t = np.arange(n) / SR; x = sum(np.interp((t * NOTE(q) * (1 + d)) % 1, [0, 1], [-1, 1]) for q in notes for d in (-.003, .002)); x = bp(x, 90, 1700) * np.minimum(1, t / .12) * np.clip((d1 - t) / .12, 0, 1)
    if trem: x *= .62 + .38 * np.sin(2 * np.pi * trem * t)
    if rise: x *= np.linspace(1 - rise, 1, n)
    put(t0, x, lv, 0, MU, .25)
def roll(t0, t1, a, b, sp=.062):
    n = int((t1 - t0) / sp); [put(t0 + i * sp + g.normal(0, .003), snare(.5 + .3 * (i % 2)), a + (b - a) * i / n, .12, MU, .15) for i in range(n)]
def MUSIC():
    _m1(); H = lambda t, ns, lv, o=0: [put(t + i * .012, harps(NOTE(n), 1.5), lv, .15 * (-1) ** i, MU, .3) for i, n in enumerate(ns)]
    for i in range(20): t = 14.4 + i * .30; (put(t, tom(), -17, 0, MU, .2) if i % 4 == 0 else None); put(t, snare(.6), -31 + (i % 2) * 2, .1, MU, .15); (put(t, harps(NOTE(('A2', 'A2', 'G#2', 'F2', 'E2')[i // 4]), 1.3), -17, 0, MU, .2) if i % 2 == 0 else None)
    strings(14.1, 20.0, ('A2', 'E3', 'C4'), -24, 0, .5); roll(18.8, 20.0, -36, -22)
    H(20.95, ('A4', 'C5'), -20); H(21.70, ('B4', 'D5'), -19); H(22.58, ('A3', 'C#4', 'E4', 'A4', 'C#5'), -11); [put(22.58 + d, snare(), l, .1, MU, .2) for d, l in ((0, -17), (.15, -24), (.30, -21))]; strings(22.58, 23.6, ('A2', 'E3', 'A3', 'C#4'), -17)
    strings(23.64, 27.0, ('D3', 'G#3', 'B3'), -23, 11); strings(27.02, 28.2, ('E2', 'B2', 'G#3', 'D4'), -18, 13)
    for i, (n, c) in enumerate(zip(('A2', 'A2', 'F2', 'F2', 'D2', 'D2', 'E2', 'E2', 'E2', 'E2'), range(10))): t = 28.3 + i * .54; put(t, tom(), -15, 0, MU, .2); H(t, (n,), -15); put(t + .27, snare(.6), -28, .1, MU, .15); H(t + .27, (('E4', 'C4', 'F4', 'C4', 'F4', 'D4', 'E4', 'G#4', 'B4', 'D5')[i],), -19)
    strings(28.3, 33.7, ('A3', 'C4', 'F4'), -25, 0, .6); roll(33.7, 36.3, -38, -24); strings(33.7, 36.3, ('E3', 'F3', 'B3'), -24, 9, .5)   # дробь растёт и обрывается
    B = .30; TH = ['A4', 'C#5', 'E5', 'C#5', 'D5', 'B4', 'C#5', 'A4', 'B4', 'G#4', 'E4', 'G#4', 'A4', 'E4', 'C#5', 'E5', 'F#5', 'E5', 'D5', 'B4', 'C#5']; BA = ['A2', 'E3', 'D3', 'E3', 'E2', 'B2', 'A2', 'A2', 'D3', 'E3', 'A2']
    for i, n in enumerate(TH):  # та же мелодия, но в мажоре
        t = 42.0 + i * B; H(t, (n,), -15 if i % 4 == 0 else -19); (H(t, (BA[i // 2],), -16) if i % 2 == 0 else None); (put(t, snare(1 if i % 4 == 0 else .55), -24 if i % 4 == 0 else -31, .15, MU, .2) if i % 4 in (0, 2, 3) else None); (put(t, tom(), -18, 0, MU, .2) if i % 8 == 0 else None)
    strings(42.0, 48.2, ('A2', 'E3', 'C#4'), -24); H(48.42, ('E4',), -20); H(48.85, ('D#4',), -20); H(49.3, ('D4',), -19)
    H(50.92, ('A2', 'E3', 'G#3', 'C4', 'D#4'), -11); strings(50.92, 51.95, ('A2', 'D#3', 'G#3'), -19, 12)
CALM = np.interp(tt, PM([0, 33.5, 36.2, 37.3, 38.6, 40.2, 42]), [1, 1, .6, .12, .12, .5, 1])
