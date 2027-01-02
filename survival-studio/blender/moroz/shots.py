"""Планы ролика: python -I shots.py <имя> <ширина> <spp> <шаг | кадры через запятую>; PART=i/n — доля кадров, OUT — приставка папки."""
import sys, os; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from act import *
import time
T = dict(s01=(0, 1.60), s02=(1.60, 2.95), s03=(2.95, 4.15), s04=(4.15, 6.35), s05=(6.35, 8.05), s06=(8.05, 9.75), s07=(9.75, 10.95), s08=(10.95, 12.55), s09=(12.55, 13.95), s10=(13.95, 15.35), s11=(15.35, 17.50), s12=(17.50, 20.25), s13=(20.25, 21.85), s14=(21.85, 22.85), s15=(22.85, 23.72), s16=(23.72, 25.65), s17=(25.65, 27.75), s18=(27.75, 30.35), s19=(30.35, 33.20), s20=(33.20, 34.80), s21=(34.80, 36.50), s22=(36.50, 38.60), s23=(38.60, 40.75), s24=(40.75, 45.00), s26=(45.00, 46.49))
LENS = V(0, -.15, EYE); DOOR = V(0, -.5, 1.48); WARM = .35; COLD = .30
NEUT = {k: 0 for k in SMILE}
def grin(sh, keys):
    """Улыбка гостя: доля от SMILE по времени."""
    return {k: [(t, v*w) for t, w in keys] for k, v in SMILE.items()}
def ring_hand(p, w, press=0.0):
    """Правая рука гостя на кнопке звонка (w — доля)."""
    if w > 0: p.hand('R', V(.47, -.315+.02*press, 1.235), V(.50, 1, .12), V(0, .1, -1), None, w); fing(p, 'R', {1: 6*w, 2: 62*w, 3: 70*w, 4: 74*w}, 30*w)
def guest(sh, y, fn, clip_='m_idle_breathe_01', ct=.6, x=0):
    landing(); m = moroz(); perform(m, sh, clip_, ct, (x, y, 0), math.pi, fn); hairlag(m); world((.03, .045, .07), .3); return m

def s01(sh):
    le = K((0, 13), (.5, 13), (1.15, 18.5), (1.6, 19.5)); G = K((0, (.25, -.2, 1.34)), (.10, (.25, -.2, 1.34)), (.24, LENS)); H = K((0, (.09, -.15, 1.53)), (.16, (.09, -.15, 1.53)), (.48, LENS)); tl = K((0, 0), (.45, 0), (1.05, 11), (1.6, 12.5)); hd = K((.42, 1), (.92, 0))
    def fn(p, t): p.lean(le(t)); ring_hand(p, hd(t), K((0, 1), (.3, 1), (.42, 0))(t)); gaze(p, t, G, H, hw=.95); p.rot('Head', Quaternion(V(0, 1, 0), math.radians(-tl(t)))); eyes(p, G(t))
    m = guest(sh, -.66, fn); q_ = [(0, .35), (.55, .40), (1.25, 1.25), (1.6, 1.35)]; mimic(m, sh, **grin(sh, q_)); stache(m, sh, q_); sack((-.52, -1.35, 0), .78, .4); peepcam(sh, [(0, 9.5, 0), (1.6, 10.7, 1.2)]); return COLD
def s02(sh):
    hall(front=False); k = kostya(); b = 2.06; G = K((1.6, (.55, 1.75, 1.05)), (b+.20, (.55, 1.75, 1.05)), (b+.30, DOOR)); H = K((1.6, (.45, 1.6, 1.25)), (b+.28, (.45, 1.6, 1.25)), (b+.62, DOOR)); st_ = K((b+.16, 0), (b+.32, 1), (2.95, .45))
    def fn(p, t): p.lean(-3.4*st_(t)); gaze(p, t, G, H, hw=.9)
    perform(k, sh, 'm_idle_breathe_01', .4, (.13, 2.78, 0), 0, fn); hairlag(k); winks(k, sh, [b+.40]); mimic(k, sh, AK_03_BrowInnerUp=[(1.6, .1), (b+.2, .1), (b+.42, .85), (2.95, .7)], AK_25_JawOpen=[(b+.2, 0), (b+.5, .12), (2.95, .07)], **both('Wide', [(b+.18, 0), (b+.36, 1.3), (2.95, .9)]))
    cam(sh, [(1.6, (-.16, 1.74, 1.52), (.135, 2.78, 1.50)), (2.95, (-.13, 1.86, 1.53), (.135, 2.78, 1.53))], lens=52, fstop=4, shake=.004, focus=(.13, 2.72, 1.62)); world((.05, .07, .12), .35); return WARM
