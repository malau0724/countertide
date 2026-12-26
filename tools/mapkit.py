# 新地圖共用的建模零件：地板、鋼板牆與門窗、坡道、欄杆、燈具、車輛、礁盤。build_ferry.py、build_wind.py、build_tunnel.py 都用這裡
import build_village as BV
from build_village import *
M['navy'] = ((.030, .055, .105), .1, .5, 1); M['cream'] = ((.56, .50, .37), 0, .6, 0); M['linen'] = ((.40, .38, .33), 0, .9, 0); M['mattress'] = ((.20, .23, .26), 0, .95, 0); M['wine'] = ((.16, .020, .022), 0, .85, 0); M['yellow'] = ((.62, .40, .03), .05, .55, 0); M['g_alarm'] = ((.95, .03, .012), 2, 1, 0); M['tealcar'] = ((.045, .16, .17), .25, .4, 1); M['g_cool'] = ((.62, .85, 1), 2, 1, 0); M['chrome'] = ((.5, .52, .54), 1, .2, 0)
BASE = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..')
def load(name): return json.loads(open(os.path.join(BASE, 'countertide', 'js', f'layout_{name}.js'), encoding='utf8').read().split('export default', 1)[1].strip().rstrip(';'))
def lit(dd, lights): # 小零件的燈光烘進頂點色的透明值
    ob = dd['det']; me = ob.data; c = me.color_attributes.new('LM', 'FLOAT_COLOR', 'CORNER'); me.color_attributes.active_color = c; [q.select_set(q is ob) for q in bpy.data.objects]; bpy.context.view_layer.objects.active = ob; bpy.ops.object.bake(type='DIFFUSE', pass_filter={'DIRECT', 'INDIRECT'}, target='VERTEX_COLORS')
    n = len(me.loops); a = np.empty(n*4, np.float32); me.color_attributes['LM'].data.foreach_get('color', a); q = np.empty(n*4, np.float32); me.color_attributes['Col'].data.foreach_get('color', q); q[3::4] = np.sqrt(np.clip(a[::4]/4, 0, 1)); me.color_attributes['Col'].data.foreach_set('color', q); me.color_attributes.remove(me.color_attributes['LM']); me.color_attributes.active_color = me.color_attributes['Col']; print('AO', 'det light', a[::4].mean(), round(time.time()-BP.T0), 's')
