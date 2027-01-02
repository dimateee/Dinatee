"""Склейка клипов движения с фиксацией опорной стопы: поза считается покадрово, стопа в опоре не скользит."""
from chars import *
import pose
def sample(av, name, t0, n, speed=1.0):
    """n кадров клипа в мире (корень персонажа в начале координат)."""
    ad = av['arm'].animation_data_create()
    for t in list(ad.nla_tracks): ad.nla_tracks.remove(t)
    ad.action = None; play(av, name, 1, t0, speed); p = pose.Pose(av); out = []
    for f in range(1, n+1): p.load(f); out.append({k: v.copy() for k, v in p.W.items()})
    return p, out
def loc(p, W):
    """Мир → повороты относительно родителя + положение таза."""
    return {b: ((W[p.par[b]].inverted()@W[b]) if p.par[b] else W[b].copy()) for b in p.order}
def mix(p, A, B, w):
    if w <= 0: return {k: v.copy() for k, v in A.items()}
    if w >= 1: return {k: v.copy() for k, v in B.items()}
    a, b = loc(p, A), loc(p, B); W = {}
    for n in p.order:
        la, qa, sa = a[n].decompose(); lb, qb, sb = b[n].decompose()
        if qa.dot(qb) < 0: qb.negate()
        m = Matrix.LocRotScale(la.lerp(lb, w), qa.slerp(qb, w), sa.lerp(sb, w)); W[n] = W[p.par[n]]@m if p.par[n] else m
    return W
def shifted(W, d): T = Matrix.Translation(d); return {k: T@v for k, v in W.items()}
def foot(W, sd): return W[f'Bip01 {sd} Foot'].translation
def mirrored(p, W):
    """Поза, отражённая слева направо (левый шаг ↔ правый)."""
    X = Matrix.Diagonal((-1, 1, 1, 1)); sw = lambda n: n.replace(' L ', ' #').replace(' R ', ' L ').replace(' #', ' R ') if (' L ' in n or ' R ' in n) else n.replace('Bip01 L', 'Bip01 #').replace('Bip01 R', 'Bip01 L').replace('Bip01 #', 'Bip01 R'); mw = p.mw; R = {n: mw@p.rest[n] for n in p.order}; out = {}
    for n in p.order:
        m = sw(n); m = m if m in W else n; out[n] = (X@W[m]@X)@(X@R[m]@X).inverted()@R[n]
    return out
def plant(p, seq, v_max=.016, z_max=.030, min_len=5, fade=6):
    """Фиксатор стоп: пока носок стоит — он не сдвигается ни на миллиметр; поправка плавно уходит в переносе ноги."""
    n = len(seq); fix = {}
    for sd in 'LR':
        T = np.array([W[f'Bip01 {sd} Toe0'].translation[:] for W in seq]); v = np.linalg.norm(np.diff(T[:, :2], axis=0), axis=1); v = np.concatenate([[v[0]], np.maximum(v, np.concatenate([v[1:], v[-1:]]))]); on = (v < v_max) & (T[:, 2] < z_max); iv = []; i = 0
        while i < n:
            if on[i]:
                j = i
                while j+1 < n and on[j+1]: j += 1
                if j-i >= min_len: iv.append((i, j))
                i = j
            i += 1
        d = np.zeros((n, 2)); k0 = []
        for i, j in iv: c = np.median(T[i:j+1, :2], 0); d[i:j+1] = c-T[i:j+1, :2]; k0 += [(i, d[i].copy()), (j, d[j].copy())]
        for (a, da), (b, db) in zip(k0[1::2], k0[2::2]):
            for f in range(a+1, b): t = smooth((f-a)/(b-a)); d[f] = da*(1-t)+db*t
        fix[sd] = (d, iv)
    out = []
    for f, W in enumerate(seq):
        p.W = {k: v.copy() for k, v in W.items()}
        for sd in 'LR': m = W[f'Bip01 {sd} Foot'].copy(); m.translation += Vector((*fix[sd][0][f], 0)); p.leg(sd, m)
        out.append({k: v.copy() for k, v in p.W.items()})
    return out, {sd: fix[sd][1] for sd in 'LR'}
def joined(p, parts):
    """parts: [(позы, кадр стыка в них, кадров перехода)] — следующая часть подхватывает предыдущую за опорную стопу."""
    seq = parts[0][0]
    for W, cut_, xf, sd in parts[1:]:
        k = cut_; d = foot(seq[k], sd)-foot(W[0], sd); d.z = 0; W = [shifted(x, d) for x in W]; assert k+xf <= len(seq), (k, xf, len(seq)); seq = seq[:k]+[mix(p, seq[k+i], W[i], smooth((i+1)/(xf+1))) if i < xf else W[i] for i in range(len(W))]
    return seq