def at_door(sh, ct, y=.545, fn=None, clip_='m_listen_door', x=-.03): k = kostya(); perform(k, sh, clip_, ct, (x, y, 0), 0, fn); hairlag(k); return k
def s03(sh):
    hall(); light('SPOT', (0, .035, EYE), .9, (.75, .92, 1), .004, target=(0, .4, EYE+.005), spot=24, blend=.4); w = K((3.15, 0), (3.85, 1)); G = K((2.95, (0, 0, 1.45)), (3.9, (0, -.6, EYE)))
    def fn(p, t): p.lean(5*w(t)); gaze(p, t, G, hw=.9); eye_at(p, (0, .088, EYE+.008), w(t)); eyes(p, G(t))
    k = at_door(sh, .80, fn=fn); winks(k, sh, [3.38]); mimic(k, sh, AK_03_BrowInnerUp=.45, **both('Squint', [(3.5, 0), (3.95, .55)]))
    light('AREA', (-.80, .05, 1.75), 1.6, (1, .80, .58), .25, target=(0, .25, 1.55)); cam(sh, [(2.95, (-.80, .20, 1.50), (.02, .36, 1.53)), (4.15, (-.72, .15, 1.51), (.03, .20, 1.535))], lens=30, fstop=4, shake=.004, focus=(0, .22, 1.55)); world((.05, .07, .12), .35); return WARM
def s04(sh):
    sk = None; L = K((4.15, (.15, -.5, 1.3)), (4.35, LENS)); up = K((5.30, 0), (5.52, 1), (5.72, 0)); nod = K((4.5, 0), (4.72, 1), (4.98, 0))
    def fn(p, t): u = up(t); p.lean(9+2.5*math.sin(t*1.9)+3*(1-u)+3.5*nod(t)); p.hand('R', V(.075, -1.06, .955+.12*u), V(-.25, .62, -.75), V(-.9, -.1, .2), None, 1); fing(p, 'R', {1: 42, 2: 48, 3: 52, 4: 55}, 30); p.hand('L', V(-.115, -1.05, .935+.12*u), V(.35, .62, -.75), V(.9, -.1, .2), None, 1); fing(p, 'L', {1: 42, 2: 48, 3: 52, 4: 55}, 30); gaze(p, t, L, hw=.95)
    m = guest(sh, -1.28, fn, ct=1.4); sk = sack((-.02, -.99, 0), 1.06, .4, tint=(.46, .50, .60)); light('AREA', (.25, -.25, .95), 1.5, (.80, .92, 1), .35, target=(0, -1.0, .55))
    for f in range(1, sh.N+1): t = sh.t(f); sk.location.z = .12*up(t); sk.rotation_euler[1] = .05*math.sin((t-5.3)*16)*K((5.3, 0), (5.5, 1), (6.2, 0))(t); sk.keyframe_insert('location', frame=f); sk.keyframe_insert('rotation_euler', frame=f)
    mimic(m, sh, **grin(sh, [(4.15, .45), (6.35, .5)])); winks(m, sh, [5.0]); peepcam(sh, [(4.15, 15.2, -9.5), (6.35, 18.4, -12)]); return COLD
def s05(sh):
    W_ = words(6.4, 8.0); SD = (.42, -.12, 1.50); G = K((6.35, LENS), (7.00, LENS), (7.12, SD), (7.50, SD), (7.62, LENS)); HD = K((6.35, LENS), (7.05, LENS), (7.35, (.10, -.14, 1.49)), (7.55, (.10, -.14, 1.49)), (7.95, LENS)); nd = K((6.5, 0), (6.8, 1), (7.1, 0), (7.25, .9), (7.6, .2))
    def fn(p, t): p.lean(15+2.5*nd(t)); gaze(p, t, G, HD, hw=.85); p.rot('Head', Quaternion(V(0, 1, 0), math.radians(5*math.sin((t-6.35)*2.2)))); eyes(p, G(t))
    m = guest(sh, -.70, fn, ct=2.2); lips(m, sh, words(6.4, 8.1), gain=.85); mimic(m, sh, AK_03_BrowInnerUp=[(6.35, .3), (6.8, 1), (8.05, .7)], **{k_: v for k_, v in grin(sh, [(6.35, .3), (7.6, .25), (8.05, .6)]).items() if 'Jaw' not in k_ and 'Lower' not in k_ and 'Upper' not in k_}); winks(m, sh, [7.16]); sack((-.52, -1.35, 0), .78, .4); peepcam(sh, [(6.35, 10.6, .5), (8.05, 11.4, 1)]); return COLD
def s06(sh):
    D_ = hall(); up = K((8.05, 1), (8.75, 1), (9.55, .25)); G = K((8.05, (0, -.6, EYE)), (9.1, (0, -.6, EYE)), (9.3, (.02, -.3, 1.66)))
    def fn(p, t): w = up(t); p.lean(5*w); gaze(p, t, G, hw=.9); eye_at(p, (0, .088, EYE+.008), w); eyes(p, G(t))
    k = at_door(sh, 2.6, fn=fn); winks(k, sh, [8.6]); mimic(k, sh, AK_03_BrowInnerUp=.5)
    cam(sh, [(8.05, (.30, 1.72, .24), (.13, .42, .90)), (9.75, (.27, 1.60, .22), (.13, .42, .88))], lens=24, fstop=5, shake=.005, focus=(.38, .62, .25)); world((.05, .07, .12), .35); return WARM
