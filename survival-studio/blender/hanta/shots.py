"""Все планы ролика. Запуск: python shots.py <план> [prev|full] [f0 f1]"""
import sys, os; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from cast import *
from lib import _cache
SH = {}
def shot(t0, t1, tail=6):
    def d(fn): SH[fn.__name__] = dict(fn=fn, t0=t0, t1=t1, n=int(round((t1-t0)*FPS))+tail); return fn
    return d
V = Vector
def sweep_fn(man, br, base, face_dir, period=.95, amp=.42, lean=24, t_off=0.0, reach=.62, hits=None, look=None, slow=None):
    """Метёт: замах (метла чуть приподнята) → быстрый мазок по полу → инерция корпуса. Обе кисти держат черенок."""
    L = br['len']; fw = V((math.sin(face_dir), -math.cos(face_dir), 0)); left = V((fw.y*-1, fw.x, 0))
    if left.dot(V((math.cos(face_dir), math.sin(face_dir), 0))) < 0: left = -left
    def u_of(t): return (t/period) % 1
    def side(u):   # −1…1: где прутья
        return lerp(1, -1, smooth(u/.40)) if u < .40 else lerp(-1, 1, smooth((u-.40)/.60))
    def fn(p, f):
        t = (f/FPS if not slow else slow(f))+t_off; u = u_of(t); s_ = side(u); s2 = side(u_of(t-.07))
        lift = 0 if u < .42 else .10*math.sin(math.pi*(u-.42)/.58)
        tip = V(base)+fw*(reach-.08*abs(s_))+left*(amp*s_)+V((0,0,lift+.005))
        top = V(base)+fw*(.25)+left*(-.05-.05*s2)+V((0,0,1.13+.02*s2)); ax = (top-tip).normalized()
        p.shift(left*(.035*s2)+V((0,0,-.045-.012*abs(s2)))); p.lean((lean(f) if callable(lean) else lean)+2.5*s2, -12+12*s2, 2*s2)
        broom_pose(br, f, tip, ax, roll=.3)
        p.grip('R', tip+ax*(L*.90), -ax, fw+left*.5, elbow=(-1,.15,-.45)); p.grip('L', tip+ax*(L*.70), -ax, fw-left*.6, elbow=(1,.1,-.5))
        p.look(look(f) if callable(look) else (look or tip+fw*.1), .75)
    return fn
def dust_burst(n, at, f, seed=1, spread=(.10,.06,.01), power=1.1, up=.5, size=(.0004,.0014), frames=(1,60), color=(1,.72,.38), estr=1.3, drift=(0,-.03,.03), swirl=.12):
    return dust(n, at, spread, size, color, estr, frames, drift, swirl, seed, burst=(f, V(at)-V((0,0,.05)), power))
def dustcloud(at, f0, r0=.05, r1=.35, life=30, dens=9, drift=(0,-.12,.10), color=(1,.85,.62), seed=0, frames=None):
    """Облачко пыли — объёмный шар с шумом, растёт и рассеивается."""
    o = sphere('cloud', 1, at, seg=16); m = bpy.data.materials.new('cl'); m.use_nodes = True; n = m.node_tree; n.nodes.clear()
    tc = n.nodes.new('ShaderNodeTexCoord'); ln = n.nodes.new('ShaderNodeVectorMath'); ln.operation = 'LENGTH'; n.links.new(tc.outputs['Object'], ln.inputs[0])
    fall = n.nodes.new('ShaderNodeMapRange'); fall.inputs[1].default_value = .25; fall.inputs[2].default_value = 1; fall.inputs[3].default_value = 1; fall.inputs[4].default_value = 0; n.links.new(ln.outputs[1], fall.inputs[0])
    nz = n.nodes.new('ShaderNodeTexNoise'); nz.noise_dimensions = '4D'; nz.inputs['Scale'].default_value = 2.2; nz.inputs['Detail'].default_value = 4; n.links.new(tc.outputs['Object'], nz.inputs['Vector']); nz.inputs['W'].default_value = seed
    nr = n.nodes.new('ShaderNodeMapRange'); nr.inputs[1].default_value = .42; nr.inputs[2].default_value = .72; n.links.new(nz.outputs[0], nr.inputs[0])
    a = n.nodes.new('ShaderNodeMath'); a.operation = 'MULTIPLY'; n.links.new(fall.outputs[0], a.inputs[0]); n.links.new(nr.outputs[0], a.inputs[1])
    b = n.nodes.new('ShaderNodeMath'); b.operation = 'MULTIPLY'; n.links.new(a.outputs[0], b.inputs[0]); v = n.nodes.new('ShaderNodeVolumeScatter'); v.inputs['Color'].default_value = (*color, 1); v.inputs['Anisotropy'].default_value = .3; n.links.new(b.outputs[0], v.inputs['Density'])
    out = n.nodes.new('ShaderNodeOutputMaterial'); n.links.new(v.outputs[0], out.inputs['Volume']); o.data.materials.append(m)
    d = b.inputs[1]
    for k, (f, r, dn) in enumerate([(f0-1, r0*.4, 0), (f0+2, lerp(r0, r1, .35), dens), (f0+life*.4, lerp(r0, r1, .75), dens*.35), (f0+life, r1, dens*.06)]):
        o.scale = (r, r, r*.75); o.keyframe_insert('scale', frame=f); t = (f-f0)/FPS; o.location = V(at)+V(drift)*t; o.keyframe_insert('location', frame=f); d.default_value = dn; d.keyframe_insert('default_value', frame=f)
        nz.inputs['W'].default_value = seed+t*.5; nz.inputs['W'].keyframe_insert('default_value', frame=f)
    return o
# ============================================================ ХУК
def bubble_mat():
    """Пузырь без шума: прозрачная середина, светлый ободок и блик (стекло на 5 сэмплах рябит)."""
    m = bpy.data.materials.new('bubble'); m.use_nodes = True; nt = m.node_tree; nt.nodes.clear(); N = nt.nodes.new; L = nt.links.new
    o = N('ShaderNodeOutputMaterial'); mx = N('ShaderNodeMixShader'); tr = N('ShaderNodeBsdfTransparent'); em = N('ShaderNodeEmission'); lw = N('ShaderNodeLayerWeight'); lw.inputs[0].default_value = .42
    g = N('ShaderNodeNewGeometry'); d = N('ShaderNodeVectorMath'); d.operation = 'DOT_PRODUCT'; d.inputs[1].default_value = V((-.35,-.55,.76)).normalized(); L(g.outputs['Normal'], d.inputs[0])
    gl = N('ShaderNodeMapRange'); gl.inputs[1].default_value = .90; gl.inputs[2].default_value = .97; L(d.outputs['Value'], gl.inputs[0])
    ad = N('ShaderNodeMath'); ad.operation = 'MULTIPLY_ADD'; ad.inputs[1].default_value = .62; L(lw.outputs['Facing'], ad.inputs[0]); L(gl.outputs[0], ad.inputs[2]); ad.use_clamp = True
    em.inputs[0].default_value = (.45,.80,.95,1); em.inputs[1].default_value = .85; tr.inputs[0].default_value = (.86,.95,1,1)
    L(ad.outputs[0], mx.inputs[0]); L(tr.outputs[0], mx.inputs[1]); L(em.outputs[0], mx.inputs[2]); L(mx.outputs[0], o.inputs[0]); return m
@shot(0.0, 1.62)
def s01(n):
    """Низ: мышь нюхает помёт → в кадр влетает метла, мышь срывается прочь."""
    dacha(.8); sunbeam((.60,-.72,0), energy=1150, r1=.42, strength=.16)
    droppings(24, (.60,-.90,0), (.12,.10), keep=lambda x,y: y > -1.0); droppings(7, (.655,-.985,0), (.05,.02), seed=8, size=.0052)
    m = mouse((.655,-.86,.004), .95); mouse_sniff(m, 1, 21, look=[(1,-20),(8,10),(14,30),(19,-45)]); mouse_run(m, [(.655,-.86,.004),(.60,-.98,.004),(.47,-1.12,.004),(.05,-1.35,.004)], 22, 1.5)
    man = avatar('Male_Adult_05', (.62,.25,.004), 0); play(man, 'm_idle_neutral_01', 1, loop=True); br = broom(1.38)
    bake(man, 1, n, sweep_fn(man, br, (.62,.25,.004), 0, .95, .34, 26, t_off=.05, reach=.80))
    dustcloud((.52,-.55,.03), 24, .06, .30, 26, 13, seed=2, drift=(-.1,-.12,.16)); dust_burst(170, (.60,-.56,.01), 23, frames=(1,n), power=1.2, drift=(0,-.12,.03)); dust(120, (.68,-.75,.3), (.35,.3,.28), frames=(1,n))
    camera([(1,(.70,-1.19,.062),(.645,-.80,.066)), (20,(.695,-1.165,.055),(.64,-.78,.070)), (n,(.71,-1.22,.075),(.60,-.60,.17))], 27, 2.8, shake=.004, focus=(.65,-.87,.03))
@shot(1.62, 3.30)
def s02(n):
    """Средний: метёт на камеру, золотая пыль поднимается до лица."""
    dacha(1.0); sunbeam((.55,-.35,.35), energy=1500, r1=.6)
    man = avatar('Male_Adult_05', (.62,.30,.004), 0); play(man, 'm_idle_neutral_01', 1, loop=True); br = broom(1.38)
    bake(man, 1, n, sweep_fn(man, br, (.62,.30,.004), 0, .92, .40, 22, t_off=.05, reach=.72)); blink(man, [14, 33])
    for k, (f, x) in enumerate([(4,.45),(26,.45)]): dustcloud((x,-.40,.06), f, .10, .62, 40, 7, seed=k*3+1, drift=(0,.10,.42))
    dust(320, (.6,-.3,.75), (.65,.45,.7), (.0006,.0018), frames=(1,n), drift=(0,0,.05), swirl=.16); droppings(20, (.62,-.55,0), (.3,.15))
    camera([(1,(1.05,-1.62,.62),(.62,.05,.78)), (n,(.98,-1.42,.80),(.62,.12,1.0))], 27, 2.4, shake=.012, focus=(.62,-.1,1.2))
def runner(loc=(0,0,0), rz=0): return avatar('Male_Adult_10', loc, rz, skin=(.86,.70,.58))
# ============================================================ НЬЮ-МЕКСИКО, 1993
@shot(3.30, 4.75)
def s03(n):
    """Крупно: вдох — пыль тянется к носу и рту."""
    dacha(.8); sunbeam((.45,-.15,1.35), src=(2.9,-.6,2.2), energy=700, r1=.34, strength=.35); light('AREA', (.2,-1.3,1.7), 5, (.6,.75,1), .8, target=(.6,.1,1.5))
    man = avatar('Male_Adult_05', (.62,.30,.004), .55); play(man, 'm_idle_neutral_01', 1, loop=True)
    def fn(p, f):
        t = f/FPS; b = smooth((t-.15)/.75)-1.25*smooth((t-1.05)/.35); p.lean(6-3.5*b); p.look(p.pos('Head')+V((.35,-1,-.22+.16*b)), .9)
    bake(man, 1, n, fn); face(man, AK_25_JawOpen=[(1,.03),(8,.06),(22,.24),(28,.20),(33,.08)], AK_09_EyeBlinkLeft=[(1,0),(10,0),(22,.35),(26,1),(29,.2)], AK_10_EyeBlinkRight=[(1,0),(10,0),(22,.35),(26,1),(29,.2)])
    S().frame_set(12); h = man['pose'].load(12).pos('Head'); mo = h+V((.07,-.11,.035))
    import random as R; r = R.Random(4); ms = dust(200, mo+V((.10,-.16,-.05)), (.16,.16,.14), (.0003,.0011), frames=(1,n), swirl=.03, estr=1.6)
    for o in ms[:90]:   # эти пылинки втягивает вдохом
        a = V(o.location); f0 = r.randint(5,16); o.animation_data_clear(); d = r.randint(9,15)
        for k in range(0, d+1, 2): u = (k/d)**2; o.location = a.lerp(mo+V((r.uniform(-.004,.004), 0, r.uniform(-.004,.004))), u); o.keyframe_insert('location', frame=f0+k)
        o.location = mo+V((-.02,.05,0)); o.keyframe_insert('location', frame=f0+d+1); o.location = a; o.keyframe_insert('location', frame=1)
    camera([(1,h+V((.30,-.62,.03)),h+V((.02,-.06,.045))), (n,h+V((.25,-.46,.05)),h+V((.025,-.07,.05)))], 42, 2.0, shake=.004, focus=h+V((.05,-.09,.05)))
@shot(4.75, 6.40)
def s03b(n):
    """Макро: внутри пыли летят вирусные частицы — одна проходит прямо у объектива."""
    world((.10,.055,.02), .6); light('AREA', (3,1,4), 260, (1,.72,.38), 1.5, target=(0,2,0)); light('AREA', (-3,-1,-1), 60, (.4,.55,1), 2, target=(0,2,0)); light('SPOT', (0,9,1.5), 1600, (1,.62,.28), .6, target=(0,0,0), spot=50)
    glow_back(15, 17, (1,.50,.16), (.05,.018,.006), 1.6, (1.2,2.2)); fm = tex_mat('Ground067', .9, tint=(1,.8,.6)); r = random.Random(5)
    for i in range(44):
        x, y, z = r.uniform(-2.6,2.6), r.uniform(.2,8), r.uniform(-3.4,3.4); s = r.uniform(.05,.34)
        if abs(x) < .55 and y < 3: x += .9*(1 if x > 0 else -1)
        bpy.ops.mesh.primitive_ico_sphere_add(subdivisions=4, radius=s, location=(x,y,z)); bpy.ops.object.shade_smooth(); o = bpy.context.object
        for v in o.data.vertices: v.co *= 1+.55*noise.noise(v.co/s*1.3+V((i*3,0,0)))+.25*noise.noise(v.co/s*4+V((i,9,0)))+.12*noise.noise(v.co/s*11)
        o.data.materials.append(fm); fly(o, [(1,(x,y,z)),(n,(x+r.uniform(-.25,.25),y-1.1*r.uniform(.6,1.3),z+r.uniform(-.1,.35)))]); spin(o, 1, n, (r.uniform(-1,1),r.uniform(-1,1),1), r.uniform(30,110))
    for i, (a, b, R_) in enumerate([((.25,4.2,-.5),(.62,.55,-.18),.36), ((-.7,5.4,.9),(-.42,2.3,.55),.36), ((.9,7,-1.6),(.75,4.0,-1.2),.36), ((-1.1,7.4,-.6),(-.9,4.8,-.9),.36), ((.1,8.5,1.7),(.2,6,1.6),.36)]):
        v = virus(a, R_, seed=i); fly(v, [(1,a),(n,b)]); spin(v, 1, n, (.4,.5,1), 70)
    dust(150, (0,3,0), (1.8,3,3), (.004,.014), estr=1.0, frames=(1,n), drift=(0,-.5,.1), swirl=.3, floor=False)
    camera([(1,(0,-1.1,0),(0,3,0)),(n,(.05,-.8,.03),(.1,3,-.05))], 30, 1.6, focus=(0,1.1,0))
@shot(6.40, 7.66)
def s04(n):
    """Восемь силуэтов под лампами: четверо гаснут — «выжила половина»."""
    world((.01,.014,.025), .5); plane('g', 30, 30, (0,0,0), tex_mat('Concrete021', .5, dark=.35, rough=.35)); C = ['Sports_Male_04','Female_Adult_01','Male_Adult_10','Sports_Female_02','Female_Adult_04','Male_Adult_09','Business_Female_02','Male_Adult_13']
    P = [(-.50,.0),(.50,.15),(0,1.0),(-.95,1.5),(.95,1.6),(-.45,2.5),(.50,2.6),(0,3.7)]; off = {0:5, 4:10, 2:15, 5:19}
    for i, (c, (x, y)) in enumerate(zip(C, P)):
        g = 'f' if 'Female' in c else 'm'; a = avatar(c, (x,y,0), random.uniform(-.12,.12)); play(a, f'{g}_idle_breathe_0{1+i%3}', 1, random.uniform(0,1), loop=True)
        l = light('SPOT', (x*.9,y-1.5,3.9), 620, (1,.93,.82), .10, target=(x,y,.75), spot=30, blend=.6)
        if i in off:
            f = off[i]+3; bake(a, 1, n, lambda p, k, f=f: (p.lean(22*smooth((k-f)/9)), p.look(p.pos('Head')+V((0,-1,-.1-1.4*smooth((k-f)/8))), .9)))
            for k, v in ((f-3,620),(f-2,90),(f-1,540),(f,20),(f+2,0)): l.data.energy = v; l.data.keyframe_insert('energy', frame=k)
    light('AREA', (0,4.5,3.2), 160, (.45,.6,1), 4, target=(0,1,1)); camera([(1,(0,-3.3,2.15),(0,1.4,.92)),(n,(0,-2.75,2.05),(0,1.4,.98))], 27, None, shake=.01)
@shot(7.66, 10.70)
def s05(n):
    """Рассвет: каньон, столовые горы, крошечный бегун вздымает пыль. Камера летит вниз и к нему."""
    sky(7, 112, .17, 1.0, 2.2); zf = desert((0,1.3)); a = runner((0,34,.02), 0)
    walk(a, 'm_run_neutral_01', 1, n, (0.1,30,.02), 0, 1.02); bake(a, 1, n)
    for i in range(9): dustcloud((.05,30-i*1.05-.2,.1), 2+i*8, .10, .55, 34, 1.5, seed=i, drift=(.25,.1,.12), color=(1,.7,.5))
    p1 = a['root'].location
    camera([(1,(-2.6,10.5,5.6),(.4,44,7.5)),(int(n*.55),(-1.5,13.2,2.2),(.2,40,4.2)),(n,(-.75,17.2,.95),(.1,30,1.75))], 26, 5.6, shake=.02, focus=a['root'])
