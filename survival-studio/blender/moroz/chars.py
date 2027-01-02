"""Персонажи «Дед Мороз ушёл час назад»: Костя и Дед Мороз.
Лица, кисти, скелет, мимика — Microsoft Rocketbox (MIT); босые ступни — MakeHuman base mesh (CC0).
Своё: шуба, шапка, борода, кушак, валенки, мешок, пересадка головы, носки."""
import sys, os; sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'hanta'))
import lib; lib.FPS = 30
from lib import *
import numpy as np, bmesh
MH = '/tmp/claude-0/s/766751929080/scratchpad/mz/mh/makehuman-master/makehuman/data/'
WORK = '/tmp/claude-0/s/766751929080/scratchpad/mz/'
RED = (.42, .012, .016); FUR = (.80, .82, .84)
ss = lambda a, b, x: (lambda t: t*t*(3-2*t))(np.clip((x-a)/(b-a), 0, 1))

def co(me): v = np.zeros(len(me.vertices)*3, 'f4'); me.vertices.foreach_get('co', v); return v.reshape(-1, 3)
def setco(me, v): me.vertices.foreach_set('co', np.asarray(v, 'f4').ravel()); me.update()
def newmesh(name, v, f, mat=None, smooth_=True):
    me = bpy.data.meshes.new(name); me.from_pydata([tuple(map(float, p)) for p in v], [], [tuple(map(int, q)) for q in f]); me.update(); o = link(bpy.data.objects.new(name, me))
    if mat: me.materials.append(mat)
    if smooth_: me.polygons.foreach_set('use_smooth', [True]*len(me.polygons))
    return o
def active(o): bpy.ops.object.select_all(action='DESELECT'); o.select_set(True); bpy.context.view_layer.objects.active = o
def applymods(o): active(o); [bpy.ops.object.modifier_apply(modifier=m.name) for m in list(o.modifiers)]
def rig(o, av, W):
    """Привязка к скелету: W — {кость: веса}; вершины o заданы в мире в позе покоя."""
    bpy.context.view_layer.update(); mi = av['arm'].matrix_world.inverted(); o.data.transform(mi@o.matrix_world); o.matrix_world = Matrix(); o.parent = av['arm']; o.matrix_parent_inverse = Matrix()
    for b, w in W.items():
        g = o.vertex_groups.new(name='Bip01 '+b); w = np.asarray(w)
        for lv in np.unique(np.round(w, 2)):
            if lv > 0: g.add(np.nonzero(np.round(w, 2) == lv)[0].tolist(), float(lv), 'REPLACE')
    m = o.modifiers.new('arm', 'ARMATURE'); m.object = av['arm']; m.use_deform_preserve_volume = False
    return o
SMILE = dict(AK_44_MouthSmileLeft=2.2, AK_45_MouthSmileRight=2.2, AU_12_LipCornerPuller=1.0, AK_48_MouthUpperUpLeft=.7, AK_49_MouthUpperUpRight=.7, AK_34_MouthLowerDownLeft=.5, AK_35_MouthLowerDownRight=.5, AK_25_JawOpen=.10, AK_21_EyeWideLeft=.9, AK_22_EyeWideRight=.9, AK_07_CheekSquintLeft=.8, AK_08_CheekSquintRight=.8)
def to_bone(o, av, b):
    """Жёстко к кости, сохраняя положение из позы покоя."""
    bpy.context.view_layer.update(); arm = av['arm']; B = arm.data.bones['Bip01 '+b]; rest = arm.matrix_world@B.matrix_local; mw = o.matrix_world.copy()
    o.parent = arm; o.parent_type = 'BONE'; o.parent_bone = B.name; o.matrix_parent_inverse = Matrix(); tail = Matrix.Translation((0, B.length, 0)); o.matrix_basis = tail.inverted()@rest.inverted()@mw; return o

# ---------- материалы ----------
def node_mat(name): m = bpy.data.materials.new(name); m.use_nodes = True; n = m.node_tree; return m, n, n.nodes['Principled BSDF'].inputs
def hair_mat(name, root, tip=None, rough=.45, rnd=.25, transl=.3):
    """Волос: цвет от корня к кончику + разброс по прядям, обычный Principled (быстрее и чище на малых сэмплах)."""
    k = ('hair', name)
    if k in lib._cache: return lib._cache[k]
    m, n, b = node_mat(name); hi = n.nodes.new('ShaderNodeHairInfo'); mx = n.nodes.new('ShaderNodeMix'); mx.data_type = 'RGBA'; mx.inputs[6].default_value = (*root, 1); mx.inputs[7].default_value = (*(tip or root), 1); n.links.new(hi.outputs['Intercept'], mx.inputs[0])
    hv = n.nodes.new('ShaderNodeHueSaturation'); mr = n.nodes.new('ShaderNodeMapRange'); mr.inputs[3].default_value = 1-rnd; mr.inputs[4].default_value = 1+rnd*.4; n.links.new(hi.outputs['Random'], mr.inputs[0]); n.links.new(mr.outputs[0], hv.inputs['Value']); n.links.new(mx.outputs[2], hv.inputs['Color'])
    n.links.new(hv.outputs[0], b['Base Color']); b['Roughness'].default_value = rough; b['Subsurface Weight'].default_value = 0; b['Specular IOR Level'].default_value = .3; lib._cache[k] = m; return m
def ornament_png():
    """Серебряная вышивка: снежинки и ромбы — рисуем сами."""
    p = WORK+'tex/orn.png'
    if os.path.exists(p): return p
    from math import cos, sin, pi
    W, H = 1024, 512; a = np.zeros((H, W), 'f4'); yy, xx = np.mgrid[0:H, 0:W].astype('f4')
    def seg(x0, y0, x1, y1, r):
        d = np.array([x1-x0, y1-y0]); L2 = (d**2).sum()+1e-6; t = np.clip(((xx-x0)*d[0]+(yy-y0)*d[1])/L2, 0, 1); dist = np.hypot(xx-x0-t*d[0], yy-y0-t*d[1]); np.maximum(a, np.clip(r+.8-dist, 0, 1), out=a)
    def flake(cx, cy, R, r=3.4):
        for k in range(6):
            q = k*pi/3+pi/6; ux, uy = cos(q), sin(q); seg(cx, cy, cx+ux*R, cy+uy*R, r)
            for t, l in ((.42, .30), (.68, .24)):
                for s in (-1, 1): z = q+s*pi/3; seg(cx+ux*R*t, cy+uy*R*t, cx+ux*R*t+cos(z)*R*l, cy+uy*R*t+sin(z)*R*l, r*.8)
    for i in range(2): flake(256+512*i, 250, 150); flake(512*i, 250, 86, 2.8); flake(1024, 250, 86, 2.8)
    for y in (40, 470):
        seg(0, y, W, y, 3)
        for i in range(17): x = i*64; seg(x-20, y, x, y-18, 2.4); seg(x, y-18, x+20, y, 2.4); seg(x+20, y, x, y+18, 2.4); seg(x, y+18, x-20, y, 2.4)
    from struct import pack; import zlib
    raw = b''.join(b'\0'+(a[r]*255).astype('u1').tobytes() for r in range(H)); ch = lambda t, d: pack('>I', len(d))+t+d+pack('>I', zlib.crc32(t+d))
    open(p, 'wb').write(b'\x89PNG\r\n\x1a\n'+ch(b'IHDR', pack('>IIBBBBB', W, H, 8, 0, 0, 0, 0))+ch(b'IDAT', zlib.compress(raw))+ch(b'IEND', b'')); return p