class Count: # 每一段用了多少面
    def __init__(s, d): s.d, s.l = d, 0
    def __call__(s, n): t = sum(len(f) - 2 for f in s.d.n['det']['f']); print('AO', n, (t - s.l)//1000, 'k'); s.l = t
def slab(k, node, x0, z0, x1, z1, h, t=.35, s=4, gap=.01, cut=()): # 分塊地板；cut 內的整格不做
    nx, nz = max(1, round((x1-x0)/s)), max(1, round((z1-z0)/s))
    for i in range(nx):
        for j in range(nz):
            a, b, c, e = x0 + (x1-x0)*i/nx, z0 + (z1-z0)*j/nz, x0 + (x1-x0)*(i+1)/nx, z0 + (z1-z0)*(j+1)/nz
            P = [(a, b, c, e)]
            for q in cut:
                N = []
                for a_, b_, c_, e_ in P:
                    if q[0] >= c_ or q[2] <= a_ or q[1] >= e_ or q[3] <= b_: N.append((a_, b_, c_, e_)); continue
                    x, y, u, v = max(a_, q[0]), max(b_, q[1]), min(c_, q[2]), min(e_, q[3]); N += [r for r in ((a_, b_, c_, y), (a_, v, c_, e_), (a_, y, x, v), (u, y, c_, v)) if r[2]-r[0] > .01 and r[3]-r[1] > .01]
                P = N
            for r in P: bx(k, node, r[0] + gap, r[1] + gap, r[2] - gap, r[3] - gap, h - t, h, b=.012)
def rampq(k, d, r, node='plate', side='shipw', base=None, lip='ochre'): # 坡道：斜面、側板、止滑條
    x0, z0, x1, z1, ax, h0, h1 = r; X = ax == 'x'; c = [(x0, z0, h0), (x1, z0, h1 if X else h0), (x1, z1, h1), (x0, z1, h0 if X else h1)]; Q = [g(*p) for p in c]; m = (Q[1]-Q[0]).cross(Q[3]-Q[0]); m = m if m.z > 0 else -m; quad(k, node, Q if (Q[1]-Q[0]).cross(Q[2]-Q[1]).z > 0 else Q[::-1], m.normalized())
    lo = min(h0, h1) - .05 if base is None else base
    for s in (0, 1):
        a, b = ((x0, (z0, z1)[s], h0), (x1, (z0, z1)[s], h1)) if X else (((x0, x1)[s], z0, h0), ((x0, x1)[s], z1, h1)); o = Vector((0, (1, -1)[s], 0)) if X else Vector(((-1, 1)[s], 0, 0)); f = [g(a[0], a[1], lo), g(b[0], b[1], lo), g(*b), g(*a)]; f = f if (f[1]-f[0]).cross(f[2]-f[0]).dot(o) + (f[2]-f[0]).cross(f[3]-f[0]).dot(o) > 0 else f[::-1]; side and quad(k, side, f, o); lip and d.rod('det', g(*a) + Vector((0, 0, .02)), g(*b) + Vector((0, 0, .02)), .035, lip, n=6)
    n = max(3, int(((x1-x0) if X else (z1-z0))/.42))
    for i in range(1, n): t = i/n; p = (Q[0] + ((Q[1] if X else Q[3]) - Q[0])*t + (Q[3] if X else Q[1]) + ((Q[2]) - (Q[3] if X else Q[1]))*t)/2; a = math.atan2(h1-h0, (x1-x0) if X else (z1-z0)); d.box('det', p + Vector((0, 0, .012)), ((.05, z1-z0-.3, .03) if X else (x1-x0-.3, .05, .03)), 'gun', (0, -a, 0) if X else (-a, 0, 0), .006)
def rail(d, a, b, y, h=1.0, mat='white', step=1.5, mid=2, r=.028, y1=None): # 欄杆
    A, B = g(*a, y), g(*b, y if y1 is None else y1); n = max(1, round((B-A).length/step)); Z = Vector((0, 0, 1))
    [d.rod('det', A.lerp(B, i/n), A.lerp(B, i/n) + Z*h, r*1.15, mat, n=6) for i in range(n+1)]; [d.tube('det', [A + Z*h*q, (A+B)/2 + Z*(h*q - U(0, .02)), B + Z*h*q], r if q == 1 else r*.7, mat, 6 if q == 1 else 4) for q in [1] + [(i+1)/(mid+1) for i in range(mid)]]
def tubelamp(d, lamps, x, z, y, l=1.3, X=True, on=True, e=70): # 吸頂日光燈
    s = (l, .20, .09) if X else (.20, l, .09); d.box('det', (x, -z, y - .05), s, 'white', b=.015); [d.rod('det', g(x - (l/2-.08 if X else q), z - (q if X else l/2-.08), y - .12), g(x + (l/2-.08 if X else -q), z + (-q if X else l/2-.08), y - .12), .022, 'g_warm' if on else 'glass', n=6) for q in (-.05, .05)]; on and lamps.append((x, z, y - .28, e, 0))
def caged(d, lamps, x, z, y, nx, nz, on=True, e=46, col='g_warm'): # 艙壁燈：有鐵網的圓罩；(nx, nz) 朝外
    X = Matrix.Translation(g(x, z, y)) @ Vector((nx, -nz, 0)).to_track_quat('Z', 'Y').to_matrix().to_4x4(); d.cyl('det', (0, 0, 0), .13, .06, 'gun', X=X @ T((0, 0, .03)), n=14); d.ball('det', X @ Vector((0, 0, .11)), .085, col if on else 'glass', n=10); d.pre = X; [d.tube('det', [(math.cos(a)*.11, math.sin(a)*.11, .05), (math.cos(a)*.10, math.sin(a)*.10, .17), (0, 0, .215)], .009, 'gun', 4, bend=.05) for a in np.linspace(0, 6.28, 7)[:-1]]; d.torus('det', (0, 0, .13), .108, .009, 'gun', n=12, m=4); d.pre = Matrix(); on and lamps.append((x + nx*.34, z + nz*.34, y, e, 0))
def alarm(d, reds, x, z, y, nx, nz, e=34): # 紅色緊急燈
    X = Matrix.Translation(g(x, z, y)) @ Vector((nx, -nz, 0)).to_track_quat('Z', 'Y').to_matrix().to_4x4(); d.box('det', (0, 0, 0), (.26, .16, .10), 'gun', b=.02) if 0 else d.cyl('det', (0, 0, 0), .10, .08, 'gun', X=X @ T((0, 0, .04)), n=12); d.lathe('det', [(.075, .08), (.075, .17), (.05, .20), (0, .205)], 'g_alarm', X, 12); reds.append((x + nx*.36, z + nz*.36, y, e, 0, 'p', 0))
def sign(d, X, s, x, z, w, h, bg='navy', fg='bone', out=.04, sz=None): # 牆面座標上的橫式告示牌
    d.pre = X; d.box('det', (x, out, z), (w, .035, h), bg, b=.008); d.text('det', s, sz or min(h*.62, w/len(s)*.95), fg, Matrix(((1, 0, 0, x), (0, 0, 1, out + .022), (0, 1, 0, z), (0, 0, 0, 1)))); d.pre = Matrix()
def walls(k, d, lamps, reds, SG, styles, tears=()): # 鋼板牆：門框、窗框、門扇；styles[樣式] = (大面材質, 框的顏色)
    for n_, (ax, c, a, b, y, top, st, doors) in enumerate(SG):
        X = ax == 'x'; pt = (lambda t, o: (t, c + .25 + o)) if X else (lambda t, o: (c + .25 + o, t)); node, fr = styles[st]; sz = lambda l, t, h: (l, t, h) if X else (t, l, h)
        def W(u, v, y0, y1): v - u > .01 and y1 - y0 > .01 and (bx(k, node, u, c, v, c + .5, y0, y1, b=.012) if X else bx(k, node, c, u, c + .5, v, y0, y1, b=.012))
        B = lambda t, o, z, l, w, h, m, b=.012: d.box('det', (pt(t, o)[0], -pt(t, o)[1], z), sz(l, w, h), m, b=b)
        u = a
        for d0, d1, kind, h, sill in sorted(doors):
            W(u, d0, y - .1, top); W(d0, d1, y + h, top); sill and W(d0, d1, y - .1, y + sill); u = d1; m = (d0+d1)/2; w = d1-d0
            if st in tears: # 撞破的洞：外翻的鐵皮
                for s in (-1, 1):
                    for i in range(int(h/.34)): z = y + .2 + i*.34; q = d0 if s < 0 else d1; p = pt(q + s*.02, U(-.2, .2)); d.box('det', (p[0], -p[1], z), sz(U(.12, .34), .045, U(.3, .55)), 'rust', tuple(U(-.35, .35) for _ in range(3)), .008)
                for i in range(int(w/.36)): p = pt(d0 + .2 + i*.36, U(-.15, .15)); d.box('det', (p[0], -p[1], y + h - .02), sz(U(.3, .5), .045, U(.12, .4)), 'rust', tuple(U(-.35, .35) for _ in range(3)), .008)
                continue
            for q in (d0 - .03, d1 + .03): B(q, 0, y + (h + sill)/2, .13, .60, h - sill + .1, fr, .02)
            B(m, 0, y + h + .05, w + .2, .60, .14, fr, .02); B(m, 0, y + sill - .02 if sill else y + .012, w + .1, .60 if sill else .52, .06 if sill else .03, fr if sill else 'gun', .01)
            if kind == 'win': # 破玻璃
                for s in (-1, 1): d.add('det', [(*(lambda p: (p[0], -p[1]))(pt(q, 0)), z) for q, z in ((m + s*w/2, y + sill), (m + s*(w/2 - U(.25, .6)), y + sill), (m + s*w/2, y + sill + U(.4, .9)))]*2, [(0, -1, 0) if X else (1, 0, 0)]*3 + [(0, 1, 0) if X else (-1, 0, 0)]*3, [(0, 1, 2), (5, 4, 3)], 'glass')
            elif w < 2.6 or h < 2.6: # 打開貼牆的艙門：舷窗、手輪
                for s, o in ((RN.choice((-1, 1)), RN.choice((-1, 1))),):
                    t = m + s*(w/2 + .62)
                    if any(e0 - .15 < t + e*.5 < e1 + .15 for e0, e1, *_ in doors for e in (-1, 1)) or t - .5 < a + .3 or t + .5 > b - .3: continue
                    B(t, o*.31, y + 1.08, .96, .07, 2.05, fr, .03); B(t, o*.355, y + .60, .66, .02, .62, fr, .01); p = pt(t, o*.35); Y = Matrix.Translation(g(*p, y + 1.62)) @ T((0, 0, 0), (H, 0, 0) if X else (0, H, 0)); d.pre = Y; d.torus('det', (0, 0, 0), .17, .03, 'brass', n=18, m=6); d.cyl('det', (0, 0, 0), .15, .03, 'glass', n=18); d.torus('det', (0, -.62 if X else 0, 0) if X else (.62, 0, 0), .11, .014, 'steel', n=14, m=5); d.pre = Matrix()
        W(u, b, y - .1, top)
def car(d, x0, z0, x1, z1, y, col, van=False, flip=False, dead=True): # 泡了三十年的車
    L_ = x1-x0 > z1-z0; X = T(g((x0+x1)/2, (z0+z1)/2, y), (U(-.02, .02), U(-.02, .02), (H if L_ else 0) + (PI if flip else 0) + U(-.02, .02))); d.pre = X; w = 1.72
    d.side('det', [(-1.92, .30), (-1.94, .62), (-1.84, .78), (-.98, .90), (1.35, .92), (1.86, .86), (1.93, .60), (1.90, .30)] if not van else [(-1.92, .30), (-1.94, .70), (-1.80, .92), (1.90, .94), (1.93, .30)], w, col, b=.05)
    lo, hi = ((-1.05, 1.42), (-.42, 1.02)) if not van else ((-1.72, 1.88), (-1.20, 1.80)); T_ = 1.42 if not van else 1.50; z0_ = .88; wt = 1.22 if not van else 1.44; V = [(s*wb/2, q, z) for q, wb, z in ((lo[0], 1.60, z0_), (lo[1], 1.60, z0_), (hi[1], wt, T_ - .06), (hi[0], wt, T_ - .06)) for s in (-1, 1)]; P = [Vector(v) for v in V]
    for f, m in (((0, 1, 7, 6), 'glass'), ((3, 2, 4, 5), 'glass'), ((2, 0, 6, 4), 'glass'), ((1, 3, 5, 7), 'glass')): q = [P[i] for i in f]; nn = (q[1]-q[0]).cross(q[2]-q[1]).normalized(); d.add('det', q, [nn]*4, [(0, 1, 2, 3)], m)
    d.box('det', (0, (hi[0]+hi[1])/2, T_ - .035), (wt + .04, hi[1]-hi[0] + .10, .07), col, b=.03); [d.rod('det', P[a], P[b], .035, col, n=6) for a, b in ((0, 6), (1, 7), (2, 4), (3, 5))]; mid = (lo[0]+lo[1])/2 + .1; [d.rod('det', (s*.80, mid, z0_), (s*wt/2, (hi[0]+hi[1])/2 + .05, T_ - .06), .032, col, n=6) for s in (-1, 1)]
    for s in (-1, 1):
        for q in (-1.22, 1.22): d.cyl('det', (s*.76, q, .29), .30, .20, 'rubber', (0, H, 0), n=16); d.cyl('det', (s*.865, q, .30), .17, .03, 'chrome' if RN.random() < .6 else 'rust', (0, H, 0), n=12); d.torus('det', (s*.855, q, .32), .36, .035, 'black', (0, H, 0), 16, 5)
        d.box('det', (s*.865, .12, .58), (.012, .012, .5), 'black', b=.002); d.box('det', (s*.865, -.92, .58), (.012, .012, .5), 'black', b=.002); d.box('det', (s*.88, .30, .76), (.03, .16, .035), 'chrome', b=.008); d.box('det', (s*.94, -.92, .98), (.16, .10, .12), col, b=.02); d.box('det', (s*.60, -1.90, .64), (.34, .08, .15), 'bone', b=.02); d.box('det', (s*.66, 1.90, .68), (.26, .07, .14), 'verm', b=.02); d.box('det', (s*.86, 0, .36), (.05, 3.0, .07), 'black', b=.01)
    for q in (-1.94, 1.92): d.box('det', (0, q, .42), (1.70, .13, .17), 'black', b=.03); d.box('det', (0, q*1.036, .47), (.40, .02, .14), 'bone', b=.004)
    if dead:
        for _ in range(26): s = RN.choice((-1, 1)); d.ball('det', (s*U(.80, .87), U(-1.8, 1.8), U(.25, .7)), U(.02, .05), 'shell' if RN.random() < .7 else 'weed', n=5)
        for _ in range(4): a = U(-.7, .7); b = U(-1.7, 1.7); d.box('det', (a, b, .915 if -1 < b < 1.3 else .87), (U(.2, .5), U(.2, .5), .012), 'rust', (0, 0, U(0, 3)), .002)
        [d.tube('det', [(U(-.6, .6), q, T_ - .01), (U(-.7, .7), q + .2, T_ + .015), (U(-.8, .8), q + .5, T_ - .01)], .025, 'weed', 4) for q in (-.3, .1, .4)]
    d.pre = Matrix()
def reef(k, d, HF, skip, rocks, seed=4, sand=False, out=7, amp=.07): # 礁盤或沙洲；skip(x, z) 為真的格子不做；邊緣往海裡斜下去
    vid, V, N, F = {}, [], [], []; R = HF + out
    def hz(x, z):
        q = noise.fractal(Vector((x*.13, z*.13, seed)), 1, 2, 4)*amp + noise.noise(Vector((x*.55, z*.55, seed + 3)))*.025
        for a, b, r, h in rocks: t = math.hypot(x-a, z-b)/(r*2.2); q += max(0, 1-t)**2*.5
        e = max(abs(x), abs(z)) - HF; return min(.09, q - .04) if e <= 0 else min(.05, q) - .04 - e*.75 - e*e*.03
    def vt(i, j):
        if (i, j) not in vid: x, z = i - R, j - R; e = .5; vid[i, j] = len(V); V.append(g(x, z, hz(x, z))); N.append(Vector((hz(x-e, z) - hz(x+e, z), -(hz(x, z-e) - hz(x, z+e)), 2*e)).normalized())
        return vid[i, j]
    for j in range(2*R):
        for i in range(2*R):
            if not skip(i - R, j - R): F.append((vt(i, j+1), vt(i+1, j+1), vt(i+1, j), vt(i, j)))
    k.add('mud', V, N, F, 'white')
    for x, z, r, h in rocks: stone(d, 'det', g(x, z, h*.32), r*1.02, 'rock', (1, 1, h/r*.72), 24); [stone(d, 'det', g(x + math.cos(a)*r*1.05, z + math.sin(a)*r*1.05, .05), U(.2, .5), 'rock' if RN.random() < .7 else 'weed') for a in [U(0, 6.28) for _ in range(6)]]
def litter(d, n, free, HF): # 地上的碎石、海草、貝殼
    for _ in range(n):
        x, z = U(-HF, HF), U(-HF, HF)
        if not free(x, z): continue
        t = RN.random()
        if t < .42: stone(d, 'det', g(x, z, .02), .10 + RN.random()**2*.32, 'rock', (1, 1, .6), 8)
        elif t < .85:
            for q in range(5): a = U(0, 6.28); l = U(.25, .65); d.tube('det', [g(x, z, 0), g(x + math.cos(a)*l*.3, z + math.sin(a)*l*.3, l*.35), g(x + math.cos(a)*l, z + math.sin(a)*l, .06)], .022, 'weed', 4, bend=.2, seg=2)
        else: [d.ball('det', g(x + U(-.3, .3), z + U(-.3, .3), .02), .05, 'shell', (1, 1, .6), 5) for _ in range(4)]
def finish(k, d, lamps, reds, name, occ=None):
    os.makedirs(OUT, exist_ok=True); open(os.path.join(OUT, 'lamps.json'), 'w').write(json.dumps([[round(v, 2) for v in l[:4]] for l in lamps]))
    if not os.environ.get('CNT'): bake_all(k, d, lamps, reds, name, occ or (lambda: None), lit)
