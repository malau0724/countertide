# 自製建模工具：純 Python 產生帶倒角、磨邊與自訂法線的零件
# UVMap＝細節貼圖座標、Data＝(金屬度, 1-粗糙度)；金屬度 2 代表發光
import bpy, math, random, os
import numpy as np
from mathutils import Matrix, Vector, Euler
PI = math.pi; H = PI / 2
# 名稱: (顏色線性, 金屬度, 粗糙度, 磨邊)
M = dict(
    bone=((.58, .55, .47), .1, .48, 1), gray=((.26, .29, .29), .15, .5, 1), teal=((.022, .125, .135), .15, .45, 1), verm=((.52, .070, .026), .1, .45, 1), ochre=((.62, .29, .035), .1, .5, 1),
    steel=((.36, .37, .38), 1, .34, 0), gun=((.070, .076, .082), .85, .38, 1), black=((.020, .022, .024), .2, .55, 1), brass=((.62, .40, .16), 1, .30, 0), rust=((.20, .085, .04), .3, .85, 0), rubber=((.016, .016, .017), 0, .88, 0),
    glove=((.040, .045, .045), 0, .82, 0), pad=((.095, .10, .098), 0, .7, 0), sleeve=((.030, .105, .112), 0, .92, 0), white=((.74, .73, .69), 0, .5, 1), conc=((.30, .29, .27), 0, .85, 0), glass=((.012, .03, .032), .6, .06, 0),
    g_coral=((1, .20, .06), 2, 1, 0), g_mint=((.12, 1, .66), 2, 1, 0), g_warm=((1, .66, .34), 2, 1, 0), g_white=((1, .93, .82), 2, 1, 0))
def T(loc=(0, 0, 0), rot=(0, 0, 0), s=1): return Matrix.Translation(loc) @ Euler(rot).to_matrix().to_4x4() @ (Matrix.Scale(s, 4) if not hasattr(s, '__len__') else Matrix.Diagonal((*s, 1)))

