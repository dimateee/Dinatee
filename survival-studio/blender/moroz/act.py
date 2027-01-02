"""Постановка: дорожки по времени, взгляд «глаза → голова → корпус», запаздывание волос и бороды, губы по словам, свет по ключам."""
from set import *
from move import *
import pose, json
pose.LOOK_HEAD = True
EP = os.path.normpath(os.path.join(os.path.dirname(os.path.abspath(__file__)), '../../episodes/moroz-1/'))
V = lambda *a: Vector(a)
class Shot:
    """Кадры плана 1…N; время — по озвучке."""
    def __init__(s, name, t0, t1): s.name, s.t0, s.t1 = name, t0, t1; s.N = round(t1*30)-round(t0*30); s.b = round(t0*30)
    def t(s, f): return (s.b+f-1)/30
    def f(s, t): return t*30-s.b+1
def K(*keys):
    """Дорожка [(время, значение)…] с мягкими разгонами; значения — числа или точки."""
    ks = [(t, Vector(v) if isinstance(v, (tuple, list)) else v) for t, v in keys]
    def f(t):
        if t <= ks[0][0]: return ks[0][1]
        for (a, va), (b, vb) in zip(ks, ks[1:]):
            if t <= b: u = smooth((t-a)/(b-a)); return va.lerp(vb, u) if isinstance(va, Vector) else va+(vb-va)*u
        return ks[-1][1]
    return f
# ---------- актёр ----------
def perform(av, sh, clip_, ct, root, rz=0, fn=None, speed=1.0, still=True):
    """Клип как основа, поверх — fn(p, t). Стопы в опоре закреплены."""
    p, seq = sample(av, clip_, ct, sh.N, speed); iv = {'L': [], 'R': []}
    if still: seq, iv = plant(p, seq)
    av['iv'] = iv; commit(av, p, seq, Vector(root), rz, (lambda p, f: fn(p, sh.t(f))) if fn else None); slide(av, 1, sh.N)
    if getattr(p, 'miss', 0) > .004: print(f"QA {av['name']}: рука не дотянулась на {p.miss*100:.1f} см", flush=True)
    return p
def eyes(p, target, w=1.0, lim=27):
    fw = p.facing(); hd = p.W['Bip01 Head']@p.rest['Bip01 Head'].inverted()
    for s in 'LR':
        for k in p.sub[f'Bip01 {s}Eye']: p.W[k] = hd@p.rest[k]   # сброс: второй вызов за кадр не удваивает поворот
    for s in 'LR': d = (Vector(target)-p.pos(f'{s}Eye')).normalized(); q = pose.quat_between(fw, d); p.rot(f'{s}Eye', Quaternion(q.axis, min(q.angle, math.radians(lim))*w))
def turn(p, H, t, w=.85, T=.40, maxdeg=65, lag_=.05):
    """Поворот головы за время ≈T: усредняем углы на цель за последние T секунд — рывка не бывает, даже если цель проскакивает мимо лица."""
    e = (p.pos('LEye')+p.pos('REye'))/2; fw = p.facing(); fy = math.atan2(fw.x, fw.y); a = b = W = 0; n = 17
    for i in range(n):
        u = i/(n-1); k = min(1, .15+math.sin(math.pi*min(u, 1-u)/.5)) if 0 < u < 1 else .15; d = Vector(H(t-lag_-u*T))-e
        y = (math.atan2(d.x, d.y)-fy+math.pi)%(2*math.pi)-math.pi; q = math.atan2(d.z, math.hypot(d.x, d.y)); a += k*max(-math.radians(maxdeg), min(math.radians(maxdeg), y)); b += k*q; W += k
    a = a/W+fy; b /= W; p.look(e+Vector((math.sin(a)*math.cos(b), math.cos(a)*math.cos(b), math.sin(b)))*3, w, maxdeg=maxdeg)
