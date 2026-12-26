# 場景：讀取 js/layout.js，建出海上平台、渦輪塔、起重機、遠景，並把環境遮蔽烘成光照貼圖
import sys, os, json; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from kit import *
OUT, TEX, WHAT = sys.argv[sys.argv.index('--') + 1:][:3]
L = json.loads(open(os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'countertide', 'js', 'layout.js'), encoding='utf8').read().split('export default', 1)[1].strip().rstrip(';'))
g = lambda x, z, y=0: Vector((x, -z, y)) # 遊戲座標 -> Blender
def octa(cx, cz, r, c): return [(cx-r+c, cz-r), (cx+r-c, cz-r), (cx+r, cz-r+c), (cx+r, cz+r-c), (cx+r-c, cz+r), (cx-r+c, cz+r), (cx-r, cz+r-c), (cx-r, cz-r+c)]
def quad(k, node, pts, n, mat='white'): k.add(node, pts, [n] * len(pts), [tuple(range(len(pts)))], mat)

def level():
    k = Kit(1.0, 21); k.wear = False; det = Kit(1.6, 22)
    for i in range(8): # 甲板分版
        for j in range(8): k.box('floor', (-28 + i*8, -28 + j*8, -.30), (7.965, 7.965, .60), 'white', b=.022)
    k.box('wall', (0, 0, -1.0), (63.6, 63.6, .85), 'white', b=.05); d = det.box
    def frame(p, q): # 沿牆座標系：x 沿牆、y 向外、z 向上
        a, b = g(*p), g(*q); u = (b - a).normalized(); o = Vector((u.y, -u.x, 0)); return Matrix(((u.x, o.x, 0, a.x), (u.y, o.y, 0, a.y), (0, 0, 1, 0), (0, 0, 0, 1))), (b - a).length
    ramps = L['ramp']
    def covered(X, x, h): # 這段牆是否貼著坡道
        p = X @ Vector((x, .25, 0)); return any(r[0]-.12 < p.x < r[2]+.12 and r[1]-.12 < -p.y < r[3]+.12 for r in ramps)
    def plinth(P, h, kind, seed):
        P = P if sum(P[i][0]*P[(i+1) % len(P)][1] - P[(i+1) % len(P)][0]*P[i][1] for i in range(len(P))) < 0 else P[::-1] # Blender 內逆時針
        k.add('top' if kind != 'core' else 'floor', [g(x, z, h) for x, z in P], [(0, 0, 1)] * len(P), [tuple(range(len(P)))], 'white')
        for i in range(len(P)):
            p, q = P[i], P[(i+1) % len(P)]; X, W = frame(p, q); X = X if (X @ Vector((0, 1, 0)) - X @ Vector((0, 0, 0))).dot(g(sum(a[0] for a in P)/len(P), sum(a[1] for a in P)/len(P)) - g(*p)) < 0 else X @ Matrix.Diagonal((1, -1, 1, 1))
            node = 'corr' if kind == 'hall' else 'wall'; o = X.to_3x3() @ Vector((0, 1, 0)); a, b = g(*p), g(*q); m = (b - a)
            quad(k, node, [a, b, b + Vector((0, 0, h)), a + Vector((0, 0, h))] if m.cross(Vector((0, 0, 1))).dot(o) > 0 else [b, a, a + Vector((0, 0, h)), b + Vector((0, 0, h))], o); det.pre = X; n = max(1, round(W / 2.0)); s = W / n
            for j in range(n + 1):
                x = j * s
                if covered(X, x, h): continue
                d('det', (x, .045, h/2 - .05), (.13, .15, h - .10), 'teal' if kind == 'hall' else 'gray', b=.02); d('det', (x, .07, .10), (.26, .20, .20), 'gun', b=.03); det.bolts('det', [(x + e, .172, .10) for e in (-.08, .08)], .018, rot=(H, 0, 0))
            segs = [(j * s, (j+1) * s) for j in range(n)]
            for j, (x0, x1) in enumerate(segs):
                c = (x0 + x1) / 2; w = x1 - x0
                d('det', (c, .03, h - .11), (w + .02, .22, .20), 'bone' if kind != 'hall' else 'gray', b=.03); d('det', (c, .135, h - .11), (w, .02, .06), 'ochre', b=.004)
                if covered(X, c, h): continue
                t = (j * 7 + i * 5 + seed) % 6
                d('det', (c, .012, 1.12), (w - .16, .012, .05), 'white', b=.002)
                if t in (0, 3) and w > 1.4: # 工業燈
                    d('det', (c, .09, h - .52), (.46, .14, .10), 'gun', b=.02); d('det', (c, .10, h - .578), (.38, .09, .02), 'g_warm', b=.004)
                if t == 1 and w > 1.5: # 百葉
                    d('det', (c, .02, h*.52), (1.10, .06, .72), 'gun', b=.015); [d('det', (c, .055, h*.52 - .27 + e*.09), (.96, .05, .055), 'gray', (.55, 0, 0), .006) for e in range(7)]
                if t == 4 and w > 1.5: # 檢修門
                    d('det', (c, .02, 1.04), (1.08, .07, 2.02), 'gun', b=.015); d('det', (c, .05, 1.02), (.92, .05, 1.88), 'verm' if seed % 2 else 'teal', b=.02); det.torus('det', (c + .28, .10, 1.05), .085, .014, 'steel', (H, 0, 0), 18, 8); d('det', (c, .078, 1.55), (.44, .012, .16), 'white', b=.004)
                if t == 5 and w > 1.4: d('det', (c, .07, 1.25), (.55, .16, .75), 'gray', b=.025); d('det', (c, .155, 1.30), (.42, .02, .50), 'gun', b=.008); det.cyl('det', (c - .12, .165, 1.42), .035, .02, 'g_mint', (H, 0, 0), n=12); det.tube('det', [(c - .15, .07, 1.62), (c - .15, .07, h - .25)], .028, 'gray', 8)
                if t in (2, 3): [det.tube('det', [(x0 - .02, .09, z), (x1 + .02, .09, z)], r, m, 10) for z, r, m in ((.46, .065, 'rust'), (.64, .045, 'gray'))]; det.cyl('det', (c, .09, .46), .09, .07, 'gun', (0, H, 0), n=14)
            det.pre = Matrix()
    for cx, cz, r, c, h, kind in L['oct']: plinth(octa(cx, cz, r, c), h, kind, int(cx) % 5)
    for n, (x0, z0, x1, z1, h) in enumerate(L['hall']): plinth([(x0, z0), (x1, z0), (x1, z1), (x0, z1)], h, 'hall', n + 1)
    for cx, cz, r, c, h, kind in L['oct'][1:]: # 停機坪標線
        for R, w in ((3.1, .16),): n = 48; [quad(det, 'decal', [g(cx + math.cos(a)*q, cz + math.sin(a)*q, h + .008) for a, q in ((t, R-w), (t, R), (t2, R), (t2, R-w))][::-1], (0, 0, 1), 'bone') for i in range(n) for t, t2 in ((2*PI*i/n, 2*PI*(i+1)/n),)]
        [quad(det, 'decal', [g(cx + a, cz + b, h + .008) for a, b in ((x-.18, z0), (x-.18, z1), (x+.18, z1), (x+.18, z0))], (0, 0, 1), 'bone') for x, z0, z1 in ((-1, -1.6, 1.6), (1, -1.6, 1.6))]; quad(det, 'decal', [g(cx + a, cz + b, h + .008) for a, b in ((-.82, -.18), (-.82, .18), (.82, .18), (.82, -.18))], (0, 0, 1), 'bone')
    for x0, z0, x1, z1, ax, h0, h1 in ramps: # 鋼坡道
        c = [(x0, z0, h0), (x1, z0, h0 if ax == 'z' else h1), (x1, z1, h1), (x0, z1, h1 if ax == 'z' else h0)]; P = [g(x, z, y) for x, z, y in c]; n = (P[3]-P[0]).cross(P[1]-P[0]); n = n if n.z > 0 else -n; quad(k, 'plate', P[::-1], n.normalized()); lo, hi = min(h0, h1), max(h0, h1)
        for s in (0, 1): # 側板、斜撐、黃色緣石
            if ax == 'z': a, b = (x0 if s == 0 else x1, z0, h0), (x0 if s == 0 else x1, z1, h1); o = Vector((-1 if s == 0 else 1, 0, 0))
            else: a, b = (x0, z0 if s == 0 else z1, h0), (x1, z0 if s == 0 else z1, h1); o = Vector((0, 1 if s == 0 else -1, 0))
            A, B = g(*a), g(*b); A0, B0 = g(a[0], a[1], 0), g(b[0], b[1], 0); q = [p for p in (A0, B0, B, A)]; q = [q[i] for i in range(4) if (q[i] - q[i-1]).length > .01]; q = q if (q[1]-q[0]).cross(q[2]-q[1]).dot(o) > 0 else q[::-1]; quad(k, 'wall', q, o)
            e = (B - A).normalized(); m = (A + B) / 2; X = Matrix((e, o, e.cross(o))).transposed().to_4x4(); X = X if X.to_3x3() @ Vector((0, 0, 1)) @ Vector((0, 0, 1)) > 0 else X @ Matrix.Diagonal((1, 1, -1, 1)); X.translation = m; Lr = (B - A).length
            det.pre = X; d('det', (0, .0, -.10), (Lr, .16, .24), 'gray', b=.03); d('det', (0, -.03, .035), (Lr, .10, .07), 'ochre', b=.015); det.pre = Matrix(); N = max(2, int(Lr / 1.6))
            for j in range(1, N): p = A.lerp(B, j / N); (p.z > .5) and d('det', (p.x + o.x*.03, p.y + o.y*.03, p.z/2 - .1), (.12, .12, p.z - .2), 'gun', b=.015)
    # 甲板標線、排水溝、地面管線
    def strip(x0, z0, x1, z1, m, y=.006): quad(det, 'decal', [g(x0, z0, y), g(x0, z1, y), g(x1, z1, y), g(x1, z0, y)], (0, 0, 1), m)
    for s in (-1, 1):
        strip(-29.5, s*16.2 - .07, 29.5, s*16.2 + .07, 'bone'); strip(-29.5, s*16.6 - .03, 29.5, s*16.6 + .03, 'bone'); [strip(s*12.2 - .08, -29 + i*3.9, s*12.2 + .08, -27 + i*3.9, 'ochre') for i in range(15)]
        for r in ramps:
            if r[4] == 'z' and (r[1] > 0) == (s > 0) : e = r[3] if s > 0 else r[1]; [quad(det, 'decal', [g(r[0] + a + i*.5, e + s*b, .007) for a, b in ((0, .2), (.25, .2), (.5, 1.0), (.25, 1.0))][::s], (0, 0, 1), 'ochre') for i in range(int((r[2]-r[0]) / .5))]
        for x in (-24, 0, 24): d('det', (x, s*29.4, .012), (5, .42, .03), 'gun', b=.006); [d('det', (x - 2.4 + i*.2, s*29.4, .024), (.05, .38, .02), 'steel', b=.003) for i in range(25)]
        det.text('decal', 'TS-04', 2.7, 'bone', T((s*27.3, -s*11.9, .007), (0, 0, 0 if s < 0 else PI)))
    # 外緣：鋼樑、欄杆、救生燈
    for r in range(4):
        det.pre = Matrix.Rotation(r * H, 4, 'Z'); d('det', (0, 32.05, -.18), (64.5, .30, .50), 'verm', b=.05); d('det', (0, 32.12, -1.05), (64, .18, .30), 'gun', b=.03)
        for i in range(33): x = -32 + i*2; d('det', (x, 32.0, .06), (.18, .18, .03), 'gun', b=.006); det.rod('det', (x, 32.0, .05), (x, 32.0, 1.12), .030, 'ochre', n=8); d('det', (x, 32.16, -.62), (.12, .10, .95), 'gun', b=.02)
        for z in (.58, 1.12): det.tube('det', [(-32, 32.0, z), (32, 32.0, z)], .030, 'ochre', 8)
        d('det', (0, 32.0, .16), (64, .02, .16), 'gray', b=.004)
        for x, big in ((-31.2, 1), (-10.7, 0), (10.7, 0)): # 高桿燈
            det.rod('det', (x, 31.35, 0), (x, 31.35, 7.2), .10, 'gray', r2=.06, n=14); d('det', (x, 31.35, .12), (.46, .46, .24), 'gun', b=.03); d('det', (x, 31.30, 7.25), (1.5, .10, .10), 'gun', b=.02); det.rod('det', (x, 31.35, 6.2), (x + .5, 31.32, 7.2), .025, 'gun', n=8)
            for e in (-.5, .5): d('det', (x + e, 31.18, 7.36), (.56, .22, .36), 'gun', (-.55, 0, 0), .03); d('det', (x + e, 31.08, 7.30), (.48, .02, .28), 'g_white', (-.55, 0, 0), .005)
        for sx in (-1, 0, 1): # 支柱與斜撐
            det.cyl('det', (sx*25, 25, -8), 1.35 if sx else 1.1, 13.4, 'gray', n=24); det.torus('det', (sx*25, 25, -2.2), 1.5 if sx else 1.25, .16, 'verm', n=28)
            if sx < 1: det.rod('det', (sx*25, 25, -2.4), (sx*25 + 25, 25, -7), .34, 'gray', n=12); det.rod('det', (sx*25, 25, -7), (sx*25 + 25, 25, -2.4), .34, 'gray', n=12)
    det.pre = Matrix()
    for x, z in ((-31, -8), (-31, 12), (31, -12), (31, 10), (-10, 31), (14, 31), (12, -31), (-10, -31)): # 雙柱纜樁
        c = g(x, z); d('det', (*c.xy, .05), (.95, .42, .10) if abs(z) > 30 else (.42, .95, .10), 'gun', b=.02)
        for s in (-1, 1): q = c + (Vector((s*.26, 0, 0)) if abs(z) > 30 else Vector((0, s*.26, 0))); det.lathe('det', [(0, .08), (.13, .08), (.13, .46), (.18, .50), (.18, .56), (.14, .60), (0, .60)], 'gun', T(q), 18, (3, 5))
    big = k.build(); dd = det.build()
    # 遮蔽物替身：貨櫃、掩體、槽體
    occ = Kit(1, 3); [occ.box('o', ((c[0]+c[2])/2, -(c[1]+c[3])/2, c[4]+1.25), (c[2]-c[0], c[3]-c[1], 2.45), 'white', b=.05) for c in L['cont']]; [occ.box('o', ((c[0]+c[2])/2, -(c[1]+c[3])/2, c[4]+.45), ((c[2]-c[0])*.9, (c[3]-c[1])*.8, .9), 'white', b=.05) for c in L['cover']]; [occ.box('o', ((c[0]+c[2])/2, -(c[1]+c[3])/2, c[4]+.9), (c[2]-c[0]-.1, c[3]-c[1]-.1, 1.8), 'white', b=.05) for c in L['cab']]
    [occ.cyl('o', (x, -z, h/2), r - .1, h, 'white') for x, z, r, h in L['tank']]; occ.cyl('o', (0, 0, 8), 2.9, 8, 'white', n=32); [occ.cyl('o', (x, -z, y + .45), .3, .88, 'white', n=12) for x, y, z in L['drum']]; [occ.box('o', (x, -z, y + .55), (1.6, .9, 1.1), 'white', (0, 0, r), .05) for x, y, z, r in L['pump']]; oc = occ.build()
    ao_vertex([dd['det']], False, 1.6, 1.0, 24)
    for n, o in big.items(): o.data.materials.clear(); o.data.materials.append(bpy.data.materials.new('big_' + n))
    dd['decal'].data.materials.clear(); dd['decal'].data.materials.append(bpy.data.materials.new('decal'))
    for o in bpy.data.objects: o.select_set(False)
    B = list(big.values()); [o.select_set(True) for o in B]; bpy.context.view_layer.objects.active = B[0]; bpy.ops.object.join(); o = bpy.context.object; o.name = 'big'; me = o.data; me.uv_layers.active = me.uv_layers['Data']
    bpy.ops.object.mode_set(mode='EDIT'); bpy.ops.mesh.select_all(action='SELECT'); bpy.ops.uv.smart_project(angle_limit=math.radians(60), island_margin=.0016, area_weight=0); bpy.ops.object.mode_set(mode='OBJECT')
    im = bpy.data.images.new('ao', 2048, 2048); im.colorspace_settings.name = 'Non-Color'
    for m in me.materials: m.use_nodes = True; t = m.node_tree.nodes.new('ShaderNodeTexImage'); t.image = im; m.node_tree.nodes.active = t
    dd['decal'].hide_render = True; cycles(160, 4.0); bpy.ops.object.bake(type='AO', margin=6); a = np.empty(2048*2048*4, np.float32); im.pixels.foreach_get(a); a = a.reshape(2048, 2048, 4)
    for _ in range(1): a[1:-1, 1:-1, :3] = (a[1:-1, 1:-1, :3]*4 + a[:-2, 1:-1, :3] + a[2:, 1:-1, :3] + a[1:-1, :-2, :3] + a[1:-1, 2:, :3]) / 8
    im.pixels.foreach_set(a.ravel()); im.filepath_raw = f'{TEX}/ao.jpg'; im.file_format = 'JPEG'; im.save(quality=88); print('AO', a[..., 0].mean(), os.path.getsize(f'{TEX}/ao.jpg'))
    for m in me.materials: m.node_tree.nodes.remove(m.node_tree.nodes.active)
    me.color_attributes.remove(me.color_attributes['Col']); export(f'{OUT}/level.glb', [o, *dd.values()])

