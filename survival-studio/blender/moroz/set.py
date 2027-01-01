"""Декорации: прихожая (y>0), комната с ёлкой (y>3.4), лестничная площадка (y<0). Дверь — плоскость y=0, глазок (0, 0, 1.5)."""
from chars import *
EYE = 1.52
def png(path, a):
    from struct import pack; import zlib
    a = (np.clip(a, 0, 1)*255).astype('u1'); H, W, C = a.shape; raw = b''.join(b'\0'+a[r].tobytes() for r in range(H)); ch = lambda t, d: pack('>I', len(d))+t+d+pack('>I', zlib.crc32(t+d))
    open(path, 'wb').write(b'\x89PNG\r\n\x1a\n'+ch(b'IHDR', pack('>IIBBBBB', W, H, 8, 2, 0, 0, 0))+ch(b'IDAT', zlib.compress(raw))+ch(b'IEND', b''))
def wallpaper_png():
    """Обои: тёплый беж, тонкая полоса и веточки — рисуем сами."""
    p = WORK+'tex/wall.png'
    if os.path.exists(p): return p
    n = 1024; yy, xx = np.mgrid[0:n, 0:n]/n; base = np.array([.50, .44, .34]); a = np.ones((n, n, 3))*base; st = (np.abs(((xx*4) % 1)-.5) > .46); a[st] = base*.72; rng = np.random.default_rng(2); m = np.zeros((n, n))
    def leaf(cx, cy, r, ang, l, w):
        dx = ((xx-cx+.5) % 1)-.5; dy = ((yy-cy+.5) % 1)-.5; u = dx*np.cos(ang)+dy*np.sin(ang); v = -dx*np.sin(ang)+dy*np.cos(ang); t = u/l; k = (t > 0) & (t < 1) & (np.abs(v) < w*np.sin(np.pi*np.clip(t, 0, 1))); m[k] = np.maximum(m[k], .8+.2*(np.abs(v[k]) > w*.12))
    for i in range(4):
        for j in range(2):
            cx = (i+.5)/4; cy = (j+.25+.5*(i % 2))/2
            for k in range(-4, 5):
                y = cy+k*.032; x = cx+.014*np.sin(k*1.1); leaf(x, y, 0, -.7, .055*(1-abs(k)*.09), .009); leaf(x, y, 0, np.pi+.7, .055*(1-abs(k)*.09), .009)
            d = (np.abs(((xx-cx-.014*np.sin((yy-cy)/.032*1.1)+.5) % 1)-.5) < .0022) & (np.abs(((yy-cy+.5) % 1)-.5) < .15); m[d] = 1
    a = a*(1-m[..., None]*.42)+np.array([.20, .25, .17])*m[..., None]*.42; a *= 1+rng.normal(0, .012, (n, n, 1)); png(p, a[::-1]**(1/1.0)); return p
def img_mat(name, path, sx, sy, rough=.8, axis='Y', bump=.0):
    """Картинка по мировым координатам стены: axis — ось, вдоль которой идёт стена."""
    m, n, b = node_mat(name); N = n.nodes.new; L = n.links.new; g = N('ShaderNodeNewGeometry'); s = N('ShaderNodeSeparateXYZ'); L(g.outputs['Position'], s.inputs[0]); c = N('ShaderNodeCombineXYZ')
    for o_, i_, k in ((axis, 0, sx), ('Z', 1, sy)): q = N('ShaderNodeMath'); q.operation = 'MULTIPLY'; q.inputs[1].default_value = 1/k; L(s.outputs[o_], q.inputs[0]); L(q.outputs[0], c.inputs[i_])
    t = N('ShaderNodeTexImage'); t.image = img(path); L(c.outputs[0], t.inputs[0]); L(t.outputs[0], b['Base Color']); b['Roughness'].default_value = rough
    if bump: bp = N('ShaderNodeBump'); bp.inputs['Strength'].default_value = bump; bp.inputs['Distance'].default_value = .002; L(t.outputs[0], bp.inputs['Height']); L(bp.outputs[0], b['Normal'])
    return m
