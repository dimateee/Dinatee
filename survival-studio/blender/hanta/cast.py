"""Мышь со скелетом, веник, вирус, помёт, наборы декораций."""
from pose import *
from lib import _cache, _rel
import numpy as np
# ---------- мышь ----------
def _ss(a, b, x): t = np.clip((x-a)/(b-a), 0, 1); return t*t*(3-2*t)
def mouse(loc=(0,0,0), rz=0, scale=1.0, lod=1.0, whiskers=True, tint=None):
    """Мышь из отдельных костей: таз, грудь, голова, 6 звеньев хвоста, 4 лапы. Смотрит вдоль −X (rz поворачивает)."""
    key = ('mouse', lod, whiskers)
    if key not in _cache:
        a = prop('b2737ba9', height=.055); bpy.context.view_layer.update(); ms = [o for o in a['meshes'] if whiskers or 'oustache' not in o.data.materials[0].name]
        for o in ms:
            m = o.matrix_world.copy(); o.parent = None; o.data.transform(m); o.matrix_world = Matrix()
            if lod < 1: d = o.modifiers.new('d', 'DECIMATE'); d.ratio = lod
        bpy.context.view_layer.update(); dg = bpy.context.evaluated_depsgraph_get(); datas = []
        for o in ms: me = bpy.data.meshes.new_from_object(o.evaluated_get(dg)); datas.append(me)
        for o in a['objs']+[a['root'], a['hold']]:
            try: bpy.data.objects.remove(o)
            except ReferenceError: pass
        arm = bpy.data.armatures.new('mouse'); ao = link(bpy.data.objects.new('mouse_tmp', arm)); bpy.context.view_layer.objects.active = ao; bpy.ops.object.mode_set(mode='EDIT')
        def B(n, h, t, p=None):
            b = arm.edit_bones.new(n); b.head = h; b.tail = t; b.roll = 0
            if p: b.parent = arm.edit_bones[p]
        B('root', (0,0,0), (0,.03,0)); B('hips', (-.005,0,.022), (-.005,.02,.022), 'root'); B('chest', (-.02,0,.022), (-.02,.02,.022), 'hips'); B('head', (-.046,0,.033), (-.046,.02,.033), 'chest')
        tx = [.016,.028,.04,.052,.063,.074,.085]; tz = [.010,.008,.009,.014,.019,.019,.013]
        for i in range(6): B(f't{i}', (tx[i],0,tz[i]), (tx[i],.01,tz[i]), 'hips' if i == 0 else f't{i-1}')
        for s, y in (('L', .009), ('R', -.009)): B('F'+s, (-.040,y,.018), (-.040,y+.01,.018), 'chest'); B('H'+s, (-.008,y,.018), (-.008,y+.01,.018), 'hips')
        bpy.ops.object.mode_set(mode='OBJECT'); bpy.data.objects.remove(ao); _cache[key] = (arm, datas)
    arm, datas = _cache[key]; ao = link(bpy.data.objects.new('mouse', arm)); ao.location = loc; ao.rotation_euler[2] = rz; ao.scale = (scale,)*3; obs = []
    for me in datas:
        o = link(bpy.data.objects.new('mouse_m', me)); o.parent = ao; obs.append(o)
        P = np.empty(len(me.vertices)*3, np.float32); me.vertices.foreach_get('co', P); P = P.reshape(-1, 3); x, y, z = P.T; W = {}
        skin = len(me.vertices) > 200 and x.max() > 0
        if skin:
            leg = 1-_ss(.007, .019, z); tail = _ss(.012, .02, x); fr = 1-_ss(-.034, -.028, x); he = (1-_ss(-.056, -.044, x))*_ss(.014, .024, z); leg = leg*(1-tail); body = (1-leg)*(1-tail)*(1-he)
            ch = 1-_ss(-.03, -.008, x); W['chest'] = body*ch; W['hips'] = body*(1-ch); W['head'] = he*(1-leg)*(1-tail)
            for s, m in (('L', y > 0), ('R', y <= 0)): W['F'+s] = leg*fr*m; W['H'+s] = leg*(1-fr)*m
            ed = [.016,.028,.04,.052,.063,.074,.095]; acc = np.zeros_like(x)
            for i in range(6): w = np.clip(_ss(ed[i]-.005, ed[i]+.005, x) if i else np.ones_like(x), 0, 1)*(1-_ss(ed[i+1]-.005, ed[i+1]+.005, x) if i < 5 else 1); W[f't{i}'] = tail*w
        else: W['head'] = np.ones_like(x)
        for n, w in W.items():
            g = o.vertex_groups.new(name=n); q = np.round(w*20).astype(int)
            for k in range(1, 21):
                ix = np.nonzero(q == k)[0]
                if len(ix): g.add(ix.tolist(), k/20, 'REPLACE')
        o.modifiers.new('a', 'ARMATURE').object = ao
    bpy.context.view_layer.update()
    for b in ao.pose.bones: b.rotation_mode = 'XYZ'
    ao['seed'] = random.uniform(0, 99); return ao
def mkey(m, f, **k):
    """mkey(m, f, head=(наклон, поворот, крен), root=(dx,dy,dz)…) — углы в градусах; ось Y кости = поперёк мыши."""
    for n, v in k.items():
        b = m.pose.bones[n]
        # кости направлены вдоль Y: X(мир)=X кости, Y=Y, Z=Z
        if n == 'root': b.location = v; b.keyframe_insert('location', frame=f)
        else: b.rotation_euler = [math.radians(a) for a in (v[2], v[0], v[1])]; b.keyframe_insert('rotation_euler', frame=f)
def mouse_sniff(m, f0, f1, look=None, up=0.0, rate=1.0):
    """Нюхает: голова дрожит 6 раз в секунду, корпус дышит, хвост лениво ходит. look: [(кадр, поворот°)]"""
    sd = m['seed']; n = lambda t, i: noise.noise(Vector((t, i*5.1+sd, 0)))
    for f in range(f0, f1+1):
        t = f/FPS*rate; act = max(0, math.sin(t*2.1+sd))**.5; yaw = 14*n(t*1.1, 1); 
        if look:
            for a, b in zip(look, look[1:]):
                if a[0] <= f <= b[0]: yaw += lerp(a[1], b[1], smooth((f-a[0])/(b[0]-a[0]))); break
            else: yaw += look[0][1] if f < look[0][0] else look[-1][1]
        mkey(m, f, head=(up*18+6*n(t*1.3, 2)+2.2*act*math.sin(t*2*math.pi*6), yaw*.65, 5*n(t, 3)), chest=(up*22+2.2*math.sin(t*2*math.pi*2.4)*.5, yaw*.35, 0), hips=(-up*4, 0, 0))
        for s, k in (('L', 1), ('R', -1)): mkey(m, f, **{'F'+s: (-up*30+3*n(t*2, 6+k), 0, 0)})
        for i in range(6): mkey(m, f, **{f't{i}': (4*n(t*.8-i*.2, 8), 9*math.sin(t*1.7-i*.7+sd), 0)})
def mouse_run(m, pts, f0, speed=1.1, gait=5.2, f1=None, hop=.007):
    """Бег по ломаной pts со скоростью speed м/с; лапы работают галопом в такт пройденному пути. Возвращает кадр финиша."""
    P = [Vector(p) for p in pts]; L = [0]
    for a, b in zip(P, P[1:]): L.append(L[-1]+(b-a).length)
    def at(d):
        d = max(0, min(L[-1], d))
        for i in range(len(P)-1):
            if d <= L[i+1]: return P[i].lerp(P[i+1], (d-L[i])/max(1e-6, L[i+1]-L[i]))
        return P[-1].copy()
    def sm(d): return (at(d-.03)+at(d-.015)+at(d)+at(d+.015)+at(d+.03))/5
    sd = m['seed']; n = int(L[-1]/speed*FPS)+1; sc = m.scale[0]; py = None
    if 'gaitpen' not in _cache:
        A = m.animation_data.action if m.animation_data else None; tb = []; me_ = next(o for o in S().collection.objects if o.type == 'MESH' and o.find_armature() == m)
        if A: m.animation_data.action = None
        for i in range(24):
            ph = 2*math.pi*i/24; s, c = math.sin(ph), math.cos(ph)
            for b, a in dict(hips=7*c, chest=-11*c, head=6*c, FL=46*s, FR=46*math.sin(ph-.5), HL=-50*s, HR=-50*math.sin(ph-.4)).items(): m.pose.bones[b].rotation_euler = (0, math.radians(a), 0)
            bpy.context.view_layer.update(); e = me_.evaluated_get(bpy.context.evaluated_depsgraph_get()); mm = m.matrix_world.inverted()@e.matrix_world; q = e.to_mesh(); a = np.zeros(len(q.vertices)*3, 'f'); q.vertices.foreach_get('co', a); M_ = np.array(mm); tb.append(float((a.reshape(-1,3)@M_[:3,:3].T+M_[:3,3])[:,2].min())); e.to_mesh_clear()
        _cache['gaitpen'] = tb
        if A: m.animation_data.action = A
    pen = _cache['gaitpen']
    for k in range(n+1):
        f = f0+k
        if f1 and f > f1: break
        d = k/FPS*speed; p = sm(d); q = sm(d+.02)-sm(d-.02); ya = math.atan2(-q.y, -q.x)
        if py is not None:
            while ya-py > math.pi: ya -= 2*math.pi
            while ya-py < -math.pi: ya += 2*math.pi
        turn = 0 if py is None else math.degrees(ya-py); py = ya
        ph = 2*math.pi*(k/FPS*gait+sd); u_ = (ph/(2*math.pi)%1)*24; i_ = int(u_); pz = lerp(pen[i_%24], pen[(i_+1)%24], u_-i_); m.location = p+Vector((0,0,hop*sc*max(0, math.sin(ph))*.6-pz*sc)); m.rotation_euler[2] = ya; m.keyframe_insert('location', frame=f); m.keyframe_insert('rotation_euler', frame=f)
        s = math.sin(ph); c = math.cos(ph)
        mkey(m, f, hips=(7*c, 0, 0), chest=(-11*c, max(-20, min(20, turn*.8)), 0), head=(6*c, max(-15, min(15, turn)), 0), FL=(46*s, 0, 0), FR=(46*math.sin(ph-.5), 0, 0), HL=(-50*s, 0, 0), HR=(-50*math.sin(ph-.4), 0, 0))
        for i in range(6): mkey(m, f, **{f't{i}': (3+4*math.sin(ph-i*.6), 7*math.sin(ph*.5-i*.8), 0)})
    return f
# ---------- веник/метла ----------
def broom(length=1.35):
    """Начало координат — низ прутьев, +Z — вдоль черенка."""
    b = prop('2661b185'); bpy.context.view_layer.update(); o = b['meshes'][0]; P = np.array([o.matrix_world@v.co for v in o.data.vertices])
    top = P[P[:,2] > P[:,2].max()-1.5].mean(0); low = P[P[:,2] < P[:,2].min()+(P[:,2].max()-P[:,2].min())*.12].mean(0); d = Vector(top-low); sc = length/d.length
    e = empty('broom'); m = Matrix.Scale(sc, 4)@d.to_track_quat('Z', 'Y').to_matrix().to_4x4().inverted()@Matrix.Translation(-Vector(low)); o.data = o.data.copy(); o.data.transform(m@o.matrix_world); o.parent = e; o.matrix_world = Matrix(); o.matrix_parent_inverse = Matrix()
    e['len'] = length; return e
def broom_pose(e, f, tip, top_dir, roll=0):
    q = Vector(top_dir).to_track_quat('Z', 'Y')@Quaternion((0,0,1), roll); keymat(e, f, Matrix.Translation(Vector(tip))@q.to_matrix().to_4x4())
