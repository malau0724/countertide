# 海上風場：讀取 js/layout_wind.js，建出變電平台、風機基座、工作船與窄橋，烘出環境遮蔽（R）、白燈（G）、紅色警示燈（B）
# 用法：blender -b --factory-startup --python tools/build_wind.py -- <輸出資料夾> <貼圖資料夾> wind；FAST=1 先看草稿、CNT=1 只算面數
import sys, os; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from mapkit import *
L = load('wind'); HF = L['half']
def wind():
    k = Kit(1.0, 91); k.wear = False; d = KitV(1.6, 92); lamps, reds = [], []; C = Count(d); P = L['plat']; K = lambda q: [p for p in P if p[5] == q]
    # ── 水面下的沙洲 ──
    reef(k, d, HF, lambda x, z: any(p[0] <= x and p[2] >= x+1 and p[1] <= z and p[3] >= z+1 for p in K('barge')), [], 6, out=9, amp=.10)
    solid = lambda x, z: any(p[0]-.3 < x < p[2]+.3 and p[1]-.3 < z < p[3]+.3 for p in P + [[*r[:4]] for r in L['ramp']]); litter(d, 150, lambda x, z: not solid(x, z), HF - .5); C('沙洲')
    # ── 鋼構：平台、導管架、橋 ──
    def lattice(a, b, y, n=None, r=.11, mat='yellow'): # 一面桁架，從水底到平台底
        A, B = g(*a), g(*b); W = (B-A).length; n = n or max(1, round(W/4)); up = Vector((0, 0, 1)); lo, hi = -.3, y - .45
        for i in range(n + 1): p = A.lerp(B, i/n); d.rod('det', p + up*lo, p + up*hi, r*1.5, mat, n=9)
        for i in range(n): p, q = A.lerp(B, i/n), A.lerp(B, (i+1)/n); d.rod('det', p + up*(lo + .3), q + up*(hi - .1), r*.8, mat, n=6); d.rod('det', q + up*(lo + .3), p + up*(hi - .1), r*.8, mat, n=6)
        for i in range(n + 1): p = A.lerp(B, i/n); [d.ball('det', p + Vector((math.cos(t)*r*1.5, math.sin(t)*r*1.5, U(.1, 1.3))), U(.03, .07), 'shell' if RN.random() < .6 else 'weed', n=5) for t in [U(0, 6.28) for _ in range(7)]]
    def stubs(a, b, y, y1=None): # 被風浪打斷的欄杆：只剩矮柱和踢腳板，不擋人
        A, B = g(*a, y), g(*b, y if y1 is None else y1); u = (B-A); n = max(1, round(u.length/1.5)); X = T((A+B)/2 + Vector((0, 0, .07))) @ Matrix.Rotation(math.atan2(u.y, u.x), 4, 'Z') @ Matrix.Rotation(-math.atan2(u.z, math.hypot(u.x, u.y)), 4, 'Y'); d.box('det', (0, 0, 0), (u.length, .05, .16), 'yellow', b=.01) if 0 else (setattr(d, 'pre', X), d.box('det', (0, 0, 0), (u.length, .05, .16), 'yellow', b=.01), setattr(d, 'pre', Matrix()))
        for i in range(n + 1): p = A.lerp(B, i/n); h = U(.12, .42); d.rod('det', p, p + Vector((U(-.08, .08), U(-.08, .08), h)), .032, 'yellow', n=6)
    open_ = [[*r[:4]] for r in L['ramp']] + [p[:4] for p in P]
    def edges(x0, z0, x1, z1, y, me): # 平台四邊：沒接東西的地方才放矮柱
        for a, b in (((x0, z0), (x1, z0)), ((x0, z1), (x1, z1)), ((x0, z0), (x0, z1)), ((x1, z0), (x1, z1))):
            X = a[1] == b[1]; lo, hi = (a[0], b[0]) if X else (a[1], b[1]); fix = a[1] if X else a[0]; out = -.4 if fix == (z0 if X else x0) else .4; cut = []
            for q in open_:
                if q[:4] == list(me): continue
                s0, s1, t0, t1 = (q[0], q[2], q[1], q[3]) if X else (q[1], q[3], q[0], q[2])
                if t0 - .1 < fix + out < t1 + .1 and s1 > lo and s0 < hi: cut.append((max(lo, s0), min(hi, s1)))
            u = lo
            for s, e in sorted(cut) + [(hi, hi)]:
                if s - u > .6: stubs((u + .1, fix - out*.25) if X else (fix - out*.25, u + .1), (s - .1, fix - out*.25) if X else (fix - out*.25, s - .1), y)
                u = max(u, e)
    for x0, z0, x1, z1, y, kind in P:
        if kind == 'barge': continue
        slab(k, 'plate', x0, z0, x1, z1, y, .14, 2.5); d.box('det', ((x0+x1)/2, -(z0+z1)/2, y - .42), (x1-x0 - .5, .22, .5), 'gun', b=.03)
        for a, b, u, v in ((x0, z0, x1, z0 + .22), (x0, z1 - .22, x1, z1), (x0, z0, x0 + .22, z1), (x1 - .22, z0, x1, z1)): d.box('det', ((a+u)/2, -(b+v)/2, y - .38), (u-a, v-b, .46), 'yellow', b=.03)
        [d.box('det', (x, -(z0+z1)/2, y - .30), (.14, z1-z0 - .4, .30), 'gun', b=.02) for x in np.arange(x0 + 1.5, x1 - .5, 2)]; edges(x0, z0, x1, z1, y, [x0, z0, x1, z1])
        i = .35; [lattice(a, b, y) for a, b in (((x0+i, z0+i), (x1-i, z0+i)), ((x0+i, z1-i), (x1-i, z1-i)), ((x0+i, z0+i), (x0+i, z1-i)), ((x1-i, z0+i), (x1-i, z1-i)))]
    for r in L['ramp']:
        x0, z0, x1, z1, ax, h0, h1 = r; X = ax == 'x'; low = min(h0, h1) == 0; rampq(k, d, r, 'plate', None, None, 'yellow'); q = [(x0, z0, h0), (x1, z0, h1 if X else h0), (x1, z1, h1), (x0, z1, h0 if X else h1)]; f = [g(*p) - Vector((0, 0, .12)) for p in q]; m = (f[1]-f[0]).cross(f[3]-f[0]); m = -m if m.z > 0 else m; quad(k, 'plate', f if (f[1]-f[0]).cross(f[2]-f[1]).z < 0 else f[::-1], m.normalized())
        for s in (0, 1):
            a, b = (((x0, (z0, z1)[s]), (x1, (z0, z1)[s])) if X else (((x0, x1)[s], z0), ((x0, x1)[s], z1))); e = .12*(1, -1)[s]; a, b = ((a[0], a[1] + e), (b[0], b[1] + e)) if X else ((a[0] + e, a[1]), (b[0] + e, b[1])); A, B = g(*a, h0), g(*b, h1); n = max(2, round((B-A).length/2.2)); dn = Vector((0, 0, -.75)) if not low else Vector((0, 0, -.28))
            d.rod('det', A + dn, B + dn, .075, 'yellow', n=7); stubs(a, b, h0, h1) if not low else None
            for i in range(n): p, u, v = A.lerp(B, i/n), A.lerp(B, (i+1)/n), A.lerp(B, (i+.5)/n); low or (d.rod('det', p, v + dn, .045, 'yellow', n=5), d.rod('det', v + dn, u, .045, 'yellow', n=5))
            for i in range(1, n, 2): p = A.lerp(B, i/n); p.z > .8 and d.rod('det', Vector((p.x, p.y, -.3)), p, .11, 'yellow', n=8)
        if low: lo = (x0 if h0 == 0 else x1, (z0+z1)/2) if X else ((x0+x1)/2, z0 if h0 == 0 else z1); [d.torus('det', g(lo[0] + (0 if X else s*1.75), lo[1] + (s*1.75 if X else 0), 1.0), .34, .13, 'rubber', (0, 0, 0), 14, 6) for s in (-1, 1)]
    for p in K('bridge'): # 平橋底下的支柱
        X = p[2]-p[0] > p[3]-p[1]
    C('鋼構')
    # ── 工作船 ──
    for n_, (x0, z0, x1, z1, y, _) in enumerate(K('barge')):
        slab(k, 'plate', x0, z0, x1, z1, y, .2, 3.5)
        for a, b in (((x1, z0), (x0, z0)), ((x0, z1), (x1, z1)), ((x0, z0), (x0, z1)), ((x1, z1), (x1, z0))):
            X, W_ = frame(a, b); k.pre = d.pre = X; n = max(1, round(W_/3.5)); [k.box('hull', ((i+.5)*W_/n, -.12, y/2 - .3), (W_/n - .015, .24, y + .5), 'white', b=.02) for i in range(n)]; d.box('det', (W_/2, .02, y - .12), (W_, .12, .22), 'yellow', b=.03)
            for i in range(int(W_/2)): c = 1 + i*2; d.torus('det', (c, .14, y - .85), .32, .13, 'rubber', (H, 0, 0), 14, 6); [d.ball('det', (c + U(-.9, .9), .02, U(-.2, 1.2)), U(.03, .08), 'shell' if RN.random() < .6 else 'weed', (1, .6, 1), 5) for _ in range(7)]
            k.pre = d.pre = Matrix()
        edges(x0, z0, x1, z1, y, [x0, z0, x1, z1])
        for x in (x0 + .5, x1 - .5): # 自升式支腿：高高立在船角
            for z in ((z0 + .1, z1 - .1)): d.cyl('det', g(x, z + (-.75 if z < (z0+z1)/2 else .75), 9), .42, 20, 'yellow', n=16); [d.torus('det', g(x, z + (-.75 if z < (z0+z1)/2 else .75), q), .43, .04, 'rust', n=16, m=5) for q in np.arange(3, 19, 2.2)]; d.ball('det', g(x, z + (-.75 if z < (z0+z1)/2 else .75), 19.1), .12, 'g_alarm', n=8)
        cx, cz = (x0+x1)/2, (z0+z1)/2; s = -1 if n_ == 0 else 1 # 吊臂
        bx_, bz_ = (x1 + .9, cz - s*3.2) if n_ == 0 else (x0 - .9, cz + 3.6); d.cyl('det', g(bx_, bz_, 3), .7, 6.5, 'yellow', n=20); d.box('det', g(bx_, bz_, 6.6), (1.7, 1.6, 1.3), 'bone', b=.08); tip = g(bx_ + (6 if n_ == 0 else -4), bz_ + s*9, 17); root = g(bx_, bz_, 6.8)
        w = (tip-root).normalized(); o1 = w.cross(Vector((0, 0, 1))).normalized()*.45; o2 = w.cross(o1).normalized()*.45
        for t in ((o1+o2), (o1-o2), (-o1+o2), (-o1-o2)): d.rod('det', root + t, tip + t*.35, .06, 'yellow', n=6)
        for i in range(11): p, q = root.lerp(tip, i/11), root.lerp(tip, (i+1)/11); f0, f1 = 1 - .65*i/11, 1 - .65*(i+1)/11; [d.rod('det', p + a*f0, q + b*f1, .03, 'yellow', n=4) for a, b in ((o1+o2, o1-o2), (o1-o2, -o1-o2), (-o1-o2, -o1+o2), (-o1+o2, o1+o2))]
        d.rod('det', tip, tip - Vector((0, 0, 7)), .02, 'black', n=4); d.box('det', tip - Vector((0, 0, 7.2)), (.3, .3, .5), 'gun', b=.05); d.ball('det', tip, .15, 'g_alarm', n=8); reds.append((tip.x, -tip.y, tip.z - .4, 60, 0, 'p', 0))
    C('工作船')
    # ── 風機塔筒底座：門、樓梯、電纜（塔筒和葉片用遊戲裡的模型） ──
    for x, z, r, _ in L['tower']:
        d.lathe('det', [(2.62, 2.96), (2.62, 3.10), (2.36, 3.14), (2.34, 3.5)], 'steel', T(g(x, z)), 32); d.lathe('det', [(2.45, -.4), (2.45, 2.9)], 'yellow', T(g(x, z)), 32, smooth=True); [d.cyl('det', g(x + math.cos(a)*2.5, z + math.sin(a)*2.5, 3.16), .05, .09, 'gun', n=6) for a in np.linspace(0, 6.28, 37)[:-1]]
        sx, sz = (1 if x < 0 else -1), (1 if z < 0 else -1); a = math.atan2(sz, sx); X = T(g(x + math.cos(a)*2.2, z + math.sin(a)*2.2, 3), (0, 0, -a - H)); d.pre = X; d.box('det', (0, 0, 1.15), (1.3, .5, 2.3), 'gun', b=.06); d.box('det', (0, -.23, 1.1), (1.0, .1, 2.0), 'teal', b=.05); d.box('det', (0, -.29, 1.75), (.4, .03, .3), 'glass', b=.02); d.box('det', (0, -.30, 1.25), (.34, .02, .30), 'yellow', b=.004); d.box('det', (0, -.4, 2.45), (1.5, .6, .08), 'gun', b=.02); d.pre = Matrix()
        p = (x + math.cos(a)*2.9, z + math.sin(a)*2.9); d.ball('det', g(*p, 5.55), .10, 'g_white', n=10); d.rod('det', g(x + math.cos(a)*2.2, z + math.sin(a)*2.2, 5.6), g(*p, 5.65), .03, 'gun', n=6); lamps.append((*p, 5.3, 200, 0))
        for t in (a + 2.2, a - 2.2): q = (x + math.cos(t)*2.35, z + math.sin(t)*2.35); d.box('det', g(*q, 4.0), (.5, .34, 1.4), 'gray', (0, 0, -t + H), .03); d.box('det', g(x + math.cos(t)*2.55, z + math.sin(t)*2.55, 4.3), (.3, .02, .3), 'yellow', (0, 0, -t + H), .004); d.tube('det', [g(x + math.cos(t)*2.4, z + math.sin(t)*2.4, 3.3), g(x + math.cos(t)*2.8, z + math.sin(t)*2.8, 3.08), g(x + math.cos(t + .4)*3.8, z + math.sin(t + .4)*3.8, 3.06), g(x + math.cos(t + .5)*5, z + math.sin(t + .5)*5, 3.05)], .06, 'black', 7, bend=.4)
        for y in (6.2, 9.4): reds.append((x + math.cos(a)*2.9, z + math.sin(a)*2.9, y, 26, 0, 'p', 0)) if y < 7 else None; d.torus('det', g(x, z, y), 2.10, .05, 'verm' if y < 7 else 'gun', n=32, m=5)
    C('風機')
    # ── 控制室 ──
    ST = dict(shipw=('shipw', 'navy')); slab(k, 'floor', -4.6, -3.6, 4.6, 3.6, 4.505, .05, 2.4); walls(k, d, lamps, reds, L['seg'], ST)
    x0, z0, x1, z1, c = L['roof'][0]; bx(k, 'shipin', x0 + .02, z0 + .02, x1 - .02, z1 - .02, c, c + .12, b=.01); bx(k, 'plate', x0, z0, x1, z1, c + .88, c + 1, b=.02); [bx(k, 'shipw', a, b, u, v, c + .05, c + .95, b=.01) for a, b, u, v in ((x0, z0, x1, z0 + .1), (x0, z1 - .1, x1, z1), (x0, z0, x0 + .1, z1), (x1 - .1, z0, x1, z1))]
    [tubelamp(d, lamps, x, z, c, 1.3, True, on, 90) for x, z, on in ((-2.4, -1.6, 1), (2.4, -1.6, 1), (-2.4, 1.8, 0), (2.4, 1.8, 1))]; [caged(d, lamps, x, z, 7.1, nx, nz, True, 90) for x, z, nx, nz in ((2.6, -4.02, 0, -1), (-2.6, 4.02, 0, 1), (5.02, 1.6, 1, 0), (-5.02, -.4, -1, 0))]; [alarm(d, reds, x, z, 7.25, 0, nz, 60) for x, z, nz in ((1, -4.02, -1), (-1, 4.02, 1))]
    X, _ = frame((-5, 4), (5, 4)); sign(d, X, '離岸變電站', 7.6, 6.9, 2.6, .5, 'navy', 'bone'); X, _ = frame((5, -4), (-5, -4)); sign(d, X, '離岸變電站', 7.4, 6.95, 2.4, .46, 'navy', 'bone'); X, _ = frame((5, 4), (5, -4)); sign(d, X, '高壓危險', 6.6, 6.7, 1.7, .42, 'yellow', 'black')
    for x, z, w, X in ((-1.2, -3.32, 1.4, True), (3.6, -3.32, 1.2, True)): # 靠牆的儀表櫃，凸出很少
        d.box('det', (x, -z, 6.1), (w, .18, 1.1), 'gray', b=.02); [d.box('det', (x - w/2 + .2 + i*.28, -z - .10, 6.25 + (i % 2)*.2), (.18, .02, .14), RN.choice(('g_mint', 'g_warm', 'g_cool', 'glass')), b=.004) for i in range(int(w/.28))]
    for x, z, h_, r_ in ((-3.6, -2.6, 4.2, .05), (3.8, 2.8, 6.5, .07)): d.rod('det', g(x, z, 8.6), g(x, z, 8.6 + h_), r_, 'bone', r2=.02, n=8)
    d.lathe('det', [(0, -.1), (.5, 0), (.9, .3), (1.05, .6), (1.0, .62), (.85, .34), (.45, .08), (0, .02)], 'white', T((-1.5, 1.5, 9.8), (.7, 0, .5)), 22, smooth=True); d.rod('det', (-1.5, 1.5, 8.6), (-1.5, 1.5, 9.8), .08, 'gun', n=8); d.ball('det', g(3.8, 2.8, 15.2), .12, 'g_alarm', n=8); reds.append((3.8, 2.8, 14.8, 60, 0, 'p', 0)); rail(d, (-4.9, -3.9), (4.9, -3.9), 8.6, .9, 'yellow'); rail(d, (-4.9, 3.9), (4.9, 3.9), 8.6, .9, 'yellow')
    C('控制室')
    # ── 變壓器、電纜盤、標線、燈 ──
    for x0, z0, x1, z1, y, kind in L['cover']:
        w, dd = x1-x0, z1-z0; cx, cz = (x0+x1)/2, (z0+z1)/2
        if kind == 'xfmr':
            d.box('det', (cx, -cz, y + .95), (1.7, 2.3, 1.7), 'gray', b=.05); d.box('det', (cx, -cz, y + .08), (2.8, 2.8, .16), 'conc', b=.03); d.box('det', (cx, -cz, y + 1.86), (1.9, 2.5, .12), 'gray', b=.03)
            for s in (-1, 1): [d.box('det', (cx + s*1.15, -cz - 1.0 + i*.2, y + 1.0), (.55, .035, 1.35), 'gray', b=.008) for i in range(11)]; d.rod('det', (cx + s*1.15, -cz - 1.05, y + 1.62), (cx + s*1.15, -cz + 1.05, y + 1.62), .06, 'gray', n=8)
            for q in (-.7, 0, .7): d.lathe('det', [(.09, 1.9), (.16, 1.95), (.08, 2.0), (.15, 2.05), (.07, 2.1), (.14, 2.15), (.06, 2.2), (.03, 2.34), (0, 2.36)], 'wine', T((cx - .3, -cz + q, y)), 12)
            d.cyl('det', (cx + .5, -cz, y + 2.12), .22, 1.9, 'gray', (H, 0, 0), n=16); d.box('det', (cx, -cz - 1.17, y + 1.1), (.5, .03, .4), 'yellow', b=.004)
        elif kind == 'coil': # 電纜盤
            W_, D = max(w, dd), min(w, dd); d.pre = T(g(cx, cz, y), (0, 0, 0 if w >= dd else H)); n = max(1, round(W_/1.05))
            for i in range(n): q = -W_/2 + (i+.5)*W_/n; [d.cyl('det', (q + s*.36, 0, .52), .52, .06, 'oldwood', (0, H, 0), n=20) for s in (-1, 1)]; [d.torus('det', (q - .28 + j*.08, 0, .52), .36, .05, RN.choice(('black', 'black', 'verm')), (0, H, 0), 18, 5) for j in range(8)]
            d.pre = Matrix()
    rr = 3.8; px, pz = 25.4, .5; [d.box('det', g(px + math.cos(a)*rr, pz + math.sin(a)*rr, 4.507), (.42, .16, .012), 'yellow', (0, 0, -a + H), .001) for a in np.linspace(0, 6.28, 45)[:-1]]; [d.box('det', g(px + a, pz + b, 4.508), s, 'white', b=.001) for a, b, s in ((-1, 0, (.4, 3.2, .012)), (1, 0, (.4, 3.2, .012)), (0, 0, (1.8, .4, .012)))]; [(d.ball('det', g(px + math.cos(a)*4.6, pz + math.sin(a)*4.6, 4.56), .07, 'g_mint', n=8)) for a in np.linspace(.39, 6.67, 9)[:-1]]
    for x, z, y, sx in ((-9.6, -7.6, 4.5, 1), (9.6, 7.6, 4.5, -1), (30.6, -4.6, 4.5, -1), (30.6, 5.6, 4.5, -1), (-29.6, -3.6, 3, 1), (-5.6, -22.4, 2, 1), (7.6, 20.4, 2, -1), (-20.4, 5.6, 3, -1)): # 平台燈桿
        d.rod('det', g(x, z, y), g(x, z, y + 4.4), .07, 'yellow', r2=.05, n=10); d.box('det', g(x + sx*.35, z, y + 4.4), (.9, .09, .09), 'gun', b=.02); d.box('det', g(x + sx*.7, z, y + 4.32), (.44, .30, .10), 'gun', b=.02); d.box('det', g(x + sx*.7, z, y + 4.26), (.38, .24, .02), 'g_white', b=.004); lamps.append((x + sx*.7, z, y + 4.1, 230, 1))
    for x, z, y in [(p[0] + .15, p[1] + .15, p[4]) for p in K('wtg')] + [(p[2] - .15, p[3] - .15, p[4]) for p in K('wtg')]: d.rod('det', g(x, z, y), g(x, z, y + .8), .05, 'yellow', n=7); d.ball('det', g(x, z, y + .85), .09, 'g_alarm', n=8); reds.append((x, z, y + 1.0, 26, 0, 'p', 0))
    C('設備')
    # ── 遠處：倒下的風機、海纜浮標、礁岩 ──
    d.rod('det', (62, 34, -6), (58, 30, 17), 2.0, 'white', r2=1.75, n=22); d.rod('det', (57, 29, 15), (34, 58, -6), 1.6, 'white', r2=1.1, n=20); d.box('det', (40, 50, 1), (4, 8, 3.4), 'white', (.3, .2, .7), .3); [d.tube('det', [(40, 50, 2), (40 + math.cos(a)*9, 50 + math.sin(a)*9, 7), (40 + math.cos(a)*21, 50 + math.sin(a)*21, 3 + 5*math.sin(a*2))], .5, 'white', 8, bend=2) for a in (.4, 2.5, 4.6)]
    for _ in range(20): a = U(0, 6.28); r = U(46, 74); x, z = math.cos(a)*r, math.sin(a)*r; d.lathe('det', [(0, -.6), (.6, -.3), (.62, .2), (.2, .6), (.12, 1.5), (0, 1.55)], RN.choice(('verm', 'yellow')), T(g(x, z, 1.0), (U(-.2, .2), U(-.2, .2), 0)), 12); d.ball('det', g(x, z, 2.6), .1, 'g_alarm' if RN.random() < .5 else 'glass', n=6)
    C('遠處')
    finish(k, d, lamps, reds, 'wind')
if __name__ == '__main__':
    for w in WHAT.split(','): fresh(); globals()[w]()
