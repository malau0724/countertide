# 沉港：讀取 js/layout_port.js，建出舊港、啟明號殘骸與搜刮道具，烘出環境遮蔽（R）、燈光（G）、窗光（B）
# 用法：blender -b --factory-startup --python tools/build_port.py -- <輸出資料夾> <貼圖資料夾> <名稱,...>
import sys, os, json; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from kit import *
from mathutils import noise
OUT, TEX, WHAT = sys.argv[sys.argv.index('--') + 1:][:3]
L = json.loads(open(os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'countertide', 'js', 'layout_port.js'), encoding='utf8').read().split('export default', 1)[1].strip().rstrip(';'))
g = lambda x, z, y=0: Vector((x, -z, y)) # 遊戲座標 -> Blender
M['rock'] = ((.085, .088, .080), 0, .8, 0); M['weed'] = ((.030, .062, .028), 0, .85, 0); M['shell'] = ((.42, .40, .35), 0, .8, 0); M['ship'] = ((.30, .36, .33), .1, .6, 1); M['g_red'] = ((1, .05, .03), 2, 1, 0); M['wood'] = ((.17, .115, .070), 0, .8, 0); M['paper'] = ((.62, .56, .42), 0, .8, 0)
import time, functools; T0 = time.time(); print = functools.partial(print, flush=True); FAST = os.environ.get('FAST') == '1'
def gpu(samples): # 只用顯示卡：OptiX 比混用處理器快很多
    s = bpy.context.scene; s.render.engine = 'CYCLES'; p = bpy.context.preferences.addons['cycles'].preferences
    for t in ('OPTIX', 'CUDA'):
        try: p.compute_device_type = t; p.get_devices(); [setattr(d, 'use', d.type == t) for d in p.devices]; s.cycles.device = 'GPU'; break
        except Exception as e: print('AO', 'no', t, e)
    s.cycles.samples = 8 if FAST else samples; s.cycles.use_denoising = False
RND = random.Random(7); HF = L['half']
def quad(k, node, pts, n, mat='white'): k.add(node, pts, [n] * len(pts), [tuple(range(len(pts)))], mat)
def bx(k, node, x0, z0, x1, z1, y0, y1, mat='white', b=.02): k.box(node, ((x0+x1)/2, -(z0+z1)/2, (y0+y1)/2), (x1-x0, z1-z0, y1-y0), mat, b=b)
def covered(x, z): return any(r[0] < x < r[2] and r[1] < z < r[3] for r in L['roof'])