def wall(name, x0, x1, y0, y1, z0, z1, mat): return box(name, (abs(x1-x0) or .01, abs(y1-y0) or .01, z1-z0), ((x0+x1)/2, (y0+y1)/2, (z0+z1)/2), mat)
def brass(): return lib._cache.setdefault('brass', bsdf_mat('brass', (.58, .40, .16), .28, 1))
def steel(): return lib._cache.setdefault('steel', bsdf_mat('steel', (.55, .56, .58), .30, 1))

# ---------- ёлка ----------
def needles(n_br=150, H=1.78, seed=4, dens=150):
    rng = np.random.default_rng(seed); P, B = [], []
    for i in range(n_br):
        t = (i+.5)/n_br; z = .22+(H-.30)*t**.92; L_ = (.60*(1-t)**.82+.06)*rng.uniform(.82, 1.12); a = i*2.39996+rng.normal(0, .2); d = np.array([np.cos(a), np.sin(a), 0]); up = .18+.5*t; k = 9; u = np.linspace(0, 1, k)[:, None]; ax = np.array([0, 0, z])+d*u*L_+np.array([0, 0, 1])*(up*u-.42*u**2)*L_; B.append(ax)
        for side in range(-1, 2):   # боковые веточки
            for s0 in ((0,) if side == 0 else (.3, .55, .78)):
                if side == 0: sp = ax; m = int(dens*L_*1.6)
                else: o = np.array([np.interp(s0, u[:, 0], ax[:, q]) for q in range(3)]); dd = d*.75+side*np.array([-d[1], d[0], 0])*.75; l2 = L_*(1-s0)*.55; sp = o+dd*u*l2-np.array([0, 0, 1])*.12*u**2*l2; m = int(dens*l2*1.5); B.append(sp)
                if m < 3: continue
                q = rng.random(m); pt = np.stack([np.interp(q, u[:, 0], sp[:, x]) for x in range(3)], 1); tg = sp[-1]-sp[0]; tg /= np.linalg.norm(tg); r = rng.normal(0, 1, (m, 3)); r -= (r@tg)[:, None]*tg; r /= np.linalg.norm(r, axis=1, keepdims=True); nd = r*.8+tg*.65+np.array([0, 0, .12]); nd /= np.linalg.norm(nd, axis=1, keepdims=True); l = rng.uniform(.018, .032, m)[:, None]; P.append(np.stack([pt, pt+nd*l*.5, pt+nd*l], 1))
    return np.concatenate(P), np.stack([b if len(b) == 9 else b for b in B])