def s07(sh):
    hall(front=False); w = K((9.75, .55), (10.35, 0)); G = K((9.75, (0, -.6, EYE)), (10.28, (0, -.6, EYE)), (10.40, (.60, -.1, 1.28)), (10.78, (.60, -.1, 1.28)), (10.9, (0, -.6, 1.50))); tl = K((10.05, 0), (10.55, 9), (10.95, 7))
    def fn(p, t): p.lean(5*w(t)-3*(1-w(t))); gaze(p, t, G, lag_=.15, hw=.8); p.rot('Head', Quaternion(V(0, 1, 0), math.radians(tl(t)))); eyes(p, G(t))
    k = at_door(sh, 5.75, fn=fn, y=.60); winks(k, sh, [10.34]); mimic(k, sh, **both('BrowDown', [(9.9, 0), (10.3, 1.0), (10.95, .8)]), **both('Press', [(10.1, 0), (10.5, .6)]), AK_05_BrowOuterUpRight=[(10.0, 0), (10.45, .9)])
    cam(sh, [(9.75, (-.16, -.52, 1.55), (-.035, .40, 1.575)), (10.95, (-.14, -.46, 1.56), (.005, .46, 1.575))], lens=47, fstop=4, shake=.004, focus=(.02, .30, 1.62)); world((.05, .07, .12), .35); return WARM
def twinkle(D_, sh, a=.16):
    tr = D_['tree']; fr = range(1, sh.N+1, 3); ks = [(sh.t(f), 1+a*noise.noise(Vector((f*.13, 3, 0)))*2) for f in fr]; dim(tr['glow'], sh, ks); dim([o for o in tr['lights'] if o.type == 'LIGHT'], sh, ks)
def s08(sh):
    D_ = hall(); twinkle(D_, sh); stool((.10, 4.28, 0)); light('AREA', (.9, 4.2, 2.45), 9, (1, .76, .50), .8, target=(0, 4.5, .4))
    cam(sh, [(10.95, (.52, 2.55, 1.25), (-.06, 4.9, .84)), (12.55, (.44, 2.82, 1.22), (-.06, 4.9, .84))], lens=33, fstop=4, shake=.004, focus=(0, 4.5, .9)); world((.05, .07, .12), .35); return .55
BOOT = V(.40, .50, .10)
def s09(sh):
    hall(); b = 12.80; G = K((12.55, DOOR), (b, DOOR), (b+.14, BOOT)); H = K((12.55, DOOR), (b+.10, DOOR), (b+.62, V(.30, .30, .95)))
    def fn(p, t): p.lean(K((b+.1, 0), (b+.7, 7))(t)); p.look(H(t), .70); eyes(p, G(t), lim=17)
    k = kostya(); perform(k, sh, 'm_idle_breathe_01', 1.2, (.02, 1.30, 0), 0, fn); hairlag(k); winks(k, sh, [b+.06]); mimic(k, sh, AK_03_BrowInnerUp=[(12.55, .3), (b+.3, .5), (b+.7, 1.2)], AK_25_JawOpen=[(b+.4, .02), (13.5, .20)], **both('Wide', [(12.55, .4), (b+.2, .6), (b+.65, 1.7)]), **both('BrowOut', [(b+.2, 0), (b+.7, .6)]))
    cam(sh, [(12.55, (.27, .10, 1.40), (.045, 1.28, 1.53)), (13.95, (.23, .22, 1.35), (.045, 1.16, 1.515))], lens=56, fstop=4, shake=.004, focus=(.05, 1.15, 1.6)); world((.05, .07, .12), .35); light('AREA', (-.55, .30, 1.45), 2.0, (1, .80, .60), .5, target=(.05, 1.2, 1.55)); return .12
def s10(sh):
    hall(); cam(sh, [(13.95, (.14, 1.42, 1.36), (.33, .46, .10)), (15.35, (.22, 1.16, .98), (.385, .53, .15))], lens=38, fstop=5, shake=.008, focus=(.39, .55, .2)); world((.05, .07, .12), .35); return WARM