def gaze(p, t, G, H=None, lag_=.13, hw=.85, T=None, maxdeg=65):
    """Сначала глаза (G), голова догоняет (H или та же точка с опозданием). T — плавный поворот головы за T секунд вслед за глазами."""
    if T: turn(p, G, t, hw, T, maxdeg); eyes(p, G(t)); return
    p.look((H or (lambda q: G(q-lag_)))(t), hw); eyes(p, G(t))
def eye_at(p, target, w=1.0, feet=True):
    """Корпус подаётся так, чтобы глаз оказался в точке."""
    e = (p.pos('LEye')+p.pos('REye'))/2; d = (Vector(target)-e)*w; p.shift(d, feet)
def fing(p, sd, amt, thumb=None):
    """Сгиб отдельных пальцев: {1: указательный … 4: мизинец}."""
    for fi, a_ in amt.items():
        for j, k in (('', .9), ('1', 1.1), ('2', .8)): _, f, ac, pn = p.palm(sd); p.rot(f'{sd} Finger{fi}{j}', Quaternion(f.cross(pn).normalized(), math.radians(a_*k)))
    if thumb is not None:
        for j in ('1', '2'): _, f, ac, pn = p.palm(sd); p.rot(f'{sd} Finger0{j}', Quaternion(f.cross(pn).normalized(), math.radians(thumb*.6)))
def lag(av, o, bone, pivot, k=.34, gain=.6, lim=7):
    """Волосы и борода догоняют голову на 2–4 кадра."""
    p = av['pose']; base = o.matrix_basis.copy(); pv = base@Vector(pivot); F = None; o.rotation_mode = 'QUATERNION'; pq = None
    for f, W, _ in p.keys:
        H = W['Bip01 '+bone].to_quaternion(); F = H.copy() if F is None else F.slerp(H, k); D = H.inverted()@F
        if D.w < 0: D.negate()
        R = Quaternion(D.axis, min(D.angle, math.radians(lim))*gain) if D.angle > 1e-5 else Quaternion(); m = Matrix.Translation(pv)@R.to_matrix().to_4x4()@Matrix.Translation(-pv)@base; l, q, s_ = m.decompose()
        if pq and pq.dot(q) < 0: q.negate()
        pq = q; o.location, o.rotation_quaternion, o.scale = l, q, s_; o.keyframe_insert('location', frame=f); o.keyframe_insert('rotation_quaternion', frame=f)
def stache(av, sh, keys, up=.009, wide=.10):
    """Усы едут вверх вместе с верхней губой: улыбка формами лица кость не двигает."""
    o = bpy.data.objects['mustache']; B = av['arm'].data.bones['Bip01 MUpperLip']; rest = av['arm'].matrix_world@B.matrix_local; tail = Matrix.Translation((0, B.length, 0)); P = (rest@tail).inverted(); base = o.matrix_basis.copy(); w0 = P.inverted()@base; o.rotation_mode = 'QUATERNION'; c = Vector((0, 0, 0)); c = sum((w0@Vector(b) for b in o.bound_box), c)/8
    for t, w in keys:
        w = min(w, 1.3); m = P@Matrix.Translation((0, -.002*w, up*w))@Matrix.Translation(c)@Matrix.Diagonal((1+wide*w, 1, 1, 1))@Matrix.Translation(-c)@w0; l, q, s_ = m.decompose(); o.location, o.rotation_quaternion, o.scale = l, q, s_
        for n in ('location', 'rotation_quaternion', 'scale'): o.keyframe_insert(n, frame=sh.f(t))
def hairlag(av):
    if av['name'] == 'Костя': lag(av, av['hair'], 'Head', (0, .01, 1.72), gain=.42, lim=6)
    else: lag(av, av['beard'], 'MJaw', (0, -.085, 1.60), gain=.75, lim=9)
def mimic(av, sh, **ks):
    """Мимика: имя формы → [(время, вес)] или число."""
    face(av, **{k: ([(sh.f(t), v) for t, v in v_] if isinstance(v_, (list, tuple)) else v_) for k, v_ in ks.items()})