def tree(loc=(0, 0, 0), lit=1.0, hat=True, H=1.66):
    P, B = needles(H=H, dens=330); root = empty('tree', loc); hm = hair_mat('needle', (.012, .035, .014), (.030, .085, .028), .5, .4); a = curves('needles', P, np.array([.0011, .0010, .0003]), hm); b = curves('branches', B, np.linspace(.006, .0015, 9), bsdf_mat('bark', (.07, .045, .03), .9)); t = cyl('trunk', .028, H, (0, 0, H/2), bsdf_mat('bark2', (.07, .045, .03), .9), r2=.006)
    for o in (a, b, t): o.parent = root
    st = cyl('stand', .17, .10, (0, 0, .05), bsdf_mat('stand', (.05, .06, .05), .5), r2=.13); st.parent = root
    rng = np.random.default_rng(8); surf = lambda a, t, k=1.0: Vector((math.cos(a), math.sin(a), 0))*((.60*(1-t)**.82+.05)*k)+Vector((0, 0, .22+(H-.30)*t**.92))
    gl = bsdf_mat('bulb', (1, .6, .2), .3, emit=(1, .52, .16), estr=32*lit); wr = bsdf_mat('wire', (.015, .03, .015), .6); pts = []; N_ = 120
    for i in range(N_): t_ = i/N_; a_ = t_*2*math.pi*6.2; pts.append(surf(a_, .02+.93*t_, .93)+Vector((0, 0, .03*math.sin(a_*5))))
    me = None; av_ = []
    for i, p in enumerate(pts):
        if me is None: o = sphere('bulb', .0085, p, gl, seg=10); me = o.data
        else: o = link(bpy.data.objects.new('bulb', me)); o.location = p
        o.parent = root; o.visible_shadow = False; av_.append(o)
    W_ = np.array([[p[:] for p in pts]]); w = curves('wire', W_, np.full(len(pts), .0014), wr); w.parent = root
    for i in range(34):
        t_ = rng.uniform(.03, .82); o = sphere('ball', rng.uniform(.022, .034), surf(rng.uniform(0, 6.28), t_, 1.02)-Vector((0, 0, .03)), (bsdf_mat('bg', (.62, .46, .20), .16, 1), bsdf_mat('bs', (.62, .66, .70), .12, 1), bsdf_mat('bb', (.06, .12, .22), .14, .9))[i % 3], seg=20); o.parent = root
    for f, e in ((.25, 7), (.6, 5)): l = light('POINT', surf(-1.6, f, .55)+Vector((0, -.25, 0)), e*lit, (1, .58, .24), .25); l.visible_glossy = False; l.parent = root; av_.append(l)
    h = None
    if hat:   # шапка Деда Мороза на макушке — в темноте ёлка станет «кем-то в шапке»
        cm = coat_mat(); h = empty('hat', (0, 0, H-.02)); h.parent = root; d = sphere('hcap', 1, (0, .01, .075), cm, seg=48); d.scale = (.118, .130, .150); d.data.uv_layers.active.name = 'orn'; d.parent = h; r = ring('hfur', .088, .100, (0, 0, .060), .036, tilt=.12, sq=1.15, wob=.05, mat=felt_mat('fur_base4', FUR)); fur(r, 9000, .030, hair_mat('furhair', (.62, .64, .67), (.93, .94, .96), .6, .2), seed=9, radius=.0011); r.parent = h; h.rotation_euler = (.10, -.13, .3)
    return dict(root=root, lights=av_, glow=gl, hat=h)