def coat_mat():
    m, n, b = node_mat('shuba'); f = tex_files('Fabric032') if 'NormalGL' in tex_files('Fabric032') else tex_files('Fabric060')
    tc = n.nodes.new('ShaderNodeTexCoord'); N = n.nodes.new; L = n.links.new
    noi = N('ShaderNodeTexNoise'); noi.inputs['Scale'].default_value = .09; noi.inputs['Detail'].default_value = 6; L(tc.outputs['Object'], noi.inputs['Vector'])  # координаты объекта — сантиметры арматуры
    cr = N('ShaderNodeValToRGB'); cr.color_ramp.elements[0].position = .35; cr.color_ramp.elements[0].color = (*[c*.52 for c in RED], 1); cr.color_ramp.elements[1].position = .7; cr.color_ramp.elements[1].color = (*[c*1.15 for c in RED], 1); L(noi.outputs[0], cr.inputs[0])
    uv = N('ShaderNodeUVMap'); uv.uv_map = 'orn'; im = N('ShaderNodeTexImage'); im.image = img(ornament_png(), True); im.extension = 'REPEAT'; L(uv.outputs[0], im.inputs[0])
    sx = N('ShaderNodeSeparateXYZ'); L(uv.outputs[0], sx.inputs[0]); lo = N('ShaderNodeMath'); lo.operation = 'GREATER_THAN'; lo.inputs[1].default_value = 0; hi = N('ShaderNodeMath'); hi.operation = 'LESS_THAN'; hi.inputs[1].default_value = 1; L(sx.outputs[1], lo.inputs[0]); L(sx.outputs[1], hi.inputs[0])
    a1 = N('ShaderNodeMath'); a1.operation = 'MULTIPLY'; L(lo.outputs[0], a1.inputs[0]); L(hi.outputs[0], a1.inputs[1]); a2 = N('ShaderNodeMath'); a2.operation = 'MULTIPLY'; L(a1.outputs[0], a2.inputs[0]); L(im.outputs[0], a2.inputs[1])
    mx = N('ShaderNodeMix'); mx.data_type = 'RGBA'; L(a2.outputs[0], mx.inputs[0]); L(cr.outputs[0], mx.inputs[6]); mx.inputs[7].default_value = (.62, .64, .68, 1); L(mx.outputs[2], b['Base Color'])
    mr = N('ShaderNodeMapRange'); mr.inputs[3].default_value = .78; mr.inputs[4].default_value = .36; L(a2.outputs[0], mr.inputs[0]); L(mr.outputs[0], b['Roughness']); ml = N('ShaderNodeMapRange'); ml.inputs[4].default_value = .55; L(a2.outputs[0], ml.inputs[0]); L(ml.outputs[0], b['Metallic'])
    b['Sheen Weight'].default_value = .55; b['Sheen Roughness'].default_value = .35; b['Sheen Tint'].default_value = (1, .25, .22, 1)
    w = N('ShaderNodeTexNoise'); w.inputs['Scale'].default_value = .22; w.inputs['Detail'].default_value = 2; L(tc.outputs['Object'], w.inputs['Vector']); bp = N('ShaderNodeBump'); bp.inputs['Strength'].default_value = .16; bp.inputs['Distance'].default_value = 1.6; b['Specular IOR Level'].default_value = .25; L(w.outputs[0], bp.inputs['Height']); b2 = N('ShaderNodeBump'); b2.inputs['Strength'].default_value = .5; b2.inputs['Distance'].default_value = .25; L(a2.outputs[0], b2.inputs['Height']); L(bp.outputs[0], b2.inputs['Normal']); L(b2.outputs[0], b['Normal'])
    return m
def felt_mat(name='felt', color=(.78, .77, .73), wet=None):
    """Валяная шерсть. wet=(z0,z1): мокрый низ темнее и блестит."""
    m, n, b = node_mat(name); N = n.nodes.new; L = n.links.new; tc = N('ShaderNodeTexCoord'); a = N('ShaderNodeTexNoise'); a.inputs['Scale'].default_value = 9; a.inputs['Detail'].default_value = 8; L(tc.outputs['Object'], a.inputs['Vector'])
    cr = N('ShaderNodeValToRGB'); cr.color_ramp.elements[0].position = .3; cr.color_ramp.elements[0].color = (*[c*.72 for c in color], 1); cr.color_ramp.elements[1].position = .72; cr.color_ramp.elements[1].color = (*color, 1); L(a.outputs[0], cr.inputs[0]); out = cr.outputs[0]; b['Roughness'].default_value = .95
    if wet:
        sx = N('ShaderNodeSeparateXYZ'); L(tc.outputs['Object'], sx.inputs[0]); no = N('ShaderNodeMath'); no.operation = 'MULTIPLY_ADD'; no.inputs[1].default_value = .10; L(a.outputs[0], no.inputs[0]); L(sx.outputs['Z'], no.inputs[2])
        mr = N('ShaderNodeMapRange'); mr.inputs[1].default_value = wet[0]; mr.inputs[2].default_value = wet[1]; mr.inputs[3].default_value = 1; mr.inputs[4].default_value = 0; L(no.outputs[0], mr.inputs[0]); mx = N('ShaderNodeMix'); mx.data_type = 'RGBA'; mx.blend_type = 'MULTIPLY'; L(mr.outputs[0], mx.inputs[0]); L(out, mx.inputs[6]); mx.inputs[7].default_value = (.36, .33, .30, 1); out = mx.outputs[2]
        rr = N('ShaderNodeMapRange'); rr.inputs[3].default_value = .95; rr.inputs[4].default_value = .30; L(mr.outputs[0], rr.inputs[0]); L(rr.outputs[0], b['Roughness'])
    L(out, b['Base Color']); b['Sheen Weight'].default_value = .4
    f = N('ShaderNodeTexNoise'); f.inputs['Scale'].default_value = 160; f.inputs['Detail'].default_value = 4; L(tc.outputs['Object'], f.inputs['Vector']); bp = N('ShaderNodeBump'); bp.inputs['Strength'].default_value = .45; bp.inputs['Distance'].default_value = .004; L(f.outputs[0], bp.inputs['Height']); L(bp.outputs[0], b['Normal']); return m

# ---------- мех и волосы ----------
def fur(o, n, length, mat, group=None, seed=1, clump=.35, rough=.012, radius=.0011, child=0, steps=3):
    """Мех частицами: держится на деформированной сетке, не мерцает."""
    k_ = 1 if o.parent is None else 100   # сетки на скелете хранятся в сантиметрах
    length *= k_; radius *= k_
    md = o.modifiers.new('fur', 'PARTICLE_SYSTEM'); ps = o.particle_systems[-1]; st = ps.settings; st.type = 'HAIR'; st.use_advanced_hair = True; ps.seed = seed
    st.count = n; st.hair_length = length; st.hair_step = steps; st.render_step = steps; st.display_step = 2; st.emit_from = 'FACE'; st.distribution = 'RAND'; st.use_even_distribution = True
    st.normal_factor = .0070; st.factor_random = .0034; st.brownian_factor = .0024; st.length_random = .5; st.effector_weights.gravity = 0
    if child: st.child_type = 'INTERPOLATED'; st.child_nbr = child; st.rendered_child_count = child; st.clump_factor = clump; st.roughness_2 = rough; st.roughness_2_size = .6
    if mat.name not in [m.name for m in o.data.materials if m]: o.data.materials.append(mat)
    st.material = [m.name for m in o.data.materials].index(mat.name)+1
    st.root_radius = 1.0; st.tip_radius = .25; st.radius_scale = radius
    if group: ps.vertex_group_density = group
    return ps
def curves(name, P, R, mat):
    """P: [n, k, 3] точки прядей, R: [k] или [n,k] радиусы."""
    n, k, _ = P.shape; c = bpy.data.hair_curves.new(name); c.add_curves([k]*n); c.attributes['position'].data.foreach_set('vector', P.astype('f4').ravel()) if 'position' in c.attributes else c.position_data.foreach_set('vector', P.astype('f4').ravel())
    a = c.attributes.get('radius') or c.attributes.new('radius', 'FLOAT', 'POINT'); a.data.foreach_set('value', np.broadcast_to(R, (n, k)).astype('f4').ravel()); c.materials.append(mat); return link(bpy.data.objects.new(name, c))