def blade(k, node, r0, r1, c0, c1, tw0, tw1, X, mat='white', tip='verm'):
    A = [(1, 0), (.7, .07), (.4, .115), (.15, .10), (.03, .045), (0, 0), (.03, -.03), (.2, -.05), (.6, -.03)]; S = 9; V, N, F = [], [], []; m = len(A)
    for i in range(S):
        t = i / (S-1); r = r0 + (r1-r0)*t; c = (c0 + (c1-c0)*t) * (math.sin(min(1, t*3 + .35) * H)); w = tw0 + (tw1-tw0)*t
        for x, y in A: u, v = (x - .35)*c, y*c; V.append((r, u*math.cos(w) - v*math.sin(w), u*math.sin(w) + v*math.cos(w)))
        for j in range(m): p, q = A[j-1], A[(j+1) % m]; nx, ny = (q[1]-p[1]), -(q[0]-p[0]); nx, ny = -nx, -ny; N.append((0, nx*math.cos(w) - ny*math.sin(w), nx*math.sin(w) + ny*math.cos(w)))
    f = lambda a, b: [(i*m+j, (i+1)*m+j, (i+1)*m+(j+1) % m, i*m+(j+1) % m) for i in range(a, b) for j in range(m)]
    k.add(node, V, N, f(0, S-2), mat, X); k.add(node, V, N, f(S-2, S-1) + [tuple((S-1)*m + j for j in range(m))], tip, X)