def two_steps(av, n_idle, n, idle='m_idle_breathe_01', speed=.80):
    """Дышит (n_idle кадров) → шаг правой → шаг левой → правая приставляется → снова дышит."""
    p, I = sample(av, idle, .4, n+60); _, St = sample(av, 'm_start', 0, int(28/speed), speed); _, En = sample(av, 'm_stop', .30, int(50/speed), speed); En = [mirrored(p, W) for W in En]
    c = int(20/speed); seq = joined(p, [(I[:n_idle+12], 0, 0), (St, n_idle, 12, 'L'), (En, n_idle+c, 7, 'R')]); m = len(seq)
    seq = joined(p, [(seq, 0, 0), (I[40:], m-26, 24, 'L')])[:n]; seq, iv = plant(p, seq); av['iv'] = iv; return p, seq
def commit(av, p, seq, root, rz, fn=None, f0=1):
    """Ставит последовательность на место в сцене и запекает одним действием."""
    ad = av['arm'].animation_data
    for t in list(ad.nla_tracks): ad.nla_tracks.remove(t)
    av['root'].location = root; av['root'].rotation_euler[2] = rz; bpy.context.view_layer.update(); T = Matrix.Translation(root)@Matrix.Rotation(rz, 4, 'Z'); p.keys = []; mw0 = Matrix.Diagonal((.01, .01, .01, 1))
    p.rootq = T.to_quaternion(); lids = {}
    for b in (x for x in seq[0] if 'EyeBlink' in x):   # в захвате есть своё моргание костями век — держим веки открытыми, моргает только форма лица
        R = [W['Bip01 Head'].inverted()@W[b] for W in seq]; q = np.array([r.to_quaternion()[:] for r in R]); lids[b] = R[int(np.abs(q-np.median(q, 0)).sum(1).argmin())]
    for b in ('Bip01 LEye', 'Bip01 REye'): lids[b] = p.rest['Bip01 Head'].inverted()@p.rest[b]   # взгляд клипа убираем, глазами управляет act.gaze
    for i, W in enumerate([seq[0]]+seq+[seq[-1]]):
        f = f0-1+i; p.f = f; p.mw = T@mw0; p.W = {k: T@v for k, v in {**W, **{b: W['Bip01 Head']@r for b, r in lids.items()}}.items()}
        if fn: fn(p, f)
        p.store()
    p.write(); av['pose'] = p; return p
def slide(av, f0, f1, ground=.0):
    """Проверка: скольжение стоящей стопы, стопа ниже пола, скачки суставов, сгиб коленей/локтей."""
    p = av['pose']; K = {f: W for f, W, _ in p.keys}; bad = []; mx = 0; sl = {'L': 0, 'R': 0}; kn = []; el = []; jmp = 0
    for f in range(f0, f1+1):
        W = K[f]
        for sd in 'LR':
            a, k_, c = (W[f'Bip01 {sd} {b}'].translation for b in ('Thigh', 'Calf', 'Foot')); kn.append(math.degrees((a-k_).angle(c-k_))); a, k_, c = (W[f'Bip01 {sd} {b}'].translation for b in ('UpperArm', 'Forearm', 'Hand')); el.append(math.degrees((a-k_).angle(c-k_)))
            if f > f0:
                P = K[f-1]; q = lambda X: X[f'Bip01 {sd} Foot'].translation; t = lambda X: X[f'Bip01 {sd} Toe0'].translation
                if any(a <= f-f0-1 and f-f0 <= b for a, b in av['iv'][sd]): d = (t(W)-t(P)); d.z = 0; sl[sd] = max(sl[sd], d.length)
        if f > f0: jmp = max(jmp, max((W[b].translation-K[f-1][b].translation).length for b in p.order))
        z = min(W[f'Bip01 {s} Toe0'].translation.z for s in 'LR'); mx = min(mx, z-ground)
    print(f"QA {av['name']}: скольжение опорной стопы за кадр L {sl['L']*1000:.1f} мм, R {sl['R']*1000:.1f} мм; ниже пола {mx*1000:.0f} мм; колено {min(kn):.0f}–{max(kn):.0f}°, локоть {min(el):.0f}–{max(el):.0f}°; макс. смещение сустава за кадр {jmp*100:.1f} см", flush=True)