# ---------- помёт, вирус ----------
def droppings(n, center, spread, seed=3, size=.0045, z=0.0035, keep=None):
    rnd = random.Random(seed); m = _cache.get('drop')
    if not m:
        m = bsdf_mat('drop', (.022,.014,.009), .55); n_ = m.node_tree; nz = n_.nodes.new('ShaderNodeTexNoise'); nz.inputs['Scale'].default_value = 6; bp = n_.nodes.new('ShaderNodeBump'); bp.inputs['Strength'].default_value = .5; bp.inputs['Distance'].default_value = .0006; n_.links.new(nz.outputs[0], bp.inputs['Height']); n_.links.new(bp.outputs[0], n_.nodes['Principled BSDF'].inputs['Normal']); _cache['drop'] = m
        bpy.ops.mesh.primitive_uv_sphere_add(segments=14, ring_count=10, radius=1); o = bpy.context.object
        for v in o.data.vertices: v.co = Vector((v.co.x*1.0, v.co.y*.36, v.co.z*.34))*(1-.18*v.co.x*v.co.x); 
        bpy.ops.object.shade_smooth(); o.data.materials.append(m); _cache['dropm'] = o.data; bpy.data.objects.remove(o)
    r = []
    for i in range(n):
        while True:
            x, y = center[0]+rnd.gauss(0, .5)*spread[0], center[1]+rnd.gauss(0, .5)*spread[1]
            if not keep or keep(x, y): break
        o = link(bpy.data.objects.new('dropping', _cache['dropm'])); s = size*rnd.uniform(.75, 1.25); o.scale = (s, s, s); o.location = (x, y, z+s*.33); o.rotation_euler = (rnd.uniform(-.3,.3), rnd.uniform(-.1,.1), rnd.uniform(0, 6.3)); r.append(o)
    return r
def virus(loc=(0,0,0), r=1.0, color=(.55,.05,.04), spike=(.95,.35,.12), seed=1, spikes=170, detail=5, glow=.0):
    """Хантавирус: шар с оболочкой и четырёхдольными шипами Gn/Gc в квадратной решётке."""
    key = ('virus', color, spike, spikes, detail)
    if key not in _cache:
        bm = bsdf_mat('vcore', color, .38, sss=.35, coat=.35, emit=color, estr=glow); b = bm.node_tree; b.nodes['Principled BSDF'].inputs['Subsurface Radius'].default_value = (.5,.12,.06); b.nodes['Principled BSDF'].inputs['Subsurface Scale'].default_value = .25
        nz = b.nodes.new('ShaderNodeTexNoise'); nz.inputs['Scale'].default_value = 7; nz.inputs['Detail'].default_value = 6; bp = b.nodes.new('ShaderNodeBump'); bp.inputs['Strength'].default_value = .6; bp.inputs['Distance'].default_value = .06; b.links.new(nz.outputs[0], bp.inputs['Height']); b.links.new(bp.outputs[0], b.nodes['Principled BSDF'].inputs['Normal'])
        sm = bsdf_mat('vspike', spike, .32, sss=.3, coat=.4, emit=spike, estr=glow*.8); sm.node_tree.nodes['Principled BSDF'].inputs['Subsurface Radius'].default_value = (.4,.15,.05); sm.node_tree.nodes['Principled BSDF'].inputs['Subsurface Scale'].default_value = .1
        bpy.ops.mesh.primitive_ico_sphere_add(subdivisions=detail, radius=.86); core = bpy.context.object
        for v in core.data.vertices: v.co *= 1+.035*noise.noise(v.co*3)+.012*noise.noise(v.co*11)
        bpy.ops.object.shade_smooth(); core.data.materials.append(bm)
        parts = []
        for i in range(4):
            a = i*math.pi/2+.78; bpy.ops.mesh.primitive_uv_sphere_add(segments=12, ring_count=8, radius=.04, location=(math.cos(a)*.034, math.sin(a)*.034, .11)); o = bpy.context.object; o.scale = (1,1,1.35); parts.append(o)
            bpy.ops.mesh.primitive_cylinder_add(vertices=8, radius=.017, depth=.13, location=(math.cos(a)*.022, math.sin(a)*.022, .045)); parts.append(bpy.context.object)
        for o in parts: o.select_set(True)
        core.select_set(False); bpy.context.view_layer.objects.active = parts[0]; bpy.ops.object.join(); bpy.ops.object.transform_apply(location=True, rotation=True, scale=True); bpy.ops.object.shade_smooth(); sp = bpy.context.object; sp.data.materials.clear(); sp.data.materials.append(sm)
        _cache[key] = (core.data, sp.data); bpy.data.objects.remove(core); bpy.data.objects.remove(sp)
    cd, sd = _cache[key]; e = empty('virus', loc); e.scale = (r,)*3; c = link(bpy.data.objects.new('core', cd)); c.parent = e; rnd = random.Random(seed)
    for i in range(spikes):
        z = 1-2*(i+.5)/spikes; rr = math.sqrt(1-z*z); a = i*2.399963; d = Vector((rr*math.cos(a), rr*math.sin(a), z)); o = link(bpy.data.objects.new('spike', sd)); o.parent = e; o.location = d*.84; o.rotation_mode = 'QUATERNION'; o.rotation_quaternion = d.to_track_quat('Z', 'Y')@Quaternion((0,0,1), rnd.uniform(0,.5)); k = rnd.uniform(.9,1.12); o.scale = (k,k,k)
    return e
def spin(o, f0, f1, axis=(0,0,1), deg=60, start=(0,0,0)):
    o.rotation_mode = 'XYZ'
    for i in range(3):
        ease(o, 'rotation_euler', [(f0, start[i]), (f1, start[i]+math.radians(deg)*axis[i])], i, 'LINEAR')
        for fc in fcurves(o):
            if fc.data_path == 'rotation_euler': fc.extrapolation = 'LINEAR'
def fly(o, keys):
    for i in range(3): ease(o, 'location', [(k[0], k[1][i]) for k in keys], i)
# ---------- дача ----------
def dacha(sun=1.0, day=True, sofa=True, rugs=False, warm=(1,.74,.42)):
    """Бревенчатая дача: печь, стол, свечи. Пол z=0. Открытая сторона x>2.2 — там «окно» и солнце."""
    dr = ['Muhkura', 'Pikku', 'Poyta', 'Poydan', 'Kynttilanjalka']+([] if sofa else ['Sohva'])
    if not rugs: dr += ['Pitka', 'Pieni']
    r = prop('b53e349e', height=2.6, loc=(.7,.3,-.085), drop=dr)
    fl = plane('floor', 7, 7, (.7,.3,.004), tex_mat('Planks023B', 1.0, dark=.75, rough=None, bump=1.2)); wd = tex_mat('Planks013', .9, dark=.7)
    box('wallR', (.12,1.2,2.6), (2.45,-1.45,1.3), wd); box('wallR2', (.12,1.6,2.6), (2.45,1.7,1.3), wd); box('wallR3', (.12,1.85,.85), (2.45,.02,.42), wd); box('wallR4', (.12,1.85,.5), (2.45,.02,2.35), wd)
    white = bsdf_mat('frame', (.75,.72,.66), .5)
    for y in (-.88, .02, .9): box('fr', (.09,.05,1.25), (2.42,y,1.48), white, bevel=.006)
    for z in (.86, 2.1, 1.65): box('fr', (.09,1.8,.05), (2.42,.02,z), white, bevel=.006)
    world((.35,.5,.8), .35*sun if day else .03)
    if day:
        light('AREA', (2.9,.02,1.6), 55*sun, (.75,.86,1), 1.6, target=(0,.02,.9)); return r
    return r
def sunbeam(target, src=(2.9,.02,2.3), energy=900, color=(1,.74,.42), spot=26, strength=.5, r1=.55):
    light('SPOT', src, energy, color, .03, target=target, spot=spot, blend=.35); s = Vector(src); t = Vector(target); d = (t-s).normalized()
    return shaft(s+d*.45, t+d*.25, .16, r1, color, strength)
# ---------- пустыня ----------
def sky(elev=6, rot=0, strength=.35, sun=1.0, dust=2.0, cam=None, turb=1.0, sun_size=1.2, sun_int=None, ozone=1.2):
    """Физическое небо Nishita: рассвет/закат с настоящим градиентом. rot — азимут солнца, градусы."""
    w = bpy.data.worlds.new('sky'); S().world = w; w.use_nodes = True; n = w.node_tree; bg = n.nodes['Background']; t = n.nodes.new('ShaderNodeTexSky')
    try: t.sky_type = 'MULTIPLE_SCATTERING'
    except TypeError: t.sky_type = 'NISHITA'
    t.sun_elevation = math.radians(elev); t.sun_rotation = math.radians(rot); t.sun_disc = True; t.sun_size = math.radians(sun_size); t.sun_intensity = sun if sun_int is None else sun_int
    for k, v in (('dust_density', dust), ('aerosol_density', dust), ('air_density', turb), ('ozone_density', ozone)):
        if hasattr(t, k): setattr(t, k, v)
    n.links.new(t.outputs[0], bg.inputs[0]); bg.inputs[1].default_value = strength; return t
def terrain(name, size, sub, mat, amp=.3, scale=.15, loc=(0,0,0), flat=None, seed=0, amp2=.02):
    """Рельеф: flat(x,y)→0…1 — где держать ровно (дорога, тропа)."""
    o = plane(name, size, size, loc, mat, sub=sub)
    for v in o.data.vertices:
        p = v.co+V_(loc); k = flat(p.x, p.y) if flat else 1; v.co.z += k*(amp*noise.fractal(Vector((p.x*scale, p.y*scale, seed)), 1, 2, 4))+amp2*noise.noise(Vector((p.x*2, p.y*2, seed+5)))*k
    for p in o.data.polygons: p.use_smooth = True
    return o
V_ = Vector
def rock_mat(dark=1.0):
    m = _cache.get(('rockm', dark))
    if m: return m
    m = bsdf_mat('mesa', (.5,.2,.1), .95); n = m.node_tree; tc = n.nodes.new('ShaderNodeTexCoord'); mp = n.nodes.new('ShaderNodeMapping'); mp.inputs['Scale'].default_value = (.02,.02,.42); n.links.new(tc.outputs['Object'], mp.inputs[0])
    nz = n.nodes.new('ShaderNodeTexNoise'); nz.inputs['Scale'].default_value = 1; nz.inputs['Detail'].default_value = 8; nz.inputs['Roughness'].default_value = .65; n.links.new(mp.outputs[0], nz.inputs['Vector'])
    cr = n.nodes.new('ShaderNodeValToRGB'); e = cr.color_ramp.elements; e[0].position = .30; e[0].color = (.16*dark,.045*dark,.022*dark,1); e[1].position = .72; e[1].color = (.62*dark,.30*dark,.16*dark,1); x = e.new(.5); x.color = (.40*dark,.135*dark,.06*dark,1); n.links.new(nz.outputs[0], cr.inputs[0]); n.links.new(cr.outputs[0], n.nodes['Principled BSDF'].inputs['Base Color'])
    n2 = n.nodes.new('ShaderNodeTexNoise'); n2.inputs['Scale'].default_value = .25; n2.inputs['Detail'].default_value = 10; mp2 = n.nodes.new('ShaderNodeMapping'); mp2.inputs['Scale'].default_value = (1.6,1.6,.35); n.links.new(tc.outputs['Object'], mp2.inputs[0]); n.links.new(mp2.outputs[0], n2.inputs['Vector']); bp = n.nodes.new('ShaderNodeBump'); bp.inputs['Strength'].default_value = 1; bp.inputs['Distance'].default_value = 3; n.links.new(n2.outputs[0], bp.inputs['Height']); n.links.new(bp.outputs[0], n.nodes['Principled BSDF'].inputs['Normal'])
    _cache[('rockm', dark)] = m; return m
def butte(loc, r, h, seed=0, talus=.42, sx=1.0, mat=None):
    """Столовая гора: осыпь снизу, отвесные слоистые стены, плоская вершина."""
    import bmesh
    bm = bmesh.new(); NA, NZ = 110, 34; rows = []
    for j in range(NZ+1):
        z = j/NZ; row = []
        if z < talus: rr = lerp(1.85, 1.02, (z/talus)**.75)
        else: rr = lerp(1.0, .90, (z-talus)/(1-talus))-.035*((j*7919 % 5)/5)
        for i in range(NA):
            a = i/NA*2*math.pi; d = Vector((math.cos(a), math.sin(a), 0)); k = 1+.26*noise.noise(d*1.6+Vector((seed, 0, 0)))+(.11*noise.noise(d*7+Vector((seed, 3, z*1.3)))+.05*noise.noise(d*18+Vector((seed, 9, z*3))))*(1 if z >= talus else .8)
            row.append(bm.verts.new((d.x*rr*k*r*sx, d.y*rr*k*r, z*h*(1+.05*noise.noise(d*2+Vector((seed, 0, 7)))*(z > .9)))))
        rows.append(row)
    for a, b in zip(rows, rows[1:]):
        for i in range(NA): bm.faces.new((a[i], a[(i+1) % NA], b[(i+1) % NA], b[i]))
    bm.faces.new(rows[-1]); me = bpy.data.meshes.new('butte'); bm.to_mesh(me); bm.free(); o = link(bpy.data.objects.new('butte', me)); o.location = loc
    for p in me.polygons: p.use_smooth = True
    me.materials.append(mat or rock_mat()); return o
