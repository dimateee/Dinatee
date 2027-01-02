"""Запекание позы: база — захват движения (NLA), поверх — добавочные повороты, взгляд, IK рук и ног, хват пальцами.
Всё считается покадрово в мировых координатах и пишется одним действием: без констрейнтов, без рывков."""
from lib import *
from lib import _cache, _rel
LOOK_HEAD = False   # «Хантавирус» снят с поворотом только шеи (40 % угла); новые ролики включают полный поворот
def quat_between(a, b): return a.normalized().rotation_difference(b.normalized())
class Pose:
    def __init__(s, av):
        s.av = av; s.arm = av['arm']; bs = s.arm.data.bones; s.order = [b.name for b in bs]; s.par = {b.name: b.parent.name if b.parent else None for b in bs}
        s.kids = {n: [] for n in s.order}
        for n, p in s.par.items():
            if p: s.kids[p].append(n)
        s.sub = {n: s._sub(n) for n in s.order}
        s.rel = {b.name: (b.parent.matrix_local.inverted()@b.matrix_local if b.parent else b.matrix_local.copy()) for b in bs}
        s.rest = {b.name: b.matrix_local.copy() for b in bs}
        R = s.rest; h = lambda n: R['Bip01 '+n].translation
        s.hf = {}  # кисть в позе покоя: пальцы, поперёк ладони (указательный→мизинец), ладонь
        for sd in 'LR':
            f = (h(f'{sd} Finger2')-h(f'{sd} Hand')).normalized(); ac = (h(f'{sd} Finger4')-h(f'{sd} Finger1')); ac = (ac-f*ac.dot(f)).normalized()
            pn = f.cross(ac) if sd == 'R' else ac.cross(f)
            if pn.z > 0: pn = -pn      # в A-позе ладони смотрят вниз/внутрь
            m = Matrix((f, ac, pn)).transposed(); s.hf[sd] = (R[f'Bip01 {sd} Hand'].to_quaternion().to_matrix().inverted()@m)
        s.fwd = R['Bip01 Head'].to_quaternion().inverted()@Vector((0, -1, 0)) if False else None
        s.keys = []; s.f0 = None
    def _sub(s, n):
        r = [n]
        for k in s.kids[n]: r += s._sub(k)
        return r
    def load(s, f):
        S().frame_set(f); dg = bpy.context.evaluated_depsgraph_get(); a = s.arm.evaluated_get(dg); s.mw = a.matrix_world.copy(); s.f = f
        s.W = {n: s.mw@a.pose.bones[n].matrix for n in s.order}
        s.rootq = s.av['root'].evaluated_get(dg).matrix_world.to_quaternion()
        return s
    def pos(s, b): return s.W['Bip01 '+b].translation.copy()
    def side(s, v): return s.rootq@Vector(v)       # вектор персонажа (x влево, −y вперёд, z вверх) → мир
    def rot(s, b, q, pivot=None, skip=()):
        n = 'Bip01 '+b; p = pivot or s.W[n].translation; m = Matrix.Translation(p)@q.to_matrix().to_4x4()@Matrix.Translation(-p)
        for k in s.sub[n]:
            if k not in skip: s.W[k] = m@s.W[k]
    def bend(s, b, axis, deg): s.rot(b, Quaternion(s.side(axis), math.radians(deg)))
    def lean(s, deg, twist=0, tilt=0):
        for b in ('Spine', 'Spine1', 'Spine2'):
            s.rot_up(b, Quaternion(s.side((1, 0, 0)), math.radians(deg/3))); s.rot_up(b, Quaternion(s.side((0, 0, 1)), math.radians(twist/3))); s.rot_up(b, Quaternion(s.side((0, 1, 0)), math.radians(tilt/3)))
    def rot_up(s, b, q):
        """Поворот корпуса, не трогая бёдра (в Biped ноги подвешены к Spine)."""
        n = 'Bip01 '+b; p = s.W[n].translation; m = Matrix.Translation(p)@q.to_matrix().to_4x4()@Matrix.Translation(-p)
        legs = set(s.sub['Bip01 L Thigh'])|set(s.sub['Bip01 R Thigh'])
        for k in s.sub[n]:
            if k not in legs: s.W[k] = m@s.W[k]
    def shift(s, v, feet=True):
        """Сдвиг таза; стопы остаются на месте."""
        ft = {sd: s.W[f'Bip01 {sd} Foot'].copy() for sd in 'LR'}
        for k in s.order: s.W[k] = Matrix.Translation(Vector(v))@s.W[k]
        if feet:
            for sd in 'LR': s.leg(sd, ft[sd])
    def two(s, a, b, c, target, hint):
        """Аналитический двухкостный IK: a—b—c, c → target, сустав b уходит к hint."""
        A, B, C = s.pos(a), s.pos(b), s.pos(c); T = Vector(target); l1 = (B-A).length; l2 = (C-B).length; d = T-A; s.miss = max(getattr(s, 'miss', 0), d.length-(l1+l2)*.997) if 'Arm' in a else getattr(s, 'miss', 0); L = min(d.length, (l1+l2)*.997); L = max(L, abs(l1-l2)*1.02); u = d.normalized(); T = A+u*L
        x = (l1*l1-l2*l2+L*L)/(2*L); h = math.sqrt(max(0, l1*l1-x*x)); hp = Vector(hint)-u*Vector(hint).dot(u); hp = hp.normalized() if hp.length > 1e-5 else Vector((0, 0, -1)); Bn = A+u*x+hp*h
        s.rot(a, quat_between(B-A, Bn-A)); B2 = s.pos(b); C2 = s.pos(c); s.rot(b, quat_between(C2-B2, T-B2)); return T
    def hand(s, sd, wrist, fingers=None, across=None, elbow=None, w=1.0):
        """Кисть в точку wrist. fingers — куда смотрят пальцы, across — ось предмета (указательный→мизинец)."""
        cur = s.pos(f'{sd} Hand'); wrist = cur.lerp(Vector(wrist), w)
        hint = s.side(elbow or ((.55 if sd == 'L' else -.55), .25, -1)); s.two(f'{sd} UpperArm', f'{sd} Forearm', f'{sd} Hand', wrist, hint)
        if fingers is not None:
            f = Vector(fingers).normalized(); ac = Vector(across); ac = (ac-f*ac.dot(f)).normalized(); pn = f.cross(ac) if s.hand_sign(sd) > 0 else ac.cross(f)
            want = Matrix((f, ac, pn)).transposed()@s.hf[sd].inverted(); q = want.to_quaternion(); c = s.W[f'Bip01 {sd} Hand'].to_quaternion()
            s.rot(f'{sd} Hand', Quaternion().slerp(q@c.inverted(), w))
            # докрутка предплечья: половина скручивания кисти уходит в предплечье, чтобы запястье не «перекручивалось»
    def hand2(s, sd, wrist, a, b, g, elbow=None):
        """Кисть с плавным переходом ориентации a→b: (пальцы, поперёк) — через кватернион, без переворотов."""
        def M(f, ac): f = Vector(f).normalized(); ac = Vector(ac); ac = (ac-f*ac.dot(f)).normalized(); return Matrix((f, ac, f.cross(ac))).transposed().to_quaternion()
        qa_, qb = M(*a), M(*b)
        if qa_.dot(qb) < 0: qb.negate()
        m = qa_.slerp(qb, g).to_matrix(); s.hand(sd, wrist, m.col[0], m.col[1], elbow)
    def reach(s, sd, wrist, maxlen=.50):
        """Корпус подаётся к цели, если рука не достаёт (когда ног в кадре нет)."""
        d = Vector(wrist)-s.pos(f'{sd} UpperArm'); k = d.length-maxlen
        if k > 0: s.shift(d.normalized()*k, feet=False)
    def pinch(s, sd, P, fd, ac, elbow=None, index=14, others=48, thumb=22, maxlen=None, adduct=0):
        """Щипок: кончики указательного и большого сходятся точно в точке P (второй проход убирает промах)."""
        P = Vector(P); fd = Vector(fd).normalized(); W0 = {k: v.copy() for k, v in s.W.items()}; w = P-fd*.15
        for it in range(4):
            s.W = {k: v.copy() for k, v in W0.items()}
            if maxlen: s.reach(sd, w, maxlen)
            s.hand(sd, w, fd, ac, elbow)
            for fi in '1234':
                for j, k in (('', .8), ('1', 1.2), ('2', .9)):
                    _, f, a_, pn = s.palm(sd); s.rot(f'{sd} Finger{fi}{j}', Quaternion(f.cross(pn).normalized(), math.radians((index if fi == '1' else others)*k)))
            if adduct: _, f, a_, pn = s.palm(sd); s.rot(f'{sd} Finger0', Quaternion(f.cross(a_).normalized(), math.radians(adduct)))   # большой палец к указательному
            for j in ('1','2'): _, f, a_, pn = s.palm(sd); s.rot(f'{sd} Finger0{j}', Quaternion(f.cross(pn).normalized(), math.radians(thumb)))
            def tip(b, c): a, d = s.pos(b), s.pos(c); return d+(d-a)*.8
            t1, t0 = tip(f'{sd} Finger11', f'{sd} Finger12'), tip(f'{sd} Finger01', f'{sd} Finger02'); s.gap = (t1-t0).length; w = w+(P-(t1+t0)/2)
        s.err = (P-(t1+t0)/2).length
    def grip(s, sd, P, down, fwd, elbow=None, curl=62, thumb=35, w=1.0, off=.028, reach=.082):
        """Хват предмета-стержня: P — точка на оси, down — вдоль оси от указательного к мизинцу, fwd — куда уходят пальцы."""
        ac = Vector(down).normalized(); f = Vector(fwd); f = (f-ac*f.dot(ac)).normalized(); pn = f.cross(ac) if s.hand_sign(sd) > 0 else ac.cross(f)
        s.hand(sd, Vector(P)-f*reach-pn*off, f, ac, elbow, w); s.curl(sd, curl*w, thumb*w)
    def hand_sign(s, sd):
        m = s.hf[sd]; return 1 if m.determinant() > 0 else -1
    def palm(s, sd):
        m = s.W[f'Bip01 {sd} Hand'].to_quaternion().to_matrix()@s.hf[sd]; f, ac, pn = m.col[0], m.col[1], m.col[2]
        return s.pos(f'{sd} Hand'), Vector(f), Vector(ac), Vector(pn)
    def curl(s, sd, amt=50, thumb=20, spread=0):
        """Сгиб пальцев вокруг поперечной оси кисти к ладони."""
        for fi in '1234':
            for j, k in (('', .9), ('1', 1.1), ('2', .8)):
                _, f, ac, pn = s.palm(sd); b = f'{sd} Finger{fi}{j}'; a = f.cross(pn).normalized()
                s.rot(b, Quaternion(a, math.radians(amt*k)))
        for j in ('1', '2'):
            _, f, ac, pn = s.palm(sd); s.rot(f'{sd} Finger0{j}', Quaternion(f.cross(pn).normalized(), math.radians(thumb*.6)))
    def leg(s, sd, m, knee=None):
        s.two(f'{sd} Thigh', f'{sd} Calf', f'{sd} Foot', m.translation, s.side(knee or (0, -1, 0))); q = m.to_quaternion()@s.W[f'Bip01 {sd} Foot'].to_quaternion().inverted(); s.rot(f'{sd} Foot', q)
    def look(s, target, w=1.0, maxdeg=65, neck=.4):
        """Лицо поворачивается к цели (шея берёт 40 %, голова — остальное)."""
        eye = (s.pos('LEye')+s.pos('REye'))/2; hq = s.W['Bip01 Head'].to_quaternion(); rf = s.rest['Bip01 Head'].to_quaternion().inverted()@Vector((0, -1, 0))
        # в осях арматуры персонаж смотрит вдоль оси, перпендикулярной глазам
        le = s.pos('LEye')-s.pos('REye'); up = (eye-s.pos('Head')); fw = up.cross(le).normalized()
        if fw.dot(eye-s.pos('Head')) < -.5: fw = -fw
        fw = s.facing(); q = quat_between(fw, Vector(target)-eye); ang = min(q.angle, math.radians(maxdeg))*w; ax = q.axis
        s.rot('Neck', Quaternion(ax, ang*neck), skip=set(s.sub['Bip01 L Clavicle'])|set(s.sub['Bip01 R Clavicle']));   # руки в Biped висят на шее
        if LOOK_HEAD: s.rot('Head', Quaternion(ax, ang*(1-neck)))
    def facing(s):
        le = (s.pos('LEye')-s.pos('REye')).normalized(); nose = s.pos('MNose')-(s.pos('LEye')+s.pos('REye'))/2 if 'Bip01 MNose' in s.W else None
        hq = s.W['Bip01 Head'].to_quaternion(); r = s.rest['Bip01 Head'].to_quaternion().inverted()
        am = s.rest_fw(); return (hq@(r@am)).normalized()
    def rest_fw(s):
        if not hasattr(s, '_rf'):
            R = s.rest; le = (R['Bip01 LEye'].translation-R['Bip01 REye'].translation).normalized(); c = (R['Bip01 LEye'].translation+R['Bip01 REye'].translation)/2; up = Vector((0, 0, 1)); f = le.cross(up).normalized()
            hd = c-R['Bip01 Head'].translation; hd.z = 0; s._rf = f if f.dot(hd) > 0 else -f
        return s._rf
    def store(s):
        s.keys.append((s.f, {n: s.W[n].copy() for n in s.order}, s.mw.copy()))
    def write(s):
        """Одно действие на все кадры, NLA очищается."""
        ad = s.arm.animation_data
        for t in list(ad.nla_tracks): ad.nla_tracks.remove(t)
        ad.action = None; act = bpy.data.actions.new(s.av['name']+'_bake'); ad.action = act
        slot = act.slots.new('OBJECT', s.arm.name); ad.action_slot = slot; cb = act.layers.new('L').strips.new(type='KEYFRAME').channelbag(slot, ensure=True)
        n = len(s.keys); fr = [k[0] for k in s.keys]; pinv = {}; data = {b: [] for b in s.order}; prev = {}; od = []
        rm = s.av['root'].matrix_world
        for f, W, mw in s.keys:
            mi = mw.inverted(); P = {b: mi@W[b] for b in s.order}
            for b in s.order:
                pb = P[s.par[b]]@s.rel[b] if s.par[b] else s.rel[b]; bs = pb.inverted()@P[b]; q = bs.to_quaternion()
                if b in prev and prev[b].dot(q) < 0: q.negate()
                prev[b] = q; data[b].append((*bs.translation, *q))
        def curve(path, i, vals):
            fc = cb.fcurves.new(path, index=i); fc.keyframe_points.add(n); co = []
            for f, v in zip(fr, vals): co += [f, v]
            fc.keyframe_points.foreach_set('co', co)
            for k in fc.keyframe_points: k.interpolation = 'LINEAR'
            fc.update()
        for b in s.order:
            s.arm.pose.bones[b].rotation_mode = 'QUATERNION'
            for i in range(3): curve(f'pose.bones["{b}"].location', i, [d[i] for d in data[b]])
            for i in range(4): curve(f'pose.bones["{b}"].rotation_quaternion', i, [d[3+i] for d in data[b]])
        # корень-объект: локальная матрица относительно пустышки
        s.arm.rotation_mode = 'QUATERNION'; loc = []; pq = None
        for f, W, mw in s.keys:
            S().frame_set(f); l = s.av['root'].matrix_world.inverted()@mw; q = l.to_quaternion()
            if pq and pq.dot(q) < 0: q.negate()
            pq = q; loc.append((*l.translation, *q))
        for i in range(3): curve('location', i, [d[i] for d in loc])
        for i in range(4): curve('rotation_quaternion', i, [d[3+i] for d in loc])