# ---------- прихожая и комната ----------
def hall(lamp=1.0, room=1.0, moon=1.0, lit=1.0, hat=True, valenki=True, front=True):
    """front=False — убрана стена с входной дверью: камера отъезжает за порог."""
    wm = img_mat('wallY', wallpaper_png(), 1.06, 1.06, .78, 'Y'); wx = img_mat('wallX', wallpaper_png(), 1.06, 1.06, .78, 'X'); wh = bsdf_mat('ceil', (.66, .65, .62), .9); trim = bsdf_mat('trim', (.56, .53, .48), .45); fl = tex_mat('WoodFloor014', scale=.72, rough=None, bump=.8, tint=(1.25, 1.1, .95)); D_ = {}
    plane('floor', 6, 8, (0, 4, 0), fl); wall('ceil', -.9, .8, 0, 3.4, 2.6, 2.7, wh); wall('wl', -1.0, -.9, -.05, 3.4, 0, 2.6, wm); wall('wr', .8, .9, -.05, 3.4, 0, 2.6, wm)
    # торец с дверью
    if front: wall('f1', -.9, -.47, -.12, 0, 0, 2.6, wx); wall('f2', .47, .8, -.12, 0, 0, 2.6, wx); wall('f3', -.47, .47, -.12, 0, 2.08, 2.6, wx)
    # проём в комнату
    wall('p1', -.9, -.56, 3.4, 3.52, 0, 2.6, wx); wall('p2', .52, .8, 3.4, 3.52, 0, 2.6, wx); wall('p3', -.56, .52, 3.4, 3.52, 2.10, 2.6, wx)
    for x in (-.60, .56): box('cs', (.09, .15, 2.14), (x, 3.45, 1.07), trim, bevel=.008)
    box('cs', (1.262, .162, .10), (-.02, 3.45, 2.145), trim, bevel=.008)
    for x in (-.892, .792): box('sk', (.018, 3.4, .075), (x, 1.7, .0375), trim, bevel=.005)
    # комната
    wall('rl', -2.1, -2.0, 3.52, 6.9, 0, 2.6, wm); wall('rr', 2.0, 2.1, 3.52, 6.9, 0, 2.6, wm); wall('rb1', -2.0, .55, 6.8, 6.9, 0, 2.6, wx); wall('rb2', 1.65, 2.0, 6.8, 6.9, 0, 2.6, wx); wall('rb3', .55, 1.65, 6.8, 6.9, 0, .85, wx); wall('rb4', .55, 1.65, 6.8, 6.9, 2.15, 2.6, wx); wall('rc', -2.1, 2.1, 3.52, 6.9, 2.6, 2.7, wh); wall('rs1', -2.1, -.9, 3.4, 3.5, 0, 2.6, wx); wall('rs2', .8, 2.1, 3.4, 3.5, 0, 2.6, wx)
    gls = bsdf_mat('night', (.02, .03, .05), .1, emit=(.10, .17, .32), estr=.55*moon); plane('win', 1.1, 1.3, (1.10, 6.88, 1.5), gls, rot=(math.pi/2, 0, 0))
    for z in (.87, 2.13): box('fr', (1.14, .06, .05), (1.10, 6.82, z), trim)
    for x in (.55, 1.10, 1.65): box('fr', (.05, .06, 1.3), (x, 6.82, 1.5), trim)
    cm = tex_mat('Fabric030', scale=2, tint=(.55, .60, .66), rough=.95); th = np.linspace(0, 1, 90)
    for x0 in (.28, 1.50): V = [(x0+.42*t, 6.70+.035*math.sin(t*46), z) for z in (.06, 2.35) for t in th]; newmesh('curt', V, [(i, i+1, 91+i, 90+i) for i in range(89)], cm)
    D_['tree'] = tree((-.30, 5.0, 0), lit=lit, hat=hat)
    # лампа прихожей
    sh = sphere('plaf', .13, (-.05, 1.55, 2.56), bsdf_mat('plaf', (.9, .8, .62), .4, emit=(1, .70, .38), estr=6*lamp), seg=32); sh.scale = (1, 1, .5); sh.visible_shadow = False; D_['lamp'] = light('AREA', (-.05, 1.55, 2.47), 22*lamp, (1, .74, .46), .24, target=(-.05, 1.55, 0)); D_['lamp2'] = light('POINT', (-.05, 1.55, 2.30), 7*lamp, (1, .74, .46), .14); D_['plaf'] = sh
    D_['sconce'] = light('AREA', (.70, .10, 1.95), 27*lamp, (1, .87, .72), .20, target=(.15, 2.0, 1.45)); D_['sconce2'] = light('AREA', (-.3, -.3, 1.0), 3.0*lamp, (1, .74, .48), .6, target=(0, 1.8, .9))
    D_['moon'] = light('AREA', (1.10, 6.70, 1.55), 26*moon, (.42, .60, 1), 1.0, target=(-.1, 3.2, .7))
    # коврик, валенки, обувь
    mat_ = tex_mat('Carpet012', scale=1.8, tint=(.62, .60, .58), rough=1, bump=1.6); box('mat', (.72, .46, .014), (.0, .36, .007), mat_, bevel=.006)
    if valenki: D_['val'] = [valenok((.315, .60, .014), .22, 1), valenok((.485, .555, .014), .48, -1)]; wtr = bsdf_mat('puddle', (.05, .045, .04), .03); wtr.node_tree.nodes['Principled BSDF'].inputs['Alpha'].default_value = .35; [blob((x, y, .0155), r, wtr, i) for i, (x, y, r) in enumerate([(.37, .50, .15), (.17, .42, .06), (.40, .30, .045), (.10, .62, .03)])]
    if valenki:   # тающий снег: крошки на коврике и на носках валенок
        sn = bsdf_mat('snow', (.80, .84, .88), .5, sss=.2); rg = random.Random(6)
        for i in range(46): q = sphere('sn', rg.uniform(.0015, .0055), (.40+rg.gauss(0, .11), .46+rg.gauss(0, .05), .015), sn, ico=2); q.scale = (1.3, 1, .35); q.rotation_euler[2] = rg.uniform(0, 3)
    # вешалка слева: планка, крючки, куртки
    box('rail', (.022, .92, .11), (-.885, 1.35, 1.72), bsdf_mat('wood', (.13, .07, .035), .45), bevel=.006)
    for y in (.98, 1.2, 1.42, 1.66): c = cyl('hook', .008, .07, (-.85, y, 1.70), steel(), rot=(0, math.pi/2, 0)); sphere('hk', .014, (-.815, y, 1.705), steel(), seg=12)
    jacket((-.80, 1.09, 1.70), (.16, .20, .30), 1, .98, .19); jacket((-.80, 1.53, 1.70), (.62, .52, .40), 5, .86, .18)
    # зеркало и тумба справа
    wood = tex_mat('Wood048' if tex_files('Wood048') else 'WoodFloor051', scale=2.1, rough=.5, bump=.25, tint=(.72, .60, .50)); box('tumb', (.30, .80, .56), (.64, 1.72, .29), wood, bevel=.008); box('tumbt', (.33, .84, .025), (.63, 1.72, .585), wood, bevel=.005); [box('drw', (.012, .76, .24), (.486, 1.72, z), wood, bevel=.006) for z in (.16, .43)]; [sphere('kn', .012, (.474, 1.72, z), brass(), seg=12) for z in (.16, .43)]
    box('mirf', (.025, .58, 1.10), (.785, 1.72, 1.45), wood, bevel=.008); plane('mir', 1.02, .50, (.771, 1.72, 1.45), bsdf_mat('mirror', (.80, .82, .84), .03, 1), rot=(0, -math.pi/2, 0))
    bowl = cyl('bowl', .05, .035, (.60, 1.50, .615), bsdf_mat('cer', (.55, .58, .60), .25), r2=.085); ph = box('phone', (.075, .155, .009), (.58, 1.86, .602), bsdf_mat('ph', (.01, .01, .012), .12), rot=(0, 0, .3), bevel=.004)
    (door_in(D_) if front else None); return D_