def s11(sh):
    D_ = hall(); wm_ = water(); bo = D_['val'][0]; dg = bpy.context.evaluated_depsgraph_get(); dg.update(); be = bo.evaluated_get(dg); mi = bo.matrix_world.inverted(); R = bo.matrix_world.to_3x3(); rg = random.Random(2)
    def on(u, a):   # точка на носке валенка: u — вдоль (0 пятка … 1 носок), a — угол сечения от верха
        o = bo.matrix_world@V(0, -.02-.15*u, .05); d = (R@V(math.sin(a), -.12, math.cos(a))).normalized(); ok, h, n_, _ = be.ray_cast(mi@(o+d*.25), (mi.to_3x3()@-d).normalized()); n_ = (R@n_).normalized(); return (bo.matrix_world@h, n_ if n_.dot(d) > 0 else -n_) if ok else (o, V(0, 0, 1))
    for i in range(44): u, a = rg.uniform(-.1, 1.05), rg.gauss(0, .75); h, n_ = on(u, a); q = sphere('bd', rg.choice((.0022, .0030, .0042, .0052)), h+n_*.0008, wm_, seg=16)
    for t0, u, s_ in ((15.45, .62, -1), (16.05, .86, -1), (16.52, .45, -1)):   # капли сбегают по войлоку на пол
        q = sphere('run', .0062, (0, 0, 0), wm_, seg=18)
        for f in range(1, sh.N+1):   # набухает → бежит по войлоку → срывается в лужу
            dt = sh.t(f)-t0; x = max(0, min(1, dt/.55)); h, n_ = on(u+.10*x, s_*(.45+1.35*x**1.7)); g_ = max(0, dt-.55); z = h.z-4.9*g_*g_; q.location = (h.x+n_.x*.002, h.y+n_.y*.002, max(z, .014)); k_ = ss(-.35, 0, dt)*(1 if z > .018 else 0); q.scale = (k_, k_, k_*(1.0+.8*min(1, 2*x))); q.keyframe_insert('location', frame=f); q.keyframe_insert('scale', frame=f)
    for o in list(bpy.data.objects):
        if o.type == 'MESH' and o.data.materials and o.data.materials[0] and o.data.materials[0].name.startswith('snow'): o.hide_render = True
        if o.name.startswith('blob'):   # лужа растёт от своего центра
            c = sum((v.co for v in o.data.vertices), Vector())/len(o.data.vertices)
            for f in (1, sh.N): k_ = 1.0 if f == 1 else 1.45; o.scale = (k_, k_, 1); o.location = (c.x*(1-k_), c.y*(1-k_), 0); o.keyframe_insert('scale', frame=f); o.keyframe_insert('location', frame=f)
    pm = bpy.data.materials['puddle'].node_tree.nodes['Principled BSDF'].inputs; pm['Alpha'].default_value = .78; pm['Base Color'].default_value = (.018, .015, .012, 1); pm['Roughness'].default_value = .02
    for i in range(30): a, q_ = rg.uniform(0, 6.28), rg.uniform(.10, .24); z_ = rg.uniform(.0015, .0042); q = sphere('fd', z_, (.33+q_*math.cos(a), .42+q_*.75*math.sin(a), .0155), wm_, seg=14); q.scale = (1.3, 1.3, .55)
    light('AREA', (.62, 1.35, .42), 3.0, (1, .86, .68), .55, target=(.32, .40, .02)); light('AREA', (-.35, .75, .30), 1.0, (1, .90, .78), .12, target=(.33, .44, .05))
    cam(sh, [(15.35, (.01, .155, .085), (.335, .47, .068)), (17.50, (.09, .135, .095), (.345, .47, .066))], lens=50, fstop=7, shake=.002, focus=(.33, .42, .06)); light('AREA', (-.25, .25, .45), 1.3, (1, .84, .66), .18, target=(.35, .46, .05)); world((.05, .07, .12), .35); return .75
def s12(sh):
    hall(); BT = V(.40, .55, .25); RM = V(-.60, 4.6, 1.30); G = K((17.5, BT), (17.72, BT), (17.84, DOOR), (18.62, DOOR), (18.74, BT), (19.42, BT), (19.55, RM)); H = K((17.5, BT), (17.80, BT), (18.15, DOOR), (18.70, DOOR), (19.05, BT), (19.48, BT), (20.05, RM)); tw = K((19.50, 0), (20.15, 1))
    def fn(p, t): p.lean(3, twist=-26*tw(t)); gaze(p, t, G, H, hw=.80)
    k = kostya(); perform(k, sh, 'm_idle_breathe_02', .5, (-.32, 1.42, 0), 0, fn); hairlag(k); winks(k, sh, [17.80, 19.50], hold=[(17.5, .3), (17.7, .3), (17.85, 0), (18.7, 0), (18.85, .3), (19.4, .3), (19.55, 0)]); mimic(k, sh, AK_03_BrowInnerUp=.8, **both('Wide', [(19.3, 0), (19.8, 1.2)]), AK_25_JawOpen=[(19.4, .04), (19.9, .16)])
    cam(sh, [(17.5, (.16, 3.05, 1.90), (-.08, .95, .93)), (20.25, (.13, 2.80, 1.86), (-.10, .95, .97))], lens=30, fstop=5, shake=.005, focus=(-.2, 1.3, 1.3)); world((.05, .07, .12), .35); return WARM
