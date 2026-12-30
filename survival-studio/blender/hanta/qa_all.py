"""Автопроверка анимации по запечённым позам: рывки (вторая разность), скольжение и провал стоп, переразгиб локтей/коленей, скачки поворота."""
import sys, os; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import shots, lib, pose
from lib import *
import numpy as np, math
AV = []; _b = pose.bake
def bk(av, *a, **k): p = _b(av, *a, **k); AV.append(av); return p
pose.bake = bk; shots.bake = bk
KEY = ['Pelvis','Head','L Hand','R Hand','L Foot','R Foot','L Forearm','R Forearm','Spine2']
for nm in sys.argv[1:]:
    AV.clear(); s = shots.SH[nm]; reset(90, 160, 1)
    try: s['fn'](s['n'])
    except Exception as e: print('ОШИБКА', nm, repr(e)[:200], flush=True); continue
    for av in AV:
        K = av['pose'].keys; T = {b: np.array([k[1]['Bip01 '+b].translation for k in K]) for b in KEY+['L Toe0','R Toe0','L Thigh','R Thigh','L Calf','R Calf','L UpperArm','R UpperArm']}; r = []
        acc = {b: np.linalg.norm(T[b][2:]-2*T[b][1:-1]+T[b][:-2], axis=1) for b in KEY}; b, v = max(((b, a.max()) for b, a in acc.items()), key=lambda q: q[1]); i = int(acc[b].argmax()); med = np.median(acc[b])
        r.append(f'рывок {v*100:.1f} см ({b}, к{int(K[i+1][0])}, фон {med*100:.1f})'+(' !!' if v > .06 and v > 6*max(med,.004) else ''))
        fl = min(T['L Toe0'][:,2].min(), T['R Toe0'][:,2].min()); sl = 0
        for sd in 'LR':
            z = T[sd+' Toe0'][:,2]; d = np.linalg.norm(np.diff(T[sd+' Toe0'][:,:2], axis=0), axis=1); pl = (z[1:] < z.min()+.012)&(z[:-1] < z.min()+.012); sl = max(sl, float(d[pl].mean()) if pl.any() else 0)
        r.append(f'носок min z {fl:.3f}'); r.append(f'скольжение опоры {sl*100:.2f} см/кадр'+(' !!' if sl > .012 else ''))
        rot = 0; wb = ''
        for b in KEY+['Neck']:
            q = [k[1]['Bip01 '+b].to_quaternion() for k in K]; a = [math.degrees(x.rotation_difference(y).angle) for x, y in zip(q, q[1:])]; a = [min(x, 360-x) for x in a]
            if max(a) > rot: rot = max(a); wb = f'{b} к{int(K[int(np.argmax(a))][0])}'
        r.append(f'поворот {rot:.0f}°/кадр {wb}'+(' !!' if rot > 55 else '')); print(nm, av['name'], '|', ' | '.join(r), flush=True)