def blob(c, r, mat, seed=0):
    th = np.linspace(0, 2*np.pi, 49)[:-1]; rr = r*np.array([1+.35*noise.noise(Vector((math.cos(a)*1.3, math.sin(a)*1.3, seed*5.1))) for a in th]); return newmesh('blob', [(c[0]+q*math.cos(a), c[1]+q*.7*math.sin(a), c[2]) for a, q in zip(th, rr)], [tuple(range(48))], mat)
def frozen(av, f=1):
    """Снимок сетки персонажа в позе → обычный предмет."""
    S().frame_set(f); dg = bpy.context.evaluated_depsgraph_get(); dg.update(); e = av['mesh'].evaluated_get(dg); me = bpy.data.meshes.new_from_object(e); me.transform(e.matrix_world); o = link(bpy.data.objects.new('frozen', me))
    for x in [av['mesh'], av['arm'], av['root']]: bpy.data.objects.remove(x)
    return o
def jacket(loc, tint, seed=1, L=.92, w=.20):
    """Пальто на крючке: мягкая оболочка со складками от петли вниз, рукав вдоль бока."""
    rg = random.Random(seed); fo = [(k, rg.uniform(0, 6.28), rg.uniform(.5, 1)) for k in (3, 5, 8, 11)]; n, m = 96, 46; V = []
    for i in range(m):
        t = i/(m-1); z = -L*t; rx = w*(.16+.84*ss(0, .16, t))*(1+.18*t); ry = .075*(.45+.55*ss(0, .22, t))*(1+.45*t)
        for j in range(n):
            a = 2*math.pi*j/n; k = 1+sum(q*math.sin(f*a+p+t*1.3) for f, p, q in fo)*.055*ss(.10, .8, t); V.append((ry*math.sin(a)*k*(1.0 if math.sin(a) > 0 else .55), rx*math.cos(a)*(1+.03*math.sin(t*9+seed)), z-.018*math.sin(a*2+seed)*t))
    F = [(i*n+j, (i+1)*n+j, (i+1)*n+(j+1) % n, i*n+(j+1) % n) for i in range(m-1) for j in range(n)]+[tuple(range(n))]; mt = tex_mat('Fabric030', scale=2.2, tint=tint, rough=.92, bump=1.0); o = newmesh('coat', V, F, mt); P = [o]
    for s in (-1, 1):   # рукава
        R = []; K = np.array([(.030, .145, -.13), (.050, .185, -.28), (.055, .205, -.48), (.050, .195, -.70)])
        for i in range(30): u = i/29*3; c = np.array([np.interp(u, range(4), K[:, q]) for q in range(3)]); r = .050-.006*i/29+.003*math.sin(i*1.7+seed); R += [(c[0]+r*.8*math.cos(a), s*c[1]+r*math.sin(a), c[2]) for a in np.linspace(0, 2*math.pi, 25)[:-1]]
        P.append(newmesh('slv', R, [(i*24+j, i*24+(j+1) % 24, (i+1)*24+(j+1) % 24, (i+1)*24+j) for i in range(29) for j in range(24)]+[tuple(29*24+j for j in range(24)), tuple(range(24))[::-1]], mt))
    c = ring('clr', .050, .085, (0, 0, -.035), .022, mat=mt, seg=40, sec=10, sq=1.5); P.append(c)
    for p in P: p.location = loc
    return o