def lamps(D_): return [D_[k] for k in ('lamp', 'lamp2', 'sconce', 'sconce2')]+[bpy.data.materials['plaf']]
def s13(sh):
    D_ = hall(front=False); o = 20.90; N_ = night(D_); dim(lamps(D_), sh, [(t_, v_*.5) for t_, v_ in off_keys(o)]); dim(N_+[D_['moon']], sh, [(20.25, .35), (o, .35), (o+.6, 1.35)]); fl = light('AREA', (-.5, -.6, 1.9), 38, (.42, .58, 1), .8, target=(.1, 1.9, 1.3)); dim(fl, sh, [(20.25, 0), (o, 0), (o+.5, 1)]); twinkle(D_, sh); LP = V(-.05, 1.35, 2.45)
    G = K((20.25, DOOR), (20.72, DOOR), (20.84, LP), (21.35, LP), (21.48, (-.3, -.4, 1.45))); H = K((20.25, DOOR), (20.78, DOOR), (21.10, LP), (21.42, LP), (21.80, (-.3, -.4, 1.5))); st_ = K((20.64, 0), (20.80, .5), (o+.10, .5), (o+.26, 1), (21.85, .4))
    HU = K((o+.06, 0), (o+.32, .92), (21.4, .88), (21.85, .70))   # руки сами поднимаются
    def fn(p, t):
        p.lean(-4.5*st_(t)); p.bend('L Clavicle', (0, 1, 0), 5*st_(t)); p.bend('R Clavicle', (0, 1, 0), -5*st_(t)); hu = HU(t)
        if hu > 0: p.hand('L', V(.29, 1.63, 1.27), V(-.10, -.35, 1), V(.9, -.45, .1), V(.45, .35, -1), hu); p.hand('R', V(-.10, 1.66, 1.21), V(.10, -.35, 1), V(-.9, -.45, .1), V(-.45, .35, -1), hu)
        gaze(p, t, G, H, hw=.62)
    k = kostya(); perform(k, sh, 'm_idle_breathe_01', 1.0, (.10, 2.05, 0), 0, fn); hairlag(k); winks(k, sh, [o+.10]); mimic(k, sh, AK_03_BrowInnerUp=[(20.7, .4), (o+.3, 1)], AK_25_JawOpen=[(20.8, .03), (o+.3, .2)], **both('Wide', [(20.7, .3), (o+.25, 1.5)]))
    cam(sh, [(20.25, (-.22, -.50, 1.22), (.06, 2.1, 1.30)), (21.85, (-.18, -.30, 1.24), (.06, 2.1, 1.34))], lens=35, fstop=4.5, shake=.006, focus=(.1, 2.0, 1.5)); world((.05, .07, .12), .45); return .55
def s14(sh):
    D_ = hall(lamp=.0); o = 22.18; N_ = night(D_, 1.5); tr = D_['tree']; dim([tr['glow']]+[x for x in tr['lights'] if x.type == 'LIGHT'], sh, off_keys(o)); dim(N_+[D_['moon']], sh, [(21.85, .5), (o, .5), (o+.45, 1.7)]); stool((.10, 4.28, 0))
    cam(sh, [(21.85, (.34, 3.72, 1.02), (-.24, 5.0, 1.24)), (22.85, (.30, 3.82, 1.04), (-.25, 5.0, 1.27))], lens=33, fstop=4, shake=.005, focus=(-.3, 4.8, 1.5)); world((.05, .07, .12), .45); return .6
def s15(sh):
    D_ = kitchen(); o = 23.12; dim([D_[x] for x in ('lamp', 'lamp2', 'lamp3')]+[D_['shade']], sh, off_keys(o)[2:]); dim(D_['night']+[D_['moon']], sh, [(22.85, .3), (o, .3), (o+.4, 1.3)])
    cam(sh, [(22.85, (.36, -2.45, 1.45), (.16, .6, 1.16)), (23.72, (.33, -2.28, 1.43), (.15, .6, 1.17))], lens=29, fstop=5, shake=.005, focus=(0, .4, 1.2)); world((.05, .07, .12), .45); return .35
def s16(sh):
    D_ = kitchen(); [setattr(D_[x].data, 'energy', 0) for x in ('lamp', 'lamp2', 'lamp3')]; D_['shade'].node_tree.nodes['Principled BSDF'].inputs['Emission Strength'].default_value = 0; dim(D_['night']+[D_['moon']], sh, [(23.72, 1.5)]); o = 24.62; dim(D_['led'], sh, [(23.72, 1), (o, 1), (o+.03, .2), (o+.10, .6), (o+.16, 0)]); e = D_['fridge']; l0 = e.location.copy(); r0 = [m.rotation_euler[1] for m in D_['mag']]
    for f in range(1, sh.N+1):   # мотор дрожит, на остановке — последний толчок
        t = sh.t(f); a = .0006 if t < o-.12 else (.0055*math.exp(-(t-o+.12)/.14)); e.location = l0+V(a*math.sin(f*2.4), 0, 0); e.rotation_euler[1] = a*.5*math.sin(f*2.4+1); e.keyframe_insert('location', frame=f); e.keyframe_insert('rotation_euler', frame=f)
        for i, m in enumerate(D_['mag']): m.rotation_euler[1] = r0[i]+(.10+.03*i)*ss(o-.10, o+.05, t)*(1+.5*math.exp(-max(0, t-o)/.15)*math.sin((t-o)*40)); m.keyframe_insert('rotation_euler', frame=f)
    light('AREA', (-.55, -1.6, 1.9), 3.5, (.45, .62, 1), .7, target=(-.75, .3, 1.4)); cam(sh, [(23.72, (-.30, -1.15, 1.42), (-.72, .30, 1.34)), (25.65, (-.46, -.72, 1.50), (-.74, .30, 1.46))], lens=36, fstop=4, shake=.004, focus=(-.75, .27, 1.5)); world((.05, .07, .12), .45); return .6