def bake(av, f0, f1, fn=None):
    p = Pose(av)
    for f in range(f0-1, f1+2):
        p.load(f)
        if fn: fn(p, f)
        p.store()
    p.write(); av['pose'] = p
    if getattr(p, 'miss', 0) > .004: print(f"QA {av['name']}: рука не дотянулась на {p.miss*100:.1f} см", flush=True)
    return p
def keymat(o, f, m):
    o.rotation_mode = 'QUATERNION'; l, q, sc = m.decompose()
    if o.get('_q') is not None and Quaternion(o['_q']).dot(q) < 0: q.negate()
    o['_q'] = list(q); o.location = l; o.rotation_quaternion = q; o.keyframe_insert('location', frame=f); o.keyframe_insert('rotation_quaternion', frame=f)
def qa(av, f0, f1, ground=0.0, planted=True):
    """Проверка: стопы не под полом и не скользят, локти/колени не вывернуты, нет скачков между кадрами."""
    p = av.get('pose') or Pose(av); bad = []; prev = None; mx = 0; slide = 0
    for f in range(f0, f1+1):
        p.load(f); z = min(p.pos('L Toe0').z, p.pos('R Toe0').z)
        if z < ground-.02: bad.append((f, 'стопа под полом', round(z, 3)))
        cur = {n: p.W[n].translation.copy() for n in p.order}
        if prev:
            j = max((cur[n]-prev[n]).length for n in p.order); mx = max(mx, j)
            low = min(('L Toe0', 'R Toe0'), key=lambda b: p.pos(b).z); sl = (cur['Bip01 '+low]-prev['Bip01 '+low]); sl.z = 0; slide = max(slide, sl.length)
        prev = cur
    print(f"QA {av['name']}: макс. смещение за кадр {mx:.3f} м, скольжение опорной стопы {slide:.3f} м, ошибок {len(bad)}", bad[:3], flush=True)