def shoes(name, loc, rz):
    av = avatar(name); play(av, 'm_idle_breathe_01', 1, 1.0); o = frozen(av); bm = bmesh.new(); bm.from_mesh(o.data); bmesh.ops.delete(bm, geom=[f for f in bm.faces if f.calc_center_median().z > .105], context='FACES'); bm.to_mesh(o.data); bm.free(); v = co(o.data); u = np.unique(np.array([list(p.vertices)[0] for p in o.data.polygons])); v[:, 0] -= np.sign(v[:, 0])*(np.abs(v[u, 0]).mean()-.062); v[:, 2] -= v[u, 2].min(); setco(o.data, v); o.location = loc; o.rotation_euler[2] = rz; return o
def door_in(D_):
    """Дверь изнутри: стальная с филёнчатой панелью, глазок, замок-вертушок, ручка."""
    e = empty('door', (-.43, -.06, 0)); pan = tex_mat('WoodFloor051', scale=.55, rough=.42, bump=.3, tint=(.62, .45, .33), stretch=(1, 1, .25)); P = []
    P.append(box('leaf', (.86, .055, 2.04), (0, -.030, 1.03), pan, bevel=.004))
    for z, h in ((.52, .72), (1.52, .78)): P += [box('pn', (.62, .012, h), (0, .002, z), pan, bevel=.005), box('pn2', (.52, .014, h-.10), (0, .008, z), pan, bevel=.006)]
    P += [cyl('eyer', .017, .012, (0, .020, EYE), brass(), rot=(math.pi/2, 0, 0)), cyl('eyeg', .009, .014, (0, .021, EYE), bsdf_mat('lens', (.02, .025, .03), .05), rot=(math.pi/2, 0, 0)), box('hp', (.045, .010, .22), (.37, .006, 1.02), steel(), bevel=.004), cyl('hs', .010, .05, (.37, .030, 1.05), steel(), rot=(math.pi/2, 0, 0)), box('hl', (.125, .016, .020), (.315, .052, 1.05), steel(), bevel=.006), cyl('lk', .026, .012, (.37, .008, 1.24), steel(), rot=(math.pi/2, 0, 0))]
    k = box('knob', (.012, .022, .046), (.37, .024, 1.24), steel(), bevel=.005); P.append(k); D_['knob'] = k
    for p in P: p.location -= Vector((-.43, -.06, 0)); p.parent = e
    for x in (-.455, .455): box('jb', (.05, .09, 2.08), (x, -.045, 1.04), bsdf_mat('jamb', (.10, .075, .06), .5), bevel=.004)
    box('jb', (.96, .09, .05), (0, -.045, 2.09), bsdf_mat('jamb', (.10, .075, .06), .5), bevel=.004); D_['door'] = e; return e