def dark(D_, k=1.0):
    """Прихожая без света."""
    for o in lamps(D_)[:4]: o.data.energy = 0
    bpy.data.materials['plaf'].node_tree.nodes['Principled BSDF'].inputs['Emission Strength'].default_value = 0; tr = D_['tree']; tr['glow'].node_tree.nodes['Principled BSDF'].inputs['Emission Strength'].default_value = 0
    for o in tr['lights']:
        if o.type == 'LIGHT': o.data.energy = 0
    D_['moon'].data.energy *= 1.7; world((.05, .07, .12), .45); return night(D_, k)
def s17(sh):
    D_ = hall(); dark(D_, 1.0); s = slit(1.5)
    for i, o in enumerate(s['feet']):   # гость переступает: тени ног подходят к двери
        x0 = o.location.x; X = K((25.65, x0-.36), (26.10+.28*i, x0-.36), (26.45+.28*i, x0-.02), (27.2, x0-.02), (27.45, x0+.015)); W_ = K((25.65, .6), (26.1+.28*i, .6), (26.45+.28*i, 1.25))
        for f in range(1, sh.N+1): o.location.x = X(sh.t(f)); o.scale.x = W_(sh.t(f)); o.keyframe_insert('location', frame=f); o.keyframe_insert('scale', frame=f)
    dim(s['pin'], sh, [(25.65, 1), (26.72, 1), (26.86, 0)]); n = s['beam'].data.materials[0].node_tree; m3 = [x for x in n.nodes if x.type == 'MATH' and x.operation == 'MULTIPLY' and not x.inputs[1].is_linked][0]; b = m3.inputs[1].default_value
    for t, v in ((25.65, b), (26.72, b), (26.86, 0)): m3.inputs[1].default_value = v; m3.inputs[1].keyframe_insert('default_value', frame=sh.f(t))
    cam(sh, [(25.65, (-.34, 1.95, 1.18), (.03, .0, .78)), (27.75, (-.20, 1.30, .74), (.05, 0, .50))], lens=31, fstop=5, shake=.005, focus=(0, .1, .6)); light('AREA', (-.5, 1.5, 2.1), 3.2, (.45, .62, 1), .8, target=(.1, .05, .9)); return .75
def palms(p, w=1.0, L=(.25, .050, 1.16), R=(-.30, .055, 1.20)):
    """Обе ладони лежат на двери."""
    p.hand('L', V(*L), V(.12, -.10, 1), V(1, .0, -.1), V(1, .6, -.8), w); p.hand('R', V(*R), V(-.12, -.10, 1), V(-1, .0, -.1), V(-1, .6, -.8), w)
def s18(sh):
    D_ = hall(); dark(D_, 1.0); slit(1.2)['beam'].hide_render = True; EAR = V(.62, .16, 1.50); G = K((27.75, (-.5, .30, 1.35)), (28.75, (-.5, .30, 1.35)), (28.86, (-.55, .1, 1.62)), (29.24, (-.55, .1, 1.62)), (29.36, (-.9, 1.35, 1.40)))
    E_ = K((27.75, (-.02, .27, 1.545)), (28.35, (-.055, .185, 1.540)), (29.22, (-.055, .185, 1.540)), (29.50, (-.015, .300, 1.560)), (30.35, (-.02, .285, 1.555)))
    def fn(p, t): p.lean(3, twist=-28); p.look(V(-.75, .20, 1.51), .9, maxdeg=52); eyes(p, G(t), lim=34); eye_at(p, E_(t)+V(0, 0, .004*math.sin(t*2)), 1); palms(p)
    k = at_door(sh, 3.0, fn=fn); winks(k, sh, [28.05, 29.30]); mimic(k, sh, AK_03_BrowInnerUp=[(27.75, .4), (29.2, .5), (29.55, 1.2)], AK_25_JawOpen=[(29.2, .02), (29.6, .20)], **both('Wide', [(27.75, .2), (29.2, .3), (29.48, 1.7)]))
    light('AREA', (-.78, .45, 1.15), 3.0, (.60, .80, 1), .25, target=(0, .2, 1.52)); light('AREA', (-.05, .10, .25), 1.6, (.66, .86, 1), .3, target=(-.1, .2, 1.5))
    cam(sh, [(27.75, (-.80, .50, 1.46), (-.01, .26, 1.49)), (30.35, (-.66, .44, 1.50), (-.01, .26, 1.53))], lens=36, fstop=4, shake=.004, focus=(-.06, .18, 1.55)); return 1.0
def s19(sh):
    G = K((30.35, LENS), (31.50, LENS), (31.62, (.5, -.3, 1.55)), (31.92, (.5, -.3, 1.55)), (32.04, LENS)); hw = K((31.62, 0), (32.16, 1)); le = K((30.35, 15), (31.0, 19), (33.2, 20.5))
    def fn(p, t):
        p.lean(le(t)); gaze(p, t, G, lag_=.16, hw=.9); w = hw(t)
        if w > 0: m = p.pos('MBottomLip')*.5+p.pos('MUpperLip')*.5; p.hand('R', m+V(.030, .045, -.165), V(-.10, .05, 1), V(-.25, 1, .05), (-.5, .3, -1), w); fing(p, 'R', {1: 3*w, 2: 78*w, 3: 84*w, 4: 88*w}, 45*w)
    m = guest(sh, -.72, fn, ct=3.2); lips(m, sh, words(30.6, 33), gain=.9); mimic(m, sh, AK_03_BrowInnerUp=[(30.35, .4), (31.0, .9), (33.2, .6)], **{k_: v for k_, v in grin(sh, [(30.35, .2), (32.2, .25), (33.2, .7)]).items() if 'Jaw' not in k_ and 'Lower' not in k_ and 'Upper' not in k_}); peepcam(sh, [(30.35, 11.2, .5), (33.2, 13.2, 1)]); return COLD