def port():
    k = Kit(1.0, 51); k.wear = False; d = Kit(1.6, 52); lamps, wins = [], []
    # ── 海床：緩和起伏的泥灘，平台底下不做 ──
    P = L['plat']; S = 1; n = HF * 2; vid, V, N, F = {}, [], [], []
    def hz(x, z):
        q = noise.fractal(Vector((x*.13, z*.13, 1.7)), 1, 2, 4) * .10 + noise.noise(Vector((x*.55, z*.55, 5))) * .025
        for a, b, r, h in L['rock']: t = math.hypot(x-a, z-b) / (r*2.2); q += max(0, 1-t)**2 * .55
        return min(.10, q - .05) if not any(math.hypot(x-a, z-b) < r*1.6 for a, b, r, h in L['rock']) else q - .05
    def vt(i, j):
        if (i, j) not in vid:
            x, z = i - HF, j - HF; e = .5; vid[i, j] = len(V); V.append(g(x, z, hz(x, z))); N.append(Vector((hz(x-e, z) - hz(x+e, z), -(hz(x, z-e) - hz(x, z+e)), 2*e)).normalized())
        return vid[i, j]
    for j in range(n):
        for i in range(n):
            x, z = i - HF, j - HF
            if any(p[0] <= x and p[2] >= x+1 and p[1] <= z and p[3] >= z+1 for p in P if p[5] != 'steel'): continue
            F.append((vt(i, j+1), vt(i+1, j+1), vt(i+1, j), vt(i, j)))
    k.add('mud', V, N, F, 'white')
    # ── 平台 ──
    def face(a, b, h0, h1, node='wall'): # 由 a 到 b 的直立面，法線朝 a→b 的右側（俯視順時針外緣）
        A, B = g(*a), g(*b); u = (B - A).normalized(); o = Vector((u.y, -u.x, 0)); q = [A + Vector((0, 0, h0)), B + Vector((0, 0, h0)), B + Vector((0, 0, h1)), A + Vector((0, 0, h1))]; quad(k, node, q, o); return u, o, (B - A).length
    ramps = L['ramp']; near = lambda x, z: any(r[0]-.1 < x < r[2]+.1 and r[1]-.1 < z < r[3]+.1 for r in ramps)
    def edge(a, b, h, kind): # 碼頭立面：壓頂、護舷輪胎、爬梯、藤壺帶
        u, o, W = face(a, b, -.4, h); A = g(*a); X = Matrix(((u.x, o.x, 0, A.x), (u.y, o.y, 0, A.y), (0, 0, 1, 0), (0, 0, 0, 1))); d.pre = X; m = max(1, round(W / 2)); s = W / m
        for i in range(m):
            c = (i + .5) * s; p = X @ Vector((c, .3, 0))
            if abs(p.x) > HF - .2 or abs(p.y) > HF - .2 or near(p.x, -p.y): continue
            d.box('det', (c, .02, h - .13), (s - .02, .34, .26), 'conc', b=.035)
            if h > 2:
                t = (i * 5 + int(W)) % 6
                if t in (0, 3): d.torus('det', (c, .20, h - 1.05), .34, .13, 'rubber', (H, 0, 0), 20, 8); d.rod('det', (c, .16, h - .75), (c, .1, h - .1), .018, 'steel', n=6)
                if t == 2: [d.rod('det', (c + e, .14, .1), (c + e, .14, h + .02), .028, 'rust', n=8) for e in (-.22, .22)]; [d.rod('det', (c - .22, .14, .3 + q*.32), (c + .22, .14, .3 + q*.32), .018, 'rust', n=6) for q in range(int((h - .3) / .32))]
                if t == 5: d.tube('det', [(c, .02, h*.55), (c, .30, h*.55), (c, .34, h*.40)], .11, 'rust', 12, bend=.12)
            for q in range(int(s * 9)): x = i*s + RND.random()*s; zz = RND.random()**1.6 * min(h, 1.9); d.ball('det', (x, .01, zz), .03 + RND.random()*.045, 'shell' if RND.random() < .7 else 'weed', (1, .6, 1), 6)
        d.pre = Matrix()
    for x0, z0, x1, z1, h, kind in P:
        node = 'plate' if kind in ('steel', 'deck') else 'floor'; h1 = h
        nx, nz = max(1, round((x1-x0)/8)), max(1, round((z1-z0)/8))
        for i in range(nx): # 分版鋪面
            for j in range(nz): a, b = x0 + (x1-x0)*i/nx, z0 + (z1-z0)*j/nz; bx(k, node, a+.012, b+.012, a+(x1-x0)/nx-.012, b+(z1-z0)/nz-.012, h-.5, h, b=.018)
        if kind == 'quay':
            for a, b in (((x1, z0), (x0, z0)), ((x0, z1), (x1, z1)), ((x0, z0), (x0, z1)), ((x1, z1), (x1, z0))):
                mx, mz = (a[0]+b[0])/2, (a[1]+b[1])/2; A, B = g(*a), g(*b); u = (B-A).normalized(); o = Vector((u.y, -u.x, 0)); t = Vector((mx, -mz, 0)) + o*.5
                if o.dot(t - Vector(((x0+x1)/2, -(z0+z1)/2, 0))) < 0: a, b = b, a
                if abs(mx) < HF - .1 or a[0] != b[0]:
                    if abs(mz) < HF - .1 or a[1] != b[1]: edge(a, b, h, kind)
        elif kind == 'steel':
            for z in (z0, z1):
                s = 1 if z == z1 else -1; d.box('det', ((x0+x1)/2, -z, h - .2), (x1-x0, .16, .4), 'rust', b=.02); d.tube('det', [g(x0 + .1, z, h + 1.0), g((x0+x1)/2, z + s*.1, h + .86), g(x1 - .1, z, h + 1.0)], .025, 'rust', 8); [d.rod('det', g(x0 + .1 + i*(x1-x0-.2)/4, z, h), g(x0 + .1 + i*(x1-x0-.2)/4, z, h + .98), .025, 'rust', n=8) for i in range(5)]
            for i in range(3): x = x0 + 1 + i*(x1-x0-2)/2; d.rod('det', g(x, z0 + .3, -.2), g(x, z0 + .3, h - .3), .14, 'rust', n=10); d.rod('det', g(x, z1 - .3, -.2), g(x, z1 - .3, h - .3), .14, 'rust', n=10); bx(k, 'wall', x0, z0+.05, x1, z1-.05, -.3, h - .5, b=.02) if i == 0 else None
    cx, cz, r, c, h, _ = L['oct'][0]; O = [(cx-r+c, cz-r), (cx+r-c, cz-r), (cx+r, cz-r+c), (cx+r, cz+r-c), (cx+r-c, cz+r), (cx-r+c, cz+r), (cx-r, cz+r-c), (cx-r, cz-r+c)]
    k.add('floor', [g(x, z, h) for x, z in O], [(0, 0, 1)]*8, [tuple(range(8))[::-1]], 'white')
    for i in range(8): # 礁石側面：碎石堆疊
        a, b = O[i], O[(i+1) % 8]; face(b, a, -.4, h); L_ = math.hypot(a[0]-b[0], a[1]-b[1])
        for q in range(int(L_ * 3.2)): t = RND.random(); y = RND.random()*h*.95; s = .35 + RND.random()*.55; ox, oz = (a[0]+b[0])/2 - cx, (a[1]+b[1])/2 - cz; l = math.hypot(ox, oz); e = (1 - y/h)*.55 - .12; stone(d, 'det', g(a[0]+(b[0]-a[0])*t + ox/l*e, a[1]+(b[1]-a[1])*t + oz/l*e, y), s, 'rock' if RND.random() < .82 else 'weed')
    # ── 坡道 ──
    for x0, z0, x1, z1, ax, h0, h1 in ramps:
        c = [(x0, z0, h0), (x1, z0, h0 if ax == 'z' else h1), (x1, z1, h1), (x0, z1, h1 if ax == 'z' else h0)]; Q = [g(x, z, y) for x, z, y in c]; m = (Q[3]-Q[0]).cross(Q[1]-Q[0]); m = m if m.z > 0 else -m; quad(k, 'floor' if min(h0, h1) == 0 and x0 not in (-1, 22) else 'plate', Q[::-1], m.normalized())
        for s in (0, 1):
            if ax == 'z': a, b = (x0 if s == 0 else x1, z0, h0), (x0 if s == 0 else x1, z1, h1); o = Vector((-1 if s == 0 else 1, 0, 0))
            else: a, b = (x0, z0 if s == 0 else z1, h0), (x1, z0 if s == 0 else z1, h1); o = Vector((0, 1 if s == 0 else -1, 0))
            A, B = g(*a), g(*b); q = [g(a[0], a[1], -.3), g(b[0], b[1], -.3), B, A]; q = q if (q[1]-q[0]).cross(q[2]-q[1]).dot(o) > 0 else q[::-1]; quad(k, 'wall', q, o)
            e = (B-A).normalized(); X = Matrix((e, o, e.cross(o))).transposed().to_4x4(); X = X if (X.to_3x3() @ Vector((0, 0, 1))).z > 0 else X @ Matrix.Diagonal((1, 1, -1, 1)); X.translation = (A+B)/2; d.pre = X; d.box('det', (0, -.06, .05), ((B-A).length, .16, .14), 'conc', b=.03); d.pre = Matrix()
    # ── 房屋與船艙的牆 ──
    def wallbox(ax, c, u, v, y0, y1, node):
        if v - u > .01: (bx(k, node, u, c, v, c+.5, y0, y1, b=.012) if ax == 'x' else bx(k, node, c, u, c+.5, v, y0, y1, b=.012))
    for ax, c, a, b, y, top, style, doors in L['seg']:
        node = {'hull': 'hullin'}.get(style, style); mid = (a+b)/2; pt = (lambda t, off: (t, c+.25+off)) if ax == 'x' else (lambda t, off: (c+.25+off, t)); inA, inB = covered(*pt(mid, -.6)), covered(*pt(mid, .6)); per = inA != inB; ins = 1 if inB else -1; base = 0 if style == 'hull' else y - .1; roofy = top + (.75 if per and style != 'hull' else 0)
        u = a
        for d0, d1, kind, h in sorted(doors):
            wallbox(ax, c, u, d0, base, roofy, node); u = d1
            if kind == 'breach': continue
            wallbox(ax, c, d0, d1, y + h, roofy, node)
            if y - base > .2: wallbox(ax, c, d0, d1, base, y - .01, node)
            for q in (d0, d1): X, Z = pt(q, 0); d.box('det', (X, -Z, y + h/2), (.16, .62, h) if ax == 'x' else (.62, .16, h), 'gun' if style != 'hull' else 'rust', b=.02)
            X, Z = pt((d0+d1)/2, 0); d.box('det', (X, -Z, y + h + .07), (d1-d0+.3, .64, .16) if ax == 'x' else (.64, d1-d0+.3, .16), 'ochre' if kind != 'lock' else 'verm', b=.02)
            if per and style != 'hull': X, Z = pt((d0+d1)/2, -ins*.55); d.box('det', (X, -Z, y + h + .42), (.5, .26, .14) if ax == 'x' else (.26, .5, .14), 'gun', b=.03); d.box('det', (X, -Z, y + h + .34), (.4, .18, .03) if ax == 'x' else (.18, .4, .03), 'g_warm', b=.006); lamps.append((X, Z, y + h + .2, 60, 1))
        wallbox(ax, c, u, b, base, roofy, node)
        free = lambda t, w: not any(d0 - w < t < d1 + w for d0, d1, *_ in doors)
        if style == 'hull': # 肋骨
            for i in range(int((b-a)/1.6) + 1):
                t = a + .4 + i*1.6
                if t < b - .3 and free(t, .35):
                    for s in (-1, 1): X, Z = pt(t, s*.32); (covered(X, Z) or per is False) and d.box('det', (X, -Z, (top + y)/2), (.10, .18, top - y) if ax == 'x' else (.18, .10, top - y), 'rust' if i % 3 == 0 else 'ship', b=.012)
        else:
            n_ = max(1, round((b-a)/3)); s = (b-a)/n_
            for i in range(n_ + 1): # 立柱
                t = a + i*s
                if free(t, .3):
                    for q in ((-ins,) if per else ()): X, Z = pt(t, q*.31); d.box('det', (X, -Z, (y + roofy)/2), (.24, .16, roofy - y) if ax == 'x' else (.16, .24, roofy - y), 'gray' if style == 'corr' else 'conc', b=.02)
            if per: # 窗
                sill, wh = (3.0, 1.1) if style == 'corr' else (1.25, 1.15) if top - y < 4 else (2.4, 1.1)
                for i in range(n_):
                    t = a + (i+.5)*s; X, Z = pt(t, 0)
                    if abs(X) > HF - 1.3 or Z > HF - 1.2 or not free(t, 1.2 if sill < 2.5 else -.1): continue
                    w = min(2.0, s - .7); d.box('det', (X, -Z, y + sill + wh/2), (w + .16, .58, wh + .16) if ax == 'x' else (.58, w + .16, wh + .16), 'gun', b=.02); k.box('panes', (X, -Z, y + sill + wh/2), (w, .60, wh) if ax == 'x' else (.60, w, wh), 'white', b=.004)
                    for e in (-1/6, 1/6): X2, Z2 = pt(t + w*e, 0); d.box('det', (X2, -Z2, y + sill + wh/2), (.05, .64, wh) if ax == 'x' else (.64, .05, wh), 'gun', b=.008)
                    X3, Z3 = pt(t, ins*.42); wins.append((X3, Z3, y + sill + wh/2, w, wh, ax, ins))
    # ── 屋頂 ──
    for n_, (x0, z0, x1, z1, c) in enumerate(L['roof']):
        ship = z1 < -20; bx(k, 'hullin' if ship else 'corr', x0+.02, z0+.02, x1-.02, z1-.02, c, c + .16, b=.01); bx(k, 'top', x0+.05, z0+.05, x1-.05, z1-.05, c + .165, c + .3, b=.01)
        step = 1.6 if ship else 3.2; m = int((x1-x0)/step)
        for i in range(1, m): x = x0 + (x1-x0)*i/m; d.box('det', (x, -(z0+z1)/2, c - .14), (.10, z1-z0-1, .28), 'rust' if ship and i % 3 else 'gun', b=.012)
        for z in (z0 + (z1-z0)*.33, z0 + (z1-z0)*.67): d.box('det', ((x0+x1)/2, -z, c - .10), (x1-x0-1, .09, .2), 'gun', b=.01)
        if not ship: [d.cyl('det', (x0 + (x1-x0)*t, -(z0+z1)/2, c + .75), .5, .9, 'gray', n=20) for t in (.25, .75)]
    # 室內燈：部分熄滅
    for x, z, c, on in ((-34, 34, 8, 1), (-26, 35, 8, 1), (-20, 39, 8, 0), (-34, 39.7, 8, 1), (22.3, 33, 6.4, 1), (15.5, 33, 6.4, 0), (29, 33.4, 6.4, 1), (18, 36.7, 6.4, 1), (28, 36.7, 6.4, 1), (18, 40.2, 6.4, 1), (28.6, 40.3, 6.4, 1), (-36, -6, 6, 1), (-37, 5, 6, 1), (-32, -1, 6, 0), (-10, -27, 6, 1), (-17, -35, 6, 1), (1, -26, 6, 1), (0, -35, 6, 0), (7.5, -33, 6, 1), (12, -26, 6, 1), (13, -34, 6, 1)):
        ship = z < -20; y = c - (.42 if ship else .7); d.rod('det', g(x, z, c - .1), g(x, z, y), .012, 'black', n=6); d.lathe('det', [(0, .16), (.08, .16), (.24, 0), (.22, -.01), (.05, .12), (0, .12)], 'verm' if ship else 'teal', T(g(x, z, y - .1)), 18); d.ball('det', g(x, z, y - .05), .075, 'g_warm' if on else 'glass', n=12); on and lamps.append((x, z, y - .16, 130 if c < 7 else 230, 0))
    # 貨艙口：天光
    for x, z in ((-13.5, -29.5), (-2, -30.5)): k.box('panes', (x, -z, 5.99), (3.6, 3.6, .04), 'white', b=.002); [d.box('det', (x - 1.8 + i*.6, -z, 5.95), (.05, 3.7, .07), 'rust', b=.006) for i in range(7)]; [d.box('det', (x, -z + e, 5.90), (3.9, .14, .2), 'ochre', b=.02) for e in (-1.9, 1.9)]; [d.box('det', (x + e, -z, 5.90), (.14, 3.9, .2), 'ochre', b=.02) for e in (-1.9, 1.9)]; wins.append((x, z, 5.85, 3.5, 3.5, 'y', 1))
    # ── 啟明號外殼 ──
    X0, X1, ZC, HW = L['bow']; TOP = 7.3; flare = lambda y: .02 + .95*max(0, y/TOP)**1.8
    def sh(x, y, s): # 船殼曲面 (x, 高, 側) -> 位置
        t = min(1, max(0, (x - X0)/(X1 - X0))); w = HW*math.sqrt(t); sag = .16*math.sin(x*.9 + y*1.3) * min(1, y/2) * t; return g(x - (1-t)*max(0, y)/TOP*3.4, ZC + s*(w + flare(y)*(.35 + .65*t) + sag), y)
    def patch(node, fn, us, vs, flip, skip=lambda u, v: False):
        V, N, F = [], [], []; R_ = len(vs)
        for u in us:
            for v in vs: p = fn(u, v); a = fn(u+.05, v) - fn(u-.05, v); b = fn(u, v+.05) - fn(u, v-.05); m = a.cross(b).normalized(); V.append(p); N.append(-m if flip else m)
        for i in range(len(us)-1):
            for j in range(R_-1):
                if skip((us[i]+us[i+1])/2, (vs[j]+vs[j+1])/2): continue
                f = (i*R_+j, (i+1)*R_+j, (i+1)*R_+j+1, i*R_+j+1); F.append(f[::-1] if flip else f)
        k.add(node, V, N, F, 'white')
    def ring(node, fn, c, rx, ry, x0, x1, ytop, flip, seed): # 破口周圍：鋸齒洞緣連到外框
        rr = random.Random(seed); K_ = 26; I, O_ = [], []
        for i in range(K_ + 1):
            a = PI*i/K_; ca, sa = math.cos(a), math.sin(a); e = .55; j = 1 + (rr.random()*.16 if 0 < i < K_ else 0); px = c + rx*j*math.copysign(abs(ca)**e, ca); py = -.3 + (ry + .3)*j*abs(sa)**e; I.append((px, py)); q = min(((x1-c)/ca if ca > 1e-6 else (x0-c)/ca if ca < -1e-6 else 1e9), ((ytop+.3)/sa if sa > 1e-6 else 1e9)); O_.append((c + ca*q, -.3 + sa*q))
        O_.insert(0, O_[0]); O_.pop(0); V, N, F = [], [], []
        # 外框角落補點
        for lst in (I, O_):
            for x, y in lst: p = fn(x, y); a = fn(x+.05, y) - fn(x-.05, y); b = fn(x, y+.05) - fn(x, y-.05); m = a.cross(b).normalized(); V.append(p); N.append(-m if flip else m)
        q = K_ + 1
        for i in range(K_):
            f = (i, q+i, q+i+1, i+1); F.append(f if not flip else f[::-1])
        for cx_, cy_ in ((x1, ytop), (x0, ytop)): # 角落三角形
            i = next(i for i in range(K_) if (O_[i][0] - cx_)*(O_[i+1][0] - cx_) <= 1e-6 and (abs(O_[i][1] - cy_) < 1e-6) != (abs(O_[i+1][1] - cy_) < 1e-6)); V.append(fn(cx_, cy_)); N.append(N[q+i]); f = (q+i, len(V)-1, q+i+1); F.append(f if not flip else f[::-1])
        k.add(node, V, N, F, 'white'); return I
    for s, seg in ((-1, next(q for q in L['seg'] if q[0] == 'x' and q[1] == -38)), (1, next(q for q in L['seg'] if q[0] == 'x' and q[1] == -22))):
        br = seg[7][0]; a, b = br[0] - 2, br[1] + 2; c = (br[0]+br[1])/2; rx, ry = (br[1]-br[0])/2 + .2, br[3] + .15; vs = list(np.linspace(-.3, TOP, 12)); tip = [X0 + 14*(i/12)**2 for i in range(13)]; fn = lambda x, y, s=s: sh(x, y, s); fl = s < 0
        patch('hull', fn, tip + list(np.linspace(X1, a, max(2, int(a - X1) + 1)))[1:], vs, fl); patch('hull', fn, list(np.linspace(b, 16.5, max(2, int(16.5 - b) + 1))), vs, fl); I = ring('hull', fn, c, rx, ry, a, b, TOP, fl, 5 + s)
        zin = -37.5 if s < 0 else -22.0; fi = lambda x, y, zin=zin: g(x, zin, y); J = ring('hullin', fi, c, rx, ry, br[0], br[1], 6, not fl, 5 + s) if 0 else None
        # 內側補牆與洞緣厚度
        V, N, F = [], [], []
        for x, y in I: V += [fn(x, y), fi(x, y)]; m = Vector((c - x, 0, 1.2 - y)).normalized(); N += [m, m]
        for i in range(len(I)-1): f = (2*i, 2*i+1, 2*i+3, 2*i+2); F += [f, f[::-1]]
        k.add('hull', V, N, F, 'white'); hi = [(x, max(y, 0)) for x, y in I]
        for i in range(len(hi)-1): # 洞緣上方的內牆
            (p, q), (u, v) = hi[i], hi[i+1]
            if abs(p-u) > .02: f = [fi(p, q), fi(p, 6.0), fi(u, 6.0), fi(u, v)]; o = Vector((0, 1 if s > 0 else -1, 0)); f = f if (f[1]-f[0]).cross(f[2]-f[1]).dot(o) > 0 else f[::-1]; quad(k, 'hullin', f, o)
        for i in range(1, len(I)-1, 2): x, y = I[i]; p = fn(x, y); e = Vector((x - c, 0, y - 1.4)).normalized(); d.box('det', p + Vector((0, -s*.25, 0)) - e*.12, (.35 + RND.random()*.3, .035, .5 + RND.random()*.4), 'rust', (RND.uniform(.5, 1.1) * s, math.atan2(e.x, e.z), RND.uniform(-.3, .3)), .008) # 外翻鐵皮
    bow = [(x, y) for x, y in ((X0 + 14*(i/12)**2, TOP) for i in range(13))]; dk = [sh(x, TOP, -1) for x, _ in bow] + [sh(16.5, TOP, -1), sh(16.5, TOP, 1)] + [sh(x, TOP, 1) for x, _ in bow[::-1]]; nn = len(dk); k.add('top', [p - Vector((0, 0, .5)) for p in dk], [(0, 0, 1)]*nn, [tuple(range(nn))[::-1] if (dk[1]-dk[0]).cross(dk[-1]-dk[0]).z > 0 else tuple(range(nn))], 'white')
    st = [sh(16.5, y, -1) for y in np.linspace(-.3, TOP, 8)], [sh(16.5, y, 1) for y in np.linspace(-.3, TOP, 8)]
    for j in range(7): # 船艉板，留門
        A, B, C, D = st[0][j], st[1][j], st[1][j+1], st[0][j+1]
        for za, zb in ((None, -28), (-25, None)):
            pa = [A, D] if za is None else [Vector((16.55, 25, A.z)), Vector((16.55, 25, D.z))]; pb = [B, C] if zb is None else [Vector((16.55, 28, A.z)), Vector((16.55, 28, D.z))]; f = [pa[0], pb[0], pb[1], pa[1]]; f = f if (f[1]-f[0]).cross(f[2]-f[1]).x > 0 else f[::-1]; quad(k, 'hull', f, Vector((1, 0, 0)))
    for y0, y1 in ((-.3, 2.98), (5.5, TOP)): f = [Vector((16.55, 25, y0)), Vector((16.55, 28, y0)), Vector((16.55, 28, y1)), Vector((16.55, 25, y1))]; quad(k, 'hull', f, Vector((1, 0, 0)))
    for s in (-1, 1): # 舷牆、欄杆、空的救生艇架
        d.tube('det', [sh(x, TOP, s) + Vector((0, 0, .02)) for x in np.linspace(-33.5, 16.4, 40)], .07, 'rust', 8)
        [d.rod('det', sh(x, TOP, s), sh(x, TOP, s) + Vector((RND.uniform(-.1, .1), 0, 1)), .022, 'rust', n=6) for x in np.arange(-30, 4, 1.6)]
        for x in (2.5, 5.5, 9.5, 12.5): p = sh(x, TOP, s); d.tube('det', [p + Vector((0, s*.6, -.5)), p + Vector((0, s*.5, 1.8)), p + Vector((0, -s*.4, 2.7)), p + Vector((0, -s*1.5, 2.6))], .09, 'ship', 10, bend=.6); d.rod('det', p + Vector((0, -s*1.5, 2.6)), p + Vector((RND.uniform(-.2, .2), -s*1.5, .4 + RND.random())), .014, 'black', n=5)
    for w, l, y0, y1, x in ((13, 10.5, 6.8, 9.4, 10.4), (11, 8.5, 9.4, 11.8, 10.8), (14, 4.6, 11.8, 14.0, 9.6)): # 上層建築
        d.box('det', (x, -ZC, (y0+y1)/2), (l, w, y1-y0), 'ship', b=.1); d.box('det', (x, -ZC, y1 + .04), (l + .5, w + .5, .12), 'rust', b=.03)
        for i in range(int(w/1.5)): [d.box('det', (x + s*l/2, -ZC - w/2 + 1 + i*1.5, y0 + (y1-y0)*.6), (.08, .8, .7), 'glass', b=.01) for s in (-1, 1)]
        for i in range(int(l/1.6)): [d.box('det', (x - l/2 + 1 + i*1.6, -ZC + s*w/2, y0 + (y1-y0)*.6), (.7, .08, .7), 'glass', b=.01) for s in (-1, 1)]
    d.lathe('det', [(0, 0), (1.5, 0), (1.25, 4.6), (1.1, 4.8), (.9, 4.2), (0, 4.2)], 'verm', T(g(13.4, ZC, 11.7), (.10, .16, 0), (1.3, 1, 1)), 26); d.lathe('det', [(1.42, 2.4), (1.34, 3.6)], 'bone', T(g(13.4, ZC, 11.7), (.10, .16, 0), (1.32, 1.02, 1)), 26)
    d.rod('det', g(9.4, ZC, 14), g(8.6, ZC + .8, 20), .16, 'rust'); d.rod('det', g(8.75, ZC - 1.4, 18.6), g(8.75, ZC + 2.8, 18.4), .07, 'rust'); d.rod('det', g(-9, ZC, 6.8), g(-9.4, ZC - .5, 15), .3, 'rust', n=12); d.rod('det', g(-9.2, ZC, 8), g(-19, ZC + 3.6, 11.2), .16, 'rust'); d.rod('det', g(-9.4, ZC - .5, 14.8), g(-19, ZC + 3.6, 11.2), .02, 'black', n=5); d.rod('det', g(-9.2, ZC, 8), g(-1, ZC - 3, 7.4), .16, 'rust')
    for x, z in ((-13.5, -29.5), (-2, -30.5)): [d.box('det', (x + a, -z + b, 7.05), s, 'rust', b=.03) for a, b, s in ((0, -2.1, (4.4, .2, .9)), (0, 2.1, (4.4, .2, .9)), (-2.1, 0, (.2, 4.4, .9)), (2.1, 0, (.2, 4.4, .9)))]
    d.torus('det', sh(-30, 5.6, 1) + Vector((0, -.12, 0)), .42, .10, 'rust', (H, 0, 0), 20, 8); d.tube('det', [sh(-30, 5.5, 1) + Vector((0, -.2, 0)), sh(-30, 3, 1) + Vector((-.1, -.35, 0)), g(-31, -19.8, .15), g(-34.5, -18.4, .1)], .09, 'rust', 8, bend=.7)
    # ── 防波堤與陸側 ──
    for s, ax in ((-1, 'x'), (1, 'x'), (-1, 'z')):
        for i in range(12):
            a = -48 + i*8; e = .16*math.sin(i*2.3); lo, hi = sorted((s*HF, s*(HF + 5)))
            if ax == 'x': bx(k, 'wall', lo, a + .03, hi, a + 7.97, -1.2, 3.9 + e, b=.05); lo2, hi2 = sorted((s*(HF + 3.6), s*(HF + 5))); bx(k, 'wall', lo2, a + .03, hi2, a + 7.97, 3.8, 5.0 + e, b=.06)
            else: bx(k, 'wall', a + .03, lo, a + 7.97, hi, -1.2, 3.9 + e, b=.05); bx(k, 'wall', a + .03, -HF - 5, a + 7.97, -HF - 3.6, 3.8, 5.0 + e, b=.06)
            for q in range(16): t = a + RND.random()*8; y = RND.random()**1.5 * 2.2; X, Z = (s*(HF - .02), t) if ax == 'x' else (t, -HF + .02); d.ball('det', g(X, Z, y), .05 + RND.random()*.09, 'shell' if RND.random() < .6 else 'weed', n=6)
    bx(k, 'wall', -48, HF, 48, HF + .6, 2.4, 5.4, b=.04); bx(k, 'floor', -48, HF + .5, 48, HF + 30, 2.2, 2.9, b=.02); [bx(d, 'det', -44 + i*4, HF - .1, -43.6 + i*4, HF + .7, 2.9, 5.6, 'conc', b=.04) for i in range(23)]; d.box('det', (0, -HF - .3, 5.45), (96, .8, .14), 'conc', b=.03)
    for x, w, dd, h_ in ((-36, 20, 14, 9), (-13, 16, 12, 12.5), (8, 18, 14, 8), (32, 22, 13, 11)): bx(k, 'corr', x - w/2, HF + 6, x + w/2, HF + 6 + dd, 2.8, h_, b=.05); bx(k, 'top', x - w/2 - .3, HF + 5.7, x + w/2 + .3, HF + 6.3 + dd, h_, h_ + .4, b=.05); [d.box('det', (x - w/2 + 1.6 + i*3, -HF - 5.96, h_ - 1.6), (1.7, .12, 1.0), 'glass', b=.02) for i in range(int(w/3))]
    # 涵洞
    tx, tz, _ = L['exit']['tunnel']; X = T(g(-HF, tz), (0, H, 0)) # 開口朝 +X
    d.pre = Matrix.Translation(g(-HF + .02, tz, 1.35)); d.tube('det', [(.0, math.cos(a)*1.75, math.sin(a)*1.75) for a in np.linspace(-.65, PI + .65, 22)], .26, 'conc', 10); d.cyl('det', (.04, 0, -.05), 1.62, .06, 'black', (0, H, 0), n=30); d.pre = Matrix()
    [d.rod('det', g(-HF + .1, tz + e, .1), g(-HF + .1, tz + e, 2.7), .03, 'rust', n=6) for e in (-1.2, -.8, 1.2)]; d.box('det', g(-HF + .12, tz, 3.35), (.1, 1.5, .34), 'gun', b=.02); d.box('det', g(-HF + .18, tz, 3.35), (.03, 1.3, .2), 'g_mint', b=.005); lamps.append((-HF + 1.2, tz, 3.0, 60, 1))
    # ── 路燈、標線、雜物 ──
    for x, z, y in ((-40, 29.2, 3), (-10, 29.2, 3), (10, 44 - .6, 3), (33.6, 29, 3), (29, 13, 3), (43.2, -8, 3), (29, -21.2, 3), (-27, 11, 1.5), (-43, -11, 1.5)):
        d.rod('det', g(x, z, y), g(x, z, y + 5.6), .08, 'gun', r2=.05, n=12); d.box('det', g(x, z, y + .1), (.36, .36, .2), 'gun', b=.02); sx = 1 if x < 0 else -1; d.tube('det', [g(x, z, y + 5.5), g(x + sx*.3, z, y + 5.9), g(x + sx*1.1, z, y + 5.9)], .04, 'gun', 8, bend=.2); d.box('det', g(x + sx*1.2, z, y + 5.84), (.5, .22, .12), 'gun', b=.02); d.box('det', g(x + sx*1.2, z, y + 5.77), (.42, .16, .02), 'g_warm', b=.004); lamps.append((x + sx*1.2, z, y + 5.6, 260, 1))
    for key, r_ in (('pad', 3.6), ('tower', 3.6)):
        x, z, y = L['exit'][key]; m = 48
        for i in range(m): a, b = 2*PI*i/m, 2*PI*(i+.62)/m; quad(d, 'decal', [g(x + math.cos(t)*q, z + math.sin(t)*q, y + .008) for t, q in ((a, r_ - .18), (a, r_), (b, r_), (b, r_ - .18))][::-1], (0, 0, 1), 'bone')
        [quad(d, 'decal', [g(x + a, z + b, y + .009) for a, b in q], (0, 0, 1), 'ochre') for q in ([(-1.2, -1.6), (-1.2, 1.6), (-.8, 1.6), (-.8, -1.6)], [(.8, -1.6), (.8, 1.6), (1.2, 1.6), (1.2, -1.6)], [(-.8, -.2), (-.8, .2), (.8, .2), (.8, -.2)])]
    for x in range(-42, 43, 6): quad(d, 'decal', [g(x, 28.7, 3.008), g(x, 28.95, 3.008), g(x + 4, 28.95, 3.008), g(x + 4, 28.7, 3.008)], (0, 0, 1), 'ochre')
    for x, z, r_, h_ in L['rock']: stone(d, 'det', g(x, z, h_*.32), r_*1.02, 'rock', (1, 1, h_/r_*.72), 26); [stone(d, 'det', g(x + math.cos(a)*r_*1.05, z + math.sin(a)*r_*1.05, .05), .22 + RND.random()*.3, 'rock' if RND.random() < .7 else 'weed') for a in [RND.random()*6.28 for _ in range(7)]]
    for x, z in L['post']: h_ = 4 + RND.random()*2.6; d.rod('det', g(x, z, -.3), g(x + RND.uniform(-.2, .2), z + RND.uniform(-.2, .2), h_), .30, 'wood', r2=.24, n=12); [d.ball('det', g(x + math.cos(a)*.3, z + math.sin(a)*.3, y), .06 + RND.random()*.05, 'shell', n=6) for a, y in [(RND.random()*6.28, RND.random()*2) for _ in range(26)]]
    for _ in range(230): # 海床碎石、海草、貝殼
        x, z = RND.uniform(-43, 43), RND.uniform(-43, 27)
        if any(p[0]-.3 < x < p[2]+.3 and p[1]-.3 < z < p[3]+.3 for p in P) or (z < -20 and -35 < x < 17) or math.hypot(x-36, z+32) < 10: continue
        t = RND.random()
        if t < .45: stone(d, 'det', g(x, z, .02), .10 + RND.random()**2*.35, 'rock', (1, 1, .6), 9)
        elif t < .8: # 海草：幾片彎葉
            for q in range(5): a = RND.random()*6.28; l = .25 + RND.random()*.4; d.tube('det', [g(x, z, 0), g(x + math.cos(a)*l*.3, z + math.sin(a)*l*.3, l*.35), g(x + math.cos(a)*l, z + math.sin(a)*l, .06)], .022, 'weed', 4, bend=.2, seg=2)
        else: d.torus('det', g(x, z, .05), .30, .10, 'rubber', (RND.uniform(-.3, .3), RND.uniform(-.3, .3), 0), 16, 7) if t > .95 else [d.ball('det', g(x + RND.uniform(-.3, .3), z + RND.uniform(-.3, .3), .02), .05, 'shell', (1, 1, .6), 6) for _ in range(5)]
    def occ_():
        occ = Kit(1, 3); [occ.box('o', ((c[0]+c[2])/2, -(c[1]+c[3])/2, c[4]+1.25), (c[2]-c[0], c[3]-c[1], 2.45), 'white', b=.05) for c in L['cont']]; [occ.box('o', ((c[0]+c[2])/2, -(c[1]+c[3])/2, c[4]+(1 if c[5] == 'shelf' else .45)), ((c[2]-c[0])*.9, (c[3]-c[1])*.8, 2 if c[5] == 'shelf' else .9), 'white', b=.05) for c in L['cover']]; [occ.box('o', (x, -z, .6), (1.9, 6, 1.1) if t else (6, 1.9, 1.1), 'white', b=.2) for x, z, t in L['boat']]; occ.cyl('o', (39, 35, 9), 2.5, 9, 'white', n=24); oc = occ.build()
    bake_all(k, d, lamps, wins, 'port', occ_)