# ---------- лестничная площадка ----------
def landing(bulb=1.0, cold=1.0):
    """Площадка: масляная краска до плеча, побелка, плитка, открытый щиток за спиной гостя, перила, дверь соседей."""
    pt = tex_mat('PaintedPlaster017', scale=.55, rough=.38, bump=.9, tint=(.20, .36, .36)); up = tex_mat('Plaster003', scale=.5, rough=.95, tint=(.62, .66, .68)); fl = tex_mat('Tiles040', scale=.9, rough=.45, tint=(.42, .46, .48)); D_ = {}; Y = -2.35
    plane('lf', 5, 3.2, (0, -1.5, 0), fl)
    def w2(x0, x1, y0, y1): wall('lw', x0, x1, y0, y1, 0, 1.42, pt); wall('lu', x0, x1, y0, y1, 1.42, 2.7, up); k = box('ln', (abs(x1-x0)+.004, abs(y1-y0)+.004, .022), ((x0+x1)/2, (y0+y1)/2, 1.42), bsdf_mat('line', (.16, .035, .03), .5))
    w2(-1.35, 2.1, Y-.1, Y); w2(1.75, 1.85, Y, 0); wall('lw', -2.6, -1.35, Y-.1, Y, 0, 2.7, pt); w2(-2.6, -.48, -.14, -.125); w2(.48, 2.1, -.14, -.125); wall('lw', -.48, .48, -.14, -.125, 2.1, 2.7, up); wall('lc', -2.6, 2.1, Y, 0, 2.7, 2.8, up)
    # щиток: открыт, внутри автоматы
    m = bsdf_mat('box', (.30, .33, .34), .45, .6); dk = bsdf_mat('dark', (.02, .022, .025), .6); wt = bsdf_mat('wht', (.62, .63, .62), .4); x, z = -.66, 1.55; box('sb', (.50, .05, .66), (x, Y+.02, z), dk)
    for a, b, s in ((-.26, 0, (.02, .10, .70)), (.26, 0, (.02, .10, .70)), (0, .35, (.54, .10, .02)), (0, -.35, (.54, .10, .02))): box('sbf', s, (x+a, Y+.05, z+b), m)
    dr = box('sbd', (.50, .012, .68), (.25, 0, 0), m, bevel=.003); dh = empty('sbh', (x+.27, Y+.10, z)); dr.parent = dh; dh.rotation_euler[2] = math.radians(-62); D_['panel'] = dh
    for r in range(2):
        for i in range(8): box('br', (.036, .05, .085), (x-.17+i*.047, Y+.07, z+.13-r*.26), wt, bevel=.003); box('bt', (.014, .02, .026), (x-.17+i*.047, Y+.10, z+.13-r*.26+(-.014 if r == 0 and i < 4 else .014)), dk)
    for i in range(7): s_ = [(x-.15+i*.05+.02*math.sin(i*2+t*4), Y+.06+.02*math.sin(t*3+i), z+.06-.14*t) for t in np.linspace(0, 1, 8)]; curves('wr', np.array([s_]), np.full(8, .0035), bsdf_mat('wr%d' % i, ((.5, .05, .03), (.05, .12, .4), (.5, .4, .05))[i % 3], .5))
    # дверь соседей
    box('nd', (.86, .05, 2.04), (.95, Y+.03, 1.02), bsdf_mat('nd', (.075, .045, .035), .42), bevel=.006); [box('ndp', (.60, .02, h), (.95, Y+.055, q), bsdf_mat('nd2', (.09, .055, .04), .42), bevel=.008) for q, h in ((.55, .7), (1.5, .8))]; cyl('ne', .016, .02, (.95, Y+.07, 1.5), brass(), rot=(math.pi/2, 0, 0)); box('nh', (.11, .02, .018), (.64, Y+.09, 1.03), steel(), bevel=.005)
    # перила слева
    for i in range(9): cyl('bal', .009, .92, (-1.42, Y+.1+i*.16, .46), bsdf_mat('bal', (.03, .04, .045), .5, .5))
    box('hr', (.055, 1.6, .035), (-1.42, Y+.75, .94), bsdf_mat('hr', (.16, .05, .035), .4), bevel=.012)
    # звонок у нашей двери
    box('bell', (.045, .018, .075), (.56, -.150, 1.28), wt, bevel=.006); b = cyl('bellb', .012, .012, (.56, -.163, 1.28), bsdf_mat('bb', (.55, .10, .08), .4), rot=(math.pi/2, 0, 0)); D_['bell'] = b
    # лампочка: холодная, одна
    sphere('blb', .035, (.34, -.62, 2.48), bsdf_mat('blb', (.9, 1, 1), .3, emit=(.72, .92, 1), estr=40*bulb), seg=20).visible_shadow = False; cyl('crd', .004, .2, (.34, -.62, 2.6), dk); D_['bulb'] = light('POINT', (.34, -.62, 2.42), 40*bulb, (.70, .90, 1), .05); D_['fill'] = light('AREA', (-2.2, -1.2, 1.9), 9*cold, (.35, .55, .95), 1.2, target=(0, -1.0, 1.0)); D_['face'] = light('AREA', (.10, -.13, 1.86), 5.5*bulb, (.72, .88, 1), .30, target=(0, -.9, 1.35)); D_['low'] = light('AREA', (-.10, -.14, 1.34), .9*bulb, (.80, .90, 1), .16, target=(0, -.45, 1.55)); return D_
def footlight(e=1.0):
    """Холодный отсвет от порога: чтобы босые ступни читались."""
    return light('AREA', (.45, -.16, .75), 5.5*e, (.74, .88, 1), .35, target=(0, -1.15, .05))
def wet(pts, mat=None):
    m = mat or bsdf_mat('wet', (.03, .035, .04), .03); m.node_tree.nodes['Principled BSDF'].inputs['Alpha'].default_value = .45; return [blob((x, y, .0022), r, m, i+20) for i, (x, y, r) in enumerate(pts)]
def peep(f=9.0, z=EYE, y=-.17, tilt=0, x=0):
    """Взгляд в глазок: равнотелесный «рыбий глаз»."""
    c = bpy.data.cameras.new('peep'); o = link(bpy.data.objects.new('peep', c)); S().camera = o; c.type = 'PANO'; c.panorama_type = 'FISHEYE_EQUISOLID'; c.fisheye_lens = f; c.fisheye_fov = math.radians(178); c.sensor_width = 36; c.sensor_fit = 'AUTO'; c.clip_start = .005; o.location = (x, y, z); o.rotation_euler = (math.pi/2+math.radians(tilt), 0, math.pi); return o