class Kit:
    def __init__(k, uvs=1.0, seed=1): k.n = {}; k.uvs = uvs; k.pre = Matrix(); k.wear = True; random.seed(seed)
    def add(k, node, V, N, F, mat, X=Matrix(), W=()):
        """W：屬於磨邊的面索引集合"""
        c, me, ro, wr = M[mat]; X = k.pre @ X; R = X.to_3x3(); flip = R.determinant() < 0; R = R.inverted().transposed(); q = random.uniform(.93, 1.05) if me < 2 else 1
        o = k.n.setdefault(node, dict(v=[], n=[], f=[], c=[], d=[])); base = len(o['v']); W = set(W) if (wr and k.wear) else ()
        wc = tuple(min(1, x * .35 + .30) for x in c) if mat not in ('gun', 'black') else (.30, .31, .32)
        o['v'] += [X @ Vector(p) for p in V]; o['n'] += [(R @ Vector(n)).normalized() for n in N]; o['c'] += [tuple(x * q for x in c)] * len(V); o['d'] += [(me, ro)] * len(V)
        for i, f in enumerate(F):
            f = f[::-1] if flip else f
            if i in W:
                b = len(o['v']); o['v'] += [o['v'][base + j] for j in f]; o['n'] += [o['n'][base + j] for j in f]; o['c'] += [wc] * len(f); o['d'] += [(.75, .36)] * len(f); o['f'].append(tuple(range(b, b + len(f))))
            else: o['f'].append(tuple(base + j for j in f))
    def prism(k, node, poly, depth, mat, X=Matrix(), b=.01):
        """多邊形（XY 平面、逆時針）沿 Z 擠出，所有稜線倒角"""
        P = [Vector(p) for p in poly]; n = len(P)
        if sum(P[i].x * P[(i+1) % n].y - P[(i+1) % n].x * P[i].y for i in range(n)) < 0: P.reverse()
        b = min(b, depth * .45, min((P[(i+1) % n] - P[i]).length for i in range(n)) * .42)
        D = [(P[(i+1) % n] - P[i]).normalized() for i in range(n)]; E = [Vector((d.y, -d.x)) for d in D]; h = depth / 2; V, N, F, W = [], [], [], []
        def v(p, z, nn): V.append((p.x, p.y, z)); N.append(nn); return len(V) - 1
        C = []
        for i in range(n):
            a, c = E[i-1], E[i]; t = a + c; l = max(.3, 1 + a.dot(c)); C.append(P[i] - t * (b / l))
        top = [v(p, h, (0, 0, 1)) for p in C]; bot = [v(p, -h, (0, 0, -1)) for p in C]; F += [tuple(top), tuple(bot[::-1])]
        S = []
        for i in range(n):
            nn = (*E[i], 0); p, q = P[i] + D[i] * b, P[(i+1) % n] - D[i] * b; s = [v(p, -h + b, nn), v(q, -h + b, nn), v(q, h - b, nn), v(p, h - b, nn)]; S.append(s); F.append(tuple(s))
        for i in range(n):
            j = (i+1) % n; s, u = S[i], S[j]
            for f in ((s[3], s[2], top[j], top[i]), (s[1], s[0], bot[i], bot[j]), (s[1], u[0], u[3], s[2]), (s[2], u[3], top[j]), (u[0], s[1], bot[j])): W.append(len(F)); F.append(f)
        k.add(node, V, N, F, mat, X, W)
    def box(k, node, loc, size, mat, rot=(0, 0, 0), b=None, taper=None):
        x, y, z = size[0] / 2, size[1] / 2, size[2]; b = min(size) * .12 if b is None else b
        if taper: # 上窄下寬：以側視輪廓擠出
            t = taper; k.prism(node, [(-y, -z/2), (y, -z/2), (y * t, z/2), (-y * t, z/2)], size[0], mat, T(loc, rot) @ Matrix(((0, 0, 1, 0), (1, 0, 0, 0), (0, 1, 0, 0), (0, 0, 0, 1))), b); return
        k.prism(node, [(-x, -y), (x, -y), (x, y), (-x, y)], z, mat, T(loc, rot), b)
    def side(k, node, pts, width, mat, x=0, b=.006):
        """側視輪廓 (y, z)，沿 X 擠出：槍身、機殼用"""
        k.prism(node, pts, width, mat, Matrix.Translation((x, 0, 0)) @ Matrix(((0, 0, 1, 0), (1, 0, 0, 0), (0, 1, 0, 0), (0, 0, 0, 1))), b)
    def lathe(k, node, prof, mat, X=Matrix(), n=20, W=(), smooth=False):
        """prof: [(r, z)...] 由下往上；W 為倒角段"""
        S = [(Vector(prof[i]), Vector(prof[i+1])) for i in range(len(prof) - 1)]; nr = [Vector(((b - a).y, -(b - a).x)).normalized() if (b - a).length > 1e-9 else Vector((1, 0)) for a, b in S]; V, N, F, WF = [], [], [], []
        for i, (a, b) in enumerate(S):
            na = nb = nr[i]
            if smooth: na = (nr[i] + nr[i-1]).normalized() if i else nr[i]; nb = (nr[i] + nr[i+1]).normalized() if i < len(S) - 1 else nr[i]
            elif i in W: na = nr[i-1] if i else nr[i]; nb = nr[i+1] if i < len(S) - 1 else nr[i]
            o = len(V)
            for p, m in ((a, na), (b, nb)):
                for j in range(n): t = 2 * PI * j / n; c, s = math.cos(t), math.sin(t); V.append((p.x * c, p.x * s, p.y)); N.append((m.x * c, m.x * s, m.y))
            for j in range(n):
                q = (j+1) % n; f = (o+j, o+q, o+n+q, o+n+j)
                if a.x < 1e-6: f = (o+j, o+n+q, o+n+j)
                elif b.x < 1e-6: f = (o+j, o+q, o+n+j)
                if i in W: WF.append(len(F))
                F.append(f)
        k.add(node, V, N, F, mat, X, WF)
    def cyl(k, node, loc, r, h, mat, rot=(0, 0, 0), r2=None, n=20, b=None, X=None):
        r2 = r if r2 is None else r2; b = min(r, r2, h) * .14 if b is None else b; z = h / 2
        k.lathe(node, [(0, -z), (r - b, -z), (r, -z + b), (r2, z - b), (r2 - b, z), (0, z)], mat, X or T(loc, rot), n, (1, 3))
    def rod(k, node, a, b, r, mat, r2=None, n=12):
        a, b = Vector(a), Vector(b); d = b - a; k.cyl(node, (0, 0, 0), r, d.length, mat, r2=r2, n=n, X=Matrix.Translation((a + b) / 2) @ d.to_track_quat('Z', 'Y').to_matrix().to_4x4())
    def ball(k, node, loc, r, mat, s=(1, 1, 1), n=20, rot=(0, 0, 0), lo=-1, hi=1):
        m = max(5, n // 2); k.lathe(node, [(max(0, math.cos(a)) * r if abs(abs(a) - H) > 1e-6 else 0, math.sin(a) * r) for a in np.linspace(lo * H, hi * H, m + 1)], mat, T(loc, rot, s), n, smooth=True)
    def tube(k, node, pts, r, mat, n=10, close=False, bend=0, seg=4):
        P = [Vector(p) for p in pts]
        if bend: # 轉角圓滑
            Q = [P[0]]
            for i in range(1, len(P) - 1):
                a, b, c = P[i-1], P[i], P[i+1]; e = min(bend, (a-b).length * .48, (c-b).length * .48); s, t = b + (a-b).normalized() * e, b + (c-b).normalized() * e
                for u in np.linspace(0, 1, seg + 1): Q.append(s * (1-u)**2 + b * 2*u*(1-u) + t * u*u)
            P = Q + [P[-1]]
        L = len(P); V, N, F = [], [], []; up = None
        for i, p in enumerate(P):
            d = (P[(i+1) % L] - P[i-1]) if close or 0 < i < L-1 else (P[1] - P[0] if i == 0 else P[-1] - P[-2]); d.normalize()
            if up is None: up = d.orthogonal().normalized()
            up = (up - d * up.dot(d)).normalized(); w = d.cross(up)
            for j in range(n): t = 2*PI*j/n; m = up * math.cos(t) + w * math.sin(t); V.append(p + m * r); N.append(m)
        for i in range(L if close else L - 1):
            a, b = i * n, ((i+1) % L) * n
            for j in range(n): q = (j+1) % n; F.append((a+j, a+q, b+q, b+j))
        if not close:
            for e, s in ((0, -1), (L-1, 1)): o = len(V); d = (P[1]-P[0]) if e == 0 else (P[-1]-P[-2]); V += [V[e*n+j] for j in range(n)]; N += [d.normalized() * s] * n; F.append(tuple(range(o, o+n))[::s])
        k.add(node, V, N, F, mat)
    def torus(k, node, loc, R, r, mat, rot=(0, 0, 0), n=28, m=10):
        p = k.pre; k.pre = p @ T(loc, rot); k.tube(node, [(math.cos(2*PI*i/n) * R, math.sin(2*PI*i/n) * R, 0) for i in range(n)], r, mat, m, True); k.pre = p
    def bolts(k, node, pts, r, mat='steel', rot=(0, 0, 0), h=None):
        for p in pts: k.cyl(node, p, r, h or r, mat, rot, n=6, b=r * .2)
    def ring_bolts(k, node, loc, R, c, r, rot=(0, 0, 0), mat='steel'):
        X = T(loc, rot)
        for i in range(c): a = 2*PI*i/c; k.cyl(node, (0, 0, 0), r, r, mat, n=6, X=X @ T((math.cos(a) * R, math.sin(a) * R, 0)))
    def mesh(k, node, me, mat, X=Matrix()): # 併入現成網格（手套、文字）
        me.calc_loop_triangles(); k.add(node, [v.co for v in me.vertices], [v.normal for v in me.vertices], [tuple(p.vertices) for p in me.polygons], mat, X)
    def text(k, node, s, size, mat, X, ex=.0):
        cu = bpy.data.curves.new('t', 'FONT'); cu.body = s; cu.size = size; cu.align_x = 'CENTER'; cu.align_y = 'CENTER'; cu.resolution_u = 3; o = bpy.data.objects.new('t', cu); bpy.context.collection.objects.link(o)
        me = bpy.data.meshes.new_from_object(o.evaluated_get(bpy.context.evaluated_depsgraph_get())); k.add(node, [v.co for v in me.vertices], [(0, 0, 1)] * len(me.vertices), [tuple(p.vertices) for p in me.polygons], mat, X); bpy.data.objects.remove(o)

    def build(k, pivots=None, parents=None):
        pivots, parents, objs = pivots or {}, parents or {}, {}
        mt = bpy.data.materials.get('Kit') or bpy.data.materials.new('Kit')
        for name, o in k.n.items():
            p = Vector(pivots.get(name, (0, 0, 0))); me = bpy.data.meshes.new(name); me.from_pydata([v - p for v in o['v']], [], o['f']); me.validate(); me.update()
            assert len(me.vertices) == len(o['v']); li = np.empty(len(me.loops), dtype=np.int32); me.loops.foreach_get('vertex_index', li)
            v = np.array([tuple(x) for x in o['v']]); n = np.array([tuple(x) for x in o['n']]); ax = np.abs(n).argmax(1)
            uv = np.where((ax == 0)[:, None], v[:, [1, 2]], np.where((ax == 1)[:, None], v[:, [0, 2]], v[:, [0, 1]])) / k.uvs
            d = np.array(o['d']); d[:, 1] = 1 - d[:, 1]
            for nm, a in (('UVMap', uv), ('Data', d)): me.uv_layers.new(name=nm).data.foreach_set('uv', a[li].astype(np.float32).ravel())
            c = np.ones((len(li), 4), np.float32); c[:, :3] = np.array(o['c'])[li]; ca = me.color_attributes.new('Col', 'FLOAT_COLOR', 'CORNER'); ca.data.foreach_set('color', c.ravel()); me.color_attributes.active_color = ca
            me.normals_split_custom_set_from_vertices(n.astype(np.float32)); me.materials.append(mt); ob = bpy.data.objects.new(name, me); bpy.context.collection.objects.link(ob); ob.location = p; objs[name] = ob
        bpy.context.view_layer.update()
        for ch, pa in parents.items(): objs[ch].parent = objs[pa]; objs[ch].matrix_parent_inverse = objs[pa].matrix_world.inverted()
        return objs

def cycles(samples=48, dist=1.0):
    s = bpy.context.scene; s.render.engine = 'CYCLES'; s.cycles.samples = samples; s.cycles.use_denoising = False
    p = bpy.context.preferences.addons['cycles'].preferences
    try: p.compute_device_type = 'CUDA'; p.get_devices(); [setattr(d, 'use', True) for d in p.devices]; s.cycles.device = 'GPU'
    except Exception as e: print('CPU', e)
    if not s.world: s.world = bpy.data.worlds.new('w')
    s.world.light_settings.distance = dist
def ao_vertex(objs, floor=False, dist=1.0, power=1.0, samples=48):
    """把環境遮蔽烘進頂點色"""
    cycles(samples, dist); fl = None
    if floor: bpy.ops.mesh.primitive_plane_add(size=60); fl = bpy.context.object
    for o in objs:
        me = o.data; b = me.color_attributes.new('AO', 'FLOAT_COLOR', 'CORNER'); me.color_attributes.active_color = b
        for s in bpy.context.selected_objects: s.select_set(False)
        o.select_set(True); bpy.context.view_layer.objects.active = o; bpy.ops.object.bake(type='AO', target='VERTEX_COLORS')
        n = len(me.loops); a = np.empty(n * 4, np.float32); me.color_attributes['AO'].data.foreach_get('color', a); c = np.empty(n * 4, np.float32); me.color_attributes['Col'].data.foreach_get('color', c)
        u = np.empty(n * 2, np.float32); me.uv_layers['Data'].data.foreach_get('uv', u); g = (u[::2] > 1.5)[:, None]; c = c.reshape(-1, 4); k = np.clip(a.reshape(-1, 4)[:, :1], .06, 1) ** power; c[:, :3] *= np.where(g, 1, k)
        me.color_attributes['Col'].data.foreach_set('color', c.ravel()); me.color_attributes.remove(me.color_attributes['AO']); me.color_attributes.active_color = me.color_attributes['Col']
    if fl: bpy.data.objects.remove(fl)
def export(path, objs=None):
    if objs is not None:
        for o in bpy.data.objects: o.select_set(o in objs)
    bpy.ops.export_scene.gltf(filepath=path, export_format='GLB', use_selection=objs is not None, export_vertex_color='ACTIVE', export_all_vertex_colors=False, export_animations=False, export_texcoords=True, export_normals=True, export_yup=True)
    print('GLB', os.path.basename(path), round(os.path.getsize(path) / 1024), 'KB tris', sum(len(p.vertices) - 2 for o in (objs or bpy.data.objects) if o.type == 'MESH' for p in o.data.polygons))
def fresh(): bpy.ops.wm.read_factory_settings(use_empty=True)