def bake_all(k, d, lamps, wins, name, occ_, after=None): # 合併大面積、展 UV，烘環境遮蔽與燈光
    big = k.build(); dd = d.build(); pn = big.pop('panes', None)
    occ_()
    print('AO', 'geo', round(time.time()-T0), 's'); pn and setattr(pn, 'hide_render', True); ao_vertex([dd['det']], False, 5.0, .9, 20)
    for n_, o in big.items(): o.data.materials.clear(); o.data.materials.append(bpy.data.materials.new('big_' + n_))
    [(o.data.materials.clear(), o.data.materials.append(bpy.data.materials.new(n_))) for n_, o in (('decal', dd.get('decal')), ('panes', pn)) if o]
    for o in bpy.data.objects: o.select_set(False)
    B = list(big.values()); [o.select_set(True) for o in B]; bpy.context.view_layer.objects.active = B[0]; bpy.ops.object.join(); o = bpy.context.object; o.name = 'big'; me = o.data; me.uv_layers.active = me.uv_layers['Data']
    bpy.ops.object.mode_set(mode='EDIT'); bpy.ops.mesh.select_all(action='SELECT'); bpy.ops.uv.smart_project(angle_limit=math.radians(60), island_margin=.0012, area_weight=0); bpy.ops.object.mode_set(mode='OBJECT')
    SZ = 1024 if FAST else 2048; 'decal' in dd and setattr(dd['decal'], 'hide_render', True); cycles(96, 7.0); gpu(64); print('AO', 'uv', round(time.time()-T0), 's'); sc = bpy.context.scene; res = []
    def bake(kind, full=SZ):
        SZ = full if kind == 'ao' else full // 2
        im = bpy.data.images.new('b' + kind, SZ, SZ, float_buffer=True); im.colorspace_settings.name = 'Non-Color'
        for m in me.materials: m.use_nodes = True; t = m.node_tree.nodes.get('BK') or m.node_tree.nodes.new('ShaderNodeTexImage'); t.name = 'BK'; t.image = im; m.node_tree.nodes.active = t
        for q in bpy.data.objects: q.select_set(q is o)
        bpy.context.view_layer.objects.active = o
        if kind == 'ao': bpy.ops.object.bake(type='AO', margin=6)
        else: bpy.ops.object.bake(type='DIFFUSE', pass_filter={'DIRECT', 'INDIRECT'}, margin=6)
        n = im.size[0]; a = np.empty(n*n*4, np.float32); im.pixels.foreach_get(a); a = a.reshape(n, n, 4)[..., 0].copy()
        for _ in range(1 if kind == 'ao' else 3): a[1:-1, 1:-1] = (a[1:-1, 1:-1]*4 + a[:-2, 1:-1] + a[2:, 1:-1] + a[1:-1, :-2] + a[1:-1, 2:]) / 8
        a = a if kind == 'ao' else up2(a); print('AO', kind, a.mean(), a.max(), round(time.time()-T0), 's'); return a
    w = sc.world; w.use_nodes = True; bg = w.node_tree.nodes.get('Background') or w.node_tree.nodes.new('ShaderNodeBackground'); res.append(bake('ao')); bg.inputs[1].default_value = 0; sc.cycles.max_bounces = 3; gpu(64); sc.cycles.sample_clamp_indirect = 3
    L1 = []
    for x, z, y, e, spot in lamps: l = bpy.data.lights.new('l', 'SPOT' if spot else 'POINT'); l.energy = e*1.6; l.shadow_soft_size = .12; q = bpy.data.objects.new('l', l); q.location = g(x, z, y); bpy.context.collection.objects.link(q); L1.append(q); (spot and (setattr(l, 'spot_size', 2.5), setattr(l, 'spot_blend', .8)))
    res.append(bake('lamp')); after and after(dd, L1); [bpy.data.objects.remove(q) for q in L1]
    for x, z, y, w_, h_, ax, ins in wins:
        if ax == 'p': l = bpy.data.lights.new('w', 'POINT'); l.energy = w_*1.6; l.shadow_soft_size = .2; q = bpy.data.objects.new('w', l); q.location = g(x, z, y); bpy.context.collection.objects.link(q); continue
        l = bpy.data.lights.new('w', 'AREA'); l.shape = 'RECTANGLE'; l.size = w_; l.size_y = h_; l.energy = w_*h_*(34 if ax != 'y' else 42); q = bpy.data.objects.new('w', l); q.location = g(x, z, y); dr = Vector((0, 0, -1)) if ax == 'y' else Vector((0, -ins, -.35)) if ax == 'x' else Vector((ins, 0, -.35)); q.rotation_euler = dr.to_track_quat('-Z', 'Y').to_euler(); bpy.context.collection.objects.link(q)
    res.append(bake('win')); im = bpy.data.images.new(name, SZ, SZ); im.colorspace_settings.name = 'Non-Color'; a = np.ones((SZ, SZ, 4), np.float32); a[..., 0] = res[0]; a[..., 1] = np.sqrt(np.clip(res[1] / 4, 0, 1)); a[..., 2] = np.sqrt(np.clip(res[2] / 4, 0, 1)); im.pixels.foreach_set(a.ravel()); im.filepath_raw = f'{TEX}/{name}.jpg'; im.file_format = 'JPEG'; im.save(quality=90); print('AO', 'file', os.path.getsize(f'{TEX}/{name}.jpg'))
    for m in me.materials: m.node_tree.nodes.remove(m.node_tree.nodes['BK'])
    me.color_attributes.remove(me.color_attributes['Col']); export(f'{OUT}/{name}.glb', [q for q in (o, pn, *dd.values()) if q])