def s20(sh):
    D_ = hall(); dark(D_, 1.1); slit(1.0)['beam'].hide_render = True; R_ = V(-.15, 5.0, 1.45); S1 = V(.9, .9, 1.45); G = K((33.2, (-.3, .0, 1.5)), (33.55, (-.3, 0, 1.5)), (33.68, S1), (34.05, S1), (34.20, (.30, 4, 1.45))); tw = K((33.62, 0), (34.35, 1)); hh = K((33.60, (-.2, -.4, 1.5)), (33.98, S1), (34.45, (.55, 2.2, 1.46)))
    def fn(p, t): w = tw(t); p.lean(3-2*w, twist=44*w); p.look(hh(t), .95, maxdeg=78); eyes(p, G(t), lim=34)
    k = at_door(sh, 3.4, fn=fn, y=.60); winks(k, sh, [33.72]); mimic(k, sh, AK_03_BrowInnerUp=[(33.2, .8), (34.5, 1.3)], AK_25_JawOpen=[(33.9, .05), (34.5, .18)], **both('Wide', [(33.5, .6), (34.5, 1.6)]))
    light('AREA', (.55, 2.1, 1.1), 5.0, (.50, .70, 1), .35, target=(0, .5, 1.5)); cam(sh, [(33.2, (.50, 1.52, 1.47), (-.02, .48, 1.49)), (34.8, (.46, 1.40, 1.49), (.02, .48, 1.53))], lens=40, fstop=4, shake=.005, focus=(0, .5, 1.6)); return 1.0
def s21(sh):
    D_ = hall(); dark(D_, .0)   # только окно и слабый отсвет стены: ёлка — чёрная фигура в шапке
    light('AREA', (-.35, 6.05, 2.25), 13, (.40, .58, 1), .9, target=(-.32, 6.85, 1.45)); light('AREA', (.75, 5.9, 1.80), 5.5, (.50, .66, 1), .3, target=(-.30, 5.0, 1.64))
    o = cam(sh, [(34.8, (.16, 1.30, 1.50), (-.26, 5.0, 1.50)), (36.5, (.08, 1.95, 1.49), (-.28, 5.0, 1.50))], lens=60, fstop=.8, shake=.010, focus=(-.3, 4.9, 1.4)); FD = K((34.8, 1.05), (35.4, 1.12), (36.5, 1.50))
    for f in range(1, sh.N+1): o.data.dof.focus_distance = FD(sh.t(f)); o.data.dof.keyframe_insert('focus_distance', frame=f)   # глаз не привык к темноте: фигура мутная
    return 1.1
def s22(sh):
    D_ = hall(); dark(D_, 1.0); slit(1.0)['beam'].hide_render = True; KN = V(.37, .026, 1.24); tu = K((37.95, 0), (38.35, 1)); w = K((36.5, 0), (37.25, .82), (37.45, .78), (37.80, 1)); P0 = V(.24, .30, 1.06); k_ = D_['knob']
    for f in range(1, sh.N+1): k_.rotation_euler[1] = math.radians(-34)*tu(sh.t(f)); k_.keyframe_insert('rotation_euler', frame=f)
    def fn(p, t):
        u = w(t); p.lean(5); tr_ = .0022*math.sin(t*47)*(1-tu(t)); g = P0.lerp(KN+V(0, .012, 0), u)+V(tr_, 0, tr_); a = math.radians(-34)*tu(t); op = 1-K((37.5, 0), (37.84, 1))(t); p.pinch('L', g, V(.18, -1, .10), V(math.sin(a), .0, -math.cos(a)), index=50-30*op, others=56-34*op, thumb=2+10*op, adduct=45-28*op)
    k = at_door(sh, 3.6, fn=fn, y=.60, x=.05); print('QA щепоть: промах', round(k['pose'].err*1000, 1), 'мм')
    light('AREA', (.72, .75, 1.75), 3.5, (.52, .72, 1), .25, target=(.37, .03, 1.24)); cam(sh, [(36.5, (.80, .38, 1.43), (.315, .07, 1.215)), (38.6, (.76, .33, 1.40), (.335, .05, 1.232))], lens=42, fstop=5.6, shake=.003, focus=(.36, .05, 1.235)); return .85