def scatter(n, area, make, seed=1, avoid=None, zf=None):
    rnd = random.Random(seed); r = []
    while len(r) < n:
        x, y = rnd.uniform(area[0], area[1]), rnd.uniform(area[2], area[3])
        if avoid and avoid(x, y): n -= .1; continue
        r.append(make(x, y, zf(x, y) if zf else 0, rnd))
    return r
def _bush_mesh(seed, col=(.30,.27,.13), dry=(.42,.33,.18)):
    """Полынь/перекати-поле: пучок тонких веток с листиками."""
    import bmesh
    rnd = random.Random(seed); bm = bmesh.new()
    def blade(p, d, l, w):
        s = d.cross(Vector((rnd.uniform(-1,1), rnd.uniform(-1,1), rnd.uniform(-1,1)))).normalized()*w; q = p+d*l*.55+Vector((0,0,.04*l)); e = p+d*l; bm.faces.new([bm.verts.new(x) for x in (p-s, p+s, q+s*.8, q-s*.8)]); bm.faces.new([bm.verts.new(x) for x in (q-s*.8, q+s*.8, e)])
    for i in range(230):
        a = rnd.uniform(0, 6.28); t = rnd.uniform(.05, 1.35); d = Vector((math.cos(a)*math.sin(t), math.sin(a)*math.sin(t), math.cos(t))); l = rnd.uniform(.6, 1.0); blade(Vector((0,0,0)), d, l, .008)
        for k in range(5): blade(d*l*rnd.uniform(.35, 1), (d+Vector((rnd.uniform(-1,1), rnd.uniform(-1,1), rnd.uniform(-.3,1)))).normalized(), rnd.uniform(.08,.2), .012)
    me = bpy.data.meshes.new('bush'); bm.to_mesh(me); bm.free(); me.materials.append(bsdf_mat('bush', tuple(lerp(a, b, rnd.random()) for a, b in zip(col, dry)), .9)); return me
def bushes(n, area, size=(.25,.6), seed=1, avoid=None, zf=None, col=(.30,.27,.13), dry=(.42,.33,.18)):
    k = ('bush', col); _cache.setdefault(k, [_bush_mesh(i, col, dry) for i in range(4)])
    def mk(x, y, z, r):
        o = link(bpy.data.objects.new('bush', r.choice(_cache[k]))); s = r.uniform(*size); o.scale = (s, s, s*r.uniform(.6,.95)); o.location = (x, y, z); o.rotation_euler[2] = r.uniform(0, 6.28); return o
    return scatter(n, area, mk, seed, avoid, zf)
def rocks(n, area, size=(.05,.35), seed=2, avoid=None, mat=None, zf=None):
    k = 'rocks'
    if k not in _cache:
        L = []
        for i in range(4):
            bpy.ops.mesh.primitive_ico_sphere_add(subdivisions=3, radius=1); o = bpy.context.object
            for v in o.data.vertices: v.co = v.co*(1+.45*noise.noise(v.co*1.2+Vector((i*9, 0, 0)))+.15*noise.noise(v.co*3+Vector((0, i*9, 0)))); v.co.z *= .62
            for p in o.data.polygons: p.use_smooth = True
            o.data.materials.append(mat or tex_mat('Rock052', 1.0, tint=(.9,.55,.4))); L.append(o.data); bpy.data.objects.remove(o)
        _cache[k] = L
    def mk(x, y, z, r):
        o = link(bpy.data.objects.new('rock', r.choice(_cache[k]))); s = lerp(*size, r.random()**3); o.scale = (s,)*3; o.location = (x, y, z+s*.15); o.rotation_euler = (r.uniform(-.2,.2), r.uniform(-.2,.2), r.uniform(0, 6.28)); return o
    return scatter(n, area, mk, seed, avoid, zf)
def desert(road=None, ground='Ground054', tint=(1.0,.62,.42), buttes=True, amp=.35, seed=0, size=160, sub=220, n_bush=170, n_rock=120, dens=1):
    fl = (lambda x, y: smooth((abs(x-road[0])-road[1])/2.2)) if road else None
    m = tex_mat(ground, .35, tint=tint, bump=1.0); g = terrain('ground', size, sub, m, amp, .10, flat=fl, seed=seed)
    zf = lambda x, y: (fl(x, y) if fl else 1)*amp*noise.fractal(Vector((x*.10, y*.10, seed)), 1, 2, 4)-.02
    far = plane('far', 6000, 6000, (0,0,-1.2), tex_mat(ground, .02, tint=tint, bump=.3)); av = (lambda x, y: abs(x-road[0]) < road[1]+.3) if road else None
    bushes(n_bush, (-22,22,-14,60), seed=3, avoid=av, zf=zf); rocks(n_rock, (-18,18,-14,45), seed=4, avoid=av, zf=zf)
    if buttes:
        for x, y, r, h, s, sx in ((-95,430,60,120,1,1.2),(120,520,46,150,2,1),(20,760,110,130,3,1.7),(-260,640,90,140,5,1.5),(270,760,120,125,6,1.6)): butte((x,y,-2), r, h, s, sx=sx)
    return zf

def glow_back(y=14, size=16, color=(1,.55,.2), edge=(.06,.025,.01), strength=2.0, at=(0,0), power=2.2):
    """Задник с мягким световым пятном — глубина для макросъёмки."""
    o = plane('back', size, size*1.6, (0,y,0), rot=(math.pi/2,0,0)); m = bpy.data.materials.new('back'); m.use_nodes = True; n = m.node_tree; n.nodes.clear(); tc = n.nodes.new('ShaderNodeTexCoord'); mp = n.nodes.new('ShaderNodeMapping'); mp.inputs['Location'].default_value = (-at[0],-at[1],0); n.links.new(tc.outputs['Object'], mp.inputs[0])
    ln = n.nodes.new('ShaderNodeVectorMath'); ln.operation = 'LENGTH'; n.links.new(mp.outputs[0], ln.inputs[0]); mr = n.nodes.new('ShaderNodeMapRange'); mr.inputs[1].default_value = 0; mr.inputs[2].default_value = size*.62; mr.inputs[3].default_value = 1; mr.inputs[4].default_value = 0; n.links.new(ln.outputs[1], mr.inputs[0])
    pw = n.nodes.new('ShaderNodeMath'); pw.operation = 'POWER'; pw.inputs[1].default_value = power; n.links.new(mr.outputs[0], pw.inputs[0]); mx = n.nodes.new('ShaderNodeMix'); mx.data_type = 'RGBA'; n.links.new(pw.outputs[0], mx.inputs[0]); mx.inputs[6].default_value = (*edge,1); mx.inputs[7].default_value = (*[c*strength for c in color],1)
    e = n.nodes.new('ShaderNodeEmission'); n.links.new(mx.outputs[2], e.inputs[0]); ou = n.nodes.new('ShaderNodeOutputMaterial'); n.links.new(e.outputs[0], ou.inputs[0]); o.data.materials.append(m); o.visible_shadow = o.visible_diffuse = False; return o
# ---------- машины и дорога ----------
def oldsmobile(loc=(0,0,0), rz=0, tint=None):
    """Универсальный седан 70-х: колёса отдельными частями, крутятся. Смотрит вдоль +Y."""
    c = prop('78f76d38', length=5.15, loc=loc, rz=rz, drop=['ground']); bpy.context.view_layer.update(); w = [o for o in c['meshes'] if 'wheels' in o.name][0]
    m = w.matrix_world.copy(); ri = c['root'].matrix_world.inverted(); w.data = w.data.copy(); w.data.transform(ri@m); base = w.data; wheels = []
    import bmesh
    for sx in (1, -1):
        for sy in (1, -1):
            bm = bmesh.new(); bm.from_mesh(base); bmesh.ops.delete(bm, geom=[v for v in bm.verts if v.co.x*sx < 0 or (v.co.y-.15)*sy < 0], context='VERTS'); me = bpy.data.meshes.new('wh'); P = [v.co.copy() for v in bm.verts]
            ce = Vector([(min(p[i] for p in P)+max(p[i] for p in P))/2 for i in range(3)]); bmesh.ops.translate(bm, verts=bm.verts, vec=-ce); bm.to_mesh(me); bm.free()
            for mt in base.materials: me.materials.append(mt)
            for p in me.polygons: p.use_smooth = True
            o = link(bpy.data.objects.new('wheel', me)); o.parent = c['root']; o.location = ce; wheels.append(o)
    bpy.data.objects.remove(w); c['wheels'] = wheels; c['r'] = .33
    if tint:
        for o in c['meshes']:
            try:
                if 'Paint' in o.name:
                    b = o.data.materials[0].node_tree.nodes['Principled BSDF']
                    for l in list(b.inputs['Base Color'].links): o.data.materials[0].node_tree.links.remove(l)
                    b.inputs['Base Color'].default_value = (*tint, 1)
            except ReferenceError: pass
    return c
def drive(c, f0, f1, y0, v, x=0, bump=.008):
    r = c['root']
    for f in range(f0-1, f1+2):
        t = (f-f0)/FPS; r.location = (x+.02*noise.noise(Vector((t*.7,1,0))), y0+v*t, bump*noise.noise(Vector((t*9,0,0)))); r.rotation_euler = (.004*noise.noise(Vector((t*5,3,0))), .006*noise.noise(Vector((t*4,7,0))), r.rotation_euler[2]); r.keyframe_insert('location', frame=f); r.keyframe_insert('rotation_euler', frame=f)
        for w in c['wheels']: w.rotation_euler[0] = -v*t/c['r']; w.keyframe_insert('rotation_euler', index=0, frame=f)
def road(width=7.2, length=900, x=0, tex='Asphalt026B'):
    o = plane('road', width, length, (x,length/2-60,.012), tex_mat(tex, .28, tint=(.74,.74,.78), dark=.72)); ye = bsdf_mat('ry', (.78,.46,.05), .7); wh = bsdf_mat('rw', (.66,.65,.60), .7)
    for m in (ye, wh):   # потёртая краска
        n = m.node_tree; b = n.nodes['Principled BSDF']; nz = n.nodes.new('ShaderNodeTexNoise'); nz.inputs['Scale'].default_value = 9; nz.inputs['Detail'].default_value = 8; tc = n.nodes.new('ShaderNodeTexCoord'); n.links.new(tc.outputs['Object'], nz.inputs['Vector']); mr = n.nodes.new('ShaderNodeMapRange'); mr.inputs[1].default_value = .36; mr.inputs[2].default_value = .50; n.links.new(nz.outputs[0], mr.inputs[0]); n.links.new(mr.outputs[0], b.inputs['Alpha'])
    for s_ in (1,-1): plane('ln', .13, length, (x+s_*(width/2-.35),length/2-60,.018), wh)
    for i in range(40): plane('ln', .13, 3.0, (x,-50+i*12,.018), ye)
    return o

def hospital(L=26, W=2.7, H=2.75, lights=True, energy=26, flick=None, dim=1.0, doors=True):
    fl = tex_mat('Tiles039', .55, rough=.16, dark=.62, bump=.3); wh = bsdf_mat('wall', (.70,.74,.72), .55); gr = bsdf_mat('dado', (.16,.33,.33), .35, coat=.2); ce = bsdf_mat('ceil', (.72,.74,.75), .8); dk = bsdf_mat('skirt', (.06,.09,.10), .4); st = bsdf_mat('steel', (.6,.62,.65), .3, 1)
    plane('fl', W, L, (0,L/2-4,0), fl); plane('ce', W, L, (0,L/2-4,H), ce, rot=(math.pi,0,0))
    for s in (1, -1):
        box('w', (.1,L,H), (s*(W/2+.05),L/2-4,H/2), wh); box('d', (.012,L,1.05), (s*(W/2-.004),L/2-4,.55), gr); box('sk', (.03,L,.10), (s*(W/2-.012),L/2-4,.05), dk); cyl('rail', .022, L, (s*(W/2-.07),L/2-4,.95), st, rot=(math.pi/2,0,0), seg=12); box('line', (.016,L,.03), (s*(W/2-.006),L/2-4,1.09), dk)
    em = []
    for i in range(int(L/2.6)):
        y = -3+i*2.6; m = bsdf_mat('lamp', (1,1,1), .5, emit=(.86,.95,1), estr=5*dim if lights else 0); box('lamp', (.62,1.15,.03), (0,y,H-.012), m)
        if lights: l = light('AREA', (0,y,H-.05), energy*dim, (.86,.95,1), .9); em.append((l, m)); l.data.shape = 'RECTANGLE'; l.data.size = .6; l.data.size_y = 1.1
    if doors:
        wd = bsdf_mat('door', (.42,.29,.18), .45, coat=.3); fr = bsdf_mat('fr', (.5,.55,.56), .4); gl = bsdf_mat('dg', (.5,.65,.7), .1, emit=(.5,.7,.8), estr=.25)
        for i in range(int(L/4.2)):
            for s in (1, -1): y = -1+i*4.2+(1.6 if s > 0 else 0); box('fr', (.05,1.12,2.16), (s*(W/2-.01),y,1.08), fr); box('door', (.05,.98,2.08), (s*(W/2-.025),y,1.04), wd, bevel=.004); box('win', (.055,.18,.7), (s*(W/2-.026),y+.22,1.5), gl); sphere('kn', .03, (s*(W/2-.08),y-.38,1.02), st, 12)
    box('endw', (W,.1,H), (0,L-4,H/2), wh); box('endd', (1.7,.06,2.15), (0,L-4.08,1.07), bsdf_mat('ed', (.3,.38,.4), .4)); box('endg', (.5,.07,.8), (.42,L-4.09,1.5), bsdf_mat('eg', (.8,.9,1), .2, emit=(.8,.93,1), estr=3)); box('endg', (.5,.07,.8), (-.42,L-4.09,1.5), bpy.data.materials['eg'])
    world((.5,.6,.65), .06); return em