def both(k, v): L = {'Blink': ('AK_09_EyeBlinkLeft', 'AK_10_EyeBlinkRight'), 'Wide': ('AK_21_EyeWideLeft', 'AK_22_EyeWideRight'), 'Squint': ('AK_19_EyeSquintLeft', 'AK_20_EyeSquintRight'), 'BrowDown': ('AK_01_BrowDownLeft', 'AK_02_BrowDownRight'), 'BrowOut': ('AK_04_BrowOuterUpLeft', 'AK_05_BrowOuterUpRight'), 'Press': ('AK_36_MouthPressLeft', 'AK_37_MouthPressRight'), 'Frown': ('AK_30_MouthFrownLeft', 'AK_31_MouthFrownRight'), 'Stretch': ('AK_46_MouthStretchLeft', 'AK_47_MouthStretchRight')}[k]; return {n: v for n in L}
def winks(av, sh, ts, hold=0.0, amt=1.3):
    """Моргания; hold — прикрытые веки при взгляде вниз: [(t, вес)] или 0."""
    h = K(*hold) if hold else (lambda t: 0.0); fr = sorted({1, sh.N}|{int(round(sh.f(t)))+d for t in ts for d in (-2, 0, 1, 4)}|({int(round(sh.f(t))) for t, _ in hold} if hold else set())); pk = {int(round(sh.f(t)))+d for t in ts for d in (0, 1)}
    for f in fr:
        for n in ('AK_09_EyeBlinkLeft', 'AK_10_EyeBlinkRight'): face(av, **{n: [(f, amt if f in pk else h(sh.t(f)))]})
VIS = {**dict.fromkeys('ая', ('AA_VI_10_aa', 1)), **dict.fromkeys('эе', ('AA_VI_11_E', 1)), **dict.fromkeys('иый', ('AA_VI_12_I', 1)), **dict.fromkeys('оё', ('AA_VI_13_O', 1)), **dict.fromkeys('ую', ('AA_VI_14_U', 1)), **dict.fromkeys('пбм', ('AA_VI_01_PP', 1)), **dict.fromkeys('фв', ('AA_VI_02_FF', .9)), **dict.fromkeys('тд', ('AA_VI_04_DD', .7)), **dict.fromkeys('кгх', ('AA_VI_05_KK', .7)), **dict.fromkeys('чшщж', ('AA_VI_06_CH', .9)), **dict.fromkeys('сзц', ('AA_VI_07_SS', .8)), **dict.fromkeys('нл', ('AA_VI_08_nn', .7)), 'р': ('AA_VI_09_RR', .8)}
def lips(av, sh, words, gain=1.1):
    """Губы по буквам: каждая буква занимает свою долю слова, формы перетекают."""
    seq = []
    for w in words:
        L_ = [c for c in w['word'].lower() if c in VIS]; ws = [1.7 if c in 'аяэеиыоёую' else .8 for c in L_]; t = w['start']; k = (w['end']-w['start'])/sum(ws)
        for c, q in zip(L_, ws): seq.append((t+q*k/2, *VIS[c])); t += q*k
        seq.append((w['end']+.05, None, 0))
    seq = [(words[0]['start']-.06, None, 0)]+seq; names = {n for _, n, _ in seq if n}
    for n in names: face(av, **{n: [(sh.f(t), (g*gain if m == n else 0)) for t, m, g in seq]})
def words(a, b): return [w for w in json.load(open(EP+'/words.json'))['words'] if a <= w['start'] < b]
# ---------- свет ----------
def dim(x, sh, keys):
    """Яркость лампы или светящегося материала по ключам (доля от исходной), линейно."""
    for o in (x if isinstance(x, (list, tuple)) else [x]):
        if isinstance(o, bpy.types.Material): i = o.node_tree.nodes['Principled BSDF'].inputs['Emission Strength']; base = i.default_value; idb = o.node_tree; put_ = lambda v, f: (setattr(i, 'default_value', base*v), i.keyframe_insert('default_value', frame=f))
        elif o.type == 'LIGHT': base = o.data.energy; idb = o.data; put_ = lambda v, f: (setattr(o.data, 'energy', base*v), o.data.keyframe_insert('energy', frame=f))
        else: continue
        for t, v in keys: put_(v, sh.f(t))
        for fc in lib.fcurves(idb):
            for kp in fc.keyframe_points: kp.interpolation = 'LINEAR'