def s_turbine():
    k = Kit(2, 31); b = 'tower'; n = 36; k.lathe(b, [(3.0, 0), (3.0, .35), (2.9, .45), (2.75, .50), (2.62, 4.2), (2.72, 4.3), (2.72, 4.6), (2.55, 4.7), (2.30, 8.2), (2.42, 8.3), (2.42, 8.6), (2.2, 8.7), (1.95, 10.6), (2.30, 11.0), (2.30, 11.5), (1.5, 11.9), (0, 12.0)], 'bone', Matrix(), n, (1, 4, 6, 8, 10, 12)); k.cyl(b, (0, 0, .22), 3.05, .44, 'gun', n=n)
    for z, r in ((.62, 2.80), (4.45, 2.76), (8.45, 2.46)): k.ring_bolts(b, (0, 0, z), r, 30, .045)
    for i in range(12):
        a = i*PI/6; X = T((0, 0, 0), (0, 0, a)); k.pre = X
        k.box(b, (2.66, 0, 2.4), (.16, .14, 3.5), 'teal', (0, -.035, 0), .03); k.box(b, (2.44, 0, 6.4), (.14, .12, 3.3), 'teal', (0, -.07, 0), .03)
        if i % 3 == 1: k.box(b, (2.60, .70, 6.0), (.12, .55, 1.3), 'gun', (0, -.07, .27), .03); k.box(b, (2.655, .715, 6.0), (.04, .40, 1.12), 'g_mint', (0, -.07, .27), .01)
        if i % 3 == 0: k.box(b, (2.80, .70, 2.0), (.10, .85, .85), 'gun', (0, -.035, .26), .02); [k.box(b, (2.86, .715, 1.7 + e*.12), (.05, .72, .06), 'gray', (0, .5, .26), .008) for e in range(6)]
        k.box(b, (2.1, 0, 8.72), (.9, .06, .10), 'gun', b=.01) if 0 else None
    k.pre = Matrix(); k.lathe(b, [(2.4, 8.62), (3.35, 8.62), (3.38, 8.66), (3.38, 8.74), (3.35, 8.78), (2.3, 8.78)], 'gun', Matrix(), n, (1, 3))
    for i in range(20): a = i*PI/10; k.rod(b, (math.cos(a)*3.3, math.sin(a)*3.3, 8.75), (math.cos(a)*3.3, math.sin(a)*3.3, 9.75), .025, 'ochre', n=8); (i % 2 == 0) and k.rod(b, (math.cos(a)*2.4, math.sin(a)*2.4, 7.7), (math.cos(a)*3.2, math.sin(a)*3.2, 8.62), .05, 'gun', n=8)
    [k.torus(b, (0, 0, z), 3.3, .026, 'ochre', n=40, m=8) for z in (9.25, 9.75)]; [k.tube(b, [(2.95, s*.22, .4), (2.62, s*.22, 8.7), (2.62, s*.22, 9.7)], .03, 'ochre', 8) for s in (-1, 1)]; [k.rod(b, (2.94 - i*.0117, -.22, .7 + i*.3), (2.94 - i*.0117, .22, .7 + i*.3), .017, 'ochre', n=6) for i in range(27)]
    [k.tube(b, [(math.cos(a)*2.95, math.sin(a)*2.95, .3), (math.cos(a)*2.78, math.sin(a)*2.78, 4.2), (math.cos(a)*2.55, math.sin(a)*2.55, 8.6)], .11, m, 12) for a, m in ((2.0, 'rust'), (2.12, 'gray'), (4.3, 'gray'))]
    k.lathe(b, [(0, 11.9), (1.05, 11.9), (1.05, 12.6), (.9, 12.75), (0, 12.75)], 'gun', Matrix(), 28, (2,)); r = 'rotor'; k.lathe(r, [(0, 12.75), (1.05, 12.75), (1.2, 12.9), (1.2, 13.7), (1.0, 14.1), (.55, 14.45), (0, 14.55)], 'verm', Matrix(), 32, (1, 3), True); k.ring_bolts(r, (0, 0, 13.0), 1.2, 20, .05)
    for i in range(6): X = T((0, 0, 13.3), (0, 0, i*PI/3)); k.pre = X; k.rod(r, (.9, 0, 0), (1.9, 0, 0), .24, 'gun', n=16); k.pre = Matrix(); blade(k, r, 1.6, 7.6, 1.55, .75, .62, .20, X)
    o = k.build({'rotor': (0, 0, 13.3)}); ao_vertex(list(o.values()), True, 2.0, 1, 24); export(f'{OUT}/s_turbine.glb')