@shot(10.70, 11.66)
def s06(n):
    """Кроссовки бьют по грунту у самой земли."""
    sky(7, 118, .17, 1.0, 2.2); desert((0,1.3)); a = runner(); e = walk(a, 'm_run_neutral_01', 1, n, (0,3,.012), 0, 1.02); bake(a, 1, n); v = 2.112/(22/30)*1.02/FPS
    dust_burst(90, (.05,2.0,.02), 6, frames=(1,n), power=.9, spread=(.1,.2,.01), color=(1,.6,.35), estr=.5, size=(.001,.004)); dust_burst(90, (-.05,.9,.02), 15, frames=(1,n), power=.9, spread=(.1,.2,.01), color=(1,.6,.35), estr=.5, size=(.001,.004), seed=4)
    ks = [(f,(.62,3-v*(f-1)-1.15,.16),(0,3-v*(f-1)-.1,.20)) for f in (1,n)]; camera(ks, 37, 3.4, shake=.03, focus=a['root'], interp='LINEAR')
@shot(11.66, 12.86)
def s06b(n):
    """Бежит на камеру: лицо, дыхание, рассвет в контровом."""
    sky(7, 128, .17, 1.0, 2.2); desert((0,1.3)); a = runner(); walk(a, 'm_run_neutral_01', 1, n, (0,3,.012), 0, 1.02, t0=.2); bake(a, 1, n, lambda p, f: p.look(p.pos('Head')+V((.05,-1,.02)), .7)); v = 2.112/(22/30)*1.02/FPS
    face(a, AK_25_JawOpen=[(1,.10),(9,.22),(17,.08),(26,.22),(33,.1)]); blink(a, [12]); light('AREA', (1.2,-1.5,2.2), 0, target=(0,0,1.2)); k = light('AREA', (0,0,0), 14, (1,.86,.7), 1.2); k.location = (1.3,0,1.7)
    for f in (1,n): k.location = (1.5,3-v*(f-1)-2.2,1.9); k.keyframe_insert('location', frame=f)
    k.rotation_euler = (V((0,0,1.4))-V((1.5,-2.2,1.9))).to_track_quat('-Z','Y').to_euler()
    for fc in fcurves(k):
        for q in fc.keyframe_points: q.interpolation = 'LINEAR'
    camera([(1,(.42,3-2.35,1.28),(.02,3,1.22)),(n,(.30,3-v*(n-1)-1.75,1.42),(.02,3-v*(n-1),1.38))], 33, 2.4, shake=.03, focus=a['arm'], interp='LINEAR')
@shot(12.86, 14.68)
def s07(n):
    """Шоссе через каньон: камера опускается за машиной и догоняет её."""
    sky(16, 118, .15, 1.0, 1.6); desert((0,4.2), n_bush=260, n_rock=160); road(); c = oldsmobile(tint=(.10,.16,.24)); v = 24.0; drive(c, 1, n, 0, v, 1.75); T = (n-1)/FPS
    for i, y in enumerate(range(-20, 200, 26)): cyl('pole', .11, 7.5, (-6.6,y,3.6), bsdf_mat('pole', (.12,.075,.045), .9), seg=10); box('arm', (1.7,.09,.11), (-6.6,y,6.9), bpy.data.materials['pole'])
    ks = []
    for k in range(9): u = k/8; t = u*T; y = v*t; ks.append((1+t*FPS, (lerp(-1.4,.75,smooth(u)), y+lerp(-11.5,-7.6,smooth(u)), lerp(4.8,1.30,smooth(u))), (lerp(1.9,1.72,u), y+lerp(8,3,u), lerp(1.9,1.25,u))))
    for k in range(5): dustcloud((1.75,-3+k*9,.15), 1+k*8, .3, 1.5, 26, .5, seed=k, drift=(.3,3,.5), color=(1,.75,.55))
    camera(ks, 26, 5.6, shake=.05, focus=c['root'], interp='LINEAR')
@shot(14.68, 16.80)
def s08(n):
    """В машине: хватает ртом воздух, рука рвёт ворот, взгляд мечется. Камера давит."""
    sky(16, 200, .15, 1.0, 1.6); r = prop('1ff62fd0', length=4.6); rd = plane('gr', 400, 400, (0,0,-.02), tex_mat('Ground054', .3, tint=(1,.62,.42)))
    for x, y, rr, h, sd in ((160,60,40,70,1),(210,-40,60,80,4),(60,190,40,60,2)): b = butte((x,y,-3), rr, h, sd); ease(b, 'location', [(1,x),(n,x+9)], 0, 'LINEAR')
    a = runner((-.02,.40,.0), -math.pi/2); play(a, 'm_sit_chair_idle_neutral_01', 1, 2)
    zs = .50
    def fn(p, f):
        t = f/FPS; br = math.sin(t*2*math.pi*1.55); g = smooth((t-.25)/.45); sh = noise.noise(V((t*7,0,0)))
        p.shift((0,0,-.36), feet=False); p.lean(-9+5*g+3.6*br*g+2*sh, 5*noise.noise(V((t*1.6,2,0))), 4*noise.noise(V((t*1.3,5,0))))
        ch = p.pos('Neck')+p.side((.02,-.140,-.070+.008*br)); st = p.pos('R Hand'); tg = st.lerp(ch, g); p.hand('R', tg+p.side((-.055,.0,-.05))*g, p.side((.80,-.12,.55)), p.side((.35,.05,-.8)), elbow=(-.75,-.25,-1), w=g); p.curl('R', 34*g, 20*g)
        dl = p.pos('L UpperArm')+p.side((.10,-.36,-.30)); p.hand('L', dl, p.side((.1,-1,.05)), p.side((1,0,0)), elbow=(1,.2,-.5)); p.curl('L', 30+25*g, 20)
        lx = .35*noise.noise(V((t*1.9,9,0))); p.look(p.pos('Head')+p.side((lx,-1,.04+.22*g+.05*br)), .95)
    bake(a, 1, n, fn); jo = [(1,.05)]+[(int(1+(k+.5)/1.55*FPS*.5), .42 if k%2 == 0 else .16) for k in range(1,12) if (k+.5)/1.55*FPS*.5 < n+6]; face(a, AK_25_JawOpen=jo); blink(a, [6, 27])
    fc = a['mesh'].data.shape_keys.key_blocks
    for q in ('BrowInnerUp','EyeWideLeft','EyeWideRight'):
        for b in fc:
            if q in b.name: b.value = .0; b.keyframe_insert('value', frame=1); b.value = .75; b.keyframe_insert('value', frame=14)
    light('AREA', (-.62,.15,1.32), 1.6, (1,.86,.7), .35, target=(0,.4,1.12)); light('AREA', (-.05,1.25,1.35), 9, (1,.78,.52), .5, target=(0,.4,1.1))
    h = a['pose'].load(20).pos('Head'); camera([(1,h+V((-.60,-.24,.03)),h+V((0,-.01,-.07))),(n,h+V((-.47,-.15,.02)),h+V((0,0,-.01)))], 21, 2.4, shake=.022, focus=h+V((-.08,0,.03)))