def off_keys(t, pre=True):
    """Лампа моргнула и погасла."""
    return ([(t-.30, 1), (t-.27, .25), (t-.20, .9), (t-.13, .35), (t-.07, 1)] if pre else [(t-.03, 1)])+[(t, 1), (t+.034, .12), (t+.12, .02), (t+.20, 0)]
def cam(sh, keys, **k): return camera([(sh.f(t), *r) for t, *r in keys], **k)
def peepcam(sh, keys, x=0):
    """keys: [(время, фокус, наклон°)]"""
    o = peep(keys[0][1], tilt=keys[0][2], x=x); F = K(*[(t, f) for t, f, _ in keys]); T = K(*[(t, a) for t, _, a in keys])
    for f in range(1, sh.N+1): t = sh.t(f); o.data.fisheye_lens = F(t); o.data.keyframe_insert('fisheye_lens', frame=f); o.rotation_euler[0] = math.pi/2+math.radians(T(t)+.25*noise.noise(Vector((t*1.3, 2, 0)))); o.rotation_euler[2] = math.pi+math.radians(.3*noise.noise(Vector((t*1.1, 7, 0)))); o.keyframe_insert('rotation_euler', frame=f)
    return o
# ---------- добавки к декорациям ----------
def water():
    """Капля без преломления: прозрачная середина, блик и тёмный край."""
    m = bpy.data.materials.new('water'); m.use_nodes = True; n = m.node_tree; n.nodes.clear(); N_ = n.nodes.new; L_ = n.links.new; o = N_('ShaderNodeOutputMaterial'); lw = N_('ShaderNodeLayerWeight'); lw.inputs[0].default_value = .42; t = N_('ShaderNodeBsdfTransparent'); rp = N_('ShaderNodeValToRGB'); rp.color_ramp.elements[0].color = (.90, .88, .85, 1); rp.color_ramp.elements[1].color = (.30, .27, .24, 1); L_(lw.outputs['Facing'], rp.inputs[0]); L_(rp.outputs[0], t.inputs[0]); g = N_('ShaderNodeBsdfGlossy'); g.inputs['Roughness'].default_value = .06; g.inputs[0].default_value = (1, 1, 1, 1)
    mx = N_('ShaderNodeMixShader'); mr = N_('ShaderNodeMapRange'); mr.inputs[3].default_value = .10; mr.inputs[4].default_value = .60; L_(lw.outputs['Fresnel'], mr.inputs[0]); L_(mr.outputs[0], mx.inputs[0]); L_(t.outputs[0], mx.inputs[1]); L_(g.outputs[0], mx.inputs[2]); L_(mx.outputs[0], o.inputs[0]); return m
def stool(loc):
    w = tex_mat('WoodFloor051', scale=.5, rough=.45, bump=.3, tint=(.80, .62, .45)); e = empty('stool', loc); P = [cyl('seat', .165, .030, (0, 0, .455), w, seg=48), cyl('seat2', .150, .018, (0, 0, .434), w, seg=48)]
    for i in range(4): a = math.pi/4+i*math.pi/2; c = cyl('leg', .017, .45, (math.cos(a)*.135, math.sin(a)*.135, .222), w, r2=.014, seg=20); c.rotation_euler = (math.sin(a)*.11, -math.cos(a)*.11, 0); P.append(c)
    for a in (0, math.pi/2): c = cyl('bar', .009, .25, (0, 0, .17+.02*(a > 0)), w, rot=(math.pi/2, 0, a+math.pi/4), seg=14); P.append(c)
    for p in P: p.parent = e
    return e