def lying(name, parent, z=.92, y=0, **k):
    """Человек лежит на спине, головой к +Y."""
    a = avatar(name, (0,y,z), 0, **k); a['root'].rotation_euler = (-math.pi/2, 0, 0); a['root'].parent = parent; return a
def drape(cart, bodies, y0=-1.0, y1=.18, w=.80, base=.875, mat=None, frame=1, gap=.020, over=.17):
    """Одеяло ложится на реальную форму тела: карта высот снимается с персонажа, расширяется и сглаживается."""
    S().frame_set(frame); dg = bpy.context.evaluated_depsgraph_get(); inv = cart.matrix_world.inverted(); st = .012; nx = int(w/st)+1; ny = int((y1-y0)/st)+1; H = np.full((ny, nx), base, float)
    for o in bodies:
        e = o.evaluated_get(dg); me = e.to_mesh(); M_ = inv@e.matrix_world; P = np.array([M_@v.co for v in me.vertices]); me.calc_loop_triangles(); T_ = np.array([t.vertices for t in me.loop_triangles]); e.to_mesh_clear(); A_, B_, C_ = P[T_[:,0]], P[T_[:,1]], P[T_[:,2]]; P = np.concatenate([P]+[A_*(1-u-v)+B_*u+C_*v for u in np.linspace(0,1,9) for v in np.linspace(0,1,9) if u+v <= 1.001]); ix = np.round((P[:,0]+w/2)/st).astype(int); iy = np.round((P[:,1]-y0)/st).astype(int); ok = (ix >= 0)&(ix < nx)&(iy >= 0)&(iy < ny)&(np.abs(P[:,0]) < .33); np.maximum.at(H, (iy[ok], ix[ok]), P[ok,2])
    def dil(A, r):
        B = A.copy()
        for dy in range(-r, r+1):
            for dx in range(-r, r+1):
                if dx*dx+dy*dy <= r*r: B = np.maximum(B, np.roll(np.roll(A, dy, 0), dx, 1))
        return B
    H = dil(H, 3); Hs = H.copy()
    for _ in range(10): Hs = np.maximum(H, (Hs+np.roll(Hs,1,0)+np.roll(Hs,-1,0)+np.roll(Hs,1,1)+np.roll(Hs,-1,1))/5)
    for _ in range(3): Hs = (Hs*2+np.roll(Hs,1,0)+np.roll(Hs,-1,0)+np.roll(Hs,1,1)+np.roll(Hs,-1,1))/6
    X = (np.arange(nx)*st-w/2); vs = []; fs = []
    for j in range(ny):
        for i in range(nx):
            x = X[i]; y = y0+j*st; sd = smooth((abs(x)-.31)/.09); z = lerp(Hs[j,i]+gap, base-over+.02*noise.noise(Vector((y*7,0,1 if x > 0 else 5))), sd); z += .006*noise.noise(Vector((x*16,y*11,0)))+.004*noise.noise(Vector((x*30,y*5,4))); vs.append((x*(1-.06*sd), y, z))
    for j in range(ny-1):
        for i in range(nx-1): a = j*nx+i; fs.append((a, a+1, a+nx+1, a+nx))
    me = bpy.data.meshes.new('blanket'); me.from_pydata(vs, [], fs); o = link(bpy.data.objects.new('blanket', me)); me.materials.append(mat or bsdf_mat('blank', (.30,.50,.58), .9, sheen=.4)); o.parent = cart
    for q in me.polygons: q.use_smooth = True
    m = o.modifiers.new('s', 'SOLIDIFY'); m.thickness = .008; return o
def gurney(sheet=False, h=.80):
    """Каталка: рама с колёсами, матрас, подушка, простыня по форме тела. Длинная ось — Y, голова к +Y."""
    e = empty('gurney'); st = bsdf_mat('chrome', (.72,.74,.76), .22, 1); wh = bsdf_mat('linen', (.80,.84,.86), .85, sheen=.3); rb = bsdf_mat('rub', (.03,.03,.03), .6); L = []
    L.append(box('mat', (.66,1.98,.12), (0,0,h), bsdf_mat('mattress', (.10,.24,.30), .55), bevel=.03)); L.append(box('sheet0', (.64,1.9,.02), (0,0,h+.066), wh, bevel=.008)); p = box('pil', (.44,.30,.10), (0,.80,h+.115), wh, bevel=.045); L.append(p)
    for s in (1, -1):
        L.append(cyl('rail', .014, 1.5, (s*.37,0,h+.24), st, rot=(math.pi/2,0,0), seg=12)); L.append(cyl('rail', .012, 1.5, (s*.37,0,h+.12), st, rot=(math.pi/2,0,0), seg=12)); L.append(cyl('fr', .018, 1.9, (s*.31,0,h-.09), st, rot=(math.pi/2,0,0), seg=12))
        for y in (-.72, -.24, .24, .72): L.append(cyl('v', .009, .32, (s*.37,y,h+.09), st, seg=8))
        for y in (-.8, .8): L.append(cyl('leg', .02, h-.2, (s*.29,y,h/2-.02), st, seg=12)); w = cyl('wh', .075, .035, (s*.29,y,.075), rb, rot=(0,math.pi/2,0), seg=24); L.append(w)
    for y in (-1.02, 1.02): L.append(cyl('end', .016, .62, (0,y,h+.16), st, rot=(0,math.pi/2,0), seg=12)); [L.append(cyl('ev', .014, .3, (s*.30,y,h+.02), st, seg=8)) for s in (1, -1)]
    for o in L: o.parent = e
    return e
def xray(loc, w=.37, h=.50, rz=0, level=0.0, on=1.0, strength=1.5, seed=0, parent=None):
    """Рентген на просвет: лёгкие (чёрные поля) заливает белым «матовым стеклом» — level 0…1 анимируется."""
    im = img(D+'out/chest.png', True); lu = img(D+'out/lungs.png', True); o = plane('xray', w, h, loc, rot=(math.pi/2,0,rz)); m = bpy.data.materials.new('xray'); m.use_nodes = True; n = m.node_tree; n.nodes.clear(); L = n.links; N = n.nodes.new
    def M(op, a, b=None, clamp=False):
        q = N('ShaderNodeMath'); q.operation = op; q.use_clamp = clamp
        for i, z in enumerate((a, b)):
            if z is None: continue
            if isinstance(z, (int, float)): q.inputs[i].default_value = z
            else: L.new(z, q.inputs[i])
        return q.outputs[0]
    tc = N('ShaderNodeTexCoord'); t = N('ShaderNodeTexImage'); t.image = im; L.new(tc.outputs['UV'], t.inputs[0]); tl = N('ShaderNodeTexImage'); tl.image = lu; L.new(tc.outputs['UV'], tl.inputs[0]); bw = N('ShaderNodeRGBToBW'); L.new(t.outputs[0], bw.inputs[0])
    sx = N('ShaderNodeSeparateXYZ'); L.new(tc.outputs['UV'], sx.inputs[0]); nz = N('ShaderNodeTexNoise'); nz.inputs['Scale'].default_value = 7; nz.inputs['Detail'].default_value = 7; nz.inputs['Roughness'].default_value = .62; ad = N('ShaderNodeVectorMath'); ad.inputs[1].default_value = (seed*3.7, 0, 0); L.new(tc.outputs['UV'], ad.inputs[0]); L.new(ad.outputs[0], nz.inputs['Vector'])
    val = N('ShaderNodeValue'); val.name = 'level'; val.outputs[0].default_value = level; lv = val.outputs[0]
    # подъём снизу вверх: маска = level*1.5 − (y−0.3)*0.9 + шум
    f = M('ADD', M('SUBTRACT', M('MULTIPLY', lv, 1.75), M('MULTIPLY', M('SUBTRACT', sx.outputs[1], .34), 1.35)), M('MULTIPLY', M('SUBTRACT', nz.outputs[0], .55), 1.5)); f = M('MULTIPLY', M('MULTIPLY', M('MULTIPLY', f, 1.2, True), .86), tl.outputs[0])
    w_ = M('ADD', M('MULTIPLY', nz.outputs[0], .5), .52); base = bw.outputs[0]; mx = M('ADD', M('MULTIPLY', base, M('SUBTRACT', 1, f)), M('MULTIPLY', M('MAXIMUM', base, w_), f))
    cr = N('ShaderNodeValToRGB'); e = cr.color_ramp.elements; e[0].color = (.002,.006,.012,1); e[1].color = (.80,.95,1,1); x = e.new(.5); x.color = (.10,.30,.42,1); L.new(mx, cr.inputs[0]); em = N('ShaderNodeEmission'); L.new(cr.outputs[0], em.inputs[0]); st = N('ShaderNodeValue'); st.name = 'on'; st.outputs[0].default_value = on*strength; L.new(st.outputs[0], em.inputs[1]); ou = N('ShaderNodeOutputMaterial'); L.new(em.outputs[0], ou.inputs[0]); o.data.materials.append(m)
    fr = box('xf', (w+.05,.03,h+.05), Vector(loc)+Vector((-math.sin(rz)*-.02,.02,0)), bsdf_mat('xfr', (.06,.07,.08), .4), rot=(0,0,rz), bevel=.006); l = light('AREA', Vector(loc)+Vector((math.sin(rz)*.03,-.03*math.cos(rz),0)), 5*on, (.6,.88,1), w, rot=(math.pi/2,0,rz)); l.visible_camera = False
    if parent:
        for q in (o, fr, l): q.parent = parent
    return dict(obj=o, mat=m, light=l, level=val, on=st, k=strength)
def xkey(x, level=None, on=None):
    if level:
        for f, v in level: x['level'].outputs[0].default_value = v; x['level'].outputs[0].keyframe_insert('default_value', frame=f)
    if on:
        for f, v in on: x['on'].outputs[0].default_value = v*x['k']; x['on'].outputs[0].keyframe_insert('default_value', frame=f); x['light'].data.energy = 5*v; x['light'].data.keyframe_insert('energy', frame=f)