def lattice(k, n, a, b, w, h, r, m, seg):
    a, b = Vector(a), Vector(b); u = (b-a).normalized(); s = u.cross(Vector((0, 0, 1))).normalized() * w/2; t = Vector((0, 0, h/2)); C = [s+t, s-t, -s-t, -s+t]; [k.rod(n, a+c, b+c, r, m, n=8) for c in C]; L_ = (b-a).length/seg
    for i in range(seg): p, q = a + u*L_*i, a + u*L_*(i+1); [k.rod(n, (p if (i+j) % 2 else q)+C[j], (q if (i+j) % 2 else p)+C[(j+1) % 4], r*.55, m, n=6) for j in range(4)]
def s_crane():
    k = Kit(2, 32); b = 'body'
    for x in (-2.5, 2.5):
        for y in (-6, 6): k.box(b, (x, y, .35), (.72, .95, .7), 'gun', b=.06); k.prism(b, [(-.32, 0), (.32, 0), (.22, 11.6), (-.22, 11.6)], .42, 'verm', T((x, y, .6), (H, 0, 0)), .04); k.box(b, (x, y, 1.6), (.70, .48, .26), 'ochre', b=.02)
        k.box(b, (x, 0, 12.4), (.45, 12.8, .75), 'verm', b=.05); k.rod(b, (x, -6, 8.4), (x, 0, 12.1), .13, 'verm', n=10); k.rod(b, (x, 6, 8.4), (x, 0, 12.1), .13, 'verm', n=10)
    for y in (-6, 6): lattice(k, b, (-2.5, y, 7), (2.5, y, 7), .3, .5, .05, 'gray', 5); k.rod(b, (-2.5, y, 1.8), (2.5, y, 6.8), .07, 'gray', n=8)
    k.cyl(b, (0, 0, 13.1), 1.9, .5, 'gun', n=30); k.side(b, [(-1.3, 13.4), (3.6, 13.4), (3.9, 13.9), (3.9, 15.2), (3.3, 15.6), (-1.3, 15.6)], 2.7, 'bone', b=.08); k.side(b, [(1.2, 13.7), (3.95, 13.7), (3.95, 15.0), (1.2, 15.0)], 2.76, 'gun', b=.02); k.side(b, [(-2.6, 13.5), (-1.2, 13.3), (-1.2, 15.7), (-2.3, 15.7), (-2.85, 14.5)], 1.2, 'teal', 1.0, .06); k.side(b, [(-2.70, 14.35), (-1.7, 14.35), (-1.7, 15.4), (-2.42, 15.4)], 1.24, 'glass', 1.0, .02); k.box(b, (0, 3.2, 14.4), (3.0, 1.1, 1.3), 'gray', b=.08)
    lattice(k, b, (-.35, -1.4, 14.2), (-.35, -21, 24), 1.1, 1.1, .085, 'verm', 16); k.tube(b, [(-.35, 1.6, 15.6), (-.35, 1.2, 19.8), (-.35, -21, 24.4)], .035, 'black', 6); k.rod(b, (-1.1, 2.4, 15.4), (-.35, 1.2, 19.8), .11, 'verm', n=8); k.rod(b, (.4, 2.4, 15.4), (-.35, 1.2, 19.8), .11, 'verm', n=8); k.rod(b, (-.35, -20.8, 23.8), (-.35, -20.8, 14.6), .025, 'black', n=6); k.box(b, (-.35, -20.8, 14.4), (.5, .35, .7), 'ochre', b=.06); k.torus(b, (-.35, -20.8, 13.85), .22, .06, 'steel', (H, 0, 0), 18); k.ball(b, (-.35, -21, 24.9), .16, 'g_coral', n=12)
    o = k.build(); ao_vertex(list(o.values()), True, 2.0, 1, 20); export(f'{OUT}/s_crane.glb')