def night(D_, k=1.0):
    """Ночь в квартире: лунный свет из комнаты, слабый холодный отсвет в прихожей."""
    c = (.40, .57, 1); N = [light('AREA', (-.45, 1.2, 2.45), 3.2*k, c, .9, target=(.05, 1.0, 0)), light('AREA', (-1.5, 4.3, 2.3), 9*k, c, .8, target=(-.3, 5.2, .9)), light('AREA', (-1.2, 6.0, 2.35), 16*k, c, .5, target=(-.45, 6.8, 1.1)), light('AREA', (.35, 3.3, 2.35), 9*k, c, .6, target=(.1, 1.0, .9))]; D_['night'] = N; return N
def soft_shadow():
    """Тень ступни в щели: плотная середина, края тают."""
    m = bpy.data.materials.new('blk'); m.use_nodes = True; n = m.node_tree; n.nodes.clear(); N_ = n.nodes.new; L_ = n.links.new; tc = N_('ShaderNodeTexCoord'); sx = N_('ShaderNodeSeparateXYZ'); L_(tc.outputs['Generated'], sx.inputs[0]); a = N_('ShaderNodeMath'); a.operation = 'SUBTRACT'; a.inputs[1].default_value = .5; L_(sx.outputs[0], a.inputs[0]); b = N_('ShaderNodeMath'); b.operation = 'ABSOLUTE'; L_(a.outputs[0], b.inputs[0]); mr = N_('ShaderNodeMapRange'); mr.interpolation_type = 'SMOOTHSTEP'; L_(b.outputs[0], mr.inputs[0]); mr.inputs[1].default_value = .18; mr.inputs[2].default_value = .48; mr.inputs[3].default_value = 1; mr.inputs[4].default_value = 0
    t = N_('ShaderNodeBsdfTransparent'); d = N_('ShaderNodeBsdfDiffuse'); d.inputs[0].default_value = (.004, .004, .005, 1); mx = N_('ShaderNodeMixShader'); iv = N_('ShaderNodeMath'); iv.operation = 'SUBTRACT'; iv.inputs[0].default_value = 1; L_(mr.outputs[0], iv.inputs[1]); pw = N_('ShaderNodeMath'); pw.operation = 'POWER'; L_(iv.outputs[0], pw.inputs[0]); pw.inputs[1].default_value = 5; i2 = N_('ShaderNodeMath'); i2.operation = 'SUBTRACT'; i2.inputs[0].default_value = 1; L_(pw.outputs[0], i2.inputs[1]); L_(i2.outputs[0], mx.inputs[0]); L_(t.outputs[0], mx.inputs[1]); L_(d.outputs[0], mx.inputs[2]); o = N_('ShaderNodeOutputMaterial'); L_(mx.outputs[0], o.inputs[0]); return m
def slit(k=1.0):
    """Свет площадки: щель под дверью, точка глазка и его луч."""
    m = bsdf_mat('slit', (.6, .8, 1), .5, emit=(.66, .88, 1), estr=26*k); s = plane('slit', .86, .016, (0, .001, .0195), m, rot=(-math.pi/2, 0, 0)); bl = soft_shadow(); F = [plane('ft', .17, .024, (x, .005, .0195), bl, rot=(-math.pi/2, 0, 0)) for x in (-.13, .12)]
    e = bsdf_mat('pin', (.7, .9, 1), .2, emit=(.75, .93, 1), estr=30*k); q = cyl('pin', .0075, .002, (0, .0295, EYE), e, rot=(math.pi/2, 0, 0)); b = shaft((0, .03, EYE), (.03, 1.25, 1.40), .006, .060, (.55, .78, 1), .55*k); return dict(mat=m, feet=F, pin=e, beam=b)