def s23(sh):
    D_ = hall(front=False); dark(D_, 1.0); sp = light('SPOT', (0, -.10, EYE), 2.2, (.78, .93, 1), .003, target=(0, .4, EYE+.004), spot=13, blend=.35); w = K((38.6, 0), (39.95, 1)); G = K((38.6, (0, -.5, 1.47)), (39.6, (0, -.6, EYE)))
    def fn(p, t): p.lean(5); gaze(p, t, G, hw=.92); eye_at(p, V(.032, .34, 1.50).lerp(V(.032, .135, EYE+.002), w(t)), 1); eyes(p, G(t))
    k = at_door(sh, 3.2, fn=fn); winks(k, sh, [39.15]); mimic(k, sh, AK_03_BrowInnerUp=.9, **both('Wide', [(38.6, .5), (40.1, 1.2), (40.75, 1.4)]))
    light('AREA', (-.35, -.35, 1.45), .8, (.55, .75, 1), .3, target=(0, .3, 1.5)); cam(sh, [(38.6, (-.045, -.50, 1.50), (.0, .25, 1.515)), (40.75, (-.03, -.42, 1.51), (.005, .2, 1.522))], lens=78, fstop=5, shake=.002, focus=(0, .05, EYE)); FD = K((38.6, .83), (39.95, .585), (40.75, .555)); o = S().camera
    for f in range(1, sh.N+1): o.data.dof.focus_object = None; o.data.dof.focus_distance = FD(sh.t(f)); o.data.dof.keyframe_insert('focus_distance', frame=f)   # фокус ведёт глаз от начала плана
    return .80
def s24(sh):
    G = K((40.75, LENS), (45, LENS)); sm = [(40.75, 0), (41.66, 0), (42.40, 1.15), (43.2, 1.45), (45, 1.45)]
    le = K((41.66, 0), (42.55, 11), (42.9, 11), (43.6, 1))
    def fn(p, t): p.lean(le(t)); gaze(p, t, G, hw=.95); p.rot('Head', Quaternion(V(0, 1, 0), math.radians(K((41.7, 0), (42.6, 9))(t)))); eyes(p, G(t))
    m = guest(sh, -1.30, fn); footlight(); wet([(.13, -1.14, .10), (-.14, -1.18, .12), (0, -1.34, .16), (.3, -1.6, .07), (.10, -1.75, .06)]); sack((.50, -1.50, 0), .78, .4); mimic(m, sh, **grin(sh, sm)); stache(m, sh, sm)
    p = m['pose']   # пальцы ног: шевельнулись дважды
    for sd, d in (('L', 0), ('R', .22)):
        b = m['arm'].pose.bones[f'Bip01 {sd} Toe0']; fc = [c for c in lib.fcurves(m['arm']) if c.data_path == b.path_from_id('rotation_quaternion')]; q0 = b.rotation_quaternion.copy(); tw = K((43.95+d, 0), (44.08+d, 1), (44.22+d, 0), (44.34+d, .7), (44.5+d, 0))
        for f in range(1, sh.N+1):
            S().frame_set(f); q = Quaternion([c.evaluate(f) for c in sorted(fc, key=lambda c: c.array_index)])@Quaternion(V(0, 0, 1), math.radians(13*tw(sh.t(f))))
            for c in fc: c.keyframe_points[f].co.y = q[c.array_index]
    peepcam(sh, [(40.75, 24, -2), (41.5, 25, -1.5), (42.65, 34, -2.5), (42.95, 34, -3), (43.66, 25, -52), (45, 31, -55)]); return COLD
def s26(sh):
    le = K((45, 15), (45.5, 17.5), (46.2, 13), (46.49, 13)); G = K((45, LENS), (45.72, LENS), (45.84, (.25, -.2, 1.34))); H = K((45, LENS), (45.80, LENS), (46.15, (.09, -.15, 1.53))); hd = K((45.45, 0), (46.10, 1)); pr = K((46.14, 0), (46.22, 1))
    def fn(p, t): p.lean(le(t)); ring_hand(p, hd(t), pr(t)); gaze(p, t, G, H, hw=.95)
    m = guest(sh, -.66, fn, ct=.6); q_ = [(45, 1.4), (45.7, 1.3), (46.49, .35)]; mimic(m, sh, **grin(sh, q_)); stache(m, sh, q_); sack((-.52, -1.35, 0), .78, .4); peepcam(sh, [(45, 11.2, 1), (46.49, 9.5, 0)]); return COLD

if __name__ == '__main__':
    name, W, spp, a3 = sys.argv[1], int(sys.argv[2]), int(sys.argv[3]), sys.argv[4]; sh = Shot(name, *T[name]); t0 = time.time(); reset(W, W*16//9, spp); ex = globals()[name](sh); S().view_settings.exposure = ex+float(os.environ.get('DEXP', 0)); out = os.environ.get('OUT', 'mz_')+name; i, n = map(int, os.environ.get('PART', '0/1').split('/'))
    fr = [min(sh.N, max(1, int(x))) for x in a3.split(',')] if ',' in a3 else list(range(1, sh.N+1, int(a3)))
    if os.environ.get('PC'): fr = [max(1, round(sh.N*int(x)/100)) for x in os.environ['PC'].split(',')]
    t1 = time.time(); fr = [f for j, f in enumerate(fr) if j % n == i and not os.path.exists(D+f'fr/{out}/{f:04d}.jpg')]; render(out, 1, sh.N, frames=fr) if fr else None; print(f'{name}: {sh.N} кадров, сборка {t1-t0:.0f} с, рендер {len(fr)} за {time.time()-t1:.0f} с', flush=True)