def s_wind():
    k = Kit(4, 33); k.lathe('body', [(2.2, -8), (2.2, 3), (2.0, 3.2), (1.45, 3.4), (.85, 42), (0, 42)], 'white', Matrix(), 20, (1,)); k.cyl('body', (0, 0, 2.2), 2.25, 1.6, 'ochre', n=20); k.side('body', [(-1.6, 41.4), (4.2, 41.6), (4.2, 44), (-1.6, 44.2)], 2.3, 'white', b=.4)
    k.lathe('rotor', [(0, 0), (1.1, 0), (1.1, .6), (.6, 1.6), (0, 1.9)], 'white', T((0, -1.8, 42.8), (H, 0, 0)), 18, smooth=True); [blade(k, 'rotor', .6, 25, 2.9, .8, .35, .05, T((0, -2.3, 42.8)) @ Matrix.Rotation(i*2*PI/3, 4, 'Y'), 'white', 'white') for i in range(3)]; k.build({'rotor': (0, -2.3, 42.8)}); export(f'{OUT}/s_wind.glb')
def s_rig(): # 遠景平台剪影
    k = Kit(4, 34); b = 'body'; [k.cyl(b, (x, y, 1), 1.6, 26, 'gray', n=14) for x in (-14, 14) for y in (-11, 11)]; [k.rod(b, (-14*s, y, -8), (14*s, y, 12), .6, 'gray', n=8) for y in (-11, 11) for s in (-1, 1)]; k.box(b, (0, 0, 14.5), (36, 28, 2.6), 'verm', b=.2); k.box(b, (0, 0, 19), (33, 25, .7), 'gray', b=.1)
    for x, y, w, l, h, m in ((-10, -5, 9, 11, 8, 'bone'), (-9, 8, 11, 6, 5, 'gray'), (6, 7, 8, 7, 6, 'teal'), (12, -7, 6, 8, 4, 'gray')): k.box(b, (x, y, 15.8 + h/2), (w, l, h), m, b=.15); [k.box(b, (x - w/2 + 1 + i*1.6, y - l/2 - .05, 15.8 + h*.7), (.9, .1, .6), 'g_warm', b=.02) for i in range(int(w/1.6))]
    lattice(k, b, (4, -3, 27), (4.01, -3, 27.01), .1, .1, .05, 'gray', 1); [k.rod(b, (4 + sx*3, -3 + sy*3, 16), (4 + sx*.7, -3 + sy*.7, 44), .28, 'verm', n=6) for sx in (-1, 1) for sy in (-1, 1)]; [k.rod(b, (4 + a*(3 - i*.33), -3 + e*(3 - i*.33), 16 + i*4), (4 + c*(3 - (i+1)*.33), -3 + f*(3 - (i+1)*.33), 20 + i*4), .15, 'verm', n=5) for i in range(7) for a, e, c, f in ((-1, -1, 1, -1), (1, -1, 1, 1), (1, 1, -1, 1), (-1, 1, -1, -1))]
    k.rod(b, (-14, 10, 21), (-34, 18, 38), .3, 'verm', n=6); k.cyl(b, (-13, -8, 27), 5.5, .5, 'gun', n=20); k.build(); export(f'{OUT}/s_rig.glb')