def _push(n, pairs, y0, v, em=None): pass
@shot(16.80, 18.20)
def s09(n):
    """Коридор: врачи бегут с каталкой на камеру, лампы проносятся сверху."""
    hospital(); g = gurney(); pt = lying('Male_Adult_10', g, .905, -.86, skin=(.70,.66,.64)); play(pt, 'm_idle_breathe_01', 1, 1, loop=True); v = 2.05
    def tr(f): return 9.2-v*(f-1)/FPS
    for f in (0, n+1): g.location = (0,tr(f),0); g.keyframe_insert('location', frame=f)
    for fc in fcurves(g):
        for k in fc.keyframe_points: k.interpolation = 'LINEAR'
    bake(pt, 1, n, lambda p, f: [p.hand(sd, p.pos('Pelvis')+V(((.27 if sd == 'L' else -.27),.10,.03)), V((0,-1,-.1)), V((1 if sd == 'L' else -1,0,0)), elbow=((1 if sd == 'L' else -1),.3,.0)) for sd in 'LR'] and p.look(p.pos('Head')+V((.25,.15,1)), .8)); face(pt, AK_25_JawOpen=[(1,.2),(12,.35),(24,.18),(36,.32)], AK_09_EyeBlinkLeft=.8, AK_10_EyeBlinkRight=.8); drape(g, pt['meshes'])
    for nm, x, dy, clipn, t0 in (('Medical_Male_03',-.72,.30,'m_walk_fast_01',0),('Medical_Female_02',.72,.38,'f_walk_fast_01',.3),('Medical_Male_01',.0,1.55,'m_walk_fast_02',.15)):
        a = avatar(nm); sp = v/clip(clipn)['speed']; walk(a, clipn, 1, n, (x,tr(1)+dy,0), 0, sp, t0=t0)
        def fn(p, f, x=x, dy=dy):
            gy = tr(f); s_ = 1 if x > 0 else -1
            if x: 
                sd = 'R' if x > 0 else 'L'; p.lean(9); p.grip(sd, (s_*.37,gy+dy-.42,1.04), V((0,1,0)) if sd == 'R' else V((0,1,0)), V((-s_*.9,0,-.5)), elbow=(s_*1,.3,-.6), curl=66); p.look(V((0,gy+.72,1.05)) if (f//14) % 2 == 0 or x < 0 else V((0,gy-3,1.4)), .8)
            else: p.lean(14); [p.grip(sd, ((.2 if sd == 'L' else -.2),gy+1.02,.96), V((1 if sd == 'L' else -1,0,0)), V((0,-.6,-.8)), elbow=((1 if sd == 'L' else -1),.4,-.7), curl=66) for sd in 'LR']; p.look(V((0,gy-4,1.4)), .8)
        bake(a, 1, n, fn)
    camera([(1,(.10,tr(1)-2.75,1.62),(0,tr(1)-.1,1.12)),(n,(-.12,tr(n)-2.05,1.50),(0,tr(n)+.1,1.14))], 25, 2.8, shake=.035, focus=(0,0,0), interp='LINEAR')
    cam = S().camera.data
    for f in (0,n+1): cam.dof.focus_distance = 2.9 if f == 0 else 2.2
    cam.dof.animation_data_clear() if hasattr(cam.dof,'animation_data_clear') else None
@shot(18.20, 19.38)
def s10(n):
    """Непрямой массаж сердца — и руки останавливаются. Тишина."""
    hospital(lights=False); prop('295ed50e', height=2.2, loc=(-.1,2.6,0), rz=0); prop('3facd48d', height=1.75, loc=(-1.12,-.9,0), rz=math.pi/2); world((.25,.38,.5), .08); light('AREA', (0,-.2,2.55), 85, (.88,.96,1), .8, target=(0,0,.9)); light('AREA', (1.25,2.4,1.7), 45, (.35,.6,1), 1, target=(0,0,1.1)); g = gurney(); pt = lying('Male_Adult_10', g, .905, -.86, skin=(.66,.64,.64)); play(pt, 'm_idle_breathe_01', 1, 1, loop=True)
    d = avatar('Medical_Male_03', (-.66,.40,0), math.pi/2); play(d, 'm_idle_neutral_01', 1, loop=True); stop = 15
    def dep(f): t = (f-1)/FPS; k = 1-smooth((f-stop)/4); return .042*k*(.5+.5*math.sin(t*2*math.pi*1.9))
    bake(pt, 1, n, lambda p, f: (p.rot_up('Spine2', Quaternion((1,0,0), dep(f)*1.5)), p.look(p.pos('Head')+V((.45,.1,1)), .9), [p.hand(sd, p.pos('Pelvis')+V(((.25 if sd == 'L' else -.25),.10,.0)), V((0,-1,-.1)), V((1 if sd == 'L' else -1,0,0)), elbow=((1 if sd == 'L' else -1),.3,.0)) for sd in 'LR'])); drape(g, pt['meshes'], y1=.10)
    def fn(p, f):
        q = dep(f); e = smooth((f-stop-2)/12); p.shift((.10,0,-.05-q*.5)); p.lean(42-7*e+q*60); c = V((-.02,.43-.86+.86,1.075-q)); c.y = .42
        for sd, dz in (('L',.0),('R',.028)): p.hand(sd, c+V((-.07,(.02 if sd == 'L' else -.02),.055+dz)), V((.85,0,-.45)), V((0,1 if sd == 'R' else -1,0))*-1, elbow=((.7 if sd == 'L' else -.7),-.2,-.4)); p.curl(sd, 22, 12)
        p.look(V((.05,.45+.25*(1-e),1.05-.35*e)), .8)
    bake(d, 1, n, fn); blink(d, [stop+6])
    camera([(1,(1.26,-.50,1.66),(-.14,.42,1.20)),(n,(1.10,-.36,1.58),(-.16,.44,1.25))], 26, 2.6, shake=.014, focus=(-.3,.42,1.3))
@shot(19.38, 21.68)
def s11(n):
    """Рентген: чёрные поля лёгких на глазах заливает белым."""
    world((.10,.16,.2), .14); box('w', (4,.1,3), (0,.10,1.5), bsdf_mat('wl', (.16,.22,.24), .7)); x = xray((0,0,1.55), .62, .84, strength=1.25); xkey(x, level=[(1,0),(10,.05),(n-10,.95),(n,1.0)], on=[(1,1),(2,.9),(3,.25),(5,1)])
    d = avatar('Medical_Male_03', (-.44,-.60,0), math.pi+.30); play(d, 'm_idle_neutral_01', 1, loop=True)
    def fn(p, f):
        g = smooth((f-5)/12); y = lerp(1.34,1.62,smooth((f-14)/34)); p.lean(3); tg = V((-.05+.05*math.sin(f*.09),-.045,y)); fd = V((.55,.80,.12)); s0 = p.pos('R Hand'); w = tg-fd.normalized()*.185; p.hand('R', w, fd, V((.25,-.1,-1)), elbow=(-.25,.6,-1), w=g); p.curl('R', 4, 30)
        for fi in '234':
            for j, k in (('',62),('1',70),('2',40)): _, f_, ac, pn = p.palm('R'); p.rot(f'R Finger{fi}{j}', Quaternion(f_.cross(pn).normalized(), math.radians(k*g)))
        p.look(V((.02,0,1.52)), .9)
    bake(d, 1, n, fn); light('AREA', (-1.8,-1.4,2.3), 22, (.4,.6,1), 1, target=(-.6,-.4,1.5))
    camera([(1,(.52,-1.62,1.58),(-.06,0,1.53)),(n,(.26,-1.14,1.57),(.0,0,1.55))], 27, 2.4, shake=.008, focus=(0,0,1.55))
@shot(21.68, 23.60)
def s12(n):
    """Метафора: он тонет — тёмная вода, лучи сверху, пузыри, а внизу растрескавшаяся пустыня."""
    world((.006,.035,.06), 1.0); light('SPOT', (0,.3,6.5), 2600, (.55,.85,1), .5, target=(0,0,1.4), spot=34, blend=.8); light('AREA', (-2,-2,1.2), 40, (.15,.5,.8), 2, target=(0,0,1.6)); light('AREA', (1.2,2,2.6), 90, (.3,.75,1), 1, target=(0,0,1.7))
    g = terrain('bed', 14, 120, tex_mat('Ground053', .5, tint=(.5,.75,.85), dark=.8), .22, .5); rocks(26, (-3,3,-1,6), (.05,.3), seed=9)
    for i, (x, y, r, tx) in enumerate(((-.7,.6,.5,-.25),(.25,.9,.7,.1),(.95,.4,.45,.3),(-.1,1.8,.8,0))): shaft((x*.5,y,5.6), (x+tx,y-.2,.0), .10, r, (.35,.78,1), .22)
    a = runner((0,0,1.0), .35); play(a, 'm_idle_breathe_02', 1, loop=True); r_ = a['root']; r_.rotation_euler = (math.radians(-24),0,.35)
    for f, z, rx in ((1,1.10,-20),(n,.72,-34)): r_.location = (0,0,z); r_.rotation_euler = (math.radians(rx),math.radians(4),.35); r_.keyframe_insert('location', frame=f); r_.keyframe_insert('rotation_euler', frame=f)
    def fn(p, f):
        t = f/FPS; q = lambda i, s_=1.0: noise.noise(V((t*.7, i*4.7, 0)))*s_
        for sd, m in (('L',1),('R',-1)):
            sh = p.pos(f'{sd} UpperArm'); tg = sh+p.side((m*(.36+.05*q(1+m)),-.26+.08*q(3+m),.17+.12*math.sin(t*1.5+m))); p.hand(sd, tg, p.side((m*.45,-.5,.55)), p.side((m*.7,.5,-.2)), elbow=(m*.8,.4,-.7)); p.curl(sd, 22+6*q(9), 10)
            hip = p.pos(f'{sd} Thigh'); p.leg(sd, Matrix.Translation(hip+p.side((m*.10,(.10 if m > 0 else -.20)+.06*q(5+m),-.72)))@Matrix.Rotation(math.radians(28), 4, p.side((1,0,0)))@p.W[f'Bip01 {sd} Foot'].to_quaternion().to_matrix().to_4x4(), knee=(m*.2,-1,0))
        p.lean(-12+4*q(20)); p.look(p.pos('Head')+p.side((.12,-1,.30)), .8)
    bake(a, 1, n, fn); face(a, AK_25_JawOpen=[(1,.12),(10,.30),(30,.10)], AK_09_EyeBlinkLeft=.35, AK_10_EyeBlinkRight=.35)
    bm = bubble_mat(); r = random.Random(3); hd = a['pose'].load(1).pos('Head')
    for i in range(46):
        s_ = r.uniform(.004,.020)*(1.6 if i%9 == 0 else 1); o = sphere('b', s_, (0,0,0), bm, 14); f0 = r.randint(-24, n-8); p0 = hd+V((r.uniform(-.05,.05), -.12+r.uniform(-.05,.05), .02)) if i < 32 else V((r.uniform(-.8,.8), r.uniform(-.6,.8), r.uniform(.1,1.2))); ph = r.uniform(0,6)
        for f in range(f0, n+3, 3): t = (f-f0)/FPS; o.location = p0+V((.05*math.sin(t*5+ph)*min(1,t*2), .04*math.cos(t*4+ph)*min(1,t*2), t*(.55+s_*22))); o.keyframe_insert('location', frame=f)
        o.scale = (0,0,0); o.keyframe_insert('scale', frame=f0-1); o.scale = (1,1,.85); o.keyframe_insert('scale', frame=f0+2)
    dust(130, (0,-.4,1.4), (1,1,1.2), (.0008,.003), (.6,.9,1), .5, (1,n), (0,0,-.02), .05, floor=False)
    camera([(1,(.50,-2.35,1.45),(0,0,1.78)),(n,(-.30,-1.95,1.05),(0,.15,1.52))], 26, 2.8, shake=.03, focus=(0,-.1,1.7))
@shot(23.60, 26.74)
def s13(n):
    """Врач листает карту, замирает — и медленно поднимает глаза. Долли-зум."""
    hospital(dim=.55); d = avatar('Medical_Male_03', (.05,3,0), .06); play(d, 'm_idle_neutral_01', 1, loop=True)
    fo = empty('folder'); mf = bsdf_mat('fold', (.62,.45,.22), .8); pw = bsdf_mat('paper', (.85,.84,.80), .85); ink = bsdf_mat('ink', (.03,.03,.05), .9)
    for nm, sz, lc, mt in (('back',(.235,.32,.004),(0,0,0),mf),('pp',(.215,.297,.006),(0,0,.005),pw)): o = box(nm, sz, lc, mt); o.parent = fo
    for i in range(17): o = box('ln', (.17 if i%4 != 3 else .09,.0032,.0005), (-.0 if i%4 != 3 else -.04,.118-i*.0142,.0086), ink); o.parent = fo
    ph = xray((0,0,0), .05, .065, strength=.4); [setattr(q, 'parent', None) for q in (ph['obj'],)]; bpy.data.objects.remove(ph['obj']); bpy.data.objects.remove(ph['light'])
    pg = plane('page', .215, .297, (0,0,0), pw, sub=10); pg.parent = fo; pg.location = (0,.148,.0095); 
    for v in pg.data.vertices: v.co.y -= .148; v.co.z += .010*math.sin((-v.co.y)/.297*math.pi)
    for f, a in ((1,4),(7,8),(11,60),(15,150),(19,270),(23,340),(26,352)): pg.rotation_euler[0] = math.radians(-a); pg.keyframe_insert('rotation_euler', frame=f)
    up = int((24.60-23.60)*FPS)
    def fn(p, f):
        e = smooth((f-up)/16); sg = noise.noise(V((f*.04,1,0))); p.lean(9-8*e); c = p.pos('Spine2')+p.side((0,-.33,.02-.05*e)); tl = math.radians(48-14*e); ax = p.side((1,0,0)); up_ = p.side((0,-math.cos(tl),math.sin(tl))); nrm = ax.cross(up_)
        if nrm.dot(p.side((0,1,.4))) < 0: nrm = -nrm
        M_ = Matrix((ax if ax.cross(up_).dot(nrm) > 0 else -ax, up_, nrm)).transposed().to_4x4(); M_.translation = c; keymat(fo, f, M_)
        for sd, m in (('L',1),('R',-1)):
            q = c+p.side((m*.118,0,0))-up_*.05; fl = smooth((f-6)/7)*(1-smooth((f-19)/9)) if sd == 'R' else 0; q = q+(up_*.10*math.sin(math.pi*min(1,max(0,(f-6)/20)))+nrm*.13*fl-p.side((m*.05,0,0))*fl); p.hand(sd, q-up_*.075+p.side((m*.045,0,0))-nrm*.028, up_*.9-p.side((m*.35,0,0)), p.side((m*.9,0,0))+up_*.2, elbow=(m*.8,.35,-1)); p.curl(sd, 16+10*fl, 30)
        rd = c+p.side((.03*math.sin(f*.35),0,0)); hd = p.pos('Head'); fw = hd+p.side((-.02,-1,.05)); p.look(rd.lerp(fw, e), .92)
    bake(d, 1, n, fn); blink(d, [5, up+2, up+34]); kb = d['mesh'].data.shape_keys.key_blocks
    for b in kb:
        if any(q in b.name for q in ('BrowInnerUp','EyeWide')): 
            for f, v in ((1,0),(up+8,0),(up+22,.8)): b.value = v; b.keyframe_insert('value', frame=f)
    face(d, AK_25_JawOpen=[(1,.02),(up+12,.03),(up+26,.17),(n,.12)])
    light('AREA', (.9,2.0,2.2), 10, (.85,.93,1), .7, target=(.05,3,1.5)); light('AREA', (-1.0,3.9,1.9), 22, (.45,.7,1), .6, target=(.05,3,1.5))
    camera([(1,(.42,1.86,1.42),(.04,3,1.36),30),(up,(.34,1.95,1.50),(.05,3,1.45),30),(n,(.10,1.02,1.62),(.05,3,1.585),68)], 30, 2.2, shake=.010, focus=(.05,2.86,1.60))
@shot(26.74, 27.86)
def s14(n):
    """Рядом загорается второй снимок — невесты. Такой же белый."""
    world((.10,.16,.2), .12); box('w', (5,.1,3), (0,.10,1.5), bsdf_mat('wl', (.16,.22,.24), .7)); x = xray((.24,0,1.55), .40, .545, level=.95, strength=1.2, seed=1); y = xray((-.24,0,1.55), .40, .545, level=1.0, strength=1.2, seed=5); xkey(y, on=[(1,0),(5,0),(6,.8),(7,.15),(9,.9),(10,.5),(12,1)])
    camera([(1,(.36,-1.25,1.56),(.20,0,1.55)),(n,(-.06,-1.42,1.56),(-.02,0,1.55))], 27, 3, shake=.006, focus=(0,0,1.55))
@shot(27.86, 29.70)
def s15(n):
    """Стена снимков: загораются один за другим, камера отлетает."""
    world((.10,.16,.2), .10); box('w', (12,.1,9), (0,.10,1.5), bsdf_mat('wl', (.13,.18,.2), .7)); plane('f', 12, 8, (0,-3.9,-.6), bsdf_mat('fl', (.05,.07,.08), .12)); r = random.Random(4); P = [(i, j) for j in range(5) for i in range(-3,4)]; P.sort(key=lambda q: math.hypot(q[0], (q[1]-2)*1.2)); 
    for k, (i, j) in enumerate(P):
        x = xray((i*.52,0,.35+j*.66), .40, .545, level=r.uniform(.7,1.05), strength=1.15, seed=k, on=0 if k else 1)
        if k: f = 4 if k == 1 else 24 if k < 4 else 27+int((k-4)*.62); xkey(x, on=[(1,0),(f-1,0),(f,.85),(f+1,.2),(f+3,1)])
    d = avatar('Medical_Male_03', (.0,-1.25,-.6), math.pi); play(d, 'm_idle_breathe_01', 1, loop=True); bake(d, 1, n, lambda p, f: p.look(V((-.5+.9*smooth(f/n),0,1.6)), .9))
    camera([(1,(.05,-.95,1.68),(0,0,1.67)),(8,(.05,-1.05,1.68),(0,0,1.67)),(n,(.35,-4.1,1.35),(0,0,1.42))], 27, 4, shake=.012, focus=(0,-.4,1.5))
@shot(29.70, 32.20)
def s16(n):
    """Три колбы на лабораторном столе: грипп, чума, яд — каждая гаснет на своём слове."""
    world((.05,.09,.12), .35); steel = bsdf_mat('stl', (.42,.46,.48), .22, 1); box('tb', (4,1.3,.05), (0,.2,.875), steel); box('bw', (8,.1,4), (0,2.6,1.5), bsdf_mat('bw', (.05,.09,.11), .6)); gl = bsdf_mat('glass', (1,1,1), .02, trans=1); gl.node_tree.nodes['Principled BSDF'].inputs['IOR'].default_value = 1.3
    import bmesh
    prof = [(0,.0),(.055,.0),(.066,.008),(.068,.03),(.060,.07),(.032,.125),(.022,.15),(.021,.205),(.026,.212)]; T = [int((t-29.70)*FPS)+4 for t in (30.07,30.88,31.74)]
    def lathe(P, mt, nm):
        bm = bmesh.new(); R = [[bm.verts.new((r_*math.cos(i/36*6.2832), r_*math.sin(i/36*6.2832), z)) for i in range(36)] for r_, z in P if r_ > 0]
        for a, b in zip(R, R[1:]):
            for i in range(36): bm.faces.new((a[i], a[(i+1)%36], b[(i+1)%36], b[i]))
        bm.faces.new(R[0][::-1]); me = bpy.data.meshes.new(nm); bm.to_mesh(me); bm.free(); o = link(bpy.data.objects.new(nm, me)); me.materials.append(mt)
        for q in me.polygons: q.use_smooth = True
        return o
    for i, (x, c) in enumerate(((-.19,(.15,.75,1)),(0,(1,.75,.12)),(.19,(.35,1,.25)))):
        g = lathe(prof, gl, 'fl'); g.modifiers.new('s','SOLIDIFY').thickness = .0022; g.location = (x,0,.90); lq = bsdf_mat('lq', c, .15, trans=.35, emit=c, estr=.45); q = lathe([(0,.003),(.052,.003),(.063,.010),(.065,.03),(.058,.068),(.045,.092),(.001,.0921)], lq, 'lq'); q.location = (x,0,.901); l = light('POINT', (x,.0,.96), 1.4, c, .04); es = lq.node_tree.nodes['Principled BSDF'].inputs['Emission Strength']; bc = lq.node_tree.nodes['Principled BSDF'].inputs['Base Color']
        for f, v in ((1,1),(T[i]-1,1),(T[i],1.7),(T[i]+2,.12),(T[i]+4,.0)): es.default_value = .45*v; es.keyframe_insert('default_value', frame=f); l.data.energy = 1.4*v; l.data.keyframe_insert('energy', frame=f)
        for f, k in ((1,1),(T[i],1),(T[i]+4,.03)): bc.default_value = (*[z*k for z in c],1); bc.keyframe_insert('default_value', frame=f)
        for f in range(1, n+1, 2): q.scale = (1,1,1+.012*math.sin(f*.8+i)); q.keyframe_insert('scale', frame=f)
        cyl('lab', .0685, .035, (x,0,.945), bsdf_mat('lab', (.8,.8,.76), .8), seg=36) if False else None
    prop('95622262', height=.42, loc=(-.52,.55,.90), rz=.5); light('AREA', (0,1.6,2.3), 26, (.5,.75,1), 1.2, target=(0,0,.95)); light('AREA', (.9,-1.0,1.8), 5, (.8,.9,1), .8, target=(0,0,.95)); d = avatar('Medical_Male_05', (.55,1.35,0), .25); play(d, 'm_documents_note', 1, 1)
    camera([(1,(-.26,-.62,1.09),(-.15,0,1.0)),(T[0]+4,(-.20,-.62,1.08),(-.13,0,1.0)),(T[1]+3,(.0,-.60,1.08),(.0,0,1.0)),(T[2]+2,(.10,-.64,1.07),(.10,0,1.0)),(n,(.06,-.86,1.10),(.02,0,1.0))], 30, 2.0, shake=.006, focus=(0,-.03,.96))
@shot(32.20, 33.40)
def s17(n):
    """Ночь, штаб: учёная роняет голову в ладони над горой карт."""
    world((.03,.05,.09), .35); wd = tex_mat('Planks036B', 1.2, dark=.5, rough=.35); box('tb', (1.7,.85,.045), (0,-.30,.735), wd, bevel=.01); box('wl', (6,.1,3), (0,1.9,1.5), bsdf_mat('wl', (.10,.13,.15), .8)); plane('f', 6, 6, (0,0,0), tex_mat('Tiles039', .5, dark=.4))
    r = random.Random(2); pp = bsdf_mat('pp', (.78,.76,.70), .85); ink = bsdf_mat('ink', (.05,.05,.07), .9); fo = bsdf_mat('fo', (.55,.38,.16), .8)
    for k in range(26):
        x, y, a = r.uniform(-.75,.75), r.uniform(-.68,.02), r.uniform(-.6,.6); f = k%4 == 0; o = box('p', (.23 if f else .21,.31 if f else .29,.004 if f else .0012), (x,y,.760+k*.0022), fo if f else pp, rot=(0,0,a))
        if not f:
            for i in range(12): l = box('l', (.15 if i%3 else .08,.003,.0004), (0,.11-i*.018,.0010), ink); l.parent = o
    for i, (x, y, h) in enumerate(((-.62,-.12,.16),(.66,-.10,.24),(.60,-.42,.10))):
        for j in range(int(h/.02)): box('st', (.24,.32,.019), (x+r.uniform(-.012,.012),y+r.uniform(-.012,.012),.80+j*.02), fo if j%2 else pp, rot=(0,0,r.uniform(-.12,.12)))
    for i, (x, z) in enumerate(((-.95,1.75),(-.35,1.9),(.3,1.8),(.95,1.95),(-.7,1.2),(.75,1.3))): xray((x,1.83,z), .30, .41, level=.95, strength=.55, seed=i, on=.7)
    cyl('lb', .07, .015, (.34,-.05,.80), bsdf_mat('lm', (.02,.05,.04), .3, .6)); cyl('ls', .008, .34, (.34,-.05,.97), bpy.data.materials['lm']); cyl('lsh', .11, .10, (.34,-.07,1.17), bsdf_mat('sh', (.03,.12,.09), .3, coat=.5), r2=.05); light('SPOT', (.34,-.07,1.16), 60, (1,.72,.40), .04, target=(.16,-.2,.76), spot=130, blend=.6); light('AREA', (-1.3,-.6,1.9), 14, (.45,.62,1), .8, target=(0,.1,1.0)); light('AREA', (.45,-.62,.86), 7, (1,.70,.40), .5, target=(0,-.1,1.15))
    a = avatar('Female_Adult_09', (0,.30,0), 0); play(a, 'f_sit_chair_idle_neutral_01', 1, 3)
    def fn(p, f):
        g = smooth((f-3)/13); p.lean(8+17*g, 0, 2*g); p.look(p.pos('Head')+p.side((0,-1,-.35-.75*g)), .9); h = p.pos('Head'); fw = p.facing(); up = (p.pos('LEye')+p.pos('REye'))/2-h; up = (up-fw*up.dot(fw)).normalized(); si = fw.cross(up).normalized()
        if si.dot(p.side((1,0,0))) < 0: si = -si
        for sd, m in (('L',1),('R',-1)):
            rest = V((m*.15,.09,.81)); tg = h+up*(.055)+fw*.085+si*m*.085-up*.09; w = rest.lerp(tg, g); p.hand2(sd, w, (V((0,-1,.02)), V((m,0,0))), (up*1.0-si*m*.35-fw*.15, -si*m*.9+fw*.25), g, elbow=(m*.55,-.35,-1)); p.curl(sd, 12+14*g, 10)
    bake(a, 1, n, fn); blink(a, [4]); face(a, AK_09_EyeBlinkLeft=[(12,0),(17,1)], AK_10_EyeBlinkRight=[(12,0),(17,1)])
    camera([(1,(-.42,-1.30,1.34),(.0,.1,1.05)),(n,(-.24,-1.05,1.28),(.0,.1,1.03))], 27, 2.6, shake=.008, focus=(0,.05,1.12))
@shot(33.40, 36.10)
def s18(n):
    """Сумерки, костёр: старейшина навахо рассказывает, эпидемиолог слушает."""
    sky(-1.5, 12, .9, 0.0, 3.0, sun_int=0); desert(ground='Ground054', n_bush=120, n_rock=70, amp=.15); f_ = fire((0,.10,.0), .95, .30, 1, n, 85)
    lg = tex_mat('Bark004', 2.0, dark=.5); cyl('l1', .22, 1.2, (-.85,.75,.20), lg, rot=(math.pi/2,0,-.85), seg=24); cyl('l2', .22, 1.2, (.83,1.05,.20), lg, rot=(math.pi/2,0,.77), seg=24)
    e = avatar('Male_Adult_03', (-.74,.62,-.02), .72, skin=(.72,.50,.38)); play(e, 'm_sit_chair_idle_neutral_01', 1, 4)
    def fn(p, f):
        t = f/FPS; g = smooth((t-.15)/.6); k = noise.noise(V((t*1.3,3,0))); p.lean(7+3*k, 6*k); s0 = p.pos('R Hand'); tg = p.pos('Spine2')+p.side((-.26+.07*math.sin(t*2.3),-.40,-.05+.10*math.sin(t*2.3+.8))); p.hand('R', tg, p.side((.25,-1,.25)), p.side((-.35,.1,-.95)), elbow=(-.7,.3,-1), w=g); p.curl('R', 20+16*math.sin(t*2.3), 8); p.look(V((.70,.75,1.18)).lerp(V((.15,.3,1.05)), smooth((t-1.5)/.5)*.8), .9)
    bake(e, 1, n, fn); blink(e, [15,48]); talk = [(1+i*3, [.05,.26,.10,.30,.04,.20,.32,.08][i%8]) for i in range(n//3+1)]; face(e, AK_25_JawOpen=talk); h = cap(e); pin(h, e, 'Head', (0,.004,.128), (math.radians(-4),0,0)) if False else None
    p = e['pose']
    for f in range(0, n+2):
        p.load(f); hd = p.pos('Head'); fw = p.facing(); ec = (p.pos('LEye')+p.pos('REye'))/2; si = (p.pos('LEye')-p.pos('REye')).normalized(); up = fw.cross(si).normalized(); up = up if up.z > 0 else -up; M_ = Matrix((si, -fw, up)).transposed().to_4x4(); M_.translation = ec+up*.062-fw*.082; keymat(h, f, M_)
    h.scale = (1.10,)*3
    w = avatar('Female_Adult_09', (.72,.94,-.02), -.80); play(w, 'f_sit_chair_idle_neutral_01', 1, 6); bake(w, 1, n, lambda p, f: (p.lean(10), p.look(V((-.66,.45,1.22)), .9), p.rot('Head', Quaternion(p.side((1,0,0)), math.radians(3+5*max(0,math.sin(f/FPS*3.4))*(1 if 26 < f < 52 else 0)))))); blink(w, [22,40])
    light('AREA', (-2.4,3.2,2.2), 60, (.35,.5,1), 2, target=(-.4,.6,1)); light('AREA', (2.4,2.6,2.0), 30, (.4,.5,1), 2, target=(.7,.9,1))
    camera([(1,(.62,-2.55,1.18),(-.10,.5,.98)),(n,(.34,-2.15,1.14),(-.06,.5,.98))], 28, 2.4, shake=.014, focus=(-.68,.45,1.2))
@shot(36.10, 37.42)
def s19(n):
    """Дождливый год: ливень в пустыне, вспышка, трава поднимается на глазах."""
    storm(1.0, flash=[(1,1),(12,1),(13,3.2),(14,1.2),(15,2.6),(19,1)]); bolt((-14,240,150),(4,240,4), 13, 3, .45); zf = desert(buttes=False, ground='Ground054', tint=(.55,.36,.27), n_bush=40, n_rock=60, amp=.16, seed=2); b = butte((-60,260,-2), 42, 80, 1, sx=1.2, mat=rock_mat(.6)); butte((80,300,-2), 36, 95, 2, mat=rock_mat(.6)); pud = plane('pud', 16, 13, (.3,5.0,-.012), bsdf_mat('water', (.05,.06,.07), .04, trans=.0, coat=1)); pud.data.materials[0].node_tree.nodes['Principled BSDF'].inputs['Metallic'].default_value = .6
    n_ = pud.data.materials[0].node_tree; nz = n_.nodes.new('ShaderNodeTexNoise'); nz.noise_dimensions = '4D'; nz.inputs['Scale'].default_value = 9; bp = n_.nodes.new('ShaderNodeBump'); bp.inputs['Strength'].default_value = .5; bp.inputs['Distance'].default_value = .02; tc = n_.nodes.new('ShaderNodeTexCoord'); n_.links.new(tc.outputs['Object'], nz.inputs['Vector']); n_.links.new(nz.outputs[0], bp.inputs['Height']); n_.links.new(bp.outputs[0], n_.nodes['Principled BSDF'].inputs['Normal'])
    for f in (1,n): nz.inputs['W'].default_value = f/5; nz.inputs['W'].keyframe_insert('default_value', frame=f)
    gr = bushes(70, (-2.2,2.4,.2,5.5), (.16,.38), seed=8, col=(.10,.26,.05), dry=(.22,.34,.08), zf=zf, avoid=lambda x, y: zf(x,y) < -.02)
    for i, o in enumerate(gr): z = tuple(o.scale); d = (i%7)*1.3; [(setattr(o, 'scale', [q*k for q in z]), o.keyframe_insert('scale', frame=f)) for f, k in ((1,.12),(4+d,.2),(18+d,1.08),(23+d,1.0))]
    rain((-2.6,3.0,-.6,7), (0,6), 850, 1, n, 9); rr = bsdf_mat('spl', (.8,.9,1), .1, emit=(.7,.82,1), estr=.5); r = random.Random(1)
    for i in range(110):
        x, y, f = r.uniform(-1.9,2.5), r.uniform(.4,5.5), r.randint(1,n);
        if zf(x,y) > -.02: continue
        bpy.ops.mesh.primitive_torus_add(major_radius=1, minor_radius=.03, major_segments=24, minor_segments=5, location=(x,y,-.006)); o = bpy.context.object; o.data.materials.append(rr); [(setattr(o,'scale',(k,k,k)), o.keyframe_insert('scale', frame=f+d)) for d, k in ((-1,0),(0,.008),(5,.06),(6,0))]
    l = light('SUN', (0,0,10), .8, (.7,.82,1), 8, target=(2,8,0)); [(setattr(l.data,'energy',e), l.data.keyframe_insert('energy', frame=f)) for f, e in ((1,.8),(12,.8),(13,9),(14,2),(15,7),(19,.8))]
    camera([(1,(.15,-1.0,.40),(.2,6,1.7)),(n,(.05,-.45,.62),(.15,6,1.5))], 24, 3.2, shake=.012, focus=(.2,1.9,.2))
def nut_mesh():
    if 'nut' not in _cache:
        m = tex_mat('Wood049' if False else 'Bark001', 14, dark=.0) if False else bsdf_mat('nut', (.20,.085,.032), .38, coat=.25); n = m.node_tree; nz = n.nodes.new('ShaderNodeTexNoise'); nz.inputs['Scale'].default_value = 3.5; nz.inputs['Detail'].default_value = 5; cr = n.nodes.new('ShaderNodeValToRGB'); e = cr.color_ramp.elements; e[0].position = .35; e[0].color = (.075,.028,.010,1); e[1].position = .7; e[1].color = (.36,.17,.07,1); oi = n.nodes.new('ShaderNodeObjectInfo'); ad = n.nodes.new('ShaderNodeVectorMath'); tc = n.nodes.new('ShaderNodeTexCoord'); n.links.new(tc.outputs['Object'], ad.inputs[0]); n.links.new(oi.outputs['Random'], ad.inputs[1]); n.links.new(ad.outputs[0], nz.inputs['Vector']); n.links.new(nz.outputs[0], cr.inputs[0]); n.links.new(cr.outputs[0], n.nodes['Principled BSDF'].inputs['Base Color'])
        bpy.ops.mesh.primitive_uv_sphere_add(segments=20, ring_count=12, radius=1); o = bpy.context.object
        for v in o.data.vertices: k = 1-.28*v.co.z; v.co = V((v.co.x*.52*k, v.co.y*.48*k, v.co.z))
        bpy.ops.object.shade_smooth(); o.data.materials.append(m); _cache['nut'] = o.data; bpy.data.objects.remove(o)
    return _cache['nut']
@shot(37.42, 38.66)
def s20(n):
    """Море орехов: кедровые орешки сыплются, мышь хватает один лапками."""
    sky(12, 122, .11, 1.0, 1.8); desert(n_bush=40, n_rock=10, amp=.05); me = nut_mesh(); r = random.Random(6)
    hgt = lambda x, y: .050*math.exp(-((x-.02)**2+(y-.12)**2)/.035)
    for i in range(900):
        x, y = r.gauss(0,.17), r.gauss(.03,.17); o = link(bpy.data.objects.new('nut', me)); s = r.uniform(.0062,.0082); o.scale = (s,)*3; z = hgt(x,y)+s*r.uniform(.3,.8); o.location = (x,y,z+.012); o.rotation_euler = (math.pi/2+r.uniform(-.5,.5), r.uniform(-.4,.4), r.uniform(0,6.28))
    for i in range(170):
        o = link(bpy.data.objects.new('nutf', me)); s = r.uniform(.0062,.0082); o.scale = (s,)*3; x, y = r.gauss(0,.12), r.gauss(.06,.12); t0 = r.uniform(-14, n-4); z0 = hgt(x,y)+.014+s*.5; vx, vy = r.uniform(-.25,.25), r.uniform(-.35,.05); sp = [r.uniform(-14,14) for _ in range(3)]; b1 = r.uniform(.45,.8)
        for f in range(int(t0)-14, n+2):
            t = (f-t0)/FPS
            if t < 0: z = z0+min(1.0, 4.9*t*t); q = (x, y, z)
            elif t < b1*.32: q = (x+vx*t, y+vy*t, z0+b1*t*1.0-4.9*t*t*.64); q = (q[0], q[1], max(z0, q[2]))
            else: t2 = b1*.32; q = (x+vx*t2, y+vy*t2, max(z0-.004, hgt(x+vx*t2,y+vy*t2)+.016))
            o.location = q; tt = min(t, b1*.32); o.rotation_euler = [math.pi/2+a*tt for a in sp]; o.keyframe_insert('location', frame=f); o.keyframe_insert('rotation_euler', frame=f)
    m = mouse((-.030,-.03,.030), 1.85, 1.50); mouse_sniff(m, 1, n, up=.62, rate=1.3)
    for f in range(1, n+1): mkey(m, f, head=(-12+3.5*math.sin(f*2.1), 9*math.sin(f*.23), 0), FL=(62+7*math.sin(f*1.7),10,0), FR=(62+7*math.sin(f*1.7+.4),-10,0))
    k = link(bpy.data.objects.new('nutp', me)); k.parent = m; k.scale = (.0085,)*3
    for f in range(1, n+1): k.location = (-.066, .001*math.sin(f), .030+.0012*math.sin(f*1.7)); k.rotation_euler = (1.57, .3*math.sin(f*.5), .4); k.keyframe_insert('location', frame=f); k.keyframe_insert('rotation_euler', frame=f)
    camera([(1,(.070,-.36,.095),(-.012,.05,.072)),(n,(.035,-.30,.090),(-.022,.03,.072))], 30, 7, shake=.003, focus=(-.03,-.085,.065))
@shot(38.66, 39.96)
def s21(n):
    """Нашествие: лавина мышей несётся на камеру и проносится мимо."""
    sky(8, 122, .15, 1.0, 2.2); desert((0,3), n_bush=70, n_rock=20, amp=.06); r = random.Random(9); v = 1.65
    for i in range(150):
        x = r.uniform(-.50,.50)*(1 if i%3 else .5); y0 = -.12+4.6*(i/150)**1.05+r.uniform(-.05,.05); m = mouse((x,y0,.004), 0, r.uniform(.9,1.25), lod=.16 if y0 > .9 else .4, whiskers=False); vv = v*r.uniform(.9,1.15); L = [(x, y0, .004)]; y = y0; xx = x
        while y > -1.4: y -= .28; xx += r.uniform(-.05,.05)*(1 if abs(xx) < .7 else -1); L.append((xx+(.16*(1 if xx > .05 else -1) if -.9 < y < -.3 and abs(xx-.05) < .16 else 0), y, .004))
        mouse_run(m, L, 1, vv, 5.2+r.uniform(-.5,.7), n+2)
    for i in range(6): dustcloud((r.uniform(-.5,.5), 1.6-i*.25, .06), 1+i*5, .08, .45, 30, 2.6, seed=i, drift=(.05,-.9,.10), color=(1,.68,.45))
    light('AREA', (-.8,-1.0,.8), 5, (1,.75,.55), .6, target=(0,.2,.03)); camera([(1,(.05,-.50,.10),(.0,.6,-.005)),(n,(.05,-.56,.085),(.0,.6,.01))], 26, 4, shake=.012, focus=(0,-.05,.03))
@shot(39.96, 42.06)
def s22(n):
    """Одна мышь… и к ней сбегаются ещё девять: ×10."""
    night(1.1); plane('g', 160, 160, (0,0,0), tex_mat('Ground054', 1.1, tint=(.95,.62,.45))); butte((-52,250,-2), 20, 36, 1, sx=1.3); butte((58,300,-2), 17, 44, 2); butte((6,420,-3), 26, 34, 5, sx=1.6); light('SUN', (0,0,50), .9, (.45,.62,1), .02, target=(20,60,0)); light('SPOT', (.5,-.7,2.4), 230, (1,.90,.76), .08, target=(0,.10,0), spot=30, blend=.9); light('AREA', (-1.2,1.5,.9), 34, (.40,.6,1), .8, target=(0,.1,0)); rocks(14, (-.9,.9,-.6,1.3), (.015,.05), seed=3, avoid=lambda x, y: math.hypot(x,y-.12) < .42)
    a = mouse((0,-.02,.0), 1.25, 1.1); mouse_sniff(a, 1, n+2, look=[(1,0),(14,0),(20,-50),(30,45),(42,0)]); P = [(-.155,.03),(.155,.05),(-.075,.17),(.085,.18),(-.235,.19),(.245,.21),(.0,.31),(-.165,.33),(.175,.35)]; r = random.Random(3); t0 = [13,14,18,19,22,23,26,28,29]
    for (x, y), t in zip(P, t0):
        s_ = -1 if x < 0 else 1; m = mouse((x,y,0), 1.4, r.uniform(1.0,1.2), lod=.5, whiskers=False); pa = [(x+s_*r.uniform(.75,.95), y+r.uniform(.25,.7), 0), (x+s_*.30, y+.22, 0), (x+s_*.05, y+.09, 0), (x, y, 0)]; e = mouse_run(m, pa, t-8, 1.75); ra = m.rotation_euler[2]; b = 1.35+r.uniform(-.35,.35); 
        while b-ra > math.pi: b -= 2*math.pi
        while b-ra < -math.pi: b += 2*math.pi
        m.keyframe_insert('rotation_euler', frame=e); m.rotation_euler[2] = b; m.keyframe_insert('rotation_euler', frame=e+5); m.location = (x,y,0); m.keyframe_insert('location', frame=e+1); mouse_sniff(m, e+3, n+2)
    camera([(1,(.06,-.42,.12),(.0,.02,.035)),(11,(.05,-.44,.14),(.0,.02,.035)),(34,(.0,-.56,.34),(.0,.10,.02)),(n,(-.02,-.60,.37),(.0,.11,.02))], 28, 5, shake=.004, focus=(0,.02,.03))
@shot(42.06, 43.36)
def s23(n):
    """Ночь: мыши протискиваются под дверью в дом — внутрь, к нам."""
    world((.03,.05,.10), .35); plane('fl', 5, 3.2, (0,-1.55,0), tex_mat('Planks023B', 1.1, dark=.75, rot=math.pi/2, stretch=(1,1,1))); plane('out', 30, 30, (0,15.02,-.004), tex_mat('Ground054', .6, tint=(.8,.6,.5))); wd = tex_mat('Planks013', .9, dark=.6); dm = tex_mat('Planks005', 1.0, dark=.55)
    for s_ in (1,-1): box('w', (2,.14,2.8), (s_*1.46,.07,1.4), wd); box('fr', (.10,.18,2.1), (s_*.48,.05,1.05), dm, bevel=.008)
    box('wt', (1.2,.14,.8), (0,.07,2.46), wd); box('frt', (1.06,.18,.10), (0,.05,2.08), dm, bevel=.008)
    for i in range(5): box('pl', (.176,.045,1.97), (-.352+i*.176,.06,1.035), dm, bevel=.006)
    for z in (.42, 1.65): box('cr', (.86,.03,.12), (0,.025,z), dm, bevel=.006)
    sphere('kn', .035, (.34,-.03,1.02), bsdf_mat('br', (.5,.36,.14), .3, 1)); light('AREA', (0,2.2,.55), 95, (.55,.72,1), 1.2, target=(0,0,.02)); light('SPOT', (.0,3.4,.35), 420, (.62,.78,1), .06, target=(0,-.4,-.02), spot=40); light('AREA', (1.2,-1.5,1.2), 20, (1,.62,.30), .5, target=(0,0,.35)); light('AREA', (-.5,-.9,.5), 5, (.6,.75,1), .4, target=(0,-.1,.03)); r = random.Random(5)
    for i, (x, t, xe) in enumerate(((.02,-6,.12),(-.09,-1,-.15),(.12,6,.03),(-.03,12,-.06),(.19,15,.20),(.06,20,.07),(-.15,23,-.12))):
        m = mouse((x,.4,.002), 0, 1.12, lod=.6 if i > 1 else 1, whiskers=i < 2); pa = [(x,.42,.002),(x,.12,.002),(x+.01,-.02,.002),(lerp(x,xe,.4),-.24,.002),(xe,-.62,.002),(xe+.1*(1 if xe > 0 else -1),-1.5,.002)]; mouse_run(m, pa, t, .62, 4.4, n+2)
        for f in range(max(0,t), n+3):
            y = m.animation_data and None; S().frame_set(f); k = math.exp(-((m.location.y-.05)/.07)**2); m.scale = (1.12*(1+.10*k), 1.12*(1+.06*k), 1.12*(1-.32*k)); m.keyframe_insert('scale', frame=f)
    dust(70, (0,-.2,.12), (.4,.4,.1), color=(.7,.82,1), estr=.7, frames=(1,n)); camera([(1,(.05,-.70,.075),(.02,.0,.105)),(n,(.09,-.80,.065),(.01,.0,.095))], 27, 3.6, shake=.005, focus=(0,-.20,.03))
def lab_room(dim=1.0):
    world((.05,.09,.12), .4); box('bw', (7,.1,4), (0,1.9,1.5), bsdf_mat('bw', (.09,.15,.17), .6)); st = bsdf_mat('stl', (.42,.46,.48), .25, 1); box('tb', (3.4,.8,.05), (0,-.35,.875), st, bevel=.006); r = random.Random(1); gl = bsdf_mat('gls', (.8,.95,1), .05, trans=.7, alpha=.6)
    for z in (1.25,1.6,1.95):
        box('sh', (3.6,.28,.025), (0,1.70,z), st)
        for i in range(24): h = r.uniform(.08,.20); c = r.choice(((.10,.35,.5),(.45,.22,.06),(.6,.62,.6),(.05,.25,.12))); cyl('bt', r.uniform(.022,.045), h, (-1.7+i*.148,1.68,z+.012+h/2), bsdf_mat('bt', c, .15, coat=.5) if i%3 else gl, seg=16)
    light('AREA', (0,.3,2.6), 55*dim, (.80,.93,1), 1.2, target=(0,-.1,1)); light('AREA', (0,1.3,2.5), 18*dim, (.55,.8,1), 1.2, target=(0,1.7,1.5))
@shot(43.36, 44.62)
def s24(n):
    """Санитар в маске ставит ловушку на пол и отдёргивает пальцы."""
    world((.04,.06,.10), .4); plane('fl', 6, 6, (0,1,0), tex_mat('Planks023B', 1.1, dark=.7)); box('w', (6,.12,2.8), (0,1.5,1.4), tex_mat('Planks013', .9, dark=.5)); box('sk', (6,.03,.12), (0,1.43,.06), tex_mat('Planks005', 1, dark=.4)); prop('3facd48d', height=1.5, loc=(-.95,1.1,0), rz=0)
    t = prop('11d8cc06', length=.115, loc=(0,0,0), rz=1.75); T = t['root']; a = avatar('Medical_Male_05', (.10,.58,0), .10); gloves(a); play(a, 'm_crouch_idle', 1, 1); dn = 11
    def fn(p, f):
        g = smooth((f-1)/(dn-1)); u = smooth((f-dn-3)/12); z = lerp(.16,.0,g); T.location = (.02,-.02+.05*(1-g),z); T.rotation_euler = (math.radians(12*(1-g)),0,1.75); T.keyframe_insert('location', frame=f); T.keyframe_insert('rotation_euler', frame=f)
        p.shift((0,-.10,-.10)); p.lean(52-8*smooth((f-dn-2)/16)); tc = V(T.location)
        for sd, m in (('R',-1),('L',1)):
            tg = tc+V((m*.075,.055,.055)); back = tg+V((m*.10,.20,.17)); w = tg.lerp(back, u); p.hand(sd, w, V((-m*.35,-.75,-.60)), V((m*.35,.15,-.9)), elbow=(m*.9,.2,-.1)); p.curl(sd, 16+8*u, 14)
        p.look(tc.lerp(V((0,-1.2,.35)), .15*u), .9)
    bake(a, 1, n, fn); blink(a, [20]); droppings(16, (-.15,-.12,0), (.16,.10)); light('SPOT', (-.8,-1.1,1.3), 170, (.92,.96,1), .03, target=(0,.12,.25), spot=62, blend=.6); light('AREA', (1.0,.9,1.6), 40, (1,.7,.42), .5, target=(0,.4,.5)); dust(60, (0,0,.3), (.4,.4,.25), frames=(1,n), color=(.9,.95,1), estr=.8)
    camera([(1,(.10,-.78,.15),(.04,.3,.30)),(n,(.04,-.62,.10),(.04,.3,.27))], 24, 3.2, shake=.006, focus=(0,-.02,.03))
@shot(44.62, 45.82)
def s25(n):
    """Пробирка с кровью в перчатке: поднимает к свету, взгляд за маской."""
    lab_room(); a = avatar('Medical_Male_05', (.06,.36,0), 0); gloves(a); play(a, 'm_idle_neutral_01', 1, loop=True); tb = empty('tube'); gl = bsdf_mat('glass', (1,1,1), .02, trans=1); gl.node_tree.nodes['Principled BSDF'].inputs['IOR'].default_value = 1.2; bl = bsdf_mat('blood', (.30,.004,.006), .12, sss=.2, coat=.6, emit=(.35,.0,.0), estr=.25)
    for o in (cyl('g', .0088, .12, (0,0,.0), gl), cyl('b', .0074, .066, (0,0,-.024), bl), sphere('bb', .0074, (0,0,-.057), bl), sphere('gb', .0088, (0,0,-.060), gl), cyl('cp', .0105, .022, (0,0,.066), bsdf_mat('capp', (.45,.06,.42), .45, coat=.3)), cyl('lb', .0091, .034, (0,0,.022), bsdf_mat('lb', (.85,.85,.82), .7))): o.parent = tb
    rk = bsdf_mat('rack', (.75,.78,.8), .4); box('rk', (.30,.07,.012), (-.22,-.42,.95), rk); box('rk', (.30,.07,.012), (-.22,-.42,.905), rk)
    for i in range(6): cyl('t', .008, .11, (-.33+i*.044,-.42,.955), bl if i%2 else bsdf_mat('ser', (.75,.55,.18), .2, coat=.5)); cyl('tc', .0095, .02, (-.33+i*.044,-.42,1.018), bpy.data.materials['capp'])
    def fn(p, f):
        g = smooth((f-1)/15); t = f/FPS; c = V((-.02,-.17,1.30)).lerp(V((.0,-.20,1.50)), g)+V((.003*math.sin(t*5),0,.002*math.sin(t*7))); ax = V((math.sin(.35-.5*g+.10*math.sin(t*3.2)),-.10,1)).normalized(); keymat(tb, f, Matrix.Translation(c)@ax.to_track_quat('Z','Y').to_matrix().to_4x4())
        p.lean(4); p.grip('R', c+ax*.046, V((0,0,0))-ax, V((.75,-.55,.10)), elbow=(-1,.1,-.7), curl=52, thumb=60, off=.022, reach=.095); p.hand('L', p.pos('Spine2')+p.side((.17,-.25,-.24)), p.side((-.5,-.8,.1)), p.side((.2,.1,-1)), elbow=(1,.3,-.7)); p.curl('L', 30, 20); p.look(c+V((0,0,-.02)), 1.0)
    bake(a, 1, n, fn); blink(a, [9]); light('AREA', (-.35,.05,1.62), 3.4, (1,.95,.9), .25, target=(0,-.2,1.5)); light('AREA', (.8,-.9,1.7), 8, (.75,.88,1), .6, target=(0,0,1.5))
    camera([(1,(.10,-.78,1.40),(.02,0,1.42)),(n,(.05,-.60,1.49),(.015,0,1.515))], 30, 1.8, shake=.005, focus=(0,-.20,1.47))
@shot(45.82, 46.52)
def s26(n):
    """Отрывается от микроскопа: «Есть!»"""
    lab_room(); a = avatar('Female_Adult_09', (.0,.24,0), 0); play(a, 'f_idle_neutral_01', 1, loop=True); prop('95622262', height=.40, loc=(.02,-.26,.90), rz=math.pi)
    def fn(p, f):
        g = smooth((f-3)/6); o = 1+.18*math.exp(-((f-10)/3)**2)*(f > 3); p.shift((0,-.10*(1-g),-.05*(1-g))); p.lean(34*(1-g*o)+3); h = p.pos('Head')
        for sd, m in (('L',1),('R',-1)): p.hand(sd, V((m*.14,-.15,1.00)).lerp(V((m*.22,-.05,.925)), g), V((-m*.25,-1,-.1)), V((m*.9,0,-.3)), elbow=(m*.9,.2,-.7)); p.curl(sd, 30-10*g, 15)
        p.look((h+p.side((0,-.6,-.7))).lerp(h+p.side((.05,-1,.08)), g), .95)
    bake(a, 1, n, fn); face(a, AK_25_JawOpen=[(1,0),(6,.05),(10,.34),(16,.22)]); kb = a['mesh'].data.shape_keys.key_blocks
    for b in kb:
        if any(q in b.name for q in ('BrowInnerUp','BrowOuterUp','EyeWide')): [(setattr(b,'value',v), b.keyframe_insert('value', frame=f)) for f, v in ((1,0),(4,0),(9,.9))]
    light('AREA', (.5,-1.1,1.9), 10, (1,.93,.85), .6, target=(0,.1,1.4)); camera([(1,(.22,-1.10,1.38),(0,.05,1.28)),(n,(.14,-.86,1.42),(0,.1,1.41))], 28, 2.4, shake=.02, focus=(0,.02,1.42))
@shot(46.52, 47.52)
def s26b(n):
    """Удар: вирус во весь экран."""
    world((.03,.005,.01), .5); glow_back(9, 15, (.9,.10,.05), (.02,.002,.004), 1.0, (0,.6), 2.6); v = virus((0,0,0), 1.0, detail=6, spikes=230, glow=.03); spin(v, 1, n, (.3,.15,1), 26); light('AREA', (-2.6,-2.4,3), 300, (1,.78,.6), 1.2, target=(0,0,0)); light('AREA', (3,2.4,1), 420, (1,.18,.08), 1.5, target=(0,0,0)); light('AREA', (0,-2,-3.4), 90, (.35,.4,1), 2, target=(0,0,0)); r = random.Random(2)
    for i in range(9): q = virus((r.uniform(-3.2,3.2), r.uniform(2,6.5), r.uniform(-4,4)), r.uniform(.35,.8), seed=i, detail=6, spikes=230, glow=.03); spin(q, 1, n, (.5,.3,1), 30)
    dust(120, (0,0,0), (2.4,2.4,3.4), (.006,.02), (1,.4,.25), .9, (1,n), (0,-.2,.1), .4, floor=False); camera([(1,(.0,-9,.3),(0,0,0),30),(6,(.0,-3.6,.1),(0,0,0),30),(n,(.15,-3.0,.0),(0,0,0),30)], 30, 1.4, focus=(0,-.95,0))
@shot(47.52, 48.62)
def s27(n):
    """Мышь умывается и смотрит на нас: здорова."""
    dacha(1.0); sunbeam((.60,-.70,0), energy=900, r1=.40); m = mouse((.62,-.78,.005), 1.95, 1.05); mouse_sniff(m, 1, n+2, up=.55, look=[(1,25),(10,-8),(18,-20),(26,6)])
    for f in range(1, n+3): k = .5+.5*math.sin(f*1.15); mkey(m, f, head=(-8+7*math.sin(f*1.15), 10*math.sin(f*.21), 5*math.sin(f*.3)), FL=(58+30*k,16,0), FR=(58+30*(1-k*.3),-16,0))
    for f in range(1, n+3): S().frame_set(f)
    droppings(12, (.66,-.72,0), (.16,.07), seed=5); light('AREA', (.42,-1.2,.25), 2.6, (1,.88,.74), .22, target=(.62,-.8,.04)); dust(80, (.62,-.8,.1), (.2,.2,.1), (.0003,.0009), frames=(1,n)); camera([(1,(.69,-1.03,.055),(.622,-.79,.038)),(n,(.665,-.955,.050),(.622,-.79,.040))], 36, 4.5, shake=.0015, focus=(.625,-.83,.045))
@shot(48.62, 50.34)
def s28(n):
    """Мышь уходит вдоль доски и оставляет цепочку следов."""
    dacha(1.0); sunbeam((.55,-.55,0), energy=1000, r1=.40, strength=.2); m = mouse((.80,-1.0,.004), 0, 1.05); v = .34; pa = [(.80,-1.02,.004),(.70,-.86,.004),(.63,-.66,.004),(.56,-.44,.004),(.50,-.1,.004)]; mouse_run(m, pa, -2, v, 3.6, n+2, hop=.002); r = random.Random(4)
    for i in range(9):
        t = i*.10+.03; L = [V(p) for p in pa]; d = v*t; k = 0
        while k < len(L)-2 and d > (L[k+1]-L[k]).length: d -= (L[k+1]-L[k]).length; k += 1
        q = L[k].lerp(L[k+1], d/(L[k+1]-L[k]).length); o = droppings(1, (q.x,q.y), (.012,.008), seed=20+i, size=.0050)[0]; f = 1+int(t*FPS)-2; z = o.location.z; s_ = o.scale[0]; o.scale = (0,0,0); o.keyframe_insert('scale', frame=f); o.scale = (s_,)*3; o.keyframe_insert('scale', frame=f+1); o.location.z = z+.012; o.keyframe_insert('location', index=2, frame=f+1); o.location.z = z; o.keyframe_insert('location', index=2, frame=f+3)
    droppings(10, (.72,-.98,0), (.14,.05), seed=12); dust(80, (.65,-.7,.15), (.3,.3,.13), (.0003,.0010), frames=(1,n)); camera([(1,(.82,-1.24,.085),(.74,-.88,.02)),(n,(.76,-1.14,.075),(.66,-.80,.02))], 27, 3.4, shake=.003, focus=(.74,-.93,.01))
@shot(50.34, 51.46)
def s29(n):
    """Ускоренное солнце: влажный след высыхает и покрывается пылью."""
    dacha(.7); src = [(2.2,.9,.55),(1.5,.1,1.9),(1.6,-1.7,1.3)]; l = light('SPOT', src[0], 420, (1,.74,.42), .03, target=(.6,-.8,0), spot=34, blend=.4); light('AREA', (.2,-1.3,.5), .6, (.5,.65,1), .4, target=(.6,-.86,0))
    for f in range(0, n+2):
        t = f/n; p = V(src[0]).lerp(V(src[1]), smooth(t*2)) if t < .5 else V(src[1]).lerp(V(src[2]), smooth(t*2-1)); l.location = p; l.rotation_euler = (V((.6,-.85,0))-p).to_track_quat('-Z','Y').to_euler(); l.keyframe_insert('location', frame=f); l.keyframe_insert('rotation_euler', frame=f)
    ds = droppings(9, (.60,-.86,0), (.030,.018), seed=7, size=.0058)+droppings(12, (.60,-.72,0), (.12,.06), seed=9); m = _cache['drop']; b = m.node_tree.nodes['Principled BSDF']
    for f, c, r_, co in ((1,(.010,.006,.004),.10,1.0),(9,(.014,.009,.006),.25,.6),(n-6,(.12,.085,.055),.95,0)): b.inputs['Base Color'].default_value = (*c,1); b.inputs['Roughness'].default_value = r_; b.inputs['Coat Weight'].default_value = co; [b.inputs[k].keyframe_insert('default_value', frame=f) for k in ('Base Color','Roughness','Coat Weight')]
    dust(170, (.60,-.85,.018), (.05,.04,.016), (.00015,.0005), (1,.72,.38), 1.5, (1,n), (0,0,.045), .03); camera([(1,(.625,-.985,.040),(.600,-.86,.004)),(n,(.608,-.945,.030),(.598,-.86,.006))], 34, 4.5, focus=(.600,-.866,.003))
@shot(51.46, 52.66)
def s30(n):
    """Макро: прутья сносят след — взрыв пыли летит в объектив."""
    dacha(1.0); sunbeam((.60,-.70,0), energy=1300, r1=.42, strength=.25); br = broom(1.38); hit = 9
    for f in range(0, n+2):
        u = (f-1)/FPS; x = lerp(1.12,.605,smooth((f-1)/(hit-1))**1.0) if f < hit else lerp(.605,.27,1-math.exp(-(f-hit)/6.0)); lag = .30*(1 if f < hit else math.exp(-(f-hit)/7)); broom_pose(br, f, (x,-.70,.002), (.34+lag*.6,.42,1), .3)
    ds = droppings(26, (.58,-.74,0), (.10,.06), seed=6, size=.0052); r = random.Random(8)
    for o in ds:
        f0 = max(2, int(1+(1.12-o.location.x)/(1.12-.605)*(hit-1))+r.randint(-1,1)); p = V(o.location); v = V((-r.uniform(.5,1.7), -r.uniform(.1,1.1), r.uniform(.3,1.1))); o.keyframe_insert('location', frame=f0); o.keyframe_insert('rotation_euler', frame=f0)
        for k in range(1, n-f0+3): v.z -= 9.8/FPS*.6; p = p+v/FPS; 
        p = V(o.location); v = V((-r.uniform(.5,1.7), -r.uniform(.1,1.1), r.uniform(.3,1.1))); w = [r.uniform(-14,14) for _ in range(3)]; e0 = V(o.rotation_euler)
        for k in range(1, n-f0+3):
            v.z -= 9.8/FPS; p = p+v/FPS
            if p.z < .005: p.z = .005; v.z = abs(v.z)*.3; v.x *= .7; v.y *= .7; w = [q*.6 for q in w]
            e0 = e0+V(w)/FPS; o.location = p; o.rotation_euler = e0; o.keyframe_insert('location', frame=f0+k); o.keyframe_insert('rotation_euler', frame=f0+k)
    dustcloud((.56,-.74,.03), hit-2, .05, .30, 26, 20, seed=5, drift=(-.25,-.30,.14)); dustcloud((.44,-.72,.03), hit+3, .05, .28, 24, 14, seed=9, drift=(-.2,-.15,.18)); dust_burst(220, (.58,-.75,.01), hit-1, frames=(1,n), power=1.5, drift=(-.05,-.15,.04)); camera([(1,(.60,-1.13,.060),(.585,-.72,.055)),(hit,(.60,-1.12,.060),(.58,-.72,.055)),(n,(.57,-1.19,.075),(.54,-.70,.10))], 26, 3.0, shake=.010, focus=(.58,-.76,.02))
@shot(52.66, 53.80)
def s31(n):
    """Профиль: вдох — вместе с пылью в нос летят красные частицы."""
    dacha(.55); man = avatar('Male_Adult_05', (.62,.30,.004), 0); play(man, 'm_idle_neutral_01', 1, 2, loop=True); bake(man, 1, n, lambda p, f: (p.lean(5-6*smooth((f-3)/16)), p.look(p.pos('Head')+V((0,-1,-.10+.20*smooth((f-3)/16))), .9))); face(man, AK_25_JawOpen=[(1,.02),(14,.15),(20,.13),(28,.05)], AK_09_EyeBlinkLeft=[(6,0),(18,.5)], AK_10_EyeBlinkRight=[(6,0),(18,.5)])
    h = man['pose'].load(12).pos('Head'); no = h+V((.0,-.128,.045)); r = random.Random(3); light('SPOT', (1.9,-1.9,2.3), 520, (1,.72,.40), .05, target=tuple(h+V((0,-.15,0))), spot=24, blend=.6); light('AREA', (-.5,-.9,1.7), 7, (.5,.68,1), .6, target=tuple(h)); light('AREA', (.3,1.2,2.0), 14, (1,.6,.3), .5, target=tuple(h))
    ms = [virus((0,0,0), r.uniform(.0045,.0085), seed=i, detail=3, spikes=70, glow=.55) for i in range(26)]+dust(170, no+V((0,-.22,-.02)), (.08,.18,.14), (.0003,.0010), frames=(1,1), estr=1.6)
    for i, o in enumerate(ms):
        o.animation_data_clear(); a = no+V((r.gauss(0,.035), -r.uniform(.05,.50), r.gauss(-.02,.075))); t0 = r.uniform(-6, 26); dd = r.uniform(9,16)*(1+(a-no).length*1.2); w = r.uniform(0,6)
        for f in range(1, n+2, 1 if i < 26 else 2):
            u = max(0, min(1, (f-t0)/dd)); e = u*u*(.4+.6*u); p = a.lerp(no+V((.008*(1 if i%2 else -1),.012,-.004)), e); sw = (1-e)*.012; p = p+V((sw*math.sin(f*.4+w), 0, sw*math.cos(f*.33+w))); o.location = p; o.keyframe_insert('location', frame=f)
            if i < 26: k = 1 if u < .93 else 0; s0 = o.get('s0') or o.scale[0]; o['s0'] = s0; o.scale = (s0*k,)*3; o.keyframe_insert('scale', frame=f); o.rotation_euler = (f*.05,f*.08+w,f*.11); o.keyframe_insert('rotation_euler', frame=f)
    camera([(1,h+V((.60,-.24,.02)),h+V((0,-.135,.030))),(n,h+V((.47,-.22,.035)),h+V((0,-.120,.040)))], 36, 2.8, shake=.004, focus=no)
@shot(53.80, 57.24)
def s32(n):
    """Герой-кадр: вирус медленно вращается в темноте — место для имени."""
    world((.012,.004,.012), .6); glow_back(10, 16, (.55,.05,.10), (.008,.002,.006), .8, (0,1.2), 2.4); v = virus((0,0,.55), .80, detail=6, spikes=230, glow=.02); spin(v, 1, n, (.12,.25,1), 62); light('AREA', (-2.8,-2.2,3.2), 260, (1,.80,.62), 1.0, target=(0,0,.5)); light('AREA', (2.8,2.2,1.2), 520, (1,.14,.10), 1.4, target=(0,0,.5)); light('AREA', (.5,-1.5,-3), 60, (.55,.40,1), 2, target=(0,0,.3)); r = random.Random(7)
    for i in range(12): p = (r.choice((-1,1))*r.uniform(1.0,3.4), r.uniform(2.5,7), r.uniform(-4,4.5)); q = virus(p, r.uniform(.3,.7), seed=i, detail=5, spikes=170, glow=.02); spin(q, 1, n, (.5,.3,1), 55); fly(q, [(1,p),(n,(p[0]+r.uniform(-.4,.4),p[1]-.5,p[2]+r.uniform(-.3,.5)))])
    dust(140, (0,0,.3), (2,2.4,3), (.004,.014), (1,.45,.3), .8, (1,n), (.05,-.05,.10), .3, floor=False); camera([(1,(.35,-4.7,.35),(0,0,.12)),(n,(-.25,-3.9,.15),(0,0,.12))], 30, 1.6, shake=.02, focus=(0,-.75,.5))
@shot(57.24, 59.44)
def s33(n):
    """Архив: лампы загораются одна за другой в глубь лет — камера летит вдоль стеллажей."""
    world((.02,.03,.04), .3); plane('f', 8, 40, (0,14,0), tex_mat('Concrete021', .6, dark=.5, rough=.3)); plane('c', 8, 40, (0,14,3.0), bsdf_mat('c', (.12,.12,.12), .9), rot=(math.pi,0,0)); st = bsdf_mat('rack', (.10,.16,.15), .45, .7); r = random.Random(3); cols = [(.42,.29,.15),(.36,.24,.12),(.50,.37,.21),(.30,.21,.13),(.24,.28,.26)]; ms = [bsdf_mat('bx', c, .85) for c in cols]; lb = bsdf_mat('lb', (.80,.76,.62), .8); bx = []
    for m in ms: o = box('bxm', (.30,.33,.24), (0,0,-9), m, bevel=.006); q = bpy.data.objects.new('t', o.data); bx.append(o.data)
    lab = plane('lab', .13, .08, (0,0,-9), lb).data
    for s_ in (1,-1):
        for y in range(0, 26):
            Y = -.6+y*.98; box('up', (.05,.05,2.7), (s_*.78,Y-.02,1.35), st) if y%2 == 0 else None
            for j, z in enumerate((.10,.62,1.14,1.66,2.18)):
                if y == 0: box('shf', (.55,26,.03), (s_*1.05,12.2,z), st)
                for k in range(3):
                    if r.random() < .07: continue
                    o = link(bpy.data.objects.new('b', r.choice(bx))); o.location = (s_*(1.02+r.uniform(-.02,.03)), Y+k*.325+.12, z+.14); o.rotation_euler[2] = r.uniform(-.06,.06); o.scale = (1.1,.9,r.uniform(.9,1.35)); l = link(bpy.data.objects.new('l', lab)); l.location = (s_*.855-(.0),Y+k*.325+.12,z+.15); l.rotation_euler = (math.pi/2,0,-s_*math.pi/2)
    for i in range(10):
        y = .6+i*2.5; f = -5+int(i*4.6); m = bsdf_mat('bulb', (1,1,1), .5, emit=(1,.80,.52), estr=0); sphere('bl', .045, (0,y,2.62), m, 14); cyl('cone', .20, .12, (0,y,2.70), bsdf_mat('shade', (.04,.10,.08), .4, .3), r2=.05, seg=24); l = light('POINT', (0,y,2.56), 0, (1,.74,.44), .05); E = m.node_tree.nodes['Principled BSDF'].inputs['Emission Strength']
        for g, v in ((f-1,0),(f,.9),(f+1,.15),(f+2,.8),(f+3,.4),(f+4,1)): E.default_value = 14*v; E.keyframe_insert('default_value', frame=g); l.data.energy = 60*v; l.data.keyframe_insert('energy', frame=g)
    dust(160, (0,2.6,1.4), (.7,3,1.2), (.0006,.002), estr=.9, frames=(1,n)); camera([(1,(.10,-1.5,1.32),(.0,6,1.45)),(n,(-.05,3.0,1.42),(.0,12,1.42))], 25, 3.2, shake=.018, focus=(-.75,2.8,1.4))
@shot(59.44, 62.86)
def s34(n):
    """Рука в перчатке вынимает из ящика стекло с меткой «1959»: на просвет — ткань, и в ней оживает вирус."""
    world((.05,.07,.09), .4); box('tb', (3,1.7,.04), (0,-.55,.73), tex_mat('Planks036B', .9, dark=.45, rough=.35), bevel=.006); box('bw', (8,.1,4), (0,2.8,1.6), bsdf_mat('bw', (.05,.07,.08), .7)); wd = tex_mat('Planks013', 2.5, dark=.7); X = (0,.02)
    for a, b, c in (((.34,.012,.055),(0,-.10,.78),0),((.34,.012,.055),(0,.14,.78),0),((.012,.25,.055),(-.17,.02,.78),0),((.012,.25,.055),(.17,.02,.78),0),((.34,.25,.008),(0,.02,.756),0)): box('bx', a, b, wd, bevel=.002)
    gl = bsdf_mat('sg', (.85,.95,.95), .04, trans=.75, alpha=.55); lb = bsdf_mat('sl', (.86,.83,.70), .8); ink = bsdf_mat('ink', (.03,.03,.06), .7); ti = bsdf_mat('tis', (.72,.16,.34), .35, emit=(.72,.12,.30), estr=.15); T = ti.node_tree; nz = T.nodes.new('ShaderNodeTexVoronoi'); nz.inputs['Scale'].default_value = 900; tc = T.nodes.new('ShaderNodeTexCoord'); T.links.new(tc.outputs['Object'], nz.inputs['Vector']); cr = T.nodes.new('ShaderNodeValToRGB'); e = cr.color_ramp.elements; e[0].position = .15; e[0].color = (.22,.03,.22,1); e[1].position = .6; e[1].color = (.90,.40,.55,1); T.links.new(nz.outputs[0], cr.inputs[0]); T.links.new(cr.outputs[0], T.nodes['Principled BSDF'].inputs['Base Color']); T.links.new(cr.outputs[0], T.nodes['Principled BSDF'].inputs['Emission Color'])
    def slide(txt=None):
        e = empty('sl'); a = [box('g', (.026,.0013,.076), (0,0,0), gl), box('l', (.0255,.0017,.020), (0,0,.0275), lb)]; b = sphere('t', 1, (0,-.0012,-.010), ti, 20); b.scale = (.0085,.0005,.013); a.append(b)
        if txt: a.append(text3d(txt, .0098, (0,-.0012,.0290), ink)); a.append(text3d('PATH. LAB', .0032, (0,-.0012,.0215), ink))
        for o in a: o.parent = e
        return e
    r = random.Random(4)
    for i in range(15):
        if i == 5: continue
        s_ = slide(); s_.location = (r.uniform(-.004,.004)-.05,-.075+i*.0145,.795); s_ = slide(); s_.location = (.06+r.uniform(-.004,.004),-.075+i*.0145,.795)
    sl = slide('1959'); a = avatar('Medical_Male_03', (.02,.50,0), 0); gloves(a, (.20,.42,.62)); play(a, 'm_idle_neutral_01', 1, loop=True); up = 20
    def fn(p, f):
        g = smooth((f-8)/(up)); gr = smooth((f+8)/12); t = f/FPS; c = V((-.05,-.0025,.795)).lerp(V((-.005,-.10,1.045)), g)+V((.0015*math.sin(t*3),0,.0015*math.sin(t*4.3)))*g; rz = .10*(1-g)+.05*math.sin(t*1.1)*g; M_ = Matrix.Rotation(rz, 4, 'Z')@Matrix.Rotation(math.radians(-7*g), 4, 'X'); M_.translation = c; keymat(sl, f, M_)
        p.lean(24-12*g); tp = c+V((-.012,0,.034)); s0 = tp+V((-.05,.10,.10)); q = s0.lerp(tp, gr); p.pinch('R', q, V((.50,-.48,-.62)), V((.45,.80,-.25)), elbow=(-1,.25,-.45), maxlen=.50)
        if f in (2, 20, 60): print('QA щипок', f, 'промах мм %.1f, зазор мм %.0f' % (p.err*1000, p.gap*1000), flush=True)
        p.hand('L', V((.20,.10,.835)), V((-.25,-1,-.12)), V((.9,-.2,-.2)), elbow=(1,.2,-.6)); p.curl('L', 16, 12); p.look(c, 1)
    bake(a, 1, n, fn); blink(a, [14,52]); light('SPOT', (-.05,1.3,1.5), 60, (.90,.96,1), .10, target=(0,-.1,1.03), spot=40, blend=.8); light('AREA', (.6,-.7,1.6), 9, (1,.86,.66), .5, target=(0,.1,.95)); light('AREA', (-.8,-.3,1.4), 6, (.55,.75,1), .5, target=(0,.1,1))
    camera([(1,(.12,-.48,1.12),(-.02,.02,.865),30),(int(n*.36),(.07,-.44,1.09),(-.005,-.05,1.00),32),(n,(.015,-.285,1.055),(-.003,-.10,1.045),40)], 30, 2.8, shake=.002, focus=sl)
@shot(62.86, 66.18)
def s35(n):
    """34 года за три секунды: солнце мечется по комнате, хозяева сменяются, мышь в углу — та же."""
    dacha(0, day=False); K = 6; world((.30,.38,.5), .30); L = light('SPOT', (2.9,0,2), 0, (1,.74,.42), .03, target=(.4,.6,.2), spot=62, blend=.35); mo = light('AREA', (2.6,.0,1.7), 0, (.45,.62,1), 1, target=(.3,.8,.3)); fi = light('POINT', (.12,.62,.35), 0, (1,.45,.15), .15)
    for f in range(0, n+2):
        t = f/n*K; u = t%1; day = u < .62; a = u/.62; L.location = (2.2,lerp(1.5,-1.4,a if day else 0),lerp(.9,.9,a)+1.25*math.sin(math.pi*min(1,a))); L.rotation_euler = (V((.35,.75,.35))-L.location).to_track_quat('-Z','Y').to_euler(); L.data.energy = 2400*math.sin(math.pi*min(1,a)) if day else 0; mo.data.energy = 46 if day else 20; fi.data.energy = 3 if day else 34*(1+.3*noise.noise(V((f*.9,0,0))))
        for o, k in ((L,'location'),(L,'rotation_euler'),(L.data,'energy'),(mo.data,'energy'),(fi.data,'energy')): o.keyframe_insert(k, frame=f)
    P = [('Male_Adult_13','m_sit_chair_idle_neutral_01',(1.05,1.42),.15),('Female_Adult_04','f_sit_chair_idle_neutral_01',(1.35,1.42),-.1),('Male_Adult_09','m_idle_look_around_01',(.95,1.05),.3),('Female_Adult_01','f_sit_chair_idle_neutral_02',(.95,1.42),.1),('Male_Adult_03','m_sit_chair_idle_neutral_02',(1.25,1.42),-.05),('Female_Adult_09','f_idle_look_around_01',(.80,1.08),.5)]
    for i, (nm, c, (x, y), rz) in enumerate(P):
        a = avatar(nm, (x,y,.0 if 'sit' not in c else -.02), rz); play(a, c, 1, 1+i, speed=1.6, loop=True); f0, f1 = 1+int(i*n/K), int((i+1)*n/K)
        for o in a['meshes']:
            for f, h in ((0,True),(f0-1,True),(f0,False),(f1,False),(f1+1,True)): o.hide_render = h; o.keyframe_insert('hide_render', frame=max(0,f)) if not (f < 1 and i == 0 and f != 0) else None
            if i == 0: o.hide_render = False; o.keyframe_insert('hide_render', frame=0)
    m = mouse((.60,-.86,.004), 2.7, 1.1); mouse_sniff(m, 1, n+2, look=[(1,0),(20,30),(34,-10),(52,35),(70,0)], rate=1.2); droppings(18, (.60,-.72,0), (.20,.08)); light('AREA', (.1,-1.2,.35), 2.2, (.75,.82,1), .25, target=(.52,-.8,.03))
    camera([(1,(.70,-1.26,.120),(.80,.2,.37)),(n,(.68,-1.18,.110),(.80,.2,.39))], 22, 5.6, shake=.002, focus=(.62,-.84,.03))
@shot(66.18, 67.62)
def s36(n):
    """Темнота. Мышь выходит на лунный свет. Глаза блестят."""
    dacha(0, day=False); world((.02,.035,.08), .35); light('SPOT', (1.9,-1.8,1.3), 260, (.55,.72,1), .03, target=(.60,-.80,.02), spot=17, blend=.4); light('AREA', (.35,-1.15,.35), .7, (.6,.75,1), .10, target=(.60,-.8,.04)); m = mouse((.60,-.70,.004), 1.72, 1.1); e = mouse_run(m, [(.585,-.62,.004),(.597,-.70,.004),(.602,-.79,.004)], -8, .22, 3, hop=.001); m.rotation_euler[2] = 1.72; m.keyframe_insert('rotation_euler', frame=e+4); mouse_sniff(m, e+1, n+2, look=[(e,0),(e+10,-6),(n,4)]); dust(60, (.60,-.8,.10), (.12,.12,.09), (.00025,.0008), (.6,.75,1), 1.0, (1,n))
    camera([(1,(.640,-1.06,.052),(.600,-.80,.038)),(n,(.624,-.985,.048),(.601,-.80,.042))], 42, 13, shake=.0012, focus=(.602,-.835,.040))
@shot(67.62, 70.86)
def s37(n):
    """Лайнер в сумерках: огни кают, тяжёлая волна, камера идёт над водой."""
    sky(-1.2, 62, 1.0, 0, 3.2, sun_int=0); ocean(900, 15, 2, 2+n/FPS*1.15, 1, n, 1.5, 12, rep=3); far = plane('sea', 9000, 9000, (0,0,-1.6), bsdf_mat('seaf', (.010,.030,.045), .22)); b = prop('bb782326', length=107, rz=0); R = b['root']; wn = bsdf_mat('wn', (.02,.02,.02), .2, emit=(1,.70,.36), estr=5); wn2 = bsdf_mat('wn2', (.02,.02,.02), .2, emit=(.95,.86,.70), estr=2.4)
    for o in b['meshes']:
        for i, m in enumerate(o.data.materials):
            if m.name.startswith('FrontColor'): o.data.materials[i] = bsdf_mat('hull', (.62,.66,.70), .4, coat=.3)
    bpy.context.view_layer.update(); dg = bpy.context.evaluated_depsgraph_get(); r = random.Random(5); cnt = 0
    for z in (6.9,8.5,10.2,11.9,13.5):   # окна кают: лучом находим борт и вешаем светящийся прямоугольник
        for i in range(56):
            y = -45+i*1.62
            for s_ in (1,-1):
                hit, loc, nor, _, ob, _ = S().ray_cast(dg, V((s_*30,y,z)), V((-s_,0,0)))
                if hit and abs(loc.x) > 3 and abs(nor.x) > .7 and r.random() < .80: box('w', (.06,.78,.62), (loc.x+s_*.02,y,z), wn if r.random() < .72 else wn2).parent = R; cnt += 1
    print('окон', cnt, flush=True)
    for y in range(-40,45,12): light('POINT', (0,y,17.5), 260, (1,.75,.45), .5).parent = R
    for f in range(0, n+2): t = f/FPS; R.location = (-6,58+t*4.6,-1.5+.35*math.sin(t*.9)); R.rotation_euler = (math.radians(.7*math.sin(t*.8)),math.radians(1.1*math.sin(t*.62+1)),math.radians(8)); R.keyframe_insert('location', frame=f); R.keyframe_insert('rotation_euler', frame=f)
    camera([(1,(56,-34,5.0),(-9,44,13)),(n,(46,-26,10.5),(-9,52,12))], 29, None, shake=.35)
@shot(70.86, 73.00)
def s38(n):
    """Каюта: пассажирка кашляет у иллюминатора, за стеклом качается море."""
    world((.10,.14,.20), .3); wl = bsdf_mat('wl', (.55,.52,.46), .6); wd = tex_mat('Planks036B', 1.0, dark=.6, rough=.3); plane('f', 5, 5, (0,0,0), tex_mat('Carpet016' if False else 'Fabric026', 2, dark=.5)); plane('c', 5, 5, (0,0,2.35), wl, rot=(math.pi,0,0)); box('lw', (.1,5,2.4), (-1.6,0,1.2), wl); box('rw', (.1,5,2.4), (1.6,0,1.2), wl); box('dl', (3.2,.05,.95), (0,1.30,.475), wd); r0 = .30; zc = 1.50; xc = -.34
    import bmesh
    bm = bmesh.new(); N_ = 64; a = [bm.verts.new((xc+r0*math.cos(i/N_*6.2832),1.33,zc+r0*math.sin(i/N_*6.2832))) for i in range(N_)]; b = [bm.verts.new((max(-1.6,min(1.6,xc+3*math.cos(i/N_*6.2832))),1.33,max(.0,min(2.4,zc+3*math.sin(i/N_*6.2832))))) for i in range(N_)]
    for i in range(N_): bm.faces.new((a[i], b[i], b[(i+1)%N_], a[(i+1)%N_]))
    me = bpy.data.meshes.new('wp'); bm.to_mesh(me); bm.free(); link(bpy.data.objects.new('wp', me)); me.materials.append(wl); br = bsdf_mat('brass', (.62,.42,.16), .25, 1); bpy.ops.mesh.primitive_torus_add(major_radius=r0+.02, minor_radius=.032, location=(xc,1.31,zc), rotation=(math.pi/2,0,0), major_segments=64); bpy.context.object.data.materials.append(br); bpy.ops.object.shade_smooth()
    for i in range(8): sphere('bt', .012, (xc+(r0+.028)*math.cos(i*.785),1.275,zc+(r0+.028)*math.sin(i*.785)), br, 10)
    glow = plane('sky', 16, 9, (0,9,3.2), rot=(math.pi/2,0,0)); gm = bpy.data.materials.new('g'); gm.use_nodes = True; q = gm.node_tree; q.nodes.clear(); tc = q.nodes.new('ShaderNodeTexCoord'); sx = q.nodes.new('ShaderNodeSeparateXYZ'); q.links.new(tc.outputs['UV'], sx.inputs[0]); cr = q.nodes.new('ShaderNodeValToRGB'); e = cr.color_ramp.elements; e[0].position = .28; e[0].color = (1.0,.38,.14,1); e[1].position = .8; e[1].color = (.07,.13,.30,1); x = e.new(.45); x.color = (.55,.30,.32,1); q.links.new(sx.outputs[1], cr.inputs[0]); E = q.nodes.new('ShaderNodeEmission'); q.links.new(cr.outputs[0], E.inputs[0]); E.inputs[1].default_value = 1.3; O = q.nodes.new('ShaderNodeOutputMaterial'); q.links.new(E.outputs[0], O.inputs[0]); glow.data.materials.append(gm); sea = ocean(16, 9, 1, 1+n/FPS*1.4, 1, n, .35, 6, rep=1); sea.location = (0,9.6,1.0); bs = sea.data.materials[0].node_tree.nodes['Principled BSDF']; bs.inputs['Specular IOR Level'].default_value = .12; bs.inputs['Base Color'].default_value = (.018,.075,.115,1); bs.inputs['Roughness'].default_value = .3
    for f in range(0, n+2): t = f/FPS; z = .22*math.sin(t*1.5); sea.location.z = 1.0+z; sea.rotation_euler[1] = .05*math.sin(t*1.5+.6); glow.location.z = 3.2+z; [o.keyframe_insert(k, frame=f) for o, k in ((sea,'location'),(sea,'rotation_euler'),(glow,'location'))]
    a = avatar('Female_Adult_04', (.12,.62,0), .35); play(a, 'f_idle_cough_01', 1, .55); bake(a, 1, n, lambda p, f: p.lean(4+3*max(0,math.sin(f/FPS*9))*(8 < f < 40))); S().frame_set(1); face(a, AK_25_JawOpen=[(1,.05),(9,.12),(12,.40),(15,.12),(19,.45),(23,.12),(28,.38),(32,.08),(n,.12)], AK_09_EyeBlinkLeft=[(1,.1),(10,.3),(12,.95),(24,.95),(34,.35)], AK_10_EyeBlinkRight=[(1,.1),(10,.3),(12,.95),(24,.95),(34,.35)])
    light('AREA', (xc,1.9,1.6), 34, (1,.52,.26), .6, target=(.2,.3,1.3)); light('POINT', (1.2,.9,1.75), 14, (1,.72,.42), .08); sh = cyl('sh', .10, .17, (1.2,.9,1.76), bsdf_mat('shd', (1,.8,.55), .8, emit=(1,.66,.35), estr=1.6), r2=.07); light('AREA', (.9,-1.2,1.9), 26, (.62,.74,1), .8, target=(.1,.6,1.4)); light('AREA', (-1.2,-.6,1.7), 12, (1,.62,.36), .5, target=(.1,.6,1.4))
    camera([(1,(.34,-.86,1.50),(-.03,.8,1.42)),(n,(.26,-.60,1.53),(-.03,.8,1.47))], 27, 2.8, shake=.018, focus=(.12,.55,1.5))
# ============================================================ РОССИЯ
@shot(73.00, 76.30)
def s39(n):
    """Весенняя дача на рассвете: камера поднимается из травы над забором."""
    fence(-9, 9, -8.2, gap=(.9,2.3)); yard(8, 116); dust(90, (1,-7,1.2), (3,2,1), (.003,.008), (1,.85,.55), .5, (1,n), (.05,0,.03), .2, floor=False)
    camera([(1,(3.3,-11.4,.42),(.9,-2,1.15)),(int(n*.45),(2.6,-10.6,1.25),(.4,-1,1.6)),(n,(.6,-9.4,2.35),(-.1,0,1.85))], 24, None, shake=.02)
@shot(76.30, 77.90)
def s40(n):
    """Рыжая полёвка на ступеньке крыльца: нюхает и ныряет в сторону."""
    yard(10, 124, n_grass=2400); m = mouse((1.52,-3.99,.112), 1.30, 1.05); retint(m, (1.12,.78,.58)); mouse_sniff(m, 1, 30, look=[(1,-24),(9,16),(19,28),(28,-10)], up=.12); mouse_run(m, [(1.52,-3.99,.112),(1.47,-4.02,.112),(1.30,-3.98,.112),(.92,-3.93,.112)], 31, 1.0, f1=n+2, hop=.004); droppings(9, (1.62,-3.98,0), (.14,.05), z=.1125)
    light('AREA', (1.1,-4.6,.6), 2.4, (1,.90,.76), .3, target=(1.5,-4,.13)); camera([(1,(1.68,-4.46,.200),(1.51,-3.97,.152)),(n,(1.62,-4.36,.182),(1.50,-3.97,.150))], 42, 6.3, shake=.003, focus=(1.515,-4.03,.14))
# ============================================================ ПРАВИЛА
@shot(77.90, 79.10)
def s41(n):
    """Метла замирает. Он поднимает глаза прямо в объектив."""
    dacha(1.0); sunbeam((.55,-.35,.35), energy=1300, r1=.55, strength=.25); man = avatar('Male_Adult_05', (.62,.30,.004), 0); play(man, 'm_idle_neutral_01', 1, loop=True); br = broom(1.38); cm = V((.72,-1.05,1.42))
    T = [0]
    for f in range(1, n+4): T.append(T[-1]+(1-smooth((f-3)/9))/FPS)
    g = lambda f: smooth((f-7)/9)
    bake(man, 1, n, sweep_fn(man, br, (.62,.30,.004), 0, .92, .34, lambda f: 22-11*g(f), t_off=.12, reach=.70, slow=lambda f: T[max(0,int(f))], look=lambda f: V((.62,-.45,.05)).lerp(cm, g(f)))); blink(man, [9]); face(man, AK_25_JawOpen=[(1,.03),(n,.03)])
    light('AREA', (.9,-1.5,1.7), 7, (1,.9,.78), .6, target=(.62,.1,1.4)); dust(160, (.6,-.2,1.0), (.6,.5,.6), (.0005,.0014), frames=(1,n)); camera([(1,(.84,-1.42,1.30),(.62,.10,1.20)),(n,(.74,-.94,1.44),(.62,.10,1.43))], 29, 2.4, shake=.006, focus=(.62,.0,1.50))
@shot(79.10, 80.35)
def s42(n):
    """Распахивает окно: воздух и свет врываются, занавески взлетают, пыль уносит наружу."""
    sky(16, 24, .15, 1.0, 1.4); wd = tex_mat('Planks013', .9, dark=.9); wh = bsdf_mat('sashw', (.84,.82,.76), .45); gl = bsdf_mat('sg', (.8,.9,.95), .03, trans=.7, alpha=.3); W_, Z0, Z1, Y = .52, 1.0, 2.02, 1.10
    for sz, lc in (((2.0,.12,2.6),(-W_-1.0,Y,1.3)),((2.0,.12,2.6),(W_+1.0,Y,1.3)),((2*W_,.12,Z0),(0,Y,Z0/2)),((2*W_,.12,.6),(0,Y,Z1+.3))): box('w', sz, lc, wd)
    for s_ in (1,-1): box('wl', (.12,4.2,2.6), (s_*1.75,-.9,1.3), wd)
    plane('f', 5, 6, (0,-.8,0), tex_mat('Planks023B', 1.0, dark=.8)); plane('c', 5, 6, (0,-.8,2.6), wd, rot=(math.pi,0,0)); box('sill', (1.25,.26,.04), (0,Y-.12,Z0-.0), wh, bevel=.006)
    for sz, lc in (((.09,.04,1.2),(-W_-.04,Y-.07,1.51)),((.09,.04,1.2),(W_+.04,Y-.07,1.51)),((1.22,.04,.10),(0,Y-.07,Z1+.05))): box('nl', sz, lc, wh, bevel=.006)
    terrain('g', 90, 90, tex_mat('Grass004', .6, tint=(.95,1,.72), dark=.75), .3, .1, loc=(0,30,-.7), seed=3); r = random.Random(4)
    for i in range(15): birch(r.uniform(-9,9), r.uniform(6,18), r.uniform(8,12), .13, i, z=-.7)
    S_ = []; op = lambda f: 1.75*smooth((f-5.5)/6)*(1-math.exp(-max(0,f-5.5)/6.5))*(1-.10*math.exp(-max(0,f-7)/9)*math.sin(max(0,f-7)*.5))
    for s_ in (1,-1):
        e = empty('sash', (s_*W_,Y+.03,(Z0+Z1)/2)); H = Z1-Z0-.02; wd_ = W_-.01
        for sz, lc in (((wd_,.04,.055),(-s_*wd_/2,0,H/2-.03)),((wd_,.04,.055),(-s_*wd_/2,0,-H/2+.03)),((.055,.04,H),(-s_*.03,0,0)),((.055,.04,H),(-s_*(wd_-.03),0,0)),((wd_,.03,.03),(-s_*wd_/2,0,.18))): o = box('sf', sz, lc, wh, bevel=.004); o.parent = e
        o = box('gg', (wd_-.09,.005,H-.10), (-s_*wd_/2,0,0), gl); o.parent = e; o = cyl('hd', .008, .09, (-s_*(wd_-.03),-.045,-.12), bsdf_mat('brs', (.6,.42,.16), .3, 1), seg=12); o.parent = e; S_.append(e)
        for f in range(0, n+2): e.rotation_euler[2] = -s_*op(f); e.keyframe_insert('rotation_euler', frame=f)
    cl = cloth_mat()
    for s_ in (1,-1):   # занавески: сетка, ветер считается по кадрам
        o = plane('cur', .42, 1.15, (0,0,0), cl, sub=30); o.location = (s_*(W_+.02),Y-.13,1.52); o.rotation_euler = (math.pi/2,0,0); base = [v.co.copy() for v in o.data.vertices]; o.shape_key_add(name='b')
        for f in range(0, n+2, 2):
            k = o.shape_key_add(name=f'k{f}'); g = smooth((f-9)/9); t = f/FPS
            for i, p in enumerate(base):
                h = (.575-p.y)/1.15; fold = .022*math.sin(p.x*75+s_); w = g*(h**1.4)*(.34+.10*math.sin(t*7+p.x*6+s_)); k.data[i].co = V((p.x+s_*0+g*h*.05*math.sin(t*6+h*4), p.y+w*.22, p.z+fold*(1-.5*g*h)+w+.03*g*h*math.sin(h*9-t*13)))
            for q, v in ((f-2,0),(f,1),(f+2,0)): k.value = v; k.keyframe_insert('value', frame=q)
        for fc in fcurves(o.data.shape_keys):
            for k in fc.keyframe_points: k.interpolation = 'LINEAR'
        [setattr(p, 'use_smooth', True) for p in o.data.polygons]
    a = avatar('Male_Adult_05', (0,.55,0), math.pi); play(a, 'm_idle_neutral_01', 1, loop=True)
    def fn(p, f):
        g = smooth((f-5)/7)*(1-smooth((f-15)/10)); u = smooth((f-14)/9); p.shift((0,.13*g,-.02*g)); p.lean(9*g+2)
        for sd, m in (('L',-1),('R',1)):
            th = op(f if f < 7 else 7+3*(1-math.exp(-(f-7)/3))); hd = V((m*W_-m*(W_-.04)*math.cos(th), Y+.03+(W_-.04)*math.sin(th)-.05, 1.39)); w = hd+V((m*.035,-.115,-.02)); rs = p.pos('Pelvis')+V((m*.33,.10,-.02)); q = w.lerp(rs, u); p.hand2(sd, q, (V((-m*.15,1,.25)), V((m*.6,.1,-.8))), (V((0,.35,-1)), V((0,1,.35))), u, elbow=p.rootq.inverted()@V((m*.9,-.2,-.6))); p.curl(sd, 34-14*u, 20)
        p.look(V((0,4,1.5+.35*u)), .8)
    bake(a, 1, n, fn); dust(240, (0,.2,1.4), (.7,.8,.6), (.0006,.0018), frames=(1,n), drift=(0,.38,.02), swirl=.08, estr=1.6)
    L_ = light('AREA', (0,2.4,2.1), 60, (1,.90,.74), 1.4, target=(0,0,1.1)); ease(L_.data, 'energy', [(1,60),(8,60),(17,330)]); shaft(V((0,1.35,1.9)), V((-.15,-1.0,.2)), .30, .62, (1,.86,.62), .12); light('AREA', (-.9,-1.9,2.0), 46, (.80,.88,1), 1.0, target=(0,.5,1.2)); light('AREA', (1.4,-.6,1.6), 40, (1,.75,.5), .7, target=(0,.5,1.4))
    camera([(1,(-.86,-1.30,1.52),(.10,.9,1.44)),(n,(-.66,-.98,1.54),(.10,.9,1.48))], 24, 3.6, shake=.010, focus=(0,.6,1.5))
@shot(80.35, 81.45)
def s42b(n):
    """Уходит из дома на полчаса: окно и дверь нараспашку."""
    yard(14, 118, win_open=True, door=1.75, n_grass=3000); a = avatar('Male_Adult_05', (0,0,0), 0); walk(a, 'm_walk_neutral_01', 1, n, (1.42,-5.0,.02), 0, 1.05, t0=.3); bake(a, 1, n, lambda p, f: p.look(p.pos('Head')+V((-.25,-1,.05)), .6)); blink(a, [15])
    light('AREA', (3.4,-9,2.6), 60, (1,.88,.70), 1.5, target=(1.4,-5.6,1.2)); camera([(1,(.65,-8.75,1.25),(1.25,-4,1.50)),(n,(.70,-9.55,1.32),(1.36,-4,1.50))], 27, 5.6, shake=.02, focus=a['root'])
@shot(81.45, 83.15)
def s43(n):
    """Надевает маску, показывает перчатки."""
    dacha(1.1); sunbeam((.55,.05,1.3), src=(2.9,-.5,2.2), energy=420, r1=.30, strength=.10); a = avatar('Male_Adult_05', (.62,.30,.004), .12); gloves(a); play(a, 'm_idle_neutral_01', 1, loop=True); mk = fit_mask(mask(), a)
    def fn(p, f):
        g = smooth((f-1)/11); u = smooth((f-17)/9); t = f/FPS; p.lean(3-2*g); p.look(p.pos('Head')+V((.14,-1,-.12+.10*u)), .9); h = p.pos('Head'); F = headM(p, MASK); st = Matrix.Translation(h+V((.02,-.24,-.20)))@Matrix.Rotation(-.7,4,'X'); lq, qq, _ = st.decompose(); l2, q2, _ = F.decompose(); M_ = lq.lerp(l2, g).to_4d() if False else Matrix.Translation(lq.lerp(l2, g))@qq.slerp(q2, g).to_matrix().to_4x4(); keymat(mk, f, M_)
        for sd, m in (('L',1),('R',-1)):
            e = M_@V((m*.072,.0,.0)); w = e+V((m*.055,-.035,-.135)); fd = V((-m*.28,.18,1)); ac = V((m*.15,-.9,.2)); ch = h+V((m*.155,-.27,-.17+.012*math.sin(t*4+m))); w2 = w.lerp(ch, u); p.hand2(sd, w2, (fd, ac), (V((-m*.10,.10,1)), V((-m*.95,.25,0))), u, elbow=(m*.7,.1,-1)); fl = .5+.5*math.sin((f-24)*.62); p.curl(sd, lerp(22, 6+46*fl, u), lerp(18, 8+22*fl, u))
    bake(a, 1, n, fn); blink(a, [13,34]); light('AREA', (.1,-1.3,1.8), 11, (.85,.92,1), .7, target=(.62,.2,1.5)); light('AREA', (1.5,-.7,1.6), 8, (1,.8,.55), .5, target=(.62,.2,1.5)); dust(90, (.6,-.1,1.45), (.4,.4,.3), (.0004,.0011), frames=(1,n), estr=.8)
    camera([(1,(.70,-.80,1.52),(.63,.1,1.46)),(n,(.64,-.90,1.50),(.62,.1,1.44))], 33, 3.6, shake=.004, focus=(.63,.08,1.52))
@shot(83.15, 84.40)
def s44(n):
    """Раствор хлорки: три залпа из распылителя, капли накрывают следы."""
    dacha(1.0); sunbeam((.60,-.70,0), energy=800, r1=.40, strength=.12); droppings(22, (.60,-.80,0), (.10,.06), seed=6, size=.0052); a = avatar('Male_Adult_05', (.70,-.02,.004), .12); gloves(a); play(a, 'm_crouch_idle', 1, 1); mk = fit_mask(mask(), a); b = prop('1611833f', height=.26, loc=(0,0,0)); R = b['root']; hits = (6,15,24)
    lb = box('lb', (.074,.074,.07), (0,0,.085), bsdf_mat('lbl', (.05,.30,.62), .5), bevel=.004); lb.parent = R; cr = [f for f in hits]
    def fn(p, f):
        kick = max(0, *[math.exp(-(f-h)/2.2) if f >= h else 0 for h in cr]); p.shift((-.03,-.05,-.05)); p.lean(27, -14); tc = V((.62,-.80,.0)); N0 = V((.315,-.700,.335))+V((-.008,0,.003))*kick; nz = (tc-N0).normalized(); ax = V((0,0,1)); ax = (ax-nz*ax.dot(nz)).normalized(); Y_ = ax.cross(-nz); M_ = Matrix((-nz, Y_, ax)).transposed().to_4x4(); M_ = Matrix.Translation(N0)@M_@Matrix.Rotation(.07*kick, 4, 'Y')@Matrix.Translation(V((.052,0,-.250))); keymat(R, f, M_)
        p.grip('R', M_@V((.004,0,.172)), -ax, nz+Y_*.20, elbow=(-1,.35,-.15), curl=48+10*kick, thumb=45, off=.030, reach=.075); p.hand('L', V((.95,-.36,.34)), V((-.1,-1,-.3)), V((.9,-.2,.1)), elbow=(1,.2,-.3)); p.curl('L', 25, 15); p.look(tc, .95)
        keymat(mk, f, headM(p, MASK)); fn.noz = N0
    bake(a, 1, n, fn); [spray(fn.noz, (.62,-.80,.006), h, 210, i) for i, h in enumerate(hits)]; [dustcloud((.44,-.74,.22), h, .02, .13, 13, 16, seed=i, drift=(.55,-.2,-.50), color=(.9,.96,1)) for i, h in enumerate(hits)]; r = random.Random(3); puddle((.63,-.80), [(.63+r.gauss(0,.065), -.80+r.gauss(0,.034), r.uniform(.016,.040)) for _ in range(26)], [(hits[0]+3,3.2),(hits[0]+8,1.7),(hits[1]+3,1.6),(hits[1]+8,1.0),(hits[2]+3,.95),(hits[2]+9,.50)], seed=2); light('AREA', (.2,-1.2,.7), 5, (.9,.95,1), .4, target=(.62,-.6,.2)); light('AREA', (1.3,-.8,1.0), 7, (1,.85,.65), .5, target=(.65,-.4,.4))
    camera([(1,(.55,-1.52,.200),(.49,-.52,.250)),(n,(.54,-1.44,.175),(.49,-.52,.235))], 24, 5.0, shake=.004, focus=(.56,-.72,.12))
@shot(84.40, 85.75)
def s44b(n):
    """Пять минут ожидания: раствор пенится, солнце ползёт по полу."""
    dacha(.8); src = [(2.0,.4,1.0),(1.4,-.2,1.9),(1.4,-1.5,1.4)]; l = light('SPOT', src[0], 420, (1,.80,.52), .03, target=(.6,-.8,0), spot=34, blend=.4)
    for f in range(0, n+2):
        t = f/n; p = V(src[0]).lerp(V(src[1]), smooth(t*2)) if t < .5 else V(src[1]).lerp(V(src[2]), smooth(t*2-1)); l.location = p; l.rotation_euler = (V((.6,-.82,0))-p).to_track_quat('-Z','Y').to_euler(); l.keyframe_insert('location', frame=f); l.keyframe_insert('rotation_euler', frame=f)
    droppings(13, (.60,-.82,0), (.050,.030), seed=7, size=.0056); r = random.Random(3); puddle((.60,-.82), [(.60+r.gauss(0,.045), -.82+r.gauss(0,.024), r.uniform(.012,.030)) for _ in range(26)], [(1,.62),(n,.46)], (.34,.20), seed=4); wm = bsdf_mat('foam', (.92,.96,1), .05, alpha=.16, coat=1)
    for i in range(170):
        x, y = .60+r.gauss(0,.026), -.82+r.gauss(0,.017); s = r.uniform(.0005,.0019); o = sphere('bub', 1, (x,y,.0055+s*.3), wm, 12); f0 = r.uniform(-20,n); T = r.uniform(9,26)
        for f, k in ((f0,0),(f0+T*.35,.8),(f0+T,1.15),(f0+T+1,0)): o.scale = (s*k,)*3; o.keyframe_insert('scale', frame=f)
    light('AREA', (.35,-1.05,.25), .8, (.8,.9,1), .15, target=(.6,-.82,0)); dust(70, (.60,-.8,.05), (.08,.08,.04), (.0002,.0006), frames=(1,n), estr=.8); camera([(1,(.640,-.995,.060),(.600,-.815,.004)),(n,(.612,-.960,.048),(.600,-.815,.004))], 36, 5.6, focus=(.600,-.825,.006))
@shot(85.75, 87.80)
def s45(n):
    """И только потом тряпка: ведёт рукой, за ней остаётся чистый блестящий пол."""
    dacha(1.1); sunbeam((.60,-.70,0), energy=900, r1=.45, strength=.05); ds = droppings(24, (.62,-.80,0), (.20,.06), seed=6, size=.0052); W = []; a = avatar('Male_Adult_05', (.62,.0,-.26), .02); gloves(a); only(a, ('R UpperArm','R Forearm','R ForeTwist','R Hand','R Finger')); play(a, 'm_crouch_idle', 1, 1); rg = rag((.95,.62,.12)); px = {}
    def pos(f): t = (f-1)/FPS; s_ = math.sin(t*2*math.pi/1.55-.9); return V((.62+.125*s_, -.79-.018*math.cos(t*2*math.pi/1.55*2-.9), .006)), math.cos(t*2*math.pi/1.55-.9)
    def fn(p, f):
        c, v = pos(f); px[f] = c; p.shift((.02*v,-.03,-.06), feet=False); p.lean(50, -7*(c.x-.62)/.2, 3*v); p.reach('R', c+V((.012,.088,.058)), .49); keymat(rg, f, Matrix.Translation(c)@Matrix.Rotation(.10-.30*(c.x-.62)/.2, 4, 'Z')@Matrix.Rotation(-.06*v, 4, 'Y')@Matrix.Diagonal((1-.12*abs(v),1,1+.35*abs(v),1)))
        p.hand('R', c+V((.012,.088,.058)), V((.05,-1,-.36)), V((.97,.05,.10)), elbow=(-1,.35,-.05)); p.curl('R', 7, 6); p.look(c+V((0,-.05,0)), .95)
    bake(a, 1, n, fn)
    for o in ds+W:   # исчезают ровно в тот момент, когда их накрыла тряпка
        k = o.scale.copy(); hit = next((f for f in range(1, n+2) if abs(px[f].x-o.location.x) < .055), None)
        if hit: o.keyframe_insert('scale', frame=max(0,hit-1)); o.scale = k*.001; o.keyframe_insert('scale', frame=hit)
    r = random.Random(4); xe = []; m_ = 0
    for f in range(0, n+3): m_ = max(m_, px.get(f, px[1]).x+.055); xe.append((f, m_))
    puddle((.64,-.80), [(.66+r.uniform(-.17,.17), -.80+r.gauss(0,.034), r.uniform(.018,.040)) for _ in range(34)], [(1,.5)], (.60,.28), wipe=xe, seed=6)
    light('AREA', (.1,-1.3,.8), 6, (.85,.93,1), .5, target=(.62,-.6,.2)); light('AREA', (1.5,-.9,1.1), 9, (1,.86,.66), .5, target=(.65,-.4,.4)); dust(60, (.6,-.7,.3), (.4,.3,.2), (.0003,.0009), frames=(1,n), estr=.7)
    camera([(1,(.56,-1.32,.58),(.63,-.765,.02)),(n,(.61,-1.24,.52),(.63,-.765,.02))], 44, 6.3, shake=.004, focus=(.62,-.78,.03))
# ============================================================ ФИНАЛ
def carry(p, br, sgn=-1, face=0, tilt=.16):
    """Несёт метлу в руке у бедра, прутьями вниз."""
    fw = p.side((0,-1,0)); P_ = p.pos('Pelvis')+p.side((-.30,-.17,.12)); ax = (V((0,0,1))-fw*tilt+p.side((-.10,0,0))).normalized(); L = br['len']; tip = P_-ax*(L*.62); tip.z = max(tip.z, .06); broom_pose(br, p.f, tip, (P_-tip).normalized(), 0); ax = (P_-tip).normalized(); p.grip('R', P_, -ax, fw+p.side((.5,0,0)), elbow=(-.8,.7,-.6))
@shot(87.80, 90.05)
def s46(n):
    """Хозяин с метлой идёт к закрытой даче — мы за его спиной."""
    yard(6, 118, n_grass=3400); a = avatar('Male_Adult_05', (0,0,0), math.pi); br = broom(1.38); walk(a, 'm_walk_neutral_01', 1, n, (1.62,-8.6,.02), math.pi, 1.0, t0=.2); bake(a, 1, n, lambda p, f: (carry(p, br), p.look(V((1.5,-2.4,1.7)), .5)))
    light('AREA', (3.6,-9,2.4), 40, (1,.85,.62), 1.5, target=(1.5,-7,1.2)); camera([(1,(2.55,-11.9,.95),(1.1,-3,1.55)),(n,(2.25,-9.3,1.25),(1.2,-2,1.62))], 24, 6, shake=.02, focus=a['root'])
@shot(90.05, 92.66)
def s47(n):
    """Из темноты дома: дверь распахивается, на пороге он с метлой — а на полу мышь и следы. Кадр смыкается с первым."""
    sky(9, 192, .20, 1.0, 1.8); h = log_house((0,0,0)); dh = bpy.data.objects[h['door']]; terrain('g', 90, 90, tex_mat('Grass004', .6, tint=(.95,1,.72), dark=.7), .3, .1, flat=lambda x, y: smooth((abs(y)-7)/5), seed=3); r = random.Random(4); grass(1500, (-3,6,-13,-4.3), lambda x, y: abs(x-1.55) < .5, .22)
    for i in range(12): birch(r.uniform(-5,8), r.uniform(-20,-11), r.uniform(8,12), .13, i)
    zf_ = .3965; plane('fl', 5.4, 4.4, (0,0,zf_-.001), tex_mat('Planks023B', 1.0, dark=.8, bump=1.2)); plane('ceil', 6, 5, (0,0,2.95), tex_mat('Planks013', .9, dark=.5), rot=(math.pi,0,0))
    for o in h.children:
        if o.name.split('.')[0] == 'g': o.hide_render = True
    o0 = 6
    for f in range(0, n+2): u = max(0, f-o0)/FPS; dh.rotation_euler[2] = 1.72*smooth(u/.30)*(1-math.exp(-u*3.4))*(1+.05*math.sin(u*9)*math.exp(-u*3)); dh.keyframe_insert('rotation_euler', frame=f)
    a = avatar('Male_Adult_05', (1.55,-3.02,.38), math.pi); br = broom(1.38); play(a, 'm_idle_neutral_01', 1, loop=True)
    def fn(p, f):
        fw = p.side((0,-1,0)); P_ = V((1.24,-2.80,1.20)); tip = V((1.16,-2.72,.44)); ax = (P_-tip).normalized(); broom_pose(br, f, tip, ax, 0); k = smooth((f-22)/12); p.lean(3+7*k); p.grip('L', P_, -ax, fw+p.side((-.5,0,0)), elbow=(.8,.6,-.6)); g = smooth((f-o0)/9)*(1-smooth((f-o0-12)/12)); hd = V((1.86,-2.76,1.36)).lerp(V((1.82,-2.68,1.36)), g); p.hand('R', p.pos('R Hand').lerp(hd, g), fw+V((0,0,.1)), V((0,0,-1)), elbow=(-.9,.2,-.6), w=1); p.look(V((1.40,-.5,.42)).lerp(V((1.5,2,1.3)), 1-k), .85)
    bake(a, 1, n, fn); m = mouse((1.655,-.50,zf_), -.30, 1.15); mouse_sniff(m, 1, n+2, look=[(1,0),(8,26),(22,30),(34,-10),(44,-34),(n,-30)], up=.15, rate=1.2); droppings(34, (1.50,-.55,0), (.32,.16), seed=11, z=zf_+.001, size=.0052); droppings(8, (1.45,-.36,0), (.10,.03), seed=14, z=zf_+.001, size=.0055)
    s1 = shaft(V((1.55,-2.2,1.75)), V((1.45,.1,.42)), .42, .55, (1,.84,.56), 0); mt = s1.data.materials[0] if getattr(s1,'data',None) else None
    if mt:
        for nd in mt.node_tree.nodes:
            for q in nd.inputs:
                if q.name == 'Strength' and not q.links: [(setattr(q,'default_value',v), q.keyframe_insert('default_value', frame=f)) for f, v in ((o0,0),(o0+4,.10),(o0+20,.26))]
    dust(300, (1.5,-1.0,.9), (.6,.9,.5), (.0005,.0017), frames=(1,n), drift=(0,.10,.03), swirl=.15, estr=1.5, floor=False); K = light('AREA', (1.55,-2.55,1.5), 0, (1,.86,.62), 1.0, target=(1.45,0,.4)); ease(K.data, 'energy', [(o0,0),(o0+16,34)]); light('AREA', (.6,.4,1.2), 1.6, (.5,.65,1), .6, target=(1.4,-.6,.42))
    camera([(1,(1.62,.10,.480),(1.50,-1.6,.74)),(n,(1.56,-.10,.455),(1.50,-1.6,.70))], 23, 5.6, shake=.004, focus=(1.66,-.50,.42))
if __name__ == '__main__':
    name = sys.argv[1]; mode = sys.argv[2] if len(sys.argv) > 2 else 'prev'; s = SH[name]; n = s['n']; import time; t = time.time()
    if mode == 'prev': reset(360, 640, 5)
    else: reset(720, 1280, int(os.environ.get('SPP', 8)), mb=True)
    s['fn'](n); print(name, 'кадров', n, 'сборка %.0f с' % (time.time()-t), flush=True); t = time.time()
    if mode == 'prev':
        k = int(sys.argv[3]) if len(sys.argv) > 3 else 5; fr = sorted({1+round(i*(n-1)/(k-1)) for i in range(k)}); os.system(f'rm -rf {D}fr/p_{name}'); render('p_'+name, 1, n, frames=fr)
    else: a, b = (int(sys.argv[3]), int(sys.argv[4])) if len(sys.argv) > 4 else (1, n); st = int(sys.argv[5]) if len(sys.argv) > 5 else 1; render(name, a, min(b, n), st)
    print(name, 'рендер %.1f с' % (time.time()-t), flush=True)