def kitchen():
    """Кухня: холодильник с магнитами и табло, стол с мандаринами, окно, лампа над столом."""
    wm = tex_mat('Plaster003', scale=.6, rough=.9, tint=(.60, .56, .44)); fl = tex_mat('Tiles040', scale=.8, rough=.4, tint=(.62, .56, .48)); wh = bsdf_mat('fr', (.68, .69, .68), .28, coat=.4); dk = bsdf_mat('gap', (.03, .03, .03), .6); trim = bsdf_mat('trim', (.56, .53, .48), .45); wood = tex_mat('WoodFloor051', scale=.6, rough=.4, bump=.3, tint=(.75, .58, .42)); D_ = {}
    plane('kf', 5, 5, (0, 0, 0), fl); wall('kb1', -2, .30, 1.0, 1.1, 0, 2.6, wm); wall('kb2', 1.50, 2.2, 1.0, 1.1, 0, 2.6, wm); wall('kb3', .30, 1.50, 1.0, 1.1, 0, .92, wm); wall('kb4', .30, 1.50, 1.0, 1.1, 2.12, 2.6, wm); wall('kl', -1.55, -1.45, -3, 1.0, 0, 2.6, wm); wall('kr', 2.0, 2.1, -3, 1.0, 0, 2.6, wm); wall('kc', -2, 2.2, -3, 1.1, 2.6, 2.7, bsdf_mat('ceil', (.66, .65, .62), .9))
    plane('kw', 1.2, 1.2, (.90, 1.07, 1.52), bsdf_mat('night', (.02, .03, .05), .1, emit=(.10, .17, .32), estr=.7), rot=(math.pi/2, 0, 0)); [box('kfr', s, l, trim, bevel=.004) for s, l in (((1.24, .06, .05), (.90, 1.02, .93)), ((1.24, .06, .05), (.90, 1.02, 2.11)), ((.05, .06, 1.2), (.31, 1.02, 1.52)), ((.05, .06, 1.2), (1.49, 1.02, 1.52)), ((.04, .05, 1.2), (.90, 1.02, 1.52)), ((1.34, .20, .03), (.90, .94, .895)))]
    th = np.linspace(0, 1, 90); cm = tex_mat('Fabric030', scale=2, tint=(.72, .70, .60), rough=.95)
    for x0 in (.18, 1.32): VV = [(x0+.30*t, .93+.028*math.sin(t*40), z) for z in (.95, 2.28) for t in th]; newmesh('kcurt', VV, [(i, i+1, 91+i, 90+i) for i in range(89)], cm)
    # холодильник
    e = empty('fridge', (-.72, .62, 0)); P = [box('fb', (.60, .58, 1.80), (0, 0, .93), wh, bevel=.022), box('fd1', (.598, .055, 1.06), (0, -.322, .60), wh, bevel=.018), box('fd2', (.598, .055, .66), (0, -.322, 1.485), wh, bevel=.018), box('fg', (.58, .02, .012), (0, -.30, 1.142), dk)]
    for z, h in ((.92, .34), (1.34, .26)): P += [box('fh', (.020, .020, h), (.245, -.385, z), steel(), bevel=.007)]+[cyl('fhs', .007, .045, (.245, -.362, z+s_*(h/2-.03)), steel(), rot=(math.pi/2, 0, 0)) for s_ in (-1, 1)]
    P.append(box('fdsp', (.120, .006, .050), (-.12, -.352, 1.715), bsdf_mat('dsp', (.008, .010, .012), .12), bevel=.003)); led = bsdf_mat('led', (.05, .2, .2), .4, emit=(.25, 1, .80), estr=7); c = bpy.data.curves.new('deg', 'FONT'); c.body = '−18°'; c.size = .040; c.align_x = 'CENTER'; c.align_y = 'CENTER'; c.extrude = .0005; tx = link(bpy.data.objects.new('deg', c)); tx.location = (-.12, -.3565, 1.713); tx.rotation_euler = (math.pi/2, 0, 0); c.materials.append(led); P.append(tx); M = []
    for i, (x, z, s_, col) in enumerate(((-.17, 1.53, (.062, .046), (.10, .26, .40)), (-.06, 1.47, (.050, .050), (.66, .50, .14)), (.06, 1.56, (.070, .046), (.16, .34, .20)), (-.15, 1.37, (.046, .060), (.60, .62, .60)), (.02, 1.33, (.055, .040), (.30, .22, .38)))): m = box('mg', (s_[0], .008, s_[1]), (x, -.355, z), bsdf_mat('mg%d' % i, col, .35), rot=(0, rg_(i), 0), bevel=.003); M.append(m); P.append(m)
    note = box('note', (.13, .0015, .17), (.03, -.3515, .98), bsdf_mat('pap', (.72, .70, .62), .9), rot=(0, .05, 0)); mg = cyl('mgr', .012, .008, (.03, -.356, 1.045), bsdf_mat('mgk', (.10, .22, .34), .3), rot=(math.pi/2, 0, 0)); [box('ln', (.085-.02*(i % 2), .0004, .0022), (.025, -.3528, 1.02-i*.022), bsdf_mat('ink', (.05, .07, .18), .8), rot=(0, .05, 0)) for i in range(6)]
    for p in P: p.parent = e
    for p in (note, mg): p.parent = e
    for o in bpy.data.objects:
        if o.name.startswith('ln') and o.parent is None: o.parent = e
    D_['fridge'] = e; D_['led'] = led; D_['mag'] = M
    # стол, мандарины, салатник
    box('tb', (1.05, .68, .032), (.95, .42, .745), wood, bevel=.008); [cyl('tl', .022, .73, (.95+a*.46, .42+b*.28, .365), wood, seg=20) for a in (-1, 1) for b in (-1, 1)]; box('cloth', (.44, .70, .004), (.95, .42, .7635), tex_mat('Fabric060', scale=.3, tint=(.60, .62, .64), rough=.9), bevel=.001)
    bw = cyl('bwl', .07, .070, (.86, .38, .80), bsdf_mat('cer', (.50, .54, .58), .2), r2=.135, seg=48); om = bsdf_mat('mand', (.85, .30, .03), .42, sss=.1); rg = random.Random(3); [sphere('md', .034, (.86+x, .38+y, z), om, seg=24) for x, y, z in ((-.05, -.03, .848), (.045, -.035, .850), (0, .05, .850), (-.005, -.005, .892), (.075, .03, .852), (-.07, .035, .850))]; sphere('md', .033, (1.12, .28, .797), om, seg=24); [cyl('gls', .030, .11, (x, y, .82), bsdf_mat('gl', (.5, .6, .62), .06, alpha=.28), r2=.036, seg=28) for x, y in ((1.22, .46), (.62, .30))]
    sh_ = cyl('shade', .20, .17, (.95, .40, 1.66), bsdf_mat('shd', (.55, .46, .30), .8, emit=(1, .62, .28), estr=1.1), r2=.085, seg=48); cyl('kcrd', .004, .85, (.95, .40, 2.17), dk); D_['shade'] = bpy.data.materials['shd']; D_['lamp'] = light('AREA', (.95, .40, 1.58), 26, (1, .74, .44), .30, target=(.95, .40, 0)); D_['lamp2'] = light('POINT', (.95, .40, 1.50), 16, (1, .74, .44), .12); D_['lamp3'] = light('AREA', (-.2, -2.2, 2.3), 9, (1, .78, .52), 1.0, target=(-.3, .6, 1.0)); D_['moon'] = light('AREA', (.90, .90, 1.60), 7, (.42, .60, 1), .9, target=(-.5, -1.2, .7)); D_['night'] = [light('AREA', (-.2, -2.0, 2.3), 8, (.40, .57, 1), 1.0, target=(-.5, .6, 1.0))]; return D_
def rg_(i): return (-.10, .07, -.04, .12, -.08)[i]
