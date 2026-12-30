"""Моменты касания пола стопами (сек ролика) — для звука шагов. python -I contacts.py s06 s06b … → contacts.json"""
import sys, os, json; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import shots, lib, pose
from lib import *
import numpy as np
AV = []; _b = pose.bake
def bk(av, *a, **k): p = _b(av, *a, **k); AV.append(av); return p
pose.bake = bk; shots.bake = bk; R = {}
for nm in sys.argv[2:]:
    AV.clear(); s = shots.SH[nm]; reset(90, 160, 1); s['fn'](s['n']); t0 = s['t0'] if 't0' in s else None; R[nm] = []
    for av in AV:
        K = av['pose'].keys
        for sd in 'LR':
            z = np.array([k[1][f'Bip01 {sd} Foot'].translation.z for k in K]); y = np.array([k[1][f'Bip01 {sd} Toe0'].translation[:2] for k in K]); lo = np.minimum(z, 9); th = lo.min()+.035
            for i in range(1, len(z)):
                if z[i] < th <= z[i-1]: R[nm].append([round((K[i][0]-1)/24, 3), av['name']+sd])
    R[nm].sort(); print(nm, len(AV), R[nm], flush=True)
json.dump(R, open(sys.argv[1], 'w'))