def rest_on(o, coat, lay=.018, base=.005, band=.034):
    """Пряди ложатся на шубу: точки глубже поверхности выталкиваются наружу, у меховой полосы — выше ворса. Считается в каждом кадре."""
    g = bpy.data.node_groups.new('rest_on', 'GeometryNodeTree'); g.interface.new_socket('Geometry', in_out='INPUT', socket_type='NodeSocketGeometry'); g.interface.new_socket('Geometry', in_out='OUTPUT', socket_type='NodeSocketGeometry'); L = g.links.new
    def N(t, **k):
        n = g.nodes.new(t)
        for a, v in k.items(): setattr(n, a, v)
        return n
    def M(op, a, b=None, c=None, vec=False):
        n = N('ShaderNodeVectorMath' if vec else 'ShaderNodeMath', operation=op)
        for i, x in enumerate((a, b, c)):
            if x is None: continue
            if isinstance(x, (int, float)): n.inputs[i].default_value = x
            else: L(x, n.inputs[i])
        return n.outputs['Value'] if (vec and op == 'DOT_PRODUCT') else n.outputs[0]
    gi, go = N('NodeGroupInput'), N('NodeGroupOutput'); ob = N('GeometryNodeObjectInfo', transform_space='RELATIVE'); ob.inputs['Object'].default_value = coat; geo = ob.outputs['Geometry']; pos = N('GeometryNodeInputPosition').outputs[0]
    def near(dt, val):
        s = N('GeometryNodeSampleNearestSurface', data_type=dt); L(geo, s.inputs['Mesh']); L(val, s.inputs['Value']); L(pos, s.inputs['Sample Position']); return s.outputs['Value']
    sp = near('FLOAT_VECTOR', N('GeometryNodeInputPosition').outputs[0]); sn = near('FLOAT_VECTOR', N('GeometryNodeInputNormal').outputs[0]); na = N('GeometryNodeInputNamedAttribute', data_type='FLOAT'); na.inputs['Name'].default_value = 'fur'; fu = near('FLOAT', na.outputs['Attribute'])
    sn = M('NORMALIZE', sn, vec=True); d = M('DOT_PRODUCT', M('SUBTRACT', pos, sp, vec=True), sn, vec=True); un = 1/o.matrix_world.to_scale().x
    rv = N('FunctionNodeRandomValue', data_type='FLOAT'); ci = N('GeometryNodeCurveOfPoint'); L(ci.outputs['Curve Index'], rv.inputs['ID']); rnd = [x for x in rv.outputs if x.enabled and x.type == 'VALUE'][0]
    mg = M('ADD', M('MULTIPLY_ADD', rnd, lay*un, base*un), M('MULTIPLY', fu, band*un)); pu = M('MAXIMUM', M('SUBTRACT', mg, d), 0.0); pu = M('MINIMUM', pu, .14*un)
    sf = N('GeometryNodeSplineParameter').outputs['Factor']; mr = N('ShaderNodeMapRange', interpolation_type='SMOOTHSTEP'); L(sf, mr.inputs['Value']); mr.inputs['From Min'].default_value = .04; mr.inputs['From Max'].default_value = .38; pu = M('MULTIPLY', pu, mr.outputs[0])
    sc = N('ShaderNodeVectorMath', operation='SCALE'); L(sn, sc.inputs[0]); L(pu, sc.inputs['Scale']); st = N('GeometryNodeSetPosition'); L(gi.outputs[0], st.inputs['Geometry']); L(sc.outputs[0], st.inputs['Offset']); L(st.outputs[0], go.inputs[0])
    md = o.modifiers.new('rest', 'NODES'); md.node_group = g; md.show_viewport = False; return o   # только в рендере: сборка сцены не тормозит