# ---------- костёр, дождь, ночь ----------
def fire(loc=(0,0,0), h=.85, r=.28, f0=1, f1=80, energy=90, seed=0):
    """Костёр: поленья, языки пламени (светящиеся ленты с шумом), угли, дрожащий свет, искры."""
    e = empty('fire', loc); bk = tex_mat('Bark001', 2.2, dark=.45); rnd = random.Random(seed)
    for i in range(7):
        a = i*.9; o = cyl('log', .035, .55, (loc[0]+math.cos(a)*.13, loc[1]+math.sin(a)*.13, loc[2]+.13), bk, rot=(math.radians(58),0,a+math.pi/2), r2=.028, seg=12)
    em = bsdf_mat('coal', (.02,.01,.01), .9, emit=(1,.16,.02), estr=6)
    for i in range(26): s = rnd.uniform(.012,.035); o = sphere('coal', s, (loc[0]+rnd.gauss(0,.10), loc[1]+rnd.gauss(0,.10), loc[2]+.02), em, ico=1)
    st = [(math.cos(a)*.42*rnd.uniform(.9,1.1), math.sin(a)*.42) for a in [k*.52 for k in range(12)]]; k = tex_mat('Rock052', 2, tint=(.6,.5,.45))
    for x, y in st: o = sphere('ring', rnd.uniform(.06,.10), (loc[0]+x, loc[1]+y, loc[2]+.03), k, ico=2); o.scale = (1, rnd.uniform(.7,1.1), .7)
    for j in range(5):
        W = r*rnd.uniform(1.3,1.9); Hh = h*rnd.uniform(.7,1.1); o = plane('flame', W, Hh, (loc[0]+rnd.uniform(-.07,.07), loc[1]+rnd.uniform(-.09,.09), loc[2]+Hh/2), rot=(math.pi/2,0,rnd.uniform(-.5,.5)))
        m = bpy.data.materials.new('flame'); m.use_nodes = True; n = m.node_tree; n.nodes.clear(); N = n.nodes.new; L = n.links; tc = N('ShaderNodeTexCoord'); sx = N('ShaderNodeSeparateXYZ'); L.new(tc.outputs['UV'], sx.inputs[0])
        mp = N('ShaderNodeMapping'); mp.inputs['Scale'].default_value = (2.4,1.5,1); L.new(tc.outputs['UV'], mp.inputs[0]); nz = N('ShaderNodeTexNoise'); nz.inputs['Scale'].default_value = 1.6; nz.inputs['Detail'].default_value = 4; L.new(mp.outputs[0], nz.inputs['Vector'])
        for f in (f0, f1): mp.inputs['Location'].default_value = (j*3.1, -(f-f0)/FPS*1.7, j); mp.inputs['Location'].keyframe_insert('default_value', frame=f)
        for fc in fcurves(n):
            for q in fc.keyframe_points: q.interpolation = 'LINEAR'
        def M(op, a, b=None, c=False):
            q = N('ShaderNodeMath'); q.operation = op; q.use_clamp = c
            for i, z in enumerate((a, b)):
                if z is None: continue
                if isinstance(z, (int, float)): q.inputs[i].default_value = z
                else: L.new(z, q.inputs[i])
            return q.outputs[0]
        y = sx.outputs[1]; dx = M('ABSOLUTE', M('ADD', M('SUBTRACT', sx.outputs[0], .5), M('MULTIPLY', M('SUBTRACT', nz.outputs[0], .5), M('MULTIPLY', y, 1.1)))); wd = M('MULTIPLY', M('POWER', M('SUBTRACT', 1, y, True), .8), .40); body = M('MULTIPLY', M('SUBTRACT', wd, dx), 7, True); bright = M('MULTIPLY', body, M('ADD', M('SUBTRACT', nz.outputs[0], .30), M('MULTIPLY', M('SUBTRACT', 1, y), .75)), True); bright = M('MULTIPLY', bright, M('MULTIPLY', y, 9, True))
        cr = N('ShaderNodeValToRGB'); q = cr.color_ramp.elements; q[0].position = 0; q[0].color = (0,0,0,1); q[1].position = 1; q[1].color = (1,.62,.18,1); a_ = q.new(.25); a_.color = (.6,.05,.005,1); b_ = q.new(.6); b_.color = (1,.25,.03,1); L.new(bright, cr.inputs[0]); E = N('ShaderNodeEmission'); L.new(cr.outputs[0], E.inputs[0]); E.inputs[1].default_value = 2.2; T = N('ShaderNodeBsdfTransparent'); A = N('ShaderNodeAddShader'); L.new(E.outputs[0], A.inputs[0]); L.new(T.outputs[0], A.inputs[1]); O = N('ShaderNodeOutputMaterial'); L.new(A.outputs[0], O.inputs[0]); o.data.materials.append(m); o.visible_shadow = o.visible_diffuse = False
    l = light('POINT', (loc[0],loc[1],loc[2]+.42), energy, (1,.48,.16), .16); 
    for f in range(f0-1, f1+2, 2): l.data.energy = energy*(1+.35*noise.noise(Vector((f*.23,seed,0)))+.15*noise.noise(Vector((f*.71,3,0)))); l.data.keyframe_insert('energy', frame=f); l.location.x = loc[0]+.04*noise.noise(Vector((f*.3,7,0))); l.keyframe_insert('location', frame=f)
    dust(60, (loc[0],loc[1],loc[2]+.9), (.22,.22,.9), (.0012,.0032), (1,.38,.08), 9, (f0,f1), (.05,0,.75), .5, seed+4); return e
def rain(area, z=(0,7), n=700, f0=1, f1=60, v=8.5, wind=.7, seed=0, color=(.7,.8,.95), l=.32, w=.0022):
    rnd = random.Random(seed); m = bsdf_mat('rain', color, .1, emit=color, estr=.55, alpha=.5); bpy.ops.mesh.primitive_plane_add(size=1); b = bpy.context.object; b.scale = (w,l,1); bpy.ops.object.transform_apply(scale=True); b.data.materials.append(m); me = b.data; bpy.data.objects.remove(b); H = z[1]-z[0]
    for i in range(n):
        o = link(bpy.data.objects.new('drop', me)); x, y = rnd.uniform(area[0],area[1]), rnd.uniform(area[2],area[3]); p = rnd.uniform(0, H); o.rotation_euler = (math.pi/2, -wind/v, 0); o.visible_shadow = False; vv = v*rnd.uniform(.9,1.1); T = H/vv*FPS; t0 = f0-p/vv*FPS
        while t0 < f1:
            o.location = (x, y, z[1]); o.keyframe_insert('location', frame=t0); o.location = (x+wind*H/vv, y, z[0]); o.keyframe_insert('location', frame=t0+T-.02); t0 += T
        for fc in fcurves(o):
            for q in fc.keyframe_points: q.interpolation = 'LINEAR'
def cap(av, kind='hat', color=(.02,.018,.017)):
    """Фетровая шляпа: тулья с заломом, поля, лента; держится на кости головы."""
    m = bsdf_mat('felt', color, .95, sheen=.5); bpy.ops.mesh.primitive_uv_sphere_add(segments=40, ring_count=24, radius=1); o = bpy.context.object
    for v in o.data.vertices:
        c = v.co; r = math.hypot(c.x, c.y)
        if c.z < -.02: v.co = Vector((c.x*1.0, c.y*1.0, 0))*1.0
        v.co = Vector((v.co.x*.098, v.co.y*.118, max(0,v.co.z)**.55*.115)); v.co.z -= .030*math.exp(-(v.co.x/.028)**2)*(v.co.z > .07)
    bpy.ops.object.shade_smooth(); o.data.materials.append(m); b = plane('brim', 1, 1, (0,0,0), m, sub=2); bpy.data.objects.remove(b)
    import bmesh
    bm = bmesh.new(); R = []
    for j in range(9):
        k = j/8; row = []
        for i in range(48): a = i/48*2*math.pi; x = math.cos(a)*lerp(.092,.185,k); y = math.sin(a)*lerp(.112,.205,k); row.append(bm.verts.new((x, y, .002+.040*k*k*abs(math.cos(a))**2-.012*k*abs(math.sin(a)))))
        R.append(row)
    for a_, b_ in zip(R, R[1:]):
        for i in range(48): bm.faces.new((a_[i], b_[i], b_[(i+1)%48], a_[(i+1)%48]))
    me = bpy.data.meshes.new('brim'); bm.to_mesh(me); bm.free(); br = link(bpy.data.objects.new('brim', me)); me.materials.append(m)
    for q in me.polygons: q.use_smooth = True
    s = br.modifiers.new('s','SOLIDIFY'); s.thickness = .005; bd = cyl('band', 1, .020, (0,0,.014), bsdf_mat('band', (.45,.42,.38), .3, .8), seg=40); bd.scale = (.1005,.1205,1); e = empty('hat')
    for x in (o, br, bd): x.parent = e
    e.scale = (1.06,)*3; return e
def pin(o, av, b, off, rot=(0,0,0), f=None):
    """Крепит предмет к кости: off — смещение в осях персонажа в исходной позе (x влево, −y вперёд, z вверх)."""
    R = av['pose'].rest['Bip01 '+b] if 'pose' in av else av['arm'].data.bones['Bip01 '+b].matrix_local; sc = .01; o.parent = av['arm']; o.parent_type = 'BONE'; o.parent_bone = 'Bip01 '+b
    ln = av['arm'].data.bones['Bip01 '+b].length; Rr = Matrix.Rotation(-math.pi/2, 4, 'Z') if False else Matrix(); hp = R.translation+Vector(off)/sc; W = Matrix.Translation(hp)@Euler(rot).to_matrix().to_4x4()@Matrix.Scale(1/sc, 4)@Matrix.Diagonal((*o.scale,1)); o.matrix_basis = Matrix(); B = R@Matrix.Translation((0,ln,0)); o.matrix_parent_inverse = Matrix(); L_ = B.inverted()@W; o.location, q, s_ = L_.decompose(); o.rotation_mode = 'QUATERNION'; o.rotation_quaternion = q; o.scale = s_

def storm(strength=.9, base=(.10,.13,.17), lightc=(.42,.47,.52), rz=0, flash=None):
    """Грозовое небо: рваные облака из шума, светлая полоса у горизонта."""
    w = bpy.data.worlds.new('storm'); S().world = w; w.use_nodes = True; n = w.node_tree; N = n.nodes.new; L = n.links; bg = n.nodes['Background']; tc = N('ShaderNodeTexCoord'); mp = N('ShaderNodeMapping'); mp.inputs['Scale'].default_value = (1.6,1.6,5.5); mp.inputs['Rotation'].default_value = (0,0,rz); L.new(tc.outputs['Generated'], mp.inputs[0]); nz = N('ShaderNodeTexNoise'); nz.inputs['Scale'].default_value = 1.5; nz.inputs['Detail'].default_value = 9; nz.inputs['Roughness'].default_value = .58; nz.inputs['Distortion'].default_value = .5; L.new(mp.outputs[0], nz.inputs['Vector'])
    cr = N('ShaderNodeValToRGB'); e = cr.color_ramp.elements; e[0].position = .34; e[0].color = (*[c*.35 for c in base],1); e[1].position = .72; e[1].color = (*lightc,1); x = e.new(.5); x.color = (*base,1); L.new(nz.outputs[0], cr.inputs[0]); sx = N('ShaderNodeSeparateXYZ'); L.new(tc.outputs['Generated'], sx.inputs[0]); mr = N('ShaderNodeMapRange'); mr.inputs[1].default_value = 0; mr.inputs[2].default_value = .16; mr.inputs[3].default_value = .85; mr.inputs[4].default_value = 0; L.new(sx.outputs[2], mr.inputs[0]); mx = N('ShaderNodeMix'); mx.data_type = 'RGBA'; L.new(mr.outputs[0], mx.inputs[0]); L.new(cr.outputs[0], mx.inputs[6]); mx.inputs[7].default_value = (.52,.50,.46,1); L.new(mx.outputs[2], bg.inputs[0]); bg.inputs[1].default_value = strength
    if flash:
        for f, v in flash: bg.inputs[1].default_value = strength*v; bg.inputs[1].keyframe_insert('default_value', frame=f)
def bolt(p0, p1, f, seed=1, w=.35, life=7):
    """Ветвистая молния."""
    r = random.Random(seed); m = bsdf_mat('bolt', (1,1,1), .5, emit=(.8,.9,1), estr=30); segs = []
    def go(a, b, w, d):
        P = [Vector(a)]; n = 16 if d == 0 else 7
        for i in range(1, n+1): q = Vector(a).lerp(Vector(b), i/n); j = (Vector(b)-Vector(a)).length*.045; P.append(q+Vector((r.gauss(0,j), 0, r.gauss(0,j*.4))) if i < n else Vector(b))
        for i in range(n):
            segs.append((P[i], P[i+1], w))
            if d < 2 and r.random() < .28: L_ = (Vector(b)-Vector(a)).length*r.uniform(.15,.35); go(P[i], P[i]+Vector((r.choice((-1,1))*L_*.7,0,-L_)), w*.45, d+1)
    go(p0, p1, w, 0); obs = []
    for a, b, w_ in segs: o = cyl('bolt', w_, (b-a).length*1.04, (a+b)/2, m, r2=w_*.9, seg=6); o.rotation_euler = (b-a).to_track_quat('Z','Y').to_euler(); obs.append(o)
    e = empty('boltE'); [setattr(o,'parent',e) for o in obs]
    for fr, k in ((f-1,0),(f,1),(f+1,1),(f+2,0),(f+3,1),(f+life-1,1),(f+life,0)):
        for o in obs: o.hide_render = not k; o.keyframe_insert('hide_render', frame=fr)
    return e