def s_cont(): # 6 x 2.5 x 2.5 貨櫃，底色近白，由遊戲上色
    k = Kit(1.2, 35); b = 'body'; X, Y, Z = 3.0, 1.25, 2.5; k.box(b, (0, 0, Z/2), (5.86, 2.36, 2.36), 'white', b=.02)
    def corr(L_, h, M_): # 梯形浪板
        p = .30; n = int(L_/p); q = L_/n; V, N, F = [], [], []
        for i in range(n):
            x = -L_/2 + i*q; pts = [(x, 0), (x+q*.32, 0), (x+q*.5, .036), (x+q*.82, .036), (x+q, 0)]
            for a, c in zip(pts, pts[1:]): m = Vector((-(c[1]-a[1]), c[0]-a[0])).normalized(); o = len(V); V += [(a[0], a[1], 0), (c[0], c[1], 0), (c[0], c[1], h), (a[0], a[1], h)]; N += [(m.x, m.y, 0)]*4; F.append((o+3, o+2, o+1, o)) 
        k.add(b, V, N, F, 'white', M_)
    for s in (0, PI): corr(5.70, 2.2, T((0, 0, .15), (0, 0, s)) @ T((0, Y - .055, 0)))
    corr(2.24, 2.2, T((0, 0, .15), (0, 0, H)) @ T((0, X - .055, 0))); corr(5.70, 2.26, T((0, -1.13, Z - .055), (0, 0, 0)) @ Matrix.Rotation(-H, 4, 'X') @ Matrix.Scale(-1, 4, (0, 1, 0)) if 0 else T((0, 1.13, Z - .062)) @ Matrix(((1, 0, 0, 0), (0, 0, -1, 0), (0, 1, 0, 0), (0, 0, 0, 1))))
    for sx in (-1, 1):
        for sy in (-1, 1): k.box(b, (sx*(X-.075), sy*(Y-.075), Z/2), (.15, .15, Z - .05), 'white', b=.02); [k.box(b, (sx*(X-.09), sy*(Y-.085), z), (.18, .17, .13), 'gray', b=.02) for z in (.065, Z-.065)]
    for s in (-1, 1): [k.box(b, (0, s*(Y-.06), z), (5.75, .12, .14), 'white', b=.02) for z in (.09, Z-.08)]; [k.box(b, (s*(X-.06), 0, z), (.12, 2.25, .14), 'white', b=.02) for z in (.09, Z-.08)]
    for s in (-1, 1): # 門
        k.box(b, (X - .035, s*.555, 1.25), (.05, 1.08, 2.18), 'white', b=.012); [k.box(b, (X - .005, s*.555, z), (.03, .96, .52), 'white', b=.02) for z in (.52, 1.25, 1.98)]
        for e in (.28, .82): k.rod(b, (X + .028, s*e, .14), (X + .028, s*e, 2.38), .018, 'steel', n=8); [k.box(b, (X + .02, s*e, z), (.05, .10, .05), 'gray', b=.008) for z in (.3, 1.15, 2.2)]; k.box(b, (X + .045, s*(e - .11 if e > .5 else e + .11), 1.10), (.015, .24, .035), 'steel', b=.004)
        [k.box(b, (X + .005, s*1.10, z), (.05, .08, .14), 'gray', b=.01) for z in (.4, 1.0, 1.6, 2.2)]
    o = k.build(); ao_vertex(list(o.values()), True, .7, 1, 32); export(f'{OUT}/s_cont.glb')