def cell_uv(o):
    """Развёртка «каждой грани своя клетка» — однозначная привязка волос к коже."""
    me = o.data
    if 'cell' in me.uv_layers: return
    act = me.uv_layers.active.name; u = me.uv_layers.new(name='cell'); G = math.ceil(math.sqrt(len(me.polygons))); C = [(.1, .1), (.9, .1), (.9, .9), (.1, .9)]; d = np.zeros((len(me.loops), 2), 'f4')
    for i, p in enumerate(me.polygons):
        for j, l in enumerate(p.loop_indices): d[l] = ((i % G+C[j % 4][0])/G, (i//G+C[j % 4][1])/G)
    u.data.foreach_set('uv', d.ravel()); me.uv_layers.active = me.uv_layers[act]; me.uv_layers[act].active_render = True
def attach(c, av, roots):
    """Пряди едут за кожей: мимика, челюсть, поворот головы (узел Deform Curves on Surface)."""
    from mathutils.bvhtree import BVHTree; from mathutils.interpolate import poly_3d_calc
    o = av['mesh']; cell_uv(o); me = o.data; me.calc_loop_triangles(); P = [o.matrix_world@Vector(x) for x in co(me)]; tr = [tuple(t.vertices) for t in me.loop_triangles]; bv = BVHTree.FromPolygons(P, tr); ul = me.uv_layers['cell'].data; U = np.zeros((len(roots), 2), 'f4')
    for i, r in enumerate(roots):
        h, n, k, _ = bv.find_nearest(r); t = me.loop_triangles[k]; w = poly_3d_calc([P[v] for v in tr[k]], h); U[i] = sum((np.array(ul[l].uv[:])*q for l, q in zip(t.loops, w)), np.zeros(2))
    bpy.context.view_layer.update(); mw = c.matrix_world.copy(); c.parent = av['arm']; c.matrix_parent_inverse = av['arm'].matrix_world.inverted(); c.matrix_basis = mw
    d = c.data; d.surface = o; d.surface_uv_map = 'cell'; a = d.attributes.get('surface_uv_coordinate') or d.attributes.new('surface_uv_coordinate', 'FLOAT2', 'CURVE'); a.data.foreach_set('vector', U.ravel()); o.add_rest_position_attribute = True
    g = bpy.data.node_groups.get('onskin')
    if not g:
        g = bpy.data.node_groups.new('onskin', 'GeometryNodeTree'); g.interface.new_socket('G', in_out='INPUT', socket_type='NodeSocketGeometry'); g.interface.new_socket('G', in_out='OUTPUT', socket_type='NodeSocketGeometry'); i, q, w = g.nodes.new('NodeGroupInput'), g.nodes.new('NodeGroupOutput'), g.nodes.new('GeometryNodeDeformCurvesOnSurface'); g.links.new(i.outputs[0], w.inputs[0]); g.links.new(w.outputs[0], q.inputs[0])
    c.modifiers.new('onskin', 'NODES').node_group = g; return c
def strands(roots, dirs, length, grav, k, rng, wave=.006, freq=5, clumps=60, clump=.6, push=None, spread=.0):
    """Пряди: старт по нормали, затем падают вниз, волна и сборка в локоны."""
    n = len(roots); P = np.zeros((n, k, 3), 'f4'); d = dirs.copy(); p = roots.copy(); L = length/(k-1); P[:, 0] = p
    c = roots[rng.choice(n, clumps, replace=False)]; idx = np.argmin(((roots[:, None]-c[None])**2).sum(-1), 1); ph = rng.uniform(0, 6.28, clumps)[idx]; amp = (rng.uniform(.5, 1.3, clumps)[idx]*wave)[:, None]
    for j in range(1, k):
        d = d*(1-grav)+np.array([0, 0, -1.])*grav; d += rng.normal(0, .075, d.shape); d /= np.linalg.norm(d, axis=1, keepdims=True); p = p+d*(L[:, None] if np.ndim(L) else L)
        if push is not None: p = push(p)
        P[:, j] = p
    t = np.linspace(0, 1, k)[None, :, None]; cen = np.zeros((clumps, k, 3)); cnt = np.bincount(idx, minlength=clumps).clip(1)
    for ax in range(3):
        for j in range(k): cen[:, j, ax] = np.bincount(idx, P[:, j, ax], clumps)/cnt
    P += (cen[idx]-P)*clump*(t**1.4); w = np.stack([np.sin(t[..., 0]*freq*2+ph[:, None]), .6*np.cos(t[..., 0]*freq*1.7+ph[:, None]*1.3), 0*t[..., 0].repeat(n, 0)], -1); return P+w*amp[:, None]*t

# ---------- ступни ----------
def mh_foot():
    """Левая ступня и голень MakeHuman (взрослый мужчина), в системе Rocketbox: лодыжка и носок совмещены."""
    vs, fs, g = [], [], ''
    for l in open(MH+'3dobjs/base.obj'):
        if l.startswith('v '): vs.append([float(x) for x in l.split()[1:4]])
        elif l.startswith('g '): g = l.split()[1]
        elif l.startswith('f ') and g == 'body': fs.append([int(x.split('/')[0])-1 for x in l.split()[1:]])
    v = np.array(vs)
    def tgt(p, w):
        for l in open(MH+'targets/'+p):
            if l.strip() and l[0] != '#': a = l.split(); v[int(a[0])] += w*np.array([float(x) for x in a[1:4]])
    tgt('macrodetails/caucasian-male-old.target', .7); tgt('macrodetails/caucasian-male-young.target', .3); tgt('macrodetails/universal-male-old-averagemuscle-averageweight.target', .7); tgt('macrodetails/universal-male-young-averagemuscle-averageweight.target', .3)
    v = np.stack([v[:, 0], -v[:, 2], v[:, 1]], 1)*.1; used = np.unique(np.concatenate([np.array(f) for f in fs])); z0 = v[used, 2].min(); v[:, 2] -= z0
    keep = (v[:, 2] < .80) & (v[:, 0] > .0) & (v[:, 0] < .30); F = [f for f in fs if all(keep[i] for i in f)]; ids = np.unique(np.concatenate([np.array(f) for f in F])); mp = -np.ones(len(v), int); mp[ids] = np.arange(len(ids)); V = v[ids]; F = [[mp[i] for i in f] for f in F]
    low = V[V[:, 2] < .05]; toe = low[low[:, 1].argmin()]; heel = low[low[:, 1].argmax()]; an = V[(V[:, 2] > .09) & (V[:, 2] < .12)].mean(0); print('MH ступня: длина', round(float(heel[1]-toe[1]), 3), 'лодыжка', an.round(3), 'носок', toe.round(3))
    d = np.array([.151-.117, -.119-.015]); d /= np.linalg.norm(d); fd = V[V[:, 2] < .03]; c0 = fd[fd[:, 1] > fd[:, 1].min()*.3+fd[:, 1].max()*.7].mean(0)[:2]; c1 = fd[fd[:, 1] < fd[:, 1].min()*.6+fd[:, 1].max()*.4].mean(0)[:2]; e = (c1-c0)/np.linalg.norm(c1-c0)
    a = np.arctan2(d[1], d[0])-np.arctan2(e[1], e[0]); R = np.array([[np.cos(a), -np.sin(a)], [np.sin(a), np.cos(a)]]); k = ss(.35, .12, V[:, 2])[:, None]; V[:, :2] = (V[:, :2]-an[:2])@R.T; V[:, :2] *= 1.04; V[:, :2] += np.array([.117, .012]); return V, F
def skin_mat(col=(.62, .36, .27), cold=True):
    m, n, b = node_mat('foot'); N = n.nodes.new; L = n.links.new; tc = N('ShaderNodeTexCoord'); a = N('ShaderNodeTexNoise'); a.inputs['Scale'].default_value = .22; a.inputs['Detail'].default_value = 7; L(tc.outputs['Object'], a.inputs['Vector'])
    cr = N('ShaderNodeValToRGB'); e = cr.color_ramp.elements; e[0].position = .30; e[0].color = (*[c*q for c, q in zip(col, (.72, .58, .72))], 1); e[1].position = .68; e[1].color = (*col, 1); L(a.outputs[0], cr.inputs[0]); at = N('ShaderNodeAttribute'); at.attribute_name = 'tint'; mx = N('ShaderNodeMix'); mx.data_type = 'RGBA'; L(at.outputs['Fac'], mx.inputs[0]); L(cr.outputs[0], mx.inputs[6]); mx.inputs[7].default_value = (.46, .135, .13, 1); L(mx.outputs[2], b['Base Color'])
    b['Roughness'].default_value = .48; b['Subsurface Weight'].default_value = .15; b['Subsurface Radius'].default_value = (1, .3, .15); b['Subsurface Scale'].default_value = .012
    f = N('ShaderNodeTexVoronoi'); f.inputs['Scale'].default_value = 3.2; L(tc.outputs['Object'], f.inputs['Vector']); w = N('ShaderNodeTexNoise'); w.inputs['Scale'].default_value = .9; L(tc.outputs['Object'], w.inputs['Vector']); ad = N('ShaderNodeMath'); ad.operation = 'MULTIPLY_ADD'; ad.inputs[1].default_value = .25; L(f.outputs[0], ad.inputs[0]); L(w.outputs[0], ad.inputs[2]); bp = N('ShaderNodeBump'); bp.inputs['Strength'].default_value = .30; bp.inputs['Distance'].default_value = .25; L(ad.outputs[0], bp.inputs['Height']); L(bp.outputs[0], b['Normal']); return m
_foot = None
def feet(av, mat, name='foot', sock=False, top=.45, grow=0.0):
    global _foot
    if _foot is None: _foot = mh_foot()
    V, F = _foot[0].copy(), _foot[1]; F = [f for f in F if max(V[i, 2] for i in f) < top]; ids = np.unique(np.concatenate([np.array(f) for f in F])); mp = -np.ones(len(V), int); mp[ids] = np.arange(len(ids)); V = V[ids]; F = [[int(mp[i]) for i in f] for f in F]
    for sd, s in (('L', 1), ('R', -1)):
        v = V*[s, 1, 1]; f = [q[::-1] for q in F] if s < 0 else F; o = newmesh(f'{name}{sd}', v, f, mat)
        if sock:
            bm = bmesh.new(); bm.from_mesh(o.data); bmesh.ops.holes_fill(bm, edges=[e for e in bm.edges if e.is_boundary], sides=0); bmesh.ops.triangulate(bm, faces=bm.faces); bmesh.ops.recalc_face_normals(bm, faces=bm.faces); bm.to_mesh(o.data); bm.free()
            x = o.modifiers.new('r', 'REMESH'); x.mode = 'VOXEL'; x.voxel_size = .0075; x.use_smooth_shade = True; d = o.modifiers.new('d', 'DISPLACE'); d.strength = .007; d.mid_level = 0; sm = o.modifiers.new('s', 'SMOOTH'); sm.factor = .5; sm.iterations = 14; applymods(o)
        else:
            x = o.modifiers.new('sub', 'SUBSURF'); x.levels = x.render_levels = 1; applymods(o)
        v = co(o.data); t = o.data.attributes.new('tint', 'FLOAT', 'POINT'); tl = ss(-.10, -.20, v[:, 1])*.75+ss(.055, .085, v[:, 1])*ss(.05, .02, v[:, 2])*.6; t.data.foreach_set('value', np.clip(tl, 0, 1).astype('f4'))
        z = v[:, 2]; y = v[:, 1]; wc = ss(.07, .155, z); wt = ss(-.085, -.135, y)*(1-wc); th = ss(.43, .57, z)*wc; rig(o, av, {f'{sd} Calf': wc-th, f'{sd} Thigh': th, f'{sd} Toe0': wt, f'{sd} Foot': 1-wc-wt}); av.setdefault('feet', []).append(o)

# ---------- сетка аватара ----------
def cut(av, keep):
    """Оставляет грани, для которых keep(центр в мире, имя материала)."""
    o = av['mesh']; me = o.data; mw = o.matrix_world; bm = bmesh.new(); bm.from_mesh(me); nm = [m.name for m in me.materials]
    bmesh.ops.delete(bm, geom=[f for f in bm.faces if not keep(mw@f.calc_center_median(), nm[f.material_index])], context='FACES'); bm.to_mesh(me); bm.free(); me.update()
def hem_cut(av, z):
    """Ровный срез по высоте: ботинки убираем, штанины остаются с прямым краем."""
    o = av['mesh']; bm = bmesh.new(); bm.from_mesh(o.data); mi = o.matrix_world.inverted(); n = (mi.to_3x3()@Vector((0, 0, 1))).normalized()
    bmesh.ops.bisect_plane(bm, geom=bm.verts[:]+bm.edges[:]+bm.faces[:], plane_co=mi@Vector((0, 0, z)), plane_no=n, clear_inner=True)
    # остатки голенища ботинка внутри штанины
    seen = set(); 
    for v0 in bm.verts:
        if v0 in seen: continue
        st = [v0]; comp = []; seen.add(v0)
        while st:
            a = st.pop(); comp.append(a)
            for e in a.link_edges:
                b = e.other_vert(a)
                if b not in seen: seen.add(b); st.append(b)
        zz = [(o.matrix_world@c.co).z for c in comp]
        if max(zz) < .25: bmesh.ops.delete(bm, geom=comp, context='VERTS')
    bm.to_mesh(o.data); bm.free(); o.data.update()
def hidden(av, s=True):
    for o in av['parts']: o.hide_render = s

# ---------- Костя ----------
def hair_k(av, n=38000, nape=False):
    """Настоящие пряди вместо пластиковой причёски: корни — там, где на текстуре головы волосы."""
    from mathutils.bvhtree import BVHTree
    o = av['mesh']; me = o.data; mw = o.matrix_world; nm = [m.name for m in me.materials]; rng = np.random.default_rng(4 if nape else 3); cut(av, lambda c, m: 'opacity' not in m or (c.z < 1.72 and c.y < -.075)); me = o.data
    P = np.array([(mw@Vector(c))[:] for c in co(me)]); me.calc_loop_triangles(); uvl = me.uv_layers[0].data; T, UV = [], []
    for t in me.loop_triangles:
        if 'head' in nm[t.material_index]: T.append(P[list(t.vertices)]); UV.append([uvl[l].uv[:] for l in t.loops])
    T, UV = np.array(T), np.array(UV); nr = np.cross(T[:, 1]-T[:, 0], T[:, 2]-T[:, 0]); ar = np.linalg.norm(nr, axis=1)+1e-12; nr /= ar[:, None]; bv = BVHTree.FromPolygons([tuple(p) for p in T.reshape(-1, 3)], [(3*i, 3*i+1, 3*i+2) for i in range(len(T))])
    im = next(x.image for m in me.materials if 'head' in m.name for x in m.node_tree.nodes if x.type == 'TEX_IMAGE' and '_color' in x.image.name.lower()); w, h = im.size; px = np.zeros(w*h*im.channels, 'f4'); im.pixels.foreach_get(px); px = px.reshape(h, w, im.channels)[:, :, :3].mean(-1)
    i = rng.choice(len(T), n*4, p=ar/ar.sum()); a, b = rng.random(n*4), rng.random(n*4); f = a+b > 1; a[f], b[f] = 1-a[f], 1-b[f]; L = lambda X: X[i, 0]+a[:, None]*(X[i, 1]-X[i, 0])+b[:, None]*(X[i, 2]-X[i, 0]); p, uv, nn = L(T), L(UV), nr[i]
    lum = px[(uv[:, 1] % 1*h).astype(int).clip(0, h-1), (uv[:, 0] % 1*w).astype(int).clip(0, w-1)]; ok = ((((p[:, 1] > .015) & (p[:, 2] > 1.615)) | ((p[:, 1] > -.055) & (p[:, 2] > 1.775))) & (lum < .50)) if nape else (lum < .20) & (p[:, 2] > 1.655) & ~((p[:, 1] < -.07) & (p[:, 2] < 1.735)) & ~((p[:, 1] < -.035) & (p[:, 2] < 1.70)); p, nn = p[ok][:n], nn[ok][:n]; N = len(p); print('волос', N)
    k = 9; W0 = np.array([.018, .055, 1.80]); fl = p-W0; fl -= nn*(fl*nn).sum(1, keepdims=True); fl /= np.linalg.norm(fl, axis=1, keepdims=True)+1e-6
    front = ss(.0, -.08, p[:, 1])*ss(1.74, 1.77, p[:, 2]); fl += front[:, None]*np.array([-1.1, -.15, .35]); side = ss(.045, .075, np.abs(p[:, 0])); fl += side[:, None]*np.array([0, .25, -.7]); fl /= np.linalg.norm(fl, axis=1, keepdims=True)
    nc = 420; cs = p[rng.choice(N, nc, replace=False)]; idx = np.argmin(((p[:, None]-cs[None])**2).sum(-1), 1); cd = rng.normal(0, .24, (nc, 3)); cl = rng.uniform(.7, 1.3, nc); fl = fl+cd[idx]; fl /= np.linalg.norm(fl, axis=1, keepdims=True)
    ln = (.028+.020*ss(1.70, 1.79, p[:, 2])+.020*front)*cl[idx]*rng.uniform(.75, 1.1, N); ln *= np.where(p[:, 2] < 1.70, .45, 1); S_ = np.zeros((N, k, 3)); q = p-nn*.001; S_[:, 0] = q; d = nn*.25+fl*.9; lift = rng.uniform(.003, .008, N)+.005*front
    for j in range(1, k):
        t = j/(k-1); d = d*.55+fl*.45+np.array([0, 0, -.10*t]); d /= np.linalg.norm(d, axis=1, keepdims=True); q = q+d*(ln/(k-1))[:, None]+rng.normal(0, .0004, q.shape)
        for m in range(N):
            c, nq, _, dist = bv.find_nearest(q[m])
            if c is None: continue
            s_ = (Vector(q[m])-c).dot(nq); tg = lift[m]*(.25+.75*t)
            if s_ < tg*.45: q[m] += np.array(nq)*(tg*.45-s_)
        S_[:, j] = q
    cen = np.stack([np.stack([np.bincount(idx, S_[:, j, x], nc)/np.bincount(idx, minlength=nc).clip(1) for x in range(3)], 1) for j in range(k)], 1); tt = np.linspace(0, 1, k)[None, :, None]; S_ += (cen[idx]-S_)*.30*tt**1.3
    hr = curves('hair_k', S_, np.linspace(1, .25, k)**.8*.00040, hair_mat('khair', (.018, .011, .008), (.052, .030, .018), .62, .5)); to_bone(hr, av, 'Head'); av['hair_b' if nape else 'hair'] = hr
def kostya(loc=(0, 0, 0), rz=0):
    """Вихрастая голова + свитер в ромбы (высокий ворот прячет шов), домашние носки."""
    av = avatar('Medical_Male_01'); av['mesh'].data.shape_keys.animation_data_clear(); bd = avatar('Male_Adult_13'); bpy.context.view_layer.update(); av['name'] = 'Костя'
    cut(av, lambda c, m: 'head' in m or 'opacity' in m); cut(bd, lambda c, m: 'body' in m); hem_cut(bd, .085)
    b = bd['mesh']; b.parent = av['arm']
    for m in b.modifiers:
        if m.type == 'ARMATURE': m.object = av['arm']
    bpy.data.objects.remove(bd['arm']); bpy.data.objects.remove(bd['root'])
    hair_k(av); hair_k(av, 20000, nape=True)   # затылок: короткие пряди вместо гладкой текстуры
    wool = tex_mat('Fabric030', scale=.06, tint=(.50, .47, .44), rough=.95, bump=1.2); feet(av, wool, 'sock', sock=True); av['root'].location = loc; av['root'].rotation_euler[2] = rz; av['parts'] = [av['mesh'], b, av['hair']]+av['feet']; av['body'] = b; return av

# ---------- Дед Мороз ----------
HEM = .56
def coat(av):
    src = av['mesh']; me = src.data; v = np.array([(src.matrix_world@Vector(c))[:] for c in co(me)]); nm = [m.name for m in me.materials]
    bm = bmesh.new(); vs = [bm.verts.new(p) for p in v]
    for p in me.polygons:
        c = v[list(p.vertices)].mean(0)
        if 'body' in nm[p.material_index] and c[2] > .88 and abs(c[0]) < .575 and c[2] < 1.52:
            try: bm.faces.new([vs[i] for i in p.vertices])
            except ValueError: pass
    bmesh.ops.delete(bm, geom=[x for x in bm.verts if not x.link_faces], context='VERTS'); bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=.0008); bmesh.ops.holes_fill(bm, edges=[e for e in bm.edges if e.is_boundary], sides=0); bmesh.ops.triangulate(bm, faces=bm.faces); bmesh.ops.recalc_face_normals(bm, faces=bm.faces); m2 = bpy.data.meshes.new('shuba'); bm.to_mesh(m2); bm.free(); o = link(bpy.data.objects.new('shuba', m2))
    d = o.modifiers.new('d', 'DISPLACE'); d.strength = .030; d.mid_level = 0; applymods(o)
    # рукава толще к кисти; живот; юбка-колокол со складками
    parts = [o]; th = np.linspace(0, 2*np.pi, 97)[:-1]; zs = np.linspace(HEM, 1.22, 48); V = []; rg = random.Random(4); fold = [(k, rg.uniform(0, 6.28), rg.uniform(.6, 1.2)) for k in (5, 8, 11, 13)]
    for z in zs:
        t = (1.22-z)/(1.22-HEM); rx = .205+.108*t**.85; ry = .165+.112*t**.85; by = .035*math.exp(-((z-1.10)/.13)**2); fd = sum(a*np.sin(k*th+p) for k, p, a in fold)*.0075*max(0, t-.18)**1.1; r = 1+fd/.3*2.2
        V.append(np.stack([np.cos(th)*rx*r, np.sin(th)*ry*r-by-.010, np.full_like(th, z)], 1))
    V = np.concatenate(V); n = 96; F = [(i*n+j, i*n+(j+1) % n, (i+1)*n+(j+1) % n, (i+1)*n+j) for i in range(len(zs)-1) for j in range(n)]+[tuple(range(n))[::-1], tuple((len(zs)-1)*n+j for j in range(n))]; parts.append(newmesh('skirt', V, F))
    sp = sphere('belly', 1, (0, -.045, 1.10)); sp.scale = (.205, .185, .20); parts.append(sp); sp = sphere('chest', 1, (0, .005, 1.32)); sp.scale = (.215, .165, .17); parts.append(sp)
    def tube(p0, p1, r0, r1): p0, p1 = Vector(p0), Vector(p1); q = cyl('sl', r0, (p1-p0).length, (p0+p1)/2, r2=r1, seg=32); q.rotation_euler = (p1-p0).to_track_quat('Z', 'Y').to_euler(); parts.append(q)
    for s in (1, -1): tube((.20*s, .025, 1.425), (.416*s, .019, 1.23), .092, .080); tube((.405*s, .020, 1.24), (.566*s, -.070, 1.070), .078, .086); q = sphere('sh', .098, (.185*s, .022, 1.425)); parts.append(q); q = sphere('el', .080, (.413*s, .019, 1.233)); parts.append(q)
    active(parts[0]); [p.select_set(True) for p in parts]; bpy.ops.object.join(); o = bpy.context.object
    r = o.modifiers.new('r', 'REMESH'); r.mode = 'VOXEL'; r.voxel_size = .011; r.use_smooth_shade = True; s_ = o.modifiers.new('s', 'SMOOTH'); s_.factor = .5; s_.iterations = 6; applymods(o)
    # складки рукавов и перетянутая талия
    v = co(o.data); nn = np.zeros_like(v); o.data.vertices.foreach_get('normal', nn.ravel()) if False else None; no = np.array([x.normal[:] for x in o.data.vertices])
    arm = ss(.24, .32, np.abs(v[:, 0]))*(v[:, 2] > 1.0); u = (np.abs(v[:, 0])-.2)*.75-(v[:, 2]-1.4)*.75
    w = np.sin(u*78+3*np.sin(v[:, 1]*22))*.0042*arm*(.4+.6*ss(.05, .25, u)); noi = np.array([noise.noise(Vector(p)*Vector((9, 9, 4)).length*.55) for p in v])*.006; waist = np.exp(-((v[:, 2]-1.055)/.05)**2)*(1-arm)*-.016; fw = np.sin(np.arctan2(v[:, 1], v[:, 0])*9+v[:, 2]*6)*.005*np.exp(-((v[:, 2]-1.13)/.07)**2)*(1-arm)
    setco(o.data, v+no*(w+noi+waist+fw)[:, None]); v = co(o.data)
    # низ открыт, внутри темно
    bm = bmesh.new(); bm.from_mesh(o.data); bmesh.ops.delete(bm, geom=[f for f in bm.faces if f.normal.z < -.75 and f.calc_center_median().z < HEM+.03], context='FACES'); bm.to_mesh(o.data); bm.free(); v = co(o.data)
    # UV вышивки: по кругу × высота над опушкой
    me = o.data; uv = me.uv_layers.new(name='orn'); li = np.zeros(len(me.loops), int); me.loops.foreach_get('vertex_index', li); an = np.arctan2(v[:, 1], v[:, 0])/(2*np.pi)*5; A = an[li]
    ls = np.zeros(len(me.polygons), int); lt = np.zeros(len(me.polygons), int); me.polygons.foreach_get('loop_start', ls); me.polygons.foreach_get('loop_total', lt); pi_ = np.repeat(np.arange(len(ls)), lt); mx = np.maximum.reduceat(A, ls); mn = np.minimum.reduceat(A, ls); wrap = (mx-mn > 2.5)[pi_]; A = np.where(wrap & (A < 0), A+5, A)
    sk = (np.abs(v[:, 0]) < .46) & (v[:, 2] < 1.0); U = np.stack([A, np.where(sk, (v[:, 2]-HEM-.135)/.21, -1)[li]], 1).astype('f4'); uv.data.foreach_set('uv', U.ravel())
    o.data.materials.clear(); o.data.materials.append(coat_mat()); o.data.polygons.foreach_set('use_smooth', [True]*len(o.data.polygons))
    # веса: верх — с тела аватара, юбка — таз и бёдра
    from mathutils.kdtree import KDTree; kd = KDTree(len(me.vertices)); sv = np.array([(src.matrix_world@Vector(c))[:] for c in co(src.data)]); G = {g.index: g.name[6:] for g in src.vertex_groups}; SW = [{G[g.group]: g.weight for g in x.groups} for x in src.data.vertices]; okv = [i for i in range(len(sv)) if sv[i][2] > .86 and sv[i][2] < 1.54]
    kd = KDTree(len(okv)); [kd.insert(sv[i], i) for i in okv]; kd.balance(); W = {}; N = len(v); bones = ('Pelvis', 'Spine', 'Spine1', 'Spine2', 'Neck', 'L Clavicle', 'R Clavicle', 'L UpperArm', 'R UpperArm', 'L Forearm', 'R Forearm', 'L Hand', 'R Hand', 'L Thigh', 'R Thigh', 'L Calf', 'R Calf')
    for b in bones: W[b] = np.zeros(N)
    for i, p in enumerate(v):
        ns = kd.find_n(p, 6); tot = sum(1/(d+.01)**2 for _, _, d in ns)
        for _, j, d in ns:
            for b, w in SW[j].items():
                if b in W: W[b][i] += w/(d+.01)**2/tot
    for s in 'LR': W[f'{s} Forearm'] += W[f'{s} Hand']; W[f'{s} Hand'][:] = 0
    k = ss(1.06, .92, v[:, 2])*(np.abs(v[:, 0]) < .47); 
    for b in bones: W[b] *= 1-k
    lx = ss(-.10, .10, v[:, 0]); leg = k*ss(.95, .45, v[:, 2])*.72; cf = ss(.62, .34, v[:, 2])*.45; W['Pelvis'] += k-leg
    for s, q in (('L', lx), ('R', 1-lx)): W[f'{s} Thigh'] += leg*q*(1-cf); W[f'{s} Calf'] += leg*q*cf
    tot = sum(W.values()); tot[tot == 0] = 1; W = {b: w/tot for b, w in W.items()}
    # сглаживание весов по рёбрам
    e = np.zeros(len(me.edges)*2, int); me.edges.foreach_get('vertices', e); e = e.reshape(-1, 2); dg = np.bincount(e.ravel(), minlength=N).clip(1)
    for b in W:
        w = W[b]
        for _ in range(6): w = .4*w+.6*(np.bincount(e[:, 0], w[e[:, 1]], N)+np.bincount(e[:, 1], w[e[:, 0]], N))/dg
        W[b] = w
    # меховая опушка: подол, борт, манжеты
    hem = ss(HEM+.105, HEM+.085, v[:, 2])*(np.abs(v[:, 0]) < .47); fr = ss(.042, .032, np.abs(v[:, 0]))*(v[:, 1] < 0)*ss(1.50, 1.46, v[:, 2]); q = np.stack([np.abs(v[:, 0]), v[:, 1], v[:, 2]], 1); a = np.array([.416, .019, 1.23]); ax = np.array([.588, -.081, 1.046])-a; Lf = np.linalg.norm(ax); ax /= Lf; s1 = (q-a)@ax; rad = np.linalg.norm(q-a-s1[:, None]*ax, axis=1); cuff = ss(.125, .140, s1)*(rad < .14)*(v[:, 2] > .95)
    band = np.maximum.reduce([hem, fr, cuff]); no = np.array([x.normal[:] for x in me.vertices]); setco(me, v+no*(band*.013)[:, None]); o.data.materials.append(felt_mat('fur_base', FUR)); pf = np.maximum.reduceat(band[li], ls) > .5; me.polygons.foreach_set('material_index', pf.astype(int))
    rig(o, av, W); g = o.vertex_groups.new(name='fur'); [g.add(np.nonzero(np.round(band, 1) == lv)[0].tolist(), float(lv), 'REPLACE') for lv in np.unique(np.round(band, 1)) if lv > 0]
    return o
def ring(name, rx, ry, c, r, rz_=None, mat=None, seg=120, sec=18, tilt=0, sq=1.0, wob=.0, dy=None):
    th = np.linspace(0, 2*np.pi, seg+1)[:-1]; ph = np.linspace(0, 2*np.pi, sec+1)[:-1]; V = []
    for t in th:
        for p in ph: q = r*(1+wob*math.sin(t*7+p*2)); V.append(((rx+q*np.cos(p))*np.cos(t), (ry+q*np.cos(p))*np.sin(t), q*sq*np.sin(p)+tilt*np.sin(t)*ry))
    F = [(i*sec+j, ((i+1) % seg)*sec+j, ((i+1) % seg)*sec+(j+1) % sec, i*sec+(j+1) % sec) for i in range(seg) for j in range(sec)]; return newmesh(name, np.array(V)+np.array(c), F, mat)
def moroz(loc=(0, 0, 0), rz=0, beard_n=60000, fur_k=1.0):
    av = avatar('Male_Adult_03'); av['mesh'].data.shape_keys.animation_data_clear(); bpy.context.view_layer.update(); av['name'] = 'Мороз'; rng = np.random.default_rng(5); furm = hair_mat('furhair', (.62, .64, .67), (.93, .94, .96), .6, .2)
    sh = coat(av); fur(sh, int(52000*fur_k), .030, furm, 'fur', 3, radius=.0009)
    cut(av, lambda c, m: 'head' in m or 'opacity' in m or (abs(c.x) > .588 and c.z < 1.14))
    feet(av, skin_mat(), 'foot', top=.76)   # голень и низ бедра уходят под шубу — сбоку и в шаге пустоты нет
    # воротник
    col = ring('collar', .098, .098, (0, .006, 1.505), .040, tilt=-.10, sq=1.25, wob=.06, mat=felt_mat('fur_base2', FUR)); cv = co(col.data); rig(col, av, {'Neck': np.full(len(cv), .45), 'Spine2': np.full(len(cv), .55)}); fur(col, int(15000*fur_k), .030, furm, seed=5, radius=.0009)
    # кушак
    belt_m = tex_mat('Fabric060', scale=.05, tint=(.30, .36, .47), rough=.55, bump=1.5); B = ring('belt', .205, .182, (0, -.030, 1.052), .0115, mat=belt_m, sq=3.1, wob=.07, seg=160); cv = co(B.data); dg = bpy.context.evaluated_depsgraph_get(); be = sh.evaluated_get(dg); mi = sh.matrix_world.inverted()
    c0 = np.array([0, -.030]); 
    for i in range(160):   # прилегает к шубе: радиус по лучу из центра
        a = 2*np.pi*i/160; d = Vector((math.cos(a), math.sin(a), 0)); ok, hit, nn_, _ = sh.ray_cast(mi@Vector((0, -.03, 1.052)), (mi.to_3x3()@d).normalized()); R = ((sh.matrix_world@hit)-Vector((0, -.03, 1.052))).length if ok else .2
        rr = math.hypot(.205*math.cos(a), .182*math.sin(a)); cv[i*18:(i+1)*18, 0] += d.x*(R-rr+.004); cv[i*18:(i+1)*18, 1] += d.y*(R-rr+.004)
    setco(B.data, cv); fy = cv[:, 1].min(); rig(B, av, {'Spine': np.full(len(cv), .6), 'Pelvis': np.full(len(cv), .4)})
    kn = sphere('knot', 1, (.085, fy+.004, 1.050), belt_m, seg=24); kn.scale = (.030, .020, .034); applymods(kn); bpy.ops.object.transform_apply(location=True, rotation=True, scale=True); rig(kn, av, {'Pelvis': np.ones(len(kn.data.vertices))})
    for q, (x1, z1) in enumerate(((.060, .74), (.135, .80))):   # концы кушака свисают по полам шубы
        V = []; m_ = 16
        for i in range(m_):
            t = i/(m_-1); x = .085+(x1-.085)*t; z = 1.035+(z1-1.035)*t; ok, hit, _, _ = sh.ray_cast(mi@Vector((x, -1, z)), (mi.to_3x3()@Vector((0, 1, 0))).normalized()); y = (sh.matrix_world@hit).y-.010 if ok else fy; w_ = .022+.010*t
            for a_ in range(7): u_ = a_/6-.5; V.append((x+u_*2*w_, y-.004*math.cos(u_*6+q), z))
        tl = newmesh('tail', V, [(i*7+j, i*7+j+1, (i+1)*7+j+1, (i+1)*7+j) for i in range(m_-1) for j in range(6)], belt_m); so = tl.modifiers.new('s', 'SOLIDIFY'); so.thickness = .004; applymods(tl); tz = co(tl.data)[:, 2]; lg = ss(.95, .45, tz)*.72; rig(tl, av, {'Pelvis': 1-lg, 'L Thigh': lg*.9, 'R Thigh': lg*.1})
    # шапка: мягкий красный купол и широкая опушка
    capm = coat_mat(); dome = sphere('cap', 1, (0, .010, 1.775), None, seg=64); dome.scale = (.122, .134, .150); applymods(dome); bpy.ops.object.transform_apply(location=True, rotation=True, scale=True); bm = bmesh.new(); bm.from_mesh(dome.data); bmesh.ops.delete(bm, geom=[x for x in bm.verts if x.co.z < 1.748+.20*x.co.y], context='VERTS'); bm.to_mesh(dome.data); bm.free(); cv = co(dome.data); k = ss(1.80, 1.93, cv[:, 2]); cv[:, 0] *= 1+.10*k*np.sin(np.arctan2(cv[:, 1]-.01, cv[:, 0])*5+1)*.5; cv[:, 2] += np.array([noise.noise(Vector(p)*14) for p in cv])*.012; setco(dome.data, cv); dome.data.uv_layers.active.name = 'orn'; u = np.zeros(len(dome.data.loops)*2, 'f4'); dome.data.uv_layers['orn'].data.foreach_get('uv', u); u = u.reshape(-1, 2); u[:, 0] *= 3; u[:, 1] = (u[:, 1]-.64)/.26; dome.data.uv_layers['orn'].data.foreach_set('uv', u.ravel()); dome.data.materials.append(capm); dome['cap'] = 1
    br = ring('capfur', .088, .102, (0, .006, 1.772), .036, tilt=.20, sq=1.15, wob=.05, mat=felt_mat('fur_base3', FUR)); fur(br, int(20000*fur_k), .032, furm, seed=9, radius=.0009)
    to_bone(dome, av, 'Head'); to_bone(br, av, 'Head')
    # борода, усы, брови, виски — пряди от поверхности лица
    me = av['mesh'].data; mw = av['mesh'].matrix_world; nm = [m.name for m in me.materials]; T = []
    me.calc_loop_triangles(); P = np.array([(mw@Vector(c))[:] for c in co(me)])
    for t in me.loop_triangles:
        if 'head' in nm[t.material_index]: T.append(P[list(t.vertices)])
    T = np.array(T); nr = np.cross(T[:, 1]-T[:, 0], T[:, 2]-T[:, 0]); ar = np.linalg.norm(nr, axis=1)+1e-12; nr = nr/ar[:, None]
    def roots(n, ok):
        c = T.mean(1); w = ar*ok(c, nr); w = w/w.sum(); i = rng.choice(len(T), n, p=w); a, b = rng.random(n), rng.random(n); f = a+b > 1; a[f], b[f] = 1-a[f], 1-b[f]; p = T[i, 0]+a[:, None]*(T[i, 1]-T[i, 0])+b[:, None]*(T[i, 2]-T[i, 0]); g = ok(p, nr[i]) > 0; return p[g], nr[i][g]
    hm = hair_mat('beard', (.40, .36, .30), (.80, .76, .67), .45, .35)
    def chest(p):   # борода ложится на грудь и не проваливается в шубу
        lim = np.interp(p[:, 2], [1.0, 1.10, 1.25, 1.40, 1.50, 1.60], [-.262, -.258, -.215, -.198, -.150, -.05])+.55*np.abs(p[:, 0])**1.5; p[:, 1] = np.minimum(p[:, 1], lim); return p
    mouth = lambda c: (np.abs(c[:, 0]) < .041) & (np.abs(c[:, 2]-1.611) < .0175)
    def jaw(c, n): up = np.interp(np.abs(c[:, 0]), [0, .02, .035, .06, .08, .10], [1.596, 1.596, 1.606, 1.655, 1.69, 1.70]); return ((c[:, 2] < up) & (c[:, 2] > 1.535) & (c[:, 1] < .012) & (n[:, 2] < .6) & ~mouth(c)).astype(float)
    r, nn2 = roots(beard_n, jaw); side = np.abs(r[:, 0])/.08; ln = (.33-.17*side**1.5)*rng.uniform(.72, 1.08, len(r)); d = nn2*.8+np.array([0, -.35, -.5]); d /= np.linalg.norm(d, axis=1, keepdims=True)
    r[:, :] -= nn2*.003; S_ = strands(r, d, ln, .34, 15, rng, .013, 4.5, 170, .50, chest); S_[:, :, 0] *= 1-.52*np.linspace(0, 1, 15)[None]**1.3; rad = np.linspace(1, .3, 15)**.7*.00027; b = curves('beard', S_, rad, hm); to_bone(b, av, 'MJaw'); av['beard'] = b; rest_on(b, sh)
    def mus(c, n): return ((c[:, 2] > 1.6245) & (c[:, 2] < 1.640) & (np.abs(c[:, 0]) < .040) & (c[:, 1] < -.095)).astype(float)
    r, nn2 = roots(15000, mus); sx = np.sign(r[:, 0]); d = nn2*.50+np.stack([sx*1.45, -.06+0*sx, .10+0*sx], 1); d /= np.linalg.norm(d, axis=1, keepdims=True); S_ = strands(r-nn2*.002, d, rng.uniform(.034, .056, len(r))*(.34+.66*np.clip(np.abs(r[:, 0])/.028, 0, 1)), .055, 9, rng, .002, 3, 30, .50); u_ = curves('mustache', S_, np.linspace(1, .3, 9)**.7*.00026, hm); to_bone(u_, av, 'MUpperLip')
    def brow(c, n): z = 1.7095+.006*np.sin(np.clip((np.abs(c[:, 0])-.012)/.045, 0, 1)*np.pi); return ((np.abs(c[:, 2]-z) < .0052) & (np.abs(c[:, 0]) > .012) & (np.abs(c[:, 0]) < .056) & (c[:, 1] < -.06)).astype(float)
    for sd, s in (('L', 1), ('R', -1)):
        r, nn2 = roots(2600, lambda c, n: brow(c, n)*(c[:, 0]*s > 0)); d = nn2*.6+np.array([s*.8, 0, .12]); d /= np.linalg.norm(d, axis=1, keepdims=True); S_ = strands(r-nn2*.001, d, rng.uniform(.010, .024, len(r)), .16, 6, rng, .0015, 2, 20, .2); q = curves('brow'+sd, S_, np.linspace(1, .3, 6)*.00024, hm); attach(q, av, r)
    def temple(c, n): return ((c[:, 2] > 1.655) & (c[:, 2] < 1.76) & (c[:, 1] > -.045) & (np.abs(c[:, 0]) > .045)).astype(float)+((c[:, 1] > .045) & (c[:, 2] > 1.60) & (c[:, 2] < 1.76)).astype(float)
    r, nn2 = roots(16000, temple); d = nn2*.6+np.array([0, .1, -.8]); d /= np.linalg.norm(d, axis=1, keepdims=True); S_ = strands(r-nn2*.002, d, rng.uniform(.07, .14, len(r)), .25, 9, rng, .006, 4, 60, .55); q = curves('hair', S_, np.linspace(1, .4, 9)*.00028, hm); to_bone(q, av, 'Head')
    av['root'].location = loc; av['root'].rotation_euler[2] = rz; av['parts'] = [av['mesh'], sh, col, B, dome, br, b, u_]+av['feet']; return av

# ---------- предметы ----------
def valenok(loc, rz=0, side=1, wet=True):
    """Белый валенок: цельный валяный сапог с вышитой снежинкой, верх чуть осел."""
    # скелет формы — цепочка шаров вдоль голенища, подъёма и носка; воксельный ремеш сливает их в цельный валяный сапог
    K = np.array([(.052, .375, .072), (.050, .28, .068), (.050, .19, .066), (.040, .125, .066), (.008, .092, .063), (-.045, .072, .058), (-.100, .056, .053), (-.145, .046, .044)]); u = np.linspace(0, len(K)-1, 46); Q = [sphere('q', float(np.interp(x, range(len(K)), K[:, 2])), (0, float(np.interp(x, range(len(K)), K[:, 0])), float(np.interp(x, range(len(K)), K[:, 1]))), seg=32) for x in u]+[sphere('q', .063, (0, .058, .062), seg=32)]
    active(Q[0]); [x.select_set(True) for x in Q]; bpy.ops.object.join(); o = bpy.context.object; bpy.ops.object.transform_apply(location=True, rotation=True, scale=True); o.name = 'valenok'
    r = o.modifiers.new('r', 'REMESH'); r.mode = 'VOXEL'; r.voxel_size = .006; r.use_smooth_shade = True; s_ = o.modifiers.new('s', 'SMOOTH'); s_.iterations = 10; s_.factor = .6; applymods(o)
    v = co(o.data); v[:, 2] = np.maximum(v[:, 2], .002); t = ss(.12, .38, v[:, 2]); v[:, 0] += side*.012*t**2; v[:, 1] += .020*t**2; v += np.array([noise.noise(Vector(p)*13) for p in v])[:, None]*.0032*np.array([1, 1, .3]); setco(o.data, v)
    bm = bmesh.new(); bm.from_mesh(o.data); bmesh.ops.delete(bm, geom=[f for f in bm.faces if f.calc_center_median().z > .385], context='FACES'); bm.to_mesh(o.data); bm.free(); so = o.modifiers.new('so', 'SOLIDIFY'); so.thickness = .009; so.offset = -1; applymods(o)
    o.data.materials.clear(); o.data.materials.append(felt_mat('valenok', (.82, .81, .78), (.095, .165) if wet else None)); o.location = loc; o.rotation_euler[2] = rz; o.data.polygons.foreach_set('use_smooth', [True]*len(o.data.polygons)); return o
def sack(loc, h=.62, rz=0, tint=(.30, .36, .50)):
    """Мешок: холст, завязан верёвкой."""
    o = sphere('sack', 1, (0, 0, 0), None, seg=96); v = co(o.data); z = (v[:, 2]+1)/2; r = np.interp(z, [0, .08, .3, .6, .78, .86, .93, 1], [.25, .80, 1.06, .92, .55, .20, .30, .42]); a = np.arctan2(v[:, 1], v[:, 0]); rr = np.hypot(v[:, 0], v[:, 1]).clip(1e-4); f = 1+.06*np.sin(a*13+z*3)*ss(.5, .85, z)+.03*np.sin(a*5+z*9); v[:, 0] = np.cos(a)*r*f*.33*(rr > .002); v[:, 1] = np.sin(a)*r*f*.27*(rr > .002); v[:, 2] = z*.98; v += np.array([noise.noise(Vector(p)*5) for p in v])[:, None]*.03; setco(o.data, v*h/.98); o.data.materials.append(tex_mat('Fabric030', scale=3, tint=tint, rough=.95, bump=1.5)); k = ring('rope', .052*h/.62*.9, .045*h/.62*.9, (0, 0, h*.855), .010, mat=bsdf_mat('rope', (.42, .30, .16), .9), seg=40, sec=10); k.parent = o; o.location = loc; o.rotation_euler[2] = rz; return o