def gloves(av, color=(.10,.35,.75), rough=.35):
    """Перчатки: отдельный материал на полигоны кистей и пальцев."""
    me = av['mesh']; idx = {g.index for g in me.vertex_groups if 'Hand' in g.name or 'Finger' in g.name}; V_h = np.zeros(len(me.data.vertices), bool)
    for v in me.data.vertices: V_h[v.index] = sum(g.weight for g in v.groups if g.group in idx) > .5
    m = bsdf_mat('glove', color, rough, coat=.25, sss=.05); n = m.node_tree; nz = n.nodes.new('ShaderNodeTexNoise'); nz.inputs['Scale'].default_value = 60; bp = n.nodes.new('ShaderNodeBump'); bp.inputs['Strength'].default_value = .10; bp.inputs['Distance'].default_value = .1; tc = n.nodes.new('ShaderNodeTexCoord'); n.links.new(tc.outputs['Object'], nz.inputs['Vector']); nz.inputs['Scale'].default_value = .5; n.links.new(nz.outputs[0], bp.inputs['Height']); n.links.new(bp.outputs[0], n.nodes['Principled BSDF'].inputs['Normal'])
    me.data.materials.append(m); k = len(me.data.materials)-1
    for p in me.data.polygons:
        if all(V_h[i] for i in p.vertices): p.material_index = k
    return m

def night(strength=.6, top=(.004,.008,.022), hor=(.035,.055,.11), stars=1.0):
    w = bpy.data.worlds.new('night'); S().world = w; w.use_nodes = True; n = w.node_tree; N = n.nodes.new; L = n.links; bg = n.nodes['Background']; tc = N('ShaderNodeTexCoord'); sx = N('ShaderNodeSeparateXYZ'); L.new(tc.outputs['Generated'], sx.inputs[0]); mr = N('ShaderNodeMapRange'); mr.inputs[1].default_value = -.02; mr.inputs[2].default_value = .55; L.new(sx.outputs[2], mr.inputs[0]); mx = N('ShaderNodeMix'); mx.data_type = 'RGBA'; L.new(mr.outputs[0], mx.inputs[0]); mx.inputs[6].default_value = (*hor,1); mx.inputs[7].default_value = (*top,1)
    vo = N('ShaderNodeTexVoronoi'); vo.inputs['Scale'].default_value = 130; L.new(tc.outputs['Generated'], vo.inputs['Vector']); st = N('ShaderNodeMapRange'); st.inputs[1].default_value = .0; st.inputs[2].default_value = .085; st.inputs[3].default_value = 1; st.inputs[4].default_value = 0; L.new(vo.outputs['Distance'], st.inputs[0]); wh = N('ShaderNodeTexWhiteNoise'); L.new(vo.outputs['Position'], wh.inputs['Vector']); pw = N('ShaderNodeMath'); pw.operation = 'POWER'; pw.inputs[1].default_value = 5; L.new(wh.outputs['Value'], pw.inputs[0]); ml = N('ShaderNodeMath'); ml.operation = 'MULTIPLY'; L.new(st.outputs[0], ml.inputs[0]); L.new(pw.outputs[0], ml.inputs[1]); m2 = N('ShaderNodeMath'); m2.operation = 'MULTIPLY'; m2.inputs[1].default_value = 1.6*stars; L.new(ml.outputs[0], m2.inputs[0]); ad = N('ShaderNodeMix'); ad.data_type = 'RGBA'; ad.blend_type = 'ADD'; ad.inputs[0].default_value = 1; L.new(mx.outputs[2], ad.inputs[6]); L.new(m2.outputs[0], ad.inputs[7]); L.new(ad.outputs[2], bg.inputs[0]); bg.inputs[1].default_value = strength
def text3d(body, size, loc, mat, rot=(math.pi/2,0,0), extrude=.0, font=None):
    c = bpy.data.curves.new('t', 'FONT'); c.body = body; c.size = size; c.align_x = 'CENTER'; c.align_y = 'CENTER'; c.extrude = extrude; f = font or '/usr/share/fonts/truetype/dejavu/DejaVuSansMono-Bold.ttf'
    if os.path.exists(f): c.font = bpy.data.fonts.load(f, check_existing=True)
    o = link(bpy.data.objects.new('txt', c)); o.location = loc; o.rotation_euler = rot; c.materials.append(mat); return o
def ocean(size=220, res=14, t0=1.0, t1=5.0, f0=1, f1=80, scale=1.6, wind=11, color=(.010,.030,.045), rep=2):
    """Настоящий океан (спектр волн): модификатор Ocean, анимируется по времени."""
    bpy.ops.mesh.primitive_plane_add(size=1); o = bpy.context.object; m = o.modifiers.new('o', 'OCEAN'); m.geometry_mode = 'GENERATE'; m.repeat_x = m.repeat_y = rep; m.resolution = res; m.viewport_resolution = res; m.spatial_size = int(size/rep); m.size = 1; m.wave_scale = scale; m.wind_velocity = wind; m.choppiness = 1.1; m.wave_alignment = .35; m.wave_direction = math.radians(40)
    for f, t in ((f0, t0), (f1, t1)): m.time = t; m.keyframe_insert('time', frame=f)
    for fc in fcurves(o):
        for k in fc.keyframe_points: k.interpolation = 'LINEAR'
    mt = bsdf_mat('sea', color, .09); mt.node_tree.nodes['Principled BSDF'].inputs['IOR'].default_value = 1.33; n = mt.node_tree; nz = n.nodes.new('ShaderNodeTexNoise'); nz.inputs['Scale'].default_value = .55; nz.inputs['Detail'].default_value = 8; tc = n.nodes.new('ShaderNodeTexCoord'); n.links.new(tc.outputs['Object'], nz.inputs['Vector']); bp = n.nodes.new('ShaderNodeBump'); bp.inputs['Strength'].default_value = .35; bp.inputs['Distance'].default_value = .6; n.links.new(nz.outputs[0], bp.inputs['Height']); n.links.new(bp.outputs[0], n.nodes['Principled BSDF'].inputs['Normal']); o.data.materials.append(mt)
    for p in o.data.polygons: p.use_smooth = True
    bpy.ops.object.shade_smooth(); return o
def birch_mat():
    if 'birch' in _cache: return _cache['birch']
    m = bsdf_mat('birch', (.8,.78,.72), .8); n = m.node_tree; tc = n.nodes.new('ShaderNodeTexCoord'); mp = n.nodes.new('ShaderNodeMapping'); mp.inputs['Scale'].default_value = (3,3,17); n.links.new(tc.outputs['Object'], mp.inputs[0]); nz = n.nodes.new('ShaderNodeTexNoise'); nz.inputs['Scale'].default_value = 1.6; nz.inputs['Detail'].default_value = 5; n.links.new(mp.outputs[0], nz.inputs['Vector']); cr = n.nodes.new('ShaderNodeValToRGB'); e = cr.color_ramp.elements; e[0].position = .36; e[0].color = (.02,.018,.016,1); e[1].position = .44; e[1].color = (.74,.72,.66,1); n.links.new(nz.outputs[0], cr.inputs[0]); n.links.new(cr.outputs[0], n.nodes['Principled BSDF'].inputs['Base Color']); _cache['birch'] = m; return m
def leafcloud(n, r, loc, col=(.16,.34,.05), col2=(.34,.50,.10), size=.09, seed=0, sq=1.0):
    k = ('leaf', n, round(r,1), col, seed%3)
    if k not in _cache:
        import bmesh
        rnd = random.Random(seed); bm = bmesh.new()
        for i in range(n):
            d = Vector((rnd.gauss(0,1), rnd.gauss(0,1), rnd.gauss(0,1))).normalized()*r*rnd.uniform(.35,1)**.6; a = Vector((rnd.gauss(0,1), rnd.gauss(0,1), rnd.gauss(0,1))).normalized()*size*rnd.uniform(.6,1.2); b = a.cross(Vector((rnd.gauss(0,1), rnd.gauss(0,1), rnd.gauss(0,1)))).normalized()*size*.45; bm.faces.new([bm.verts.new(d+q) for q in (-a, b, a, -b)])
        me = bpy.data.meshes.new('leaf'); bm.to_mesh(me); bm.free(); m = bsdf_mat('leafm', tuple((x+y)/2 for x, y in zip(col, col2)), .6); b_ = m.node_tree.nodes['Principled BSDF']; nn = m.node_tree; nz = nn.nodes.new('ShaderNodeTexNoise'); nz.inputs['Scale'].default_value = 3; tc = nn.nodes.new('ShaderNodeTexCoord'); nn.links.new(tc.outputs['Object'], nz.inputs['Vector']); mx = nn.nodes.new('ShaderNodeMix'); mx.data_type = 'RGBA'; nn.links.new(nz.outputs[0], mx.inputs[0]); mx.inputs[6].default_value = (*col,1); mx.inputs[7].default_value = (*col2,1); nn.links.new(mx.outputs[2], b_.inputs['Base Color']); b_.inputs['Transmission Weight'].default_value = .0; b_.inputs['Subsurface Weight'].default_value = .25; b_.inputs['Subsurface Scale'].default_value = .05; me.materials.append(m); _cache[k] = me
    o = link(bpy.data.objects.new('leaves', _cache[k])); o.location = loc; o.scale = (1,1,sq); o.rotation_euler[2] = seed; return o
def birch(x, y, h=9, r=.13, seed=0, leaves=True, z=0):
    rnd = random.Random(seed); o = cyl('birch', r, h, (x,y,z+h/2), birch_mat(), rot=(rnd.uniform(-.04,.04), rnd.uniform(-.04,.04), 0), r2=r*.4, seg=16)
    if leaves:
        for i in range(13): a = rnd.uniform(0,6.28); u = rnd.random(); q = rnd.uniform(.3,1.7)*(1.1-.7*u); leafcloud(900, lerp(1.0,.7,u), (x+math.cos(a)*q, y+math.sin(a)*q, z+h*lerp(.40,1.04,u)), seed=seed*7+i, sq=.85)