def s_tank(): # 半徑 1、高 1，另含固定比例的配件
    k = Kit(.5, 36); b = 'body'; k.lathe(b, [(.99, 0), (.99, .015), (.96, .02), (.96, .92), (.90, .955), (.6, .985), (0, 1.0)], 'bone', Matrix(), 40, (3, 4), False); [k.lathe(b, [(.955, z), (.985, z + .006), (.985, z + .024), (.955, z + .03)], m, Matrix(), 40, (0, 2)) for z, m in ((.30, 'gray'), (.62, 'gray'), (.90, 'verm'))]
    k.lathe(b, [(.962, .42), (.964, .42), (.964, .52), (.962, .52)], 'teal', Matrix(), 40); [k.tube(b, [(1.0, s*.10, .0), (1.0, s*.10, .97), (.86, s*.10, 1.02)], .016, 'ochre', 8, bend=.03) for s in (-1, 1)]; [k.rod(b, (1.0, -.10, .05 + i*.062), (1.0, .10, .05 + i*.062), .009, 'ochre', n=6) for i in range(15)]; k.cyl(b, (.3, .3, .995), .16, .04, 'gun', n=18); k.tube(b, [(-.70, .72, .0), (-.70, .72, .80), (-.55, .55, .90)], .05, 'rust', 12, bend=.08); k.cyl(b, (-.70, .72, .30), .075, .03, 'gun', n=14)
    for i in range(10): a = i*PI/5; k.box(b, (math.cos(a)*.98, math.sin(a)*.98, .02), (.10, .06, .04), 'gun', (0, 0, a), .006)
    o = k.build(); ao_vertex(list(o.values()), True, .5, 1, 32); export(f'{OUT}/s_tank.glb')