def up2(a): # 放大兩倍（雙線性）
    b = np.repeat(np.repeat(a, 2, 0), 2, 1); b[1:-1, 1:-1] = (b[1:-1, 1:-1]*2 + b[:-2, 1:-1] + b[2:, 1:-1] + b[1:-1, :-2] + b[1:-1, 2:]) / 6; return b
def stone(k, n, loc, r, mat, s=(1, 1, .8), seg=12):
    m = max(5, seg // 2); V, N, F = [], [], []; o = Vector((loc[0]*.7, loc[1]*.7, loc[2]*.7 + r*3))
    for i in range(m + 1):
        for j in range(seg): a, b = 2*PI*j/seg, -H + PI*i/m; q = Vector((math.cos(a)*math.cos(b), math.sin(a)*math.cos(b), math.sin(b))); V.append(q * (1 + noise.noise(q*1.6 + o)*.42 + noise.noise(q*4 + o)*.12))
    for i in range(m):
        for j in range(seg): F.append((i*seg+j, i*seg+(j+1) % seg, (i+1)*seg+(j+1) % seg, (i+1)*seg+j))
    nv = [Vector() for _ in V]
    for f in F: c = (V[f[1]]-V[f[0]]).cross(V[f[2]]-V[f[0]]) + (V[f[2]]-V[f[0]]).cross(V[f[3]]-V[f[0]]); [setattr(nv[i], 'xyz', nv[i] + c) for i in f]
    for i in range(m + 1): nv[i*seg] = nv[i*seg]
    k.add(n, V, [(q.normalized() if q.length > 1e-9 else v.normalized()) for q, v in zip(nv, V)], F, mat, T(loc, (0, 0, RND.random()*6.28), (r*s[0], r*s[1], r*s[2])))

def fin(k, name, piv=None, dist=1.0): o = k.build(piv); ao_vertex(list(o.values()), True, dist, 1, 32); export(f'{OUT}/{name}.glb')
def s_safe(): # 正面朝 -Y（遊戲 +Z）
    k = Kit(.8, 61); b = 'body'; k.box(b, (0, 0, .62), (.86, .78, 1.24), 'teal', b=.04); k.box(b, (0, 0, .05), (.92, .84, .10), 'gun', b=.02); k.box(b, (0, -.37, .66), (.70, .06, 1.02), 'black', b=.01); k.box(b, (0, -.33, .66), (.62, .02, .94), 'gun', b=.004); L_ = 'lid'
    k.box(L_, (0, -.42, .66), (.68, .10, 1.0), 'teal', b=.03); k.box(L_, (0, -.475, .66), (.56, .02, .88), 'gun', b=.008); k.cyl(L_, (.08, -.50, .84), .10, .06, 'steel', (H, 0, 0), n=26); k.cyl(L_, (.08, -.535, .84), .055, .03, 'black', (H, 0, 0), n=20); k.torus(L_, (.05, -.55, .52), .13, .018, 'brass', (H, 0, 0), 26, 8); [k.rod(L_, (.05, -.55, .52), (.05 + math.cos(a)*.13, -.55, .52 + math.sin(a)*.13), .013, 'brass', n=8) for a in (.5, 2.6, 4.7)]; [k.cyl(L_, (-.35, -.42, z), .035, .16, 'steel', n=12) for z in (.32, 1.0)]; k.bolts(L_, [(x, -.488, z) for x in (-.24, .24) for z in (.28, 1.04)], .016, rot=(H, 0, 0)); fin(k, 's_safe', {'lid': (-.35, -.38, 0)})
def s_locker():
    k = Kit(.8, 62); b = 'body'; k.box(b, (0, 0, .97), (.80, .50, 1.86), 'gray', b=.02); k.box(b, (0, 0, .03), (.76, .46, .10), 'gun', b=.01); k.box(b, (0, -.235, .97), (.72, .04, 1.74), 'black', b=.008); L_ = 'lid'
    k.box(L_, (0, -.262, .97), (.73, .030, 1.75), 'teal', b=.008); [k.box(L_, (0, -.282, 1.60 + i*.05), (.42, .016, .02), 'black', b=.003) for i in range(4)]; [k.box(L_, (0, -.282, .30 + i*.05), (.42, .016, .02), 'black', b=.003) for i in range(3)]; k.box(L_, (.29, -.292, .98), (.035, .04, .22), 'steel', b=.008); k.box(L_, (-.12, -.281, 1.30), (.26, .012, .12), 'paper', b=.003); fin(k, 's_locker', {'lid': (-.36, -.25, 0)})
def s_chest():
    k = Kit(.8, 63); b = 'body'; k.box(b, (0, 0, .24), (.98, .56, .44), 'verm', b=.025); [k.box(b, (x, 0, .24), (.07, .60, .47), 'gun', b=.012) for x in (-.34, .34)]; k.box(b, (0, 0, .455), (.90, .48, .02), 'black', b=.004); [k.tube(b, [(s*.49, -.12, .30), (s*.56, -.12, .30), (s*.56, .12, .30), (s*.49, .12, .30)], .014, 'steel', 8, bend=.03) for s in (-1, 1)]; L_ = 'lid'
    k.box(L_, (0, 0, .55), (1.0, .58, .18), 'verm', b=.03); [k.box(L_, (x, 0, .555), (.07, .62, .20), 'gun', b=.012) for x in (-.34, .34)]; [k.box(L_, (x, -.30, .47), (.10, .03, .14), 'steel', b=.008) for x in (-.2, .2)]; k.box(L_, (0, 0, .645), (.30, .16, .012), 'bone', b=.003); fin(k, 's_chest', {'lid': (0, .28, .46)})
def s_door(): # 寬 2、高 2.6，中心在底部
    k = Kit(1, 64); b = 'body'; k.box(b, (0, 0, 1.28), (1.98, .30, 2.56), 'gray', b=.02); [k.box(b, (0, s*.16, 1.28), (1.70, .05, 2.24), 'teal', b=.02) for s in (-1, 1)]; [k.box(b, (0, s*.19, z), (1.74, .04, .16), 'gun', b=.01) for s in (-1, 1) for z in (.6, 1.95)]
    for s in (-1, 1): k.torus(b, (0, s*.26, 1.28), .30, .030, 'verm', (H, 0, 0), 32, 10); [k.rod(b, (0, s*.26, 1.28), (math.cos(a)*.30, s*.26, 1.28 + math.sin(a)*.30), .018, 'verm', n=8) for a in (0, 1.57, 3.14, 4.71)]; k.cyl(b, (0, s*.23, 1.28), .06, .12, 'steel', (H, 0, 0), n=16); k.box(b, (.68, s*.20, 1.32), (.20, .06, .30), 'gun', b=.012); k.box(b, (.68, s*.235, 1.40), (.12, .015, .07), 'g_red', b=.003)
    [k.box(b, (-.80 + i*.32, s*.188, .14), (.16, .03, .16), 'ochre' if i % 2 else 'black', b=.004) for s in (-1, 1) for i in range(6)]; fin(k, 's_door')
def s_boat(): # 沿 X 長 7，擱淺側傾
    k = Kit(1, 65); b = 'body'; k.pre = Matrix.Translation((0, 0, .02)) @ Matrix.Rotation(.13, 4, 'X'); S = 9; Y = np.linspace(-3.6, 3.4, 22)
    def p(x, t, s): u = (x + 3.6)/7; w = 1.2 * min(1, (1-u)/.42)**.55 * (.86 + .14*min(1, u/.2)); w = max(.02, w); sheer = 1.12 + max(0, u-.6)*.9; return Vector((x + (t*0), s*w*(1 - t**2.4*.82), sheer*(1-t) + .02))
    for s in (-1, 1):
        for off, mt, fl in ((0, 'teal', 0), (-.05, 'wood', 1)):
            V, N, F = [], [], []
            for x in Y:
                for j in range(S + 1): t = j/S; q = p(x, t, s); a = p(x+.05, t, s) - p(x-.05, t, s); c = p(x, min(1, t+.03), s) - p(x, max(0, t-.03), s); m = a.cross(c).normalized(); m = m if m.y*s > 0 or (abs(m.y) < .05 and m.z < 0) else -m; V.append(q + m*off); N.append(-m if fl else m)
            for i in range(len(Y)-1):
                for j in range(S): f = (i*(S+1)+j, (i+1)*(S+1)+j, (i+1)*(S+1)+j+1, i*(S+1)+j+1); e = (V[f[1]]-V[f[0]]).cross(V[f[2]]-V[f[1]]); F.append(f if e.dot(N[f[0]]) > 0 else f[::-1])
            k.add(b, V, N, F, mt)
        k.tube(b, [p(x, 0, s) for x in Y], .055, 'bone', 8); k.tube(b, [p(x, .28, s) + Vector((0, s*.02, 0)) for x in Y], .035, 'verm', 6)
    k.box(b, (-3.58, 0, .62), (.08, 2.0, 1.05), 'teal', b=.02); k.box(b, (-1.0, 0, .40), (4.6, 1.9, .06), 'wood', b=.01); [k.box(b, (x, 0, .74), (.26, 1.9, .05), 'wood', b=.01) for x in (1.1, 2.0)]
    k.box(b, (-1.7, 0, 1.30), (1.7, 1.3, 1.5), 'bone', b=.05); k.box(b, (-1.7, 0, 2.08), (2.0, 1.55, .08), 'verm', b=.02); k.box(b, (-.83, 0, 1.55), (.04, 1.0, .5), 'glass', b=.01); [k.box(b, (-1.7, s*.66, 1.55), (1.1, .04, .5), 'glass', b=.01) for s in (-1, 1)]; k.rod(b, (-1.7, 0, 2.1), (-1.75, 0, 3.3), .04, 'rust'); k.rod(b, (-1.7, 0, 3.0), (-.4, .1, 2.5), .025, 'rust')
    for i in range(60): x = random.uniform(-3.4, 2.6); s = random.choice((-1, 1)); q = p(x, random.uniform(.45, .9), s); k.ball(b, q, random.uniform(.03, .06), 'shell', n=6)
    k.pre = Matrix(); fin(k, 's_boat', dist=1.4)
def s_beacon():
    k = Kit(.8, 66); b = 'body'; k.box(b, (0, 0, .06), (.70, .60, .12), 'gun', b=.02); k.side(b, [(-.24, .12), (.24, .12), (.24, 1.12), (-.06, 1.12), (-.24, .92)], .56, 'ochre', b=.03); k.box(b, (0, -.19, 1.05), (.44, .24, .04), 'gun', (.72, 0, 0), .008); k.box(b, (-.08, -.205, 1.065), (.20, .16, .02), 'g_mint', (.72, 0, 0), .003); k.cyl(b, (.13, -.21, 1.07), .045, .05, 'g_red', (.72, 0, 0), n=16); k.box(b, (0, -.25, .55), (.40, .02, .50), 'gun', b=.006); [k.box(b, (0, -.262, .38 + i*.07), (.34, .012, .02), 'gray', b=.002) for i in range(6)]
    k.rod(b, (.20, .16, 1.1), (.20, .16, 2.5), .018, 'steel', n=8); [k.rod(b, (.20 - w, .16, z), (.20 + w, .16, z), .010, 'steel', n=6) for w, z in ((.22, 1.9), (.17, 2.1), (.12, 2.3))]; k.ball(b, (.20, .16, 2.53), .04, 'g_red', n=10); fin(k, 's_beacon')
def s_shelf(): # 5 x 1 x 2.1
    k = Kit(1, 67); b = 'body'; [k.box(b, (x, y, 1.05), (.07, .07, 2.1), 'verm', b=.01) for x in (-2.45, 0, 2.45) for y in (-.44, .44)]; [k.box(b, (0, 0, z), (4.96, .94, .05), 'gray', b=.01) for z in (.16, .86, 1.56)]; [k.box(b, (0, s*.46, z), (4.96, .04, .10), 'ochre', b=.008) for z in (.16, .86, 1.56) for s in (-1, 1)]; r = random.Random(3)
    for z in (.19, .89, 1.59):
        x = -2.2
        while x < 2.1:
            w = r.uniform(.28, .75); h = r.uniform(.2, .5); t = r.random()
            if t < .55: k.box(b, (x + w/2, r.uniform(-.1, .1), z + h/2), (w - .04, r.uniform(.45, .8), h), r.choice(('wood', 'gray', 'teal', 'bone', 'gun')), (0, 0, r.uniform(-.1, .1)), .015)
            elif t < .8: k.cyl(b, (x + .17, r.uniform(-.2, .2), z + .22), .15, .44, r.choice(('rust', 'verm', 'gray')), n=16)
            x += w + r.uniform(0, .3)
    fin(k, 's_shelf')
def s_desk(): # 3 x 1 x 1
    k = Kit(1, 68); b = 'body'; k.box(b, (0, 0, .97), (2.96, .94, .07), 'wood', b=.012); [k.box(b, (x, 0, .47), (.62, .84, .92), 'gray', b=.015) for x in (-1.1, 1.1)]; [k.box(b, (x, -.43, .22 + i*.29), (.54, .02, .25), 'teal', b=.008) for x in (-1.1, 1.1) for i in range(3)]; [k.box(b, (x, -.45, .26 + i*.29), (.16, .02, .025), 'steel', b=.004) for x in (-1.1, 1.1) for i in range(3)]; k.box(b, (0, .36, .55), (1.6, .03, .75), 'gray', b=.006)
    [k.box(b, (random.uniform(-1.3, .6), random.uniform(-.3, .3), 1.012 + i*.004), (.21, .30, .006), 'paper', (0, 0, random.uniform(-1, 1)), .001) for i in range(9)]; k.box(b, (.95, .12, 1.17), (.46, .34, .32), 'gun', b=.03); k.box(b, (.95, -.055, 1.19), (.34, .02, .20), 'glass', b=.004); k.cyl(b, (-1.2, .2, 1.03), .10, .05, 'gun', n=16); k.tube(b, [(-1.2, .2, 1.04), (-1.2, .24, 1.42), (-1.0, .05, 1.52)], .014, 'brass', 8, bend=.1); k.lathe(b, [(0, .07), (.04, .07), (.12, 0)], 'teal', T((-.98, .03, 1.44), (.3, -.4, 0)), 18); fin(k, 's_desk')
def s_pack(): # 遺失的背包
    k = Kit(.6, 69); b = 'body'; k.side(b, [(-.18, .0), (.18, .0), (.22, .5), (.12, .68), (-.10, .68), (-.20, .5)], .46, 'ochre', b=.06); k.side(b, [(-.29, .06), (-.17, .06), (-.17, .38), (-.27, .38)], .36, 'teal', b=.03); k.box(b, (0, -.02, .69), (.50, .42, .07), 'teal', (.06, 0, 0), .03); k.cyl(b, (0, 0, .82), .10, .56, 'verm', (0, H, 0), n=18); [k.box(b, (x, -.19, .5), (.045, .10, .36), 'gun', (-.05, 0, 0), .008) for x in (-.13, .13)]; k.ball(b, (.20, -.18, .74), .045, 'g_mint', n=12); fin(k, 's_pack')
def s_bell():
    k = Kit(.6, 70); b = 'body'; k.lathe(b, [(0, .95), (.10, .95), (.16, .90), (.22, .70), (.27, .40), (.36, .16), (.44, .06), (.44, .02), (.38, .02), (.30, .14), (.20, .42), (.14, .68), (0, .74)], 'brass', T((0, 0, .06), (.18, .1, 0)), 40, smooth=True); k.torus(b, (.02, -.17, 1.03), .07, .025, 'gun', (H, 0, 0), 18, 8); [k.torus(b, (0, 0, .06 + z), r, .010, 'gun', (.18, .1, 0), 40, 6) for z, r in ((.22, .33), (.60, .25))]; fin(k, 's_bell')
def s_paper():
    k = Kit(.4, 71); b = 'body'; k.box(b, (0, 0, .045), (.34, .46, .09), 'verm', b=.012); k.box(b, (.012, 0, .045), (.33, .44, .07), 'paper', b=.004); k.box(b, (0, -.02, .093), (.18, .10, .006), 'brass', b=.002); k.box(b, (.06, 0, .096), (.03, .47, .004), 'gun', b=.001); fin(k, 's_paper')
def s_clamp(): # 折臂舊燈塔（沉港用，半徑 2.6、高 14）
    k = Kit(2, 72); b = 'body'; k.lathe(b, [(2.75, -.3), (2.75, .5), (2.6, .6), (2.0, 10.2), (2.5, 10.5), (2.5, 10.8), (0, 10.8)], 'bone', Matrix(), 32, (1, 3)); [k.lathe(b, [(2.6 - (z - .6)*.0625 + .015, z), (2.6 - (z + 1.5 - .6)*.0625 + .015, z + 1.5)], 'verm', Matrix(), 32) for z in (2.4, 5.6, 8.4)]; [k.rod(b, (math.cos(a)*2.4, math.sin(a)*2.4, 10.8), (math.cos(a)*2.4, math.sin(a)*2.4, 11.8), .03, 'rust', n=6) for a in np.linspace(0, 6.28, 17)[:-1]]; k.torus(b, (0, 0, 11.8), 2.4, .03, 'rust', n=36, m=6)
    k.cyl(b, (0, 0, 11.1), 1.3, .6, 'gun', n=24); [k.rod(b, (math.cos(a)*1.2, math.sin(a)*1.2, 11.4), (math.cos(a)*1.2, math.sin(a)*1.2, 13.2), .05, 'gun', n=8) for a in np.linspace(0, 6.28, 9)[:-1]]; k.lathe(b, [(0, 14.4), (.2, 14.3), (.9, 13.7), (1.5, 13.3), (1.5, 13.15), (0, 13.15)], 'verm', Matrix(), 28, (2, 3)); k.cyl(b, (0, 0, 12.25), .7, 1.3, 'glass', n=24); k.box(b, (-1.83, 1.83, 1.55), (1.1, .4, 2.1), 'gun', (0, 0, PI/4), .03); k.box(b, (-1.95, 1.95, 1.5), (.9, .3, 1.9), 'teal', (0, 0, PI/4), .02); L_ = 'lens'; k.cyl(L_, (0, 0, 12.25), .74, .9, 'g_warm', n=24); fin(k, 's_oldlight', dist=2)
def mud(): # 泥灘貼圖：以頻譜雜訊產生可無縫拼貼的高度，再換成顏色、法線、粗糙度
    S = 1024; rng = np.random.default_rng(4); fx = np.fft.fftfreq(S)[:, None] * S; fy = np.fft.fftfreq(S)[None] * S; fr = np.hypot(fx, fy); fr[0, 0] = 1
    def nz(p, lo=1, hi=400): q = np.fft.ifft2(np.fft.fft2(rng.standard_normal((S, S))) * fr**(-p) * ((fr >= lo) & (fr <= hi))).real; return (q - q.mean()) / q.std()
    y, x = np.mgrid[0:S, 0:S] / S * 2 * PI; w = nz(2.2, 1, 12)*.55; rip = np.sin(y*22 + w*2.6 + np.sin(x*2)*.8); rip = np.sign(rip)*np.abs(rip)**.8; mask = np.clip(nz(2.4, 1, 6)*.5 + .5, 0, 1); f1, f2 = nz(1.5, 8), nz(.8, 60); peb = np.clip(nz(.4, 40, 110) - 1.9, 0, 1.2); h = rip*.30*mask + f1*.26 + f2*.05 + peb*.5
    dx, dy = (np.roll(h, -1, 1) - np.roll(h, 1, 1))*2.0, (np.roll(h, -1, 0) - np.roll(h, 1, 0))*2.0; n = np.dstack([-dx, -dy, np.ones_like(h)*1.0]); n /= np.linalg.norm(n, axis=2, keepdims=True)
    t = np.clip((h - h.min())/(h.max() - h.min()), 0, 1); wet = np.clip(-f1*.4 - rip*mask*.35 + .35, 0, 1); c = np.dstack([.36 + t*.30, .325 + t*.27, .265 + t*.215]) * (1 - wet*.35)[..., None]; c += (peb > .05)[..., None]*np.array([.12, .11, .10]); rough = np.clip(.78 - wet*.55 + f2*.04, .12, 1); z = np.zeros_like(h)
    for nme, a, q in (('mud_d', c, 84), ('mud_n', n*.5 + .5, 88), ('mud_r', np.dstack([np.ones_like(h), rough, z]), 80)): im = bpy.data.images.new(nme, S, S); im.colorspace_settings.name = 'Non-Color'; im.pixels.foreach_set(np.dstack([np.clip(a, 0, 1), np.ones_like(h)]).astype(np.float32).ravel()); im.filepath_raw = f'{TEX}/{nme}.jpg'; im.file_format = 'JPEG'; im.save(quality=q); print('IMG', nme, os.path.getsize(f'{TEX}/{nme}.jpg') // 1024, 'KB')
if __name__ == '__main__':
    for w in WHAT.split(','): fresh(); globals()[w]()