def log_house(loc=(0,0,0), rz=0, W=5.6, Dp=4.6, H=2.5, trim=(.10,.32,.55), door_open=0):
    """Русская дача: сруб из брёвен, двускатная крыша, голубые наличники, крыльцо."""
    e = empty('house'); L = []; lm = tex_mat('Bark014' if False else 'Planks013', .8, dark=.85); lg = bsdf_mat('log', (.30,.17,.085), .8); n = lg.node_tree; tc = n.nodes.new('ShaderNodeTexCoord'); mp = n.nodes.new('ShaderNodeMapping'); mp.inputs['Scale'].default_value = (14,14,.9); n.links.new(tc.outputs['Object'], mp.inputs[0]); nz = n.nodes.new('ShaderNodeTexNoise'); nz.inputs['Scale'].default_value = 1.8; nz.inputs['Detail'].default_value = 7; n.links.new(mp.outputs[0], nz.inputs['Vector']); cr = n.nodes.new('ShaderNodeValToRGB'); q = cr.color_ramp.elements; q[0].position = .3; q[0].color = (.09,.045,.022,1); q[1].position = .75; q[1].color = (.42,.25,.13,1); n.links.new(nz.outputs[0], cr.inputs[0]); n.links.new(cr.outputs[0], n.nodes['Principled BSDF'].inputs['Base Color']); bp = n.nodes.new('ShaderNodeBump'); bp.inputs['Strength'].default_value = .5; bp.inputs['Distance'].default_value = .02; n.links.new(nz.outputs[0], bp.inputs['Height']); n.links.new(bp.outputs[0], n.nodes['Principled BSDF'].inputs['Normal'])
    r = .125; N_ = int(H/(2*r*.93)); rnd = random.Random(2); gaps = [(-1.75,.95,1.0,1.9),(1.55,1.05,.30,2.25)]  # окно, дверь: x, ширина, низ, верх
    for i in range(N_):
        z = .35+r+i*2*r*.93; segs = [(-W/2-.22, W/2+.22)]
        for gx, gw, g0, g1 in gaps:
            if g0 < z < g1: segs = [p for a, b in segs for p in (((a, gx-gw/2), (gx+gw/2, b)) if a < gx < b else ((a, b),)) if p[1]-p[0] > .05]
        for a, b in segs: L.append(cyl('lg', r, b-a, ((a+b)/2,-Dp/2,z), lg, rot=(0,math.pi/2,0), seg=18))
        for s in (1,-1): L.append(cyl('lg', r, Dp+.44, (s*W/2,0,z+r*.93), lg, rot=(math.pi/2,0,0), seg=18))
        L.append(cyl('lg', r, W+.44, (0,Dp/2,z), lg, rot=(0,math.pi/2,0), seg=18))
    L.append(box('fnd', (W+.1,Dp+.1,.36), (0,0,.18), tex_mat('Rock052', 1, tint=(.7,.68,.66)))); L.append(box('flr', (W,Dp,.05), (0,0,.37), tex_mat('Planks023B', 1)))
    tm = bsdf_mat('trim', trim, .55); wh = bsdf_mat('trimw', (.82,.80,.74), .55); gl = bsdf_mat('win', (.05,.07,.08), .04, coat=1); y = -Dp/2-r-.01
    gx, gw, g0, g1 = gaps[0]; cz = (g0+g1)/2; L.append(box('g', (gw,.03,g1-g0), (gx,y+.12,cz), gl))
    for a, b, c_, d in ((gx-gw/2-.05,cz,.13,g1-g0+.1),(gx+gw/2+.05,cz,.13,g1-g0+.1)): L.append(box('t', (c_,.05,d), (a,y,b), tm, bevel=.01))
    L.append(box('t', (gw+.42,.07,.16), (gx,y,g1+.10), tm, bevel=.015)); L.append(box('t', (gw+.34,.09,.09), (gx,y-.01,g0-.07), tm, bevel=.012))
    for i in range(9): L.append(sphere('lace', .045, (gx-gw/2-.12+i*(gw+.24)/8,y-.01,g1+.20), wh, 12))
    for a in (0,): L.append(box('m', (.045,.045,g1-g0), (gx,y+.07,cz), wh)); L.append(box('m', (gw,.045,.045), (gx,y+.07,cz+.18), wh))
    gx, gw, g0, g1 = gaps[1]; dh = empty('dh', (gx-gw/2+.03,y+.10,0)); L.append(dh); dm = tex_mat('Planks005', 1.1, dark=.75); d_ = box('door', (gw-.06,.06,g1-g0-.12), (0,0,0), dm, bevel=.008); d_.parent = dh; d_.location = (gw/2-.03,0,(g0+g1)/2+.05); dh.rotation_euler[2] = door_open; e['door'] = dh.name
    for a, b, c_, d in ((gx-gw/2-.04,1.33,.12,g1-g0),(gx+gw/2+.04,1.33,.12,g1-g0)): L.append(box('t', (c_,.06,d), (a,y,b), tm, bevel=.01))
    L.append(box('t', (gw+.36,.08,.15), (gx,y,g1+.05), tm, bevel=.012)); pk = tex_mat('Planks023B', 1.3, dark=.9)
    L.append(box('porch', (1.7,1.1,.10), (gx,y-.50,.33), pk, bevel=.01)); L.append(box('st1', (1.3,.32,.08), (gx,y-1.20,.20), pk, bevel=.01)); L.append(box('st2', (1.3,.32,.08), (gx,y-1.50,.07), pk, bevel=.01))
    top = .35+N_*2*r*.93+.12; rm = tex_mat('WoodSiding012', .8, dark=.8, rot=0); an = math.radians(38); sl = (Dp/2+.62)/math.cos(an)
    for s in (1,-1): L.append(box('roof', (W+1.1,sl,.09), (0,s*(Dp/2+.62)/2,top+math.tan(an)*(Dp/2-(Dp/2+.62)/2)), rm, rot=(-s*an,0,0)))
    import bmesh
    for s in (1,-1):
        bm = bmesh.new(); bm.faces.new([bm.verts.new(p) for p in ((s*W/2,-Dp/2,top-.1),(s*W/2,Dp/2,top-.1),(s*W/2,0,top+math.tan(an)*Dp/2-.05))]); me = bpy.data.meshes.new('gb'); bm.to_mesh(me); bm.free(); o = link(bpy.data.objects.new('gb', me)); me.materials.append(lm); L.append(o)
    L.append(box('fas', (W+1.16,.05,.18), (0,-Dp/2-.62,top-math.tan(an)*.62+.02), tm)); L.append(box('chim', (.5,.5,1.3), (-1.2,.5,top+1.6), tex_mat('Bricks059' if os.path.isdir(D+'dl/mat/Bricks059') else 'Rock052', 1.2, tint=(.8,.35,.25))))
    for o in L: o.parent = e
    e.location = loc; e.rotation_euler[2] = rz; return e
def mask(color=(.72,.80,.84)):
    """Маска-респиратор: чаша по форме лица, складки, резинки."""
    import bmesh
    bm = bmesh.new(); R = []; nx, ny = 26, 18
    for j in range(ny+1):
        v = j/ny*2-1; row = []
        for i in range(nx+1):
            u = i/nx*2-1; wd = .070*(1-.30*max(0,v)**2-.22*max(0,-v)**2); x = u*wd; z = v*.052; y = -.040*(1-abs(u)**2.2)*(1-.55*abs(v)**2.4)-.014*math.exp(-(u/.22)**2)*(v > 0)*v-.004*math.cos(v*3*math.pi)*(1-abs(u)**3); row.append(bm.verts.new((x, y, z)))
        R.append(row)
    for a, b in zip(R, R[1:]):
        for i in range(nx): bm.faces.new((a[i], a[i+1], b[i+1], b[i]))
    me = bpy.data.meshes.new('mask'); bm.to_mesh(me); bm.free(); o = link(bpy.data.objects.new('mask', me)); me.materials.append(bsdf_mat('maskm', color, .9, sheen=.4))
    for p in me.polygons: p.use_smooth = True
    s = o.modifiers.new('s','SOLIDIFY'); s.thickness = .0022; el = bsdf_mat('el', (.85,.86,.88), .8)
    for sg in (1,-1):
        for z in (.030,-.026): b = cyl('el', .0016, .088, (sg*.079,.036,z+.006*(1 if z > 0 else -1)), el, rot=(math.radians(90),0,sg*math.radians(14)), seg=6); b.parent = o
    return o

def retint(m, mul):
    """Перекрашивает зверька: копия материала с умножением цвета."""
    for o in S().collection.objects:
        if o.type == 'MESH' and o.find_armature() == m:
            for i, mt in enumerate(o.data.materials):
                if not mt or not mt.use_nodes: continue
                o.material_slots[i].link = 'OBJECT'; c = mt.copy(); o.material_slots[i].material = c; b = c.node_tree.nodes.get('Principled BSDF')
                if not b: continue
                p = b.inputs['Base Color']; mx = c.node_tree.nodes.new('ShaderNodeMix'); mx.data_type = 'RGBA'; mx.blend_type = 'MULTIPLY'; mx.inputs[0].default_value = 1; mx.inputs[7].default_value = (*mul,1)
                if p.links: c.node_tree.links.new(p.links[0].from_socket, mx.inputs[6])
                else: mx.inputs[6].default_value = p.default_value
                c.node_tree.links.new(mx.outputs[2], p)
def _tuft(seed, h=.22, n=26, col=(.10,.22,.035), tip=(.42,.52,.14)):
    k = ('tuft', seed, h, col)
    if k in _cache: return _cache[k]
    import bmesh
    r = random.Random(seed); bm = bmesh.new()
    for i in range(n):
        a = r.uniform(0,6.28); q = r.uniform(0,.07); x, y = q*math.cos(a), q*math.sin(a); H = h*r.uniform(.5,1.1); w = .0035*r.uniform(.7,1.3); d = Vector((math.cos(a), math.sin(a), 0)); b = H*r.uniform(.15,.55); s_ = Vector((-d.y, d.x, 0))*w; pr = None
        for j in range(5):
            t = j/4; c = Vector((x,y,0))+d*b*t*t+Vector((0,0,H*(t-.18*t*t))); ww = s_*(1-t*.92); L = (bm.verts.new(c-ww), bm.verts.new(c+ww))
            if pr: bm.faces.new((pr[0], pr[1], L[1], L[0]))
            pr = L
    me = bpy.data.meshes.new('tuft'); bm.to_mesh(me); bm.free(); m = _cache.get(('tuftm', col))
    if not m:
        m = bsdf_mat('tuftm', col, .55); t = m.node_tree; g = t.nodes.new('ShaderNodeTexCoord'); sx = t.nodes.new('ShaderNodeSeparateXYZ'); t.links.new(g.outputs['Object'], sx.inputs[0]); mr = t.nodes.new('ShaderNodeMapRange'); mr.inputs[2].default_value = h; t.links.new(sx.outputs[2], mr.inputs[0]); mx = t.nodes.new('ShaderNodeMix'); mx.data_type = 'RGBA'; t.links.new(mr.outputs[0], mx.inputs[0]); mx.inputs[6].default_value = (*col,1); mx.inputs[7].default_value = (*tip,1); t.links.new(mx.outputs[2], t.nodes['Principled BSDF'].inputs['Base Color']); b = t.nodes['Principled BSDF']; b.inputs['Subsurface Weight'].default_value = .2; b.inputs['Subsurface Scale'].default_value = .01; _cache[('tuftm', col)] = m
    me.materials.append(m); [setattr(p, 'use_smooth', True) for p in me.polygons]; _cache[k] = me; return me
def grass(n, area, avoid=None, h=.22, seed=1, zf=None):
    r = random.Random(seed); x0, x1, y0, y1 = area
    for i in range(n):
        x, y = r.uniform(x0,x1), r.uniform(y0,y1)
        if avoid and avoid(x, y): continue
        o = link(bpy.data.objects.new('tuft', _tuft(i%7, h))); o.location = (x, y, (zf(x,y) if zf else 0)-.005); s = r.uniform(.6,1.35); o.scale = (s,s,s*r.uniform(.8,1.2)); o.rotation_euler = (0,0,r.uniform(0,6.28))
def fence(x0, x1, y, gap=None, h=1.05):
    wd = tex_mat('Planks013', 1.4, dark=1.0, tint=(.9,.85,.78)); r = random.Random(3); x = x0
    while x < x1:
        if not (gap and gap[0] < x < gap[1]): box('pk', (.085,.022,h*r.uniform(.94,1.05)), (x,y,h/2), wd, rot=(0,r.uniform(-.03,.03),0), bevel=.004)
        x += .135
    for a, b in ((x0, gap[0]), (gap[1], x1)) if gap else ((x0, x1),):
        for z in (.30,.78): box('rl', (b-a,.035,.07), ((a+b)/2,y+.03,z), wd)