def s_pipes(): # 3 x 1 x 1 管材堆
    k = Kit(1, 37); b = 'body'; R = .155; m = ['rust', 'gray', 'rust', 'steel', 'gray', 'rust', 'gray', 'rust', 'gray']; i = 0
    for row, n in enumerate((3, 2, 3)):
        for j in range(n): y = (j - (n-1)/2) * .32; z = .20 + row*.29; k.lathe(b, [(R, -1.45), (R, 1.45), (R-.022, 1.45), (R-.03, 1.1)], m[i], T((0, y, z), (0, H, 0)), 18); k.lathe(b, [(R-.03, -1.1), (R-.022, -1.45), (R, -1.45)], m[i], T((0, y, z), (0, H, 0)), 18); [k.cyl(b, (x, y, z), R-.032, .02, 'black', (0, H, 0), n=16) for x in (-1.1, 1.1)]; i += 1
    for x in (-.9, .9): k.box(b, (x, 0, .025), (.14, 1.0, .05), 'gun', b=.01); [k.box(b, (x, s*.475, .50), (.10, .05, .98), 'ochre', b=.012) for s in (-1, 1)]; k.tube(b, [(x, -.46, .96), (x, .46, .96)], .02, 'gun', 8)
    o = k.build(); ao_vertex(list(o.values()), True, .4, 1, 32); export(f'{OUT}/s_pipes.glb')
def s_pump(): # 補給泵
    k = Kit(.8, 38); b = 'body'; k.box(b, (0, 0, .06), (1.6, 1.0, .12), 'gun', b=.02); k.side(b, [(-.42, .12), (.42, .12), (.42, .80), (.30, 1.02), (-.36, 1.02), (-.42, .92)], .82, 'teal', -.34, .035); k.side(b, [(-.455, .30), (-.40, .30), (-.40, .86), (-.455, .86)], .62, 'gun', -.34, .012); k.box(b, (-.34, -.462, .62), (.50, .02, .34), 'g_mint', b=.006); [k.box(b, (-.34 + e, -.474, .62), (.012, .012, .34), 'gun', b=.002) for e in (-.12, .12)]
    k.lathe(b, [(0, .12), (.24, .12), (.26, .15), (.26, .95), (.20, 1.12), (.10, 1.18), (0, 1.19)], 'verm', T((.42, .06, 0)), 26, (1, 3), True); [k.torus(b, (.42, .06, z), .262, .018, 'gun', n=28, m=8) for z in (.32, .82)]; k.cyl(b, (.42, .06, 1.24), .05, .12, 'brass', n=14); k.torus(b, (.42, .06, 1.33), .10, .016, 'verm', n=22, m=8); k.tube(b, [(.42, -.16, .55), (.42, -.42, .55), (.12, -.52, .40), (.02, -.44, .30)], .035, 'rubber', 10, bend=.14); k.cyl(b, (.42, -.215, .70), .06, .04, 'white', (H, 0, 0), n=18); k.box(b, (-.34, 0, 1.07), (.5, .4, .10), 'gun', b=.02); k.ball(b, (-.34, 0, 1.15), .06, 'g_mint', n=14)
    o = k.build(); ao_vertex(list(o.values()), True, .4, 1, 32); export(f'{OUT}/s_pump.glb')
for w in WHAT.split(','): fresh(); globals()[w]()