def yard(elev=9, rot=112, strength=.16, door=0, win_open=False, n_grass=3600, sun=1.0, dust_=1.6):
    """Дачный двор весной: дом, берёзы, трава, тропинка, забор."""
    sky(elev, rot, strength, sun, dust_); fl = lambda x, y: smooth((max(abs(x)-5, abs(y+1)-7, 0))/6); terrain('g', 140, 200, tex_mat('Grass004', .6, tint=(.95,1,.72), dark=.6), .5, .08, flat=fl, seed=2); h = log_house((0,0,0), door_open=door)
    pth = lambda x, y: abs(x-1.55-.22*math.sin(y*.7)) < .52 and y < -3.6
    import bmesh
    bm = bmesh.new(); pr = None
    for i in range(90):
        y = -3.9-i*.14; cx = 1.55+.22*math.sin(y*.7); w1, w2 = [.50+.16*noise.noise(Vector((y*1.7, q, 0)))+.07*noise.noise(Vector((y*6, q, 3))) for q in (0,9)]; row = [bm.verts.new((cx+lerp(-w1,w2,k/6), y, .004+.016*math.sin(math.pi*k/6)+.006*noise.noise(Vector((k*.8,y*3,1))))) for k in range(7)]
        if pr: [bm.faces.new((pr[k], row[k], row[k+1], pr[k+1])) for k in range(6)]
        pr = row
    me = bpy.data.meshes.new('path'); bm.to_mesh(me); bm.free(); po = link(bpy.data.objects.new('path', me)); me.materials.append(tex_mat('Ground054', .9, tint=(.66,.55,.44), dark=.85)); [setattr(q, 'use_smooth', True) for q in me.polygons]
    for i, (x, y, hh) in enumerate(((-4.6,-3.6,9),(-5.6,-1.0,10),(4.6,-2.4,9.5),(5.9,-5.2,8.5),(-7.2,-6.5,9),(3.8,3.6,11),(-3.4,4.4,11),(0.6,5.2,12))): birch(x, y, hh, .13, i)
    r = random.Random(8)
    for i in range(20): birch(-19+i*2+r.uniform(-.6,.6), r.uniform(8,15), r.uniform(10,14), .15, 20+i)
    for i in range(16): leafcloud(900, 3.2, (-24+i*3.2, 19+r.uniform(-2,2), r.uniform(1.5,5)), (.05,.13,.03), (.12,.24,.05), .28, seed=i)
    if win_open:
        for o in list(h.children):
            if o.name.split('.')[0] in ('g','m'): o.hide_render = True
        wh = bsdf_mat('sashw', (.82,.80,.74), .5); gl = bsdf_mat('sg', (.7,.85,.95), .03, trans=.6, alpha=.35)
        for s_ in (1,-1):
            e = empty('sash', (-1.75+s_*.46,-2.44,1.45)); e.rotation_euler[2] = -s_*1.35
            for a, b, c, d in ((0,0,.45,.05),): pass
            for sz, lc in (((.44,.035,.05),(-s_*.22,0,.42)),((.44,.035,.05),(-s_*.22,0,-.42)),((.05,.035,.88),(-s_*.02,0,0)),((.05,.035,.88),(-s_*.42,0,0))): o = box('sf', sz, lc, wh); o.parent = e
            o = box('gg', (.40,.006,.80), (-s_*.22,0,0), gl); o.parent = e
    ins = lambda x, y: (abs(x) < 3.0 and abs(y) < 2.6) or (pth(x,y)) or (.6 < x < 2.5 and -4.2 < y < -2.2); grass(n_grass, (-9,9,-13,3), ins, .20); grass(n_grass//4, (-16,16,3,14), ins, .30, 5)
    return h
def rag(color=(.16,.42,.62), w=.21, d=.17, seed=2):
    """Тряпка: сетка со складками, толщиной и рубчиком."""
    o = plane('rag', w, d, (0,0,0), None, sub=46); r = Vector((seed,0,0))
    for v in o.data.vertices:
        p = v.co; k = max(abs(p.x)/(w/2), abs(p.y)/(d/2)); f = noise.noise(Vector((p.x*22, p.y*9, seed)))*.5+noise.noise(Vector((p.x*9, p.y*26, seed+3)))*.5; v.co = Vector((p.x*(1+.22*noise.noise(Vector((p.y*18,1,seed)))), p.y*(1+.26*noise.noise(Vector((p.x*18,4,seed)))), .005+.040*abs(f)*(1-.55*k)))
    [setattr(p, 'use_smooth', True) for p in o.data.polygons]; m = tex_mat('Fabric030', 14, tint=color, rough=.95); o.data.materials.append(m); s = o.modifiers.new('s','SOLIDIFY'); s.thickness = .003; return o
def water_mat():
    if 'water' in _cache: return _cache['water']
    m = bpy.data.materials.new('water'); m.use_nodes = True; n = m.node_tree; n.nodes.clear(); N = n.nodes.new; L = n.links; fr = N('ShaderNodeLayerWeight'); fr.inputs[0].default_value = .42; mr = N('ShaderNodeMapRange'); mr.inputs[3].default_value = .10; mr.inputs[4].default_value = .85; L.new(fr.outputs['Fresnel'], mr.inputs[0]); tr = N('ShaderNodeBsdfTransparent'); tr.inputs[0].default_value = (.80,.80,.80,1); gl = N('ShaderNodeBsdfGlossy'); gl.inputs['Roughness'].default_value = .05; mx = N('ShaderNodeMixShader'); L.new(mr.outputs[0], mx.inputs[0]); L.new(tr.outputs[0], mx.inputs[1]); L.new(gl.outputs[0], mx.inputs[2]); O = N('ShaderNodeOutputMaterial'); L.new(mx.outputs[0], O.inputs[0]); _cache['water'] = m; return m
def cloth_mat(col=(.95,.90,.78), glow=.5):
    """Тонкая ткань на просвет."""
    m = bpy.data.materials.new('cloth'); m.use_nodes = True; n = m.node_tree; n.nodes.clear(); N = n.nodes.new; d = N('ShaderNodeBsdfDiffuse'); d.inputs[0].default_value = (*col,1); t = N('ShaderNodeBsdfTranslucent'); t.inputs[0].default_value = (*col,1); mx = N('ShaderNodeMixShader'); mx.inputs[0].default_value = glow; n.links.new(d.outputs[0], mx.inputs[1]); n.links.new(t.outputs[0], mx.inputs[2]); O = N('ShaderNodeOutputMaterial'); n.links.new(mx.outputs[0], O.inputs[0]); return m
def headM(p, off):
    """Матрица предмета на лице: x — влево от персонажа, −y — вперёд, z — вверх."""
    fw = p.facing(); le = (p.pos('LEye')-p.pos('REye')).normalized(); le = (le-fw*le.dot(fw)).normalized(); up = le.cross(-fw); R = Matrix((le, -fw, up)).transposed(); e = (p.pos('LEye')+p.pos('REye'))/2; M = R.to_4x4(); M.translation = e+R@Vector(off); return M
MASK = (0, -.012, -.073)
def fit_mask(mk, av, gap=.0045):
    """Подгоняет маску под лицо: ни одна точка не проваливается в кожу."""
    from pose import Pose
    from mathutils.bvhtree import BVHTree
    p = Pose(av); p.load(1); M = headM(p, MASK); Mi = M.inverted(); dg = bpy.context.evaluated_depsgraph_get(); e = av['mesh'].evaluated_get(dg); me = e.to_mesh(); T = Mi@e.matrix_world; b = BVHTree.FromPolygons([T@v.co for v in me.vertices], [tuple(q.vertices) for q in me.polygons]); e.to_mesh_clear(); V_s = mk.data.vertices; hy = []
    for v in V_s:
        v.co.x *= 1.10; v.co.z *= 1.12; h = b.ray_cast(Vector((v.co.x, -.3, v.co.z)), Vector((0,1,0))); hy.append(h[0].y if h[0] else .05)
        if v.co.y > hy[-1]-gap: v.co.y = hy[-1]-gap
    nb = {i: set() for i in range(len(V_s))}
    for ed in mk.data.edges: a, c = ed.vertices; nb[a].add(c); nb[c].add(a)
    for _ in range(4):
        y = [v.co.y for v in V_s]
        for i, v in enumerate(V_s): v.co.y = min(.5*y[i]+.5*sum(y[k] for k in nb[i])/len(nb[i]), hy[i]-gap)
    return mk
def puddle(c, blobs, thr, size=(.62,.34), z=.0052, wipe=None, res=170, seed=1):
    """Лужа раствора: поле капель запечено в вершинах, край с мениском; thr — [(кадр, порог)] рост, wipe — [(кадр, x)] докуда вытерто."""
    w, d = size; o = plane('pud', w, d, (c[0],c[1],z), None, sub=res); me = o.data; a = me.attributes.new('h','FLOAT','POINT'); v = np.zeros(len(me.vertices)*3,'f'); me.vertices.foreach_get('co', v); v = v.reshape(-1,3); h = np.zeros(len(v))
    for x, y, r in blobs: h += np.exp(-(((v[:,0]+c[0]-x)/r)**2+((v[:,1]+c[1]-y)/(r*.72))**2))
    h += .16*np.array([noise.noise(Vector((p[0]*45, p[1]*45, seed))) for p in v]); a.data.foreach_set('value', h.astype('f'))
    m = bpy.data.materials.new('pud'); m.use_nodes = True; n = m.node_tree; n.nodes.clear(); N = n.nodes.new; L = n.links; at = N('ShaderNodeAttribute'); at.attribute_name = 'h'; mr = N('ShaderNodeMapRange'); mr.interpolation_type = 'SMOOTHSTEP'; L.new(at.outputs['Fac'], mr.inputs[0]); T = N('ShaderNodeValue'); L.new(T.outputs[0], mr.inputs[1]); ad = N('ShaderNodeMath'); ad.inputs[1].default_value = .10; L.new(T.outputs[0], ad.inputs[0]); L.new(ad.outputs[0], mr.inputs[2])
    for f, k in thr: T.outputs[0].default_value = k; T.outputs[0].keyframe_insert('default_value', frame=f)
    mask_ = mr.outputs[0]
    if wipe:
        g = N('ShaderNodeNewGeometry'); sx = N('ShaderNodeSeparateXYZ'); L.new(g.outputs['Position'], sx.inputs[0]); X = N('ShaderNodeValue'); cm = N('ShaderNodeMath'); cm.operation = 'GREATER_THAN'; L.new(sx.outputs[0], cm.inputs[0]); L.new(X.outputs[0], cm.inputs[1]); ml = N('ShaderNodeMath'); ml.operation = 'MULTIPLY'; L.new(mask_, ml.inputs[0]); L.new(cm.outputs[0], ml.inputs[1]); mask_ = ml.outputs[0]
        for f, x in wipe: X.outputs[0].default_value = x; X.outputs[0].keyframe_insert('default_value', frame=f)
    bp = N('ShaderNodeBump'); bp.inputs['Strength'].default_value = 1; bp.inputs['Distance'].default_value = .0035; m2 = N('ShaderNodeMapRange'); m2.interpolation_type = 'SMOOTHSTEP'; L.new(at.outputs['Fac'], m2.inputs[0]); L.new(T.outputs[0], m2.inputs[1]); a2 = N('ShaderNodeMath'); a2.inputs[1].default_value = .55; L.new(T.outputs[0], a2.inputs[0]); L.new(a2.outputs[0], m2.inputs[2]); L.new(m2.outputs[0], bp.inputs['Height'])
    lw = N('ShaderNodeLayerWeight'); lw.inputs[0].default_value = .25; L.new(bp.outputs[0], lw.inputs['Normal']); f2 = N('ShaderNodeMapRange'); f2.inputs[3].default_value = .05; f2.inputs[4].default_value = .42; L.new(lw.outputs['Fresnel'], f2.inputs[0]); tr = N('ShaderNodeBsdfTransparent'); tr.inputs[0].default_value = (.66,.64,.62,1); gl = N('ShaderNodeBsdfGlossy'); gl.inputs['Roughness'].default_value = .07; L.new(bp.outputs[0], gl.inputs['Normal']); mx = N('ShaderNodeMixShader'); L.new(f2.outputs[0], mx.inputs[0]); L.new(tr.outputs[0], mx.inputs[1]); L.new(gl.outputs[0], mx.inputs[2]); t0 = N('ShaderNodeBsdfTransparent'); fx = N('ShaderNodeMixShader'); L.new(mask_, fx.inputs[0]); L.new(t0.outputs[0], fx.inputs[1]); L.new(mx.outputs[0], fx.inputs[2]); O = N('ShaderNodeOutputMaterial'); L.new(fx.outputs[0], O.inputs[0]); me.materials.append(m); return o
def spray(noz, tgt, f, n=110, seed=0, spread=.07, v=2.6, col=(.85,.93,1)):
    """Залп распылителя: капли летят конусом и гаснут на полу."""
    r = random.Random(seed); ds = dust(n, noz, (.001,.001,.001), (.0005,.0016), col, .5, (1,1), seed=seed); a = V_(noz); b = V_(tgt)
    for o in ds:
        o.animation_data_clear(); q = b+Vector((r.gauss(0,spread), r.gauss(0,spread*.8), 0)); f0 = f+r.uniform(0,3); T = (q-a).length/(v*r.uniform(.7,1.3))*FPS; s = o.scale[0]
        for u in (0, .33, .66, 1): o.location = a.lerp(q, u)+Vector((0,0,.03*4*u*(1-u))); o.keyframe_insert('location', frame=f0+T*u)
        for g, k in ((f0-1,0),(f0,1),(f0+T,1),(f0+T+1,0)): o.scale = (s*k,)*3; o.keyframe_insert('scale', frame=g)

def only(av, keys):
    """Оставляет видимой только часть тела (например, правую руку): остальное прозрачно — для крупных планов кисти."""
    me = av['mesh'].data; idx = {g.index for g in av['mesh'].vertex_groups if any(k in g.name for k in keys)}; ok = np.zeros(len(me.vertices), bool)
    for v in me.vertices: ok[v.index] = sum(g.weight for g in v.groups if g.group in idx) > .35
    g = av['mesh'].vertex_groups.new(name='keep'); g.add([int(i) for i in np.nonzero(ok)[0]], 1, 'REPLACE'); m = av['mesh'].modifiers.new('mask','MASK'); m.vertex_group = 'keep'; m.threshold = .5
    for o in av['meshes']:
        if o != av['mesh']: o.hide_render = True
