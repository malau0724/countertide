# 遠潮號渡輪：讀取 js/layout_ferry.js，建出擱在礁盤上的沉船，烘出環境遮蔽（R）、暖燈（G）、紅色緊急燈（B）
# 用法：blender -b --factory-startup --python tools/build_ferry.py -- <輸出資料夾> <貼圖資料夾> ferry；FAST=1 先看草稿、CNT=1 只算面數
import sys, os; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from mapkit import *
L = load('ferry'); HF = L['half']
def ferry():
    k = Kit(1.0, 81); k.wear = False; d = KitV(1.6, 82); lamps, reds = [], []; C = Count(d); ST = dict(shipw=('shipw', 'cream'), hull=('hull', 'rust'))
    # ── 礁盤與碎石 ──
    ship = lambda x, z, m=0: (-25 - m < x < 27 + m and abs(z) < 16 + m) or (-32 - m < x <= -25 and abs(z) < 16*math.sqrt(max(0, (x+32)/7)) + m)
    reef(k, d, HF, lambda x, z: -24 <= x < 26 and -15 <= z < 15, L['rock'])
    litter(d, 260, lambda x, z: not ship(x, z, .4) and not any(c[0]-.5 < x < c[2]+.5 and c[1]-.5 < z < c[3]+.5 for c in L['cont']), 31.5); C('礁盤')
    # ── 地板 ──
    slab(k, 'plate', 13, -16, 27, 16, 0, .3); hole = lambda x0, x1: [(r[0], r[1], r[2], r[3]) for r in L['ramp'] if x0 <= r[0] < x1]
    slab(k, 'carpet', 1, -15.6, 13, 15.6, 1.5, .3, cut=hole(1, 13)); slab(k, 'plank', -15, -16, 1, -13, 3, .3, 4); slab(k, 'plank', -15, 13, 1, 16, 3, .3, 4); slab(k, 'carpet', -15, -13, 1, 13, 3, .3)
    slab(k, 'plate', -25, -16, -15, 16, 4.5, .3, cut=hole(-18, -15))
    for x0, z0, x1, z1, h in [r[:5] for r in L['plat'][3:]]: slab(k, 'plate', x0, z0, x1, z1, h, .12); [d.rod('det', g(x, z, -.1), g(x, z, h - .1), .06, 'rust', n=8) for x in (x0 + .2, x1 - .2) for z in (z0 + .2, z1 - .2)]
    for r in L['ramp']:
        out = abs(r[1]) >= 16 or abs(r[3]) > 16; rampq(k, d, r, 'plate' if out or r[0] < -15 or r[0] > 9 else 'carpet', None if out else 'shipw', None if out else min(r[5], r[6]) - .1)
        if out: # 舷梯：兩側扶手與支撐
            for z in (r[1] + .08, r[3] - .08): rail(d, (r[0], z), (r[2], z), r[5], .95, 'white', 1.3, 1, y1=r[6])
            [d.rod('det', g(r[0] + t*(r[2]-r[0]), z, -.1), g(r[0] + t*(r[2]-r[0]), z, r[5] + t*(r[6]-r[5])), .05, 'rust', n=6) for t in (.2, .5, .8) for z in (r[1] + .2, r[3] - .2)]
    rail(d, (-15, -18.9), (-13, -18.9), 3, .95); rail(d, (-14.9, -18.9), (-14.9, -16), 3, .95); rail(d, (-2, 18.9), (1, 18.9), 3, .95); rail(d, (.9, 18.9), (.9, 16), 3, .95)
    # 高低差的立面
    def riser(x, y0, y1, cuts, f=1):
        u = -16
        for a, b in sorted(cuts) + [(16, 16)]: a > u and bx(k, 'shipw', min(x, x + .06*f), u, max(x, x + .06*f), a, y0, y1 - .01, b=.005); u = b
        d.box('det', (x + .03*f, 0, y1 - .06), (.10, 31.4, .05), 'yellow', b=.01) if not cuts else [d.box('det', (x + .03*f, -(a+b)/2, y1 - .06), (.10, b-a-.1, .05), 'yellow', b=.01) for a, b in zip([-16] + [q[1] for q in sorted(cuts)], [q[0] for q in sorted(cuts)] + [16])]
    riser(1, 1.4, 3, [(-8, -5), (5, 8)]); riser(-15, 2.9, 4.5, [(-15, -13), (-8, -5), (5, 8), (13, 15)])
    C('地板')
    # ── 牆、天花板 ──
    walls(k, d, lamps, reds, L['seg'], ST, ('hull',)); C('牆')
    for x0, z0, x1, z1, c in L['roof']:
        deckhead = c < 5.5; bx(k, 'shipin', x0 + .02, z0 + .02, x1 - .02, z1 - .02, c, c + .12, b=.01); bx(k, 'plate', x0, z0, x1, z1, c + .88, c + 1, b=.02)
        for a, b, u, v in ((x0, z0, x1, z0 + .1), (x0, z1 - .1, x1, z1), (x0, z0, x0 + .1, z1), (x1 - .1, z0, x1, z1)): bx(k, 'hull' if deckhead else 'shipw', a, b, u, v, c + .05, c + .95, b=.01)
        if deckhead: # 車輛甲板的樑
            for x in np.arange(x0 + 1, x1 - .2, 2): d.box('det', (x, -(z0+z1)/2, c - .13), (.14, z1-z0 - .1, .26), 'rust', b=.015)
            for z in np.arange(z0 + 2, z1 - .5, 4): d.box('det', ((x0+x1)/2, -z, c - .10), (x1-x0 - .1, .12, .2), 'gun', b=.015); d.tube('det', [g(x0 + .2, z + .5, c - .32), g((x0+x1)/2, z + .55, c - .36), g(x1 - .2, z + .5, c - .32)], .055, RN.choice(('verm', 'gray', 'teal')), 8)
    for a, b, u, v in ((17, -6.15, 25, -5.85), (17, 5.85, 25, 6.15), (16.85, -6, 17.15, 6), (24.85, -6, 25.15, 6)): d.box('det', ((a+u)/2, -(b+v)/2, 5.7), (u-a, v-b, 1.45), 'yellow', b=.04) # 艙口圍
    for s in (-1, 1): # 掀開一半的艙蓋
        d.box('det', (21, s*7.2, 7.0), (8.4, 2.6, .22), 'rust', (s*.42, 0, 0), .04); [d.box('det', (17.4 + i*1.8, s*7.2, 7.13), (.12, 2.5, .12), 'gun', (s*.42, 0, 0), .02) for i in range(5)]
    [d.tube('det', [g(x, z, 5.1), g(x + .1, z, 3.6), g(x - .05, z + .1, 2.7 + U(-.4, .4))], .02, 'gun', 5) for x, z in ((18, -5.6), (23.6, 5.7), (20.4, 5.7))]
    C('艙頂')
    # ── 船殼：客艙與船首甲板以下是紅褐色底漆，以上是白色 ──
    for z, s in ((-16, -1), (16, 1)):
        for a, b, h in [(-25 + i*3.3334, -25 + (i+1)*3.3334, 4.45) for i in range(3)] + [(-15 + i*4, -11 + i*4, 2.95) for i in range(4)] + [(1 + i*4, 5 + i*4, 1.45) for i in range(3)]:
            bx(k, 'hull', a + .006, min(z, z - s*.24), b - .006, max(z, z - s*.24), -.6, h, b=.012)
        d.box('det', (-7, -z - s*.03, 2.92), (16, .12, .14), 'cream', b=.02); d.box('det', (-20, -z - s*.03, 4.42), (10, .12, .14), 'cream', b=.02); d.box('det', (7, -z - s*.03, 1.42), (12, .12, .12), 'cream', b=.02); d.box('det', (20.2, -z - s*.03, 5.12), (13.6, .14, .16), 'cream', b=.02)
        for x in np.arange(-24, 26.5, 1.1): # 吃水線附近的藤壺與水草
            for _ in range(6): d.ball('det', g(x + U(-.5, .5), z + s*.02, U(0, 1.3)), U(.03, .09), 'shell' if RN.random() < .65 else 'weed', (1, .6, 1), 5)
        for x in np.arange(2, 13, 2.4): d.torus('det', (x, -z - s*.02, .9), .17, .03, 'rust', (H, 0, 0), 14, 5)
    X, W_ = frame((27, 16), (27, -16)); [d.box('det', (27.02, -s*10, 5.12), (.14, 11.8, .16), 'cream', b=.02) for s in (-1, 1)]; sign(d, X, '遠潮號', 16, 6.3, 5.6, 1.3, 'navy', 'bone', .1, 1.15); [d.rod('det', X @ Vector((q, .05, 5.3)), X @ Vector((q, .05, 6.9)), .06, 'rust', n=8) for q in (13.4, 18.6)]
    bx(k, 'plate', 27, -4, 31.4, 4, -.1, .05, b=.02); [d.box('det', (27.4 + i*.5, 0, .07), (.07, 7.4, .05), 'rust', b=.01) for i in range(8)] # 放下的尾門
    for s in (-1, 1): d.box('det', (29.1, s*4.02, .12), (4.6, .16, .3), 'yellow', b=.03); d.rod('det', (27, s*4.3, 4.7), (30.6, s*4.05, .3), .035, 'gun', n=6); d.box('det', (26.75, s*4.1, 2.6), (.62, .22, 5.2), 'yellow', b=.03); [d.box('det', (27.07, s*4.1, .4 + i*.6), (.02, .23, .28), 'black', b=.002) for i in range(8)]
    # 船首：曲面與甲板室
    TOP = 8.6; bow = lambda t, y, s: Vector((-32 + 7*t - (1-t)*max(0, y)/TOP*3.0, -s*(16*math.sqrt(t) + (.05 + .9*max(0, y/TOP)**1.8)*(1 - t*.92)), y)); ts = [(i/16)**2 for i in range(17)]; ys = np.linspace(-.6, TOP, 9)
    for s in (-1, 1):
        for node, y0, y1 in (('hull', -.6, 4.6), ('shipw', 4.6, TOP)):
            Y = np.linspace(y0, y1, 6); V, N, F = [], [], []
            for t in ts:
                for y in Y: t_ = max(t, .002); a = bow(min(1, t_ + .01), y, s) - bow(max(.0005, t_ - .01), y, s); b = bow(t_, y + .05, s) - bow(t_, y - .05, s); n = a.cross(b).normalized(); n = n if n.y*-s > 0 or (abs(n.y) < .01 and n.x < 0) else -n; V.append(bow(t, y, s)); N.append(n)
            for i in range(16):
                for j in range(5): f = (i*6+j, (i+1)*6+j, (i+1)*6+j+1, i*6+j+1); nn = (V[f[1]]-V[f[0]]).cross(V[f[2]]-V[f[0]]); F.append(f if nn.dot(N[f[1]]) > 0 else f[::-1])
            k.add(node, V, N, F, 'white')
        d.tube('det', [bow(t, TOP, s) + Vector((0, 0, .04)) for t in ts], .09, 'cream', 8); d.tube('det', [bow(t, 4.6, s) for t in ts], .07, 'cream', 8)
        P0, P1 = bow(.30, 6.6, s), bow(.62, 6.6, s); u = (P1-P0).normalized() * -s; up = (bow(.45, 7.2, s) - bow(.45, 6.0, s)).normalized(); n = u.cross(up); d.text('det', '遠潮號', 1.55, 'navy', Matrix(((u.x, up.x, n.x, 0), (u.y, up.y, n.y, 0), (u.z, up.z, n.z, 0), (0, 0, 0, 1))) if 0 else Matrix.Translation((P0+P1)/2 + n*.10) @ Matrix((u, up, n)).transposed().to_4x4())
        p = bow(.22, 5.2, s); d.cyl('det', p + Vector((0, -s*.02, 0)), .40, .2, 'rust', (H, 0, 0), n=18); d.rod('det', p + Vector((0, -s*.2, .3)), p + Vector((-.1, -s*.30, -2.1)), .11, 'rust', n=8); d.tube('det', [p + Vector((-.95, -s*.35, -1.5)), p + Vector((-.5, -s*.42, -2.2)), p + Vector((-.1, -s*.35, -2.35)), p + Vector((.4, -s*.35, -2.2)), p + Vector((.85, -s*.25, -1.5))], .12, 'rust', 8, bend=.3)
        for i in range(60): t = U(.02, 1); y = U(-.2, 1.4); d.ball('det', bow(t, y, s), U(.04, .10), 'shell' if RN.random() < .65 else 'weed', n=5)
    dk = [bow(t, TOP - .15, -1) for t in ts[::-1]] + [bow(t, TOP - .15, 1) for t in ts[1:]]; k.add('plate', dk, [(0, 0, 1)]*len(dk), [tuple(range(len(dk))) if sum(dk[i].x*dk[(i+1) % len(dk)].y - dk[(i+1) % len(dk)].x*dk[i].y for i in range(len(dk))) > 0 else tuple(range(len(dk)))[::-1]], 'white')
    bx(k, 'shipw', -25.2, -16, -25, 16, 4.4, TOP, b=.02); X, W_ = frame((-25, 16), (-25, -16)); d.pre = X; d.box('det', (16, .04, .15 + 4.4), (31.6, .1, .24), 'gun', b=.02); d.pre = Matrix()
    for c in (7, 25): d.pre = X; d.box('det', (c, .04, 5.6), (1.2, .1, 2.2), 'cream', b=.03); d.box('det', (c, .09, 5.55), (.92, .08, 1.95), 'teal', b=.05); d.torus('det', (c, .19, 5.6), .16, .02, 'steel', (H, 0, 0), 16, 6); d.pre = Matrix(); q = X @ Vector((c, 0, 0)); caged(d, lamps, q.x, -q.y, 7.0, 1, 0, True, 80)
    sign(d, X, '船首甲板', 16, 7.3, 3.4, .62, 'navy', 'bone', .06); [d.rod('det', X @ Vector((12 + e, .12, 4.5)), X @ Vector((12 + e, .12, 8.9)), .028, 'rust', n=6) for e in (-.22, .22)]; [d.rod('det', X @ Vector((11.78, .12, 4.8 + i*.32)), X @ Vector((12.22, .12, 4.8 + i*.32)), .018, 'rust', n=5) for i in range(12)]
    d.rod('det', (-28, 0, TOP - .2), (-28.4, .1, 17), .20, 'cream', r2=.10, n=12); d.rod('det', (-28.2, -2.2, 13.4), (-28.2, 2.2, 13.5), .07, 'cream', n=8); d.ball('det', (-28.4, .1, 17.1), .16, 'g_alarm', n=10); reds.append((-28.4, -.1, 16.7, 60, 0, 'p', 0)); [d.rod('det', (-28.35, .1, 16.4), p, .02, 'gun', n=4) for p in (bow(.9, TOP, 1), bow(.9, TOP, -1), bow(.03, TOP, 1))]; d.box('det', (-27.9, 0, 11.5), (.3, .5, .4), 'gun', b=.04); d.box('det', (-27.73, 0, 11.5), (.04, .4, .3), 'g_warm', b=.01); lamps.append((-27.0, 0, 11.4, 420, 0))
    C('船殼')
    # ── 上層建築：駕駛台、煙囪、桅杆、救生艇架 ──
    bx(k, 'shipw', -14, -9, -5, 9, 6.9, 9.8, b=.05); bx(k, 'plate', -14.6, -12, -4.4, 12, 9.8, 10.0, b=.03); bx(k, 'shipw', -13, -6, -7, 6, 10, 12.4, b=.05); bx(k, 'plate', -13.5, -6.5, -6.5, 6.5, 12.4, 12.55, b=.03)
    for y, x, w, l_, hw, hh in ((8.6, -14.05, 18, 9, 9.05, .8), (11.4, -13.05, 12, 6, 6.05, .7)): # 駕駛台窗
        for i in range(int(w/1.5)): z = -w/2 + .75 + i*1.5; d.box('det', (x, -z, y), (.08, 1.24, hh), 'g_win' if y > 10 and i in (3, 4) else 'glass', b=.02)
        for i in range(int(l_/1.5)): [d.box('det', (x + .8 + i*1.5, s*hw, y), (1.2, .08, hh), 'g_win' if (s, i) == (1, 1) else 'glass', b=.02) for s in (-1, 1)]
    for s in (-1, 1): rail(d, (-14.4, s*11.9), (-4.6, s*11.9), 10, .95); rail(d, (-14.8, s*12.9), (.8, s*12.9), 6.9, .95, 'white', 1.6)
    rail(d, (-14.4, -11.9), (-14.4, 11.9), 10, .95); rail(d, (.9, -12.9), (.9, 12.9), 6.9, .95, 'white', 1.8); rail(d, (12.9, -15.8), (12.9, 15.8), 6.7, .95, 'white', 1.8)
    d.lathe('det', [(0, 0), (1.75, 0), (1.45, 5.2), (1.3, 5.4), (1.1, 4.9), (0, 4.9)], 'verm', T((-1.6, 0, 6.9), (0, -.10, 0), (1.3, .95, 1)), 26); d.lathe('det', [(1.63, 2.5), (1.55, 3.9)], 'bone', T((-1.6, 0, 6.9), (0, -.10, 0), (1.32, .97, 1)), 26); d.torus('det', (-1.95, 1.62, 10.05), .36, .07, 'navy', (H, 0, 0), 20, 6); d.torus('det', (-1.95, -1.62, 10.05), .36, .07, 'navy', (H, 0, 0), 20, 6)
    d.rod('det', (-10, 0, 12.5), (-10.2, .2, 19), .18, 'cream', r2=.08, n=10); d.box('det', (-10.1, 0, 16.6), (.2, 3.4, .14), 'cream', b=.03); d.box('det', (-9.6, .1, 14.6), (.3, 2.6, .22), 'bone', (0, 0, .3), .05); d.ball('det', (-10.2, .2, 19.1), .15, 'g_alarm', n=10); reds.append((-10.2, -.2, 18.7, 60, 0, 'p', 0)); d.ball('det', (-8, 3.4, 13.2), .75, 'bone', n=16); [d.tube('det', [(-10.1, s*1.6, 16.6), (-5, s*1.0, 13.6), (.4, s*.4, 11.6)], .015, 'black', 4) for s in (-1, 1)]
    for s in (-1, 1): # 吊著的救生艇，高過人頭
        for x in (-11.5, -3.2): d.tube('det', [(x, s*12.6, 6.9), (x, s*12.8, 8.9), (x, s*14.2, 9.6), (x, s*14.9, 9.4)], .10, 'cream', 8, bend=.7); d.rod('det', (x, s*14.9, 9.4), (x, s*14.8, 7.5), .02, 'black', n=4)
        X = T((-7.35, s*14.75, 6.75), (.05*s, 0, .015)); V, N, F = [], [], []; m_, R_ = 14, 9
        for i in range(m_ + 1):
            q = -1 + 2*i/m_; w = 1.0*max(0, 1 - abs(q)**2.6)**.6 + .02
            for j in range(R_): a = PI*j/(R_-1); V.append((q*4.2, math.cos(a)*w, .55*abs(q)**3 - math.sin(a)*.95*(1 - abs(q)**3*.6) + .95)); N.append(Vector((q**3*.8, math.cos(a), -math.sin(a) - .05)).normalized())
        for i in range(m_):
            for j in range(R_-1): F.append((i*R_+j, i*R_+j+1, (i+1)*R_+j+1, (i+1)*R_+j))
        F = [f if (V_ := [Vector(V[t]) for t in f]) and (V_[1]-V_[0]).cross(V_[2]-V_[0]).dot(N[f[0]]) >= 0 else f[::-1] for f in F]; d.add('det', V, N, F, 'verm', X); d.add('det', [(q*4.1, e*(1.0*max(0, 1-abs(q)**2.6)**.6), .95 + .55*abs(q)**3 + (.42 if e == 0 else 0)) for q in np.linspace(-1, 1, 9) for e in (-1, 0, 1)], [Vector((0, e, .9)).normalized() for q in range(9) for e in (-1, 0, 1)], [f for i in range(8) for f in ((i*3, i*3+3, i*3+4, i*3+1), (i*3+1, i*3+4, i*3+5, i*3+2))], 'bone', X)
    for x, z in ((4, -10), (4, 0), (4, 10), (10, -6), (10, 6)): d.lathe('det', [(.36, 0), (.36, .9), (.40, .95), (.60, 1.35), (.60, 1.5), (0, 1.72)], 'cream', T((x, -z, 6.7)), 16)
    C('上層')
    # ── 車輛甲板 ──
    cols = ['verm', 'bone', 'tealcar', 'gray', 'ochre', 'steel', 'navy', 'white']; n = 0
    for x0, z0, x1, z1, y, kind in L['cover']:
        w, dd = x1-x0, z1-z0; cx, cz = (x0+x1)/2, (z0+z1)/2
        if kind == 'car': car(d, x0, z0, x1, z1, y, cols[n], n in (3, 6), n % 2); n += 1
        elif kind == 'table': # 圓桌：桌布、盤子、四張椅子
            X = T(g(cx, cz, y)); d.lathe('det', [(.62, .12), (.66, .30), (.70, .60), (.74, .745), (.72, .765), (0, .765)], 'linen', X, 18, smooth=False); d.cyl('det', (cx, -cz, y + .06), .30, .1, 'gun', n=14); d.lathe('det', [(.02, .765), (.035, .80), (.03, .92), (.05, .99), (0, .99)], 'brass', X, 8)
            for a in (.2, 1.8, 3.4, 5.0): r = .42; q = X @ Vector((math.cos(a)*r, math.sin(a)*r, .775)); d.cyl('det', q, .13, .015, 'white', n=12); (RN.random() < .5) and d.cyl('det', q + Vector((.12, .14, .05)), .035, .10, 'glass', n=8)
            for a in (.785, 2.356, 3.927, 5.498): d.pre = X @ T((math.cos(a)*.93, math.sin(a)*.93, 0), (0, 0, a - H + U(-.25, .25))); d.box('det', (0, 0, .45), (.42, .42, .07), 'wine', b=.03); d.box('det', (0, .20, .74), (.42, .05, .44), 'wine', b=.02); [d.rod('det', (s*.18, q, 0), (s*.18, q, .45 if q < 0 else .96), .018, 'oldwood', n=5) for s in (-1, 1) for q in (-.18, .20)]; d.pre = Matrix()
        elif kind == 'buffet':
            d.box('det', (cx, -cz, y + .42), (w - .1, dd - .16, .84), 'oldwood', b=.02); d.box('det', (cx, -cz, y + .90), (w, dd, .08), 'steel', b=.02); [d.box('det', (x0 + .5 + i, -cz + s*(dd/2 - .06), y + .42), (.86, .04, .66), 'wine', b=.01) for i in range(int(w)) for s in (-1, 1)]
            for i in range(6): q = x0 + .5 + i; d.box('det', (q, -cz, y + .955), (.78, .62, .05), 'chrome', b=.015); d.box('det', (q, -cz, y + .97), (.68, .52, .04), RN.choice(('black', 'rust', 'weed')), b=.01); (i % 3 == 1) and d.ball('det', (q, -cz, y + .97), .30, 'steel', (1.1, .8, .8), 22, lo=0)
        elif kind == 'bunk': # 上下鋪
            for h in (.42, 1.30): d.box('det', (cx, -cz, y + h), (.96, 1.96, .10), 'cream', b=.02); d.box('det', (cx, -cz, y + h + .12), (.84, 1.84, .15), 'mattress', (0, 0, U(-.03, .03)), .05); d.box('det', (cx + U(-.05, .05), -cz + .68, y + h + .24), (.6, .36, .12), 'linen', (0, 0, U(-.2, .2)), .05); d.box('det', (cx, -cz - .45, y + h + .21), (.88, .9, .06), RN.choice(('wine', 'navy', 'linen')), (0, U(-.05, .05), U(-.08, .08)), .025)
            [d.rod('det', (cx + a, -cz + b, y), (cx + a, -cz + b, y + 1.78), .03, 'steel', n=6) for a in (-.45, .45) for b in (-.96, .96)]; s = -1 if cx > -7 else 1; [d.rod('det', (cx + s*.49, -cz - .9, y + .3 + i*.3), (cx + s*.49, -cz - .5, y + .3 + i*.3), .016, 'steel', n=5) for i in range(5)]
        elif kind == 'sofa':
            d.box('det', (cx, -cz, y + .22), (w, dd - .04, .38), 'navy', b=.05); [d.box('det', (x0 + .5 + i, -cz - .10, y + .47), (.95, .72, .16), 'wine', b=.06) for i in range(3)]; d.box('det', (cx, -cz + .38, y + .68), (w, .22, .62), 'wine', b=.07); [d.box('det', (cx + s*(w/2 - .09), -cz - .05, y + .52), (.18, .82, .26), 'navy', b=.05) for s in (-1, 1)]
        elif kind == 'winch':
            d.box('det', (cx, -cz, y + .10), (1.9, 1.8, .2), 'rust', b=.03); d.cyl('det', (cx, -cz, y + .66), .40, 1.1, 'gun', (H, 0, 0), n=20); [d.torus('det', (cx, -cz - .45 + i*.1, y + .66), .42, .05, 'rope', (H, 0, 0), 20, 5) for i in range(10)]; [d.cyl('det', (cx, -cz + s*.62, y + .66), .54, .08, 'teal', (H, 0, 0), n=22) for s in (-1, 1)]; d.box('det', (cx + .5, -cz + .80, y + .55), (.7, .22, .7), 'teal', b=.04); d.tube('det', [(cx, -cz, y + 1.10), (cx + 1.1, -cz + .1, y + .5), (cx + 1.6, -cz + .3, y + .05)], .045, 'rope', 6, bend=.3)
        elif kind == 'rail': # 舷牆
            bx(k, 'shipw', x0, z0, x1, z1, y, y + .94, b=.02); d.box('det', (cx, -cz, y + .97), (w + .04, dd + .10, .07), 'oldwood', b=.02); [d.box('det', (q, -cz, y + .12), (.5, dd + .03, .14), 'black', b=.02) for q in np.arange(x0 + 1.5, x1 - .5, 3)]
    for x in (14.6, 20, 25.4): d.box('det', (x, 0, .006), (.12, 30, .01), 'yellow', b=.001) if x != 20 else None
    for z in (-12.4, -7.6, -5.6, -.6, .6, 4.4, 7.5, 11.6): d.box('det', (20.5, -z, .006), (12, .10, .01), 'yellow', b=.001)
    for x, z, on in ((16, -10, 1), (22, -14, 1), (22, -7.6, 0), (16, 10, 1), (22, 14, 0), (24, 9, 1), (15.2, 0, 1)): tubelamp(d, lamps, x, z, 4.9, 1.4, True, on, 110)
    for s in (-1, 1): # 肋骨
        for x in np.arange(14.4, 26.3, 1.5):
            if not ((18.6 < x < 22.4) if s < 0 else (17.6 < x < 21.4)): d.box('det', (x, -s*15.36, 2.6), (.12, .26, 5.1), 'rust' if RN.random() < .4 else 'ship', b=.015)
    X, W_ = frame((13.5, 16), (13.5, -16)); [sign(d, X, t, c, z, w, h, b, f) for t, c, z, w, h, b, f in (('車輛甲板', 16, 4.3, 3.6, .8, 'yellow', 'black'), ('餐廳', 5.5, 4.45, 1.7, .56, 'navy', 'bone'), ('餐廳', 26.5, 4.45, 1.7, .56, 'navy', 'bone'), ('熄火 拉手煞車', 21.4, 2.5, 2.3, .42, 'bone', 'verm'))]
    for z in (-13, 13): alarm(d, reds, 13.52, z, 3.9, 1, 0, 60)
    for z in (-7, -2, 3, 7.4): d.cyl('det', (13.62, -z, 1.0), .11, .5, 'verm', n=12); d.box('det', (13.55, -z, 1.5), (.06, .4, .4), 'verm', b=.02); d.torus('det', (13.62, -z, 1.5), .13, .035, 'bone', (0, H, 0), 14, 6)
    C('車輛甲板')
    # ── 餐廳 ──
    for x in (3, 7, 11): d.box('det', (x, 0, 5.62), (.24, 31, .16), 'oldwood', b=.03)
    for z in (-10, 0, 10): d.box('det', (7, -z, 5.62), (11.8, .24, .16), 'oldwood', b=.03)
    for x, z, on in ((5, -5, 1), (9, -13, 1), (5, 5, 1), (9, 13, 0), (9.4, -5, 0), (9.4, 5, 1), (4.6, 13, 1), (4.6, -13, 0)): # 圓環吊燈
        d.rod('det', g(x, z, 5.6), g(x, z, 4.7), .02, 'brass', n=6); d.torus('det', g(x, z, 4.6), .52, .035, 'brass', n=22, m=6); [(d.ball('det', g(x + math.cos(a)*.52, z + math.sin(a)*.52, 4.68), .085, 'g_warm' if on else 'bone', n=9), d.rod('det', g(x, z, 4.8), g(x + math.cos(a)*.52, z + math.sin(a)*.52, 4.6), .012, 'brass', n=4)) for a in np.linspace(0, 6.28, 7)[:-1]]; on and lamps.append((x, z, 4.35, 150, 0))
    X, W_ = frame((1.06, 16), (1.06, -16)); sign(d, X, '海濤廳', 16, 4.55, 3.0, .85, 'wine', 'brass'); [sign(d, X, '客艙', c, 5.62, 1.4, .34, 'navy', 'bone', .03) for c in (9.5, 22.5)]; d.pre = X; d.box('det', (16, .04, 3.75), (7.2, .06, .5), 'oldwood', b=.02)
    for i in range(3): c = 12.7 + i*3.3; d.box('det', (c, .05, 3.35 - .1), (2.5, .07, 1.05), 'brass', b=.03); d.box('det', (c, .085, 3.25), (2.3, .03, .88), ('navy', 'tealcar', 'teal')[i], b=.006); [d.tube('det', [(c - 1.05, .105, 3.0 + q*.16), (c - .4, .105, 3.10 + q*.16), (c + .2, .105, 3.0 + q*.15), (c + 1.05, .105, 3.09 + q*.16)], .014, 'bone', 4, bend=.3) for q in range(4)]
    d.pre = Matrix()
    for s in (-1, 1): # 靠船殼的護牆板、壁燈、救生圈
        for x in np.arange(1.7, 12.9, 1.0): d.box('det', (x, -s*15.46, 1.96), (.86, .06, .84), 'oldwood', b=.012) if not any(a - .3 < x < b + .3 for a, b in ((4, 6), (8, 10))) else d.box('det', (x, -s*15.46, 1.92), (.86, .06, .76), 'oldwood', b=.012)
        for x in (2.6, 7, 11.6): caged(d, lamps, x, s*15.48, 3.7, 0, -s, x != 7, 50)
    for z in (-13.6, 0, 13.6): alarm(d, reds, 12.98, z, 4.6, -1, 0, 50)
    X, W_ = frame((13, -16), (13, 16)); [sign(d, X, '車輛甲板', c, 5.35, 1.9, .38, 'yellow', 'black', .03) for c in (5.5, 26.5)]; sign(d, X, '逃生路線往船首', 16, 3.4, 3.2, .5, 'teal', 'bone')
    d.box('det', (12.7, 4, 1.5 + .95), (.5, 1.2, 1.9), 'chrome', b=.04) if 0 else None
    C('餐廳')
    # ── 客艙、走廊、交誼廳 ──
    for z, on in ((-6.5, (1, 0, 1)), (6.5, (0, 1, 1))):
        for i, x in enumerate((-12.4, -7.4, -2.2)): tubelamp(d, lamps, x, z, 5.88, 1.2, True, on[i], 60)
        for q in (-1.35, -1.2): d.tube('det', [g(-14.4, z + q, 5.74), g(-7, z + q, 5.72), g(.4, z + q, 5.74)], .045, 'cream' if q < -1.3 else 'verm', 7)
        for s, w in ((-1, z - 1.5), (1, z + 1.5)): # 扶手
            for a, b in ((-14.3, -13.2), (-10.8, -9.2), (-5.8, -4.2), (-1.8, .3)): d.rod('det', g(a, w - s*.10, 3.95), g(b, w - s*.10, 3.95), .028, 'oldwood', n=7)
    for x, z in ((-12.4, -10.6), (-2.3, -10.6), (-12.4, 10.6), (-2.3, 10.6)): tubelamp(d, lamps, x, z, 5.88, .8, False, (x, z) != (-12.4, 10.6), 46); s = 1 if z > 0 else -1; d.box('det', (-10.62 if x < -7 else -4.9, -(z + s*.6), 3.85), (.26, .5, .16), 'white', b=.05); d.box('det', (-10.53 if x < -7 else -4.98, -(z + s*.6), 4.65), (.03, .44, .6), 'chrome', b=.01); d.box('det', (x, -(s*9.06), 5.3), (.9, .1, .3), 'cream', b=.02)
    for z in (-10.6, 10.6): tubelamp(d, lamps, -7.6, z, 5.88, 1.3, True, True, 80); s = 1 if z > 0 else -1; [d.box('det', (x, -(z + s*0), 3.0 + .5), (.01, .01, .01), 'cream') if 0 else None for x in ()]
    for x, z, on in ((-11.5, -2.2, 1), (-3.4, -2.2, 0), (-11.5, 2.2, 0), (-3.4, 2.2, 1), (-7.4, 0, 1)): tubelamp(d, lamps, x, z, 5.88, 1.3, True, on, 80)
    for fr_, to, ts_ in (((-14.5, -8.5), (.5, -8.5), (('301', 2.5 + .0, .5), ('登船口', 7.0, 1.2), ('303', 11.9, .5))), ((.5, 8), (-14.5, 8), (('304', 3.1, .5), ('登船口', 8.0, 1.2), ('302', 12.6, .5)))):
        pass
    X1, _ = frame((-14.5, -8), (.5, -8)); X2, _ = frame((.5, 8), (-14.5, 8)); X3, _ = frame((.5, -5), (-14.5, -5)); X4, _ = frame((-14.5, 5), (.5, 5))
    for X, S in ((X1, (('301', 1.95, .5), ('登船口', 7.0, 1.3), ('303', 11.9, .5))), (X2, (('304', 3.1, .5), ('登船口', 8.0, 1.3), ('302', 13.05, .5))), (X3, (('交誼廳', 3.5, 1.1), ('交誼廳', 12.5, 1.1))), (X4, (('交誼廳', 2.5, 1.1), ('交誼廳', 11.5, 1.1)))): [sign(d, X, t, c, 5.62, w, .30, 'navy', 'bone', .03) for t, c, w in S]
    X, _ = frame((.5, -4.5), (-14.5, -4.5)) if 0 else frame((-14.5, -4.5), (.5, -4.5)); sign(d, X, '旅客服務', 7.6, 5.2, 2.6, .5, 'navy', 'brass'); d.pre = X; d.box('det', (7.6, .05, 4.2), (2.6, .06, 1.3), 'oldwood', b=.02); d.box('det', (7.6, .085, 4.2), (2.4, .02, 1.1), 'tealcar', b=.004); [d.tube('det', [(6.5 + U(0, .3), .10, 3.8 + i*.17), (7.4, .10, 3.9 + i*.17 + U(-.1, .1)), (8.7, .10, 3.85 + i*.15)], .009, 'bone', 4, bend=.2) for i in range(5)]; d.pre = Matrix() # 航線圖
    X, _ = frame((.5, 4.5), (-14.5, 4.5)); d.pre = X; d.cyl('det', (7.5, .06, 5.1), .34, .08, 'brass', (H, 0, 0), n=24); d.cyl('det', (7.5, .105, 5.1), .30, .02, 'bone', (H, 0, 0), n=24); d.box('det', (7.5, .125, 5.18), (.02, .01, .2), 'black', b=.001); d.box('det', (7.42, .125, 5.05), (.2, .01, .02), 'black', (0, .4, 0), .001); d.pre = Matrix() # 停在出事時間的鐘
    for x, z, nx, nz in ((-14.98 + .5, -6.5, 1, 0), (-14.48, 6.5, 1, 0), (.48, -4.0, -1, 0), (.48, 4.0, -1, 0)): alarm(d, reds, x, z, 5.66, nx, nz, 40)
    for s in (-1, 1): # 甲板走道：外牆的燈、救生圈、救生衣箱、長椅
        for x, on in ((-14.2, 0), (-10, 1), (-5, 1), (-1, 1)): caged(d, lamps, x, s*13.02 if s > 0 else -13.02, 5.3, 0, s, on, 80)
        for x in (-5.0, -10.0): d.torus('det', (x, -s*13.09, 4.3), .30, .075, 'verm', (H, 0, 0), 22, 8); [d.torus('det', (x + math.cos(a)*.30, -s*13.09, 4.3 + math.sin(a)*.30), .078, .012, 'bone', (0, -a, 0), 10, 4) for a in (.785, 2.356, 3.927, 5.498)]
        X, _ = frame((.5, -13), (-14.5, -13)) if s < 0 else frame((-14.5, 13), (.5, 13)); sign(d, X, '遠潮號', 7.5, 5.62, 2.0, .36, 'navy', 'bone', .03)
    for x, z, r in ((-14.0, -13.9, 0), (.2, 13.8, 0)): d.box('det', g(x, z - (0 if z < 0 else 0), 3.0 + .01), (.02, .02, .02), 'cream')
    C('客艙')
    # ── 船首甲板與外面 ──
    for z in (-6.5, 6.5): caged(d, lamps, -14.98 - .02, z + 2.1*(1 if z > 0 else -1), 5.4, -1, 0, True, 90)
    X, _ = frame((-15, -13), (-15, 13)); [sign(d, X, '客艙', c, 5.62, 1.4, .34, 'navy', 'bone', .03) for c in (6.5, 19.5)]
    for x, z in ((-17, -14.6), (-24.2, -14.4), (-24.2, 14.8), (-19, 14.9)): d.cyl('det', g(x, z, 4.72), .17, .44, 'gun', n=14); d.cyl('det', g(x, z, 4.98), .24, .08, 'gun', n=14)
    rr = 3.4; [d.box('det', g(-20.8 + math.cos(a)*rr, 1 + math.sin(a)*rr, 4.506), (.36, .10, .01), 'yellow', (0, 0, -a + H), .001) for a in np.linspace(0, 6.28, 41)[:-1]]; [d.box('det', g(-20.8 + a, 1 + b, 4.507), s, 'yellow', b=.001) for a, b, s in ((-.8, 0, (.3, 2.4, .01)), (.8, 0, (.3, 2.4, .01)), (0, 0, (1.4, .3, .01)))]
    boat = grab(BP.s_boat)
    for x, z, t in L['boat']: merge(d, 'det', boat, T(g(x, z, 0), (0, 0, H if t else 0)))
    for x, z, a, y in ((-40, -14, 1.2, -1.9), (38, 20, .4, -2.6)): merge(d, 'det', boat, T(g(x, z, y), (.25, .1, a)))
    for _ in range(26): # 散落的行李與漂流物
        a = U(0, 6.28); r = U(19, 31); x, z = math.cos(a)*r, math.sin(a)*r
        if ship(x, z, 1.2) or abs(x) > 31 or any(math.hypot(x-q[0], z-q[1]) < q[2] + .8 for q in L['rock']) or any(c[0]-1 < x < c[2]+1 and c[1]-1 < z < c[3]+1 for c in L['cont']): continue
        d.box('det', g(x, z, .14), (.6, .22, .42), RN.choice(('wine', 'navy', 'oldwood', 'teal')), (H + U(-.2, .2), U(-.1, .1), U(0, 3)), .05) if RN.random() < .5 else d.box('det', g(x, z, .05), (U(.6, 1.6), .5, .05), 'rust', (U(-.1, .1), U(-.1, .1), U(0, 3)), .01)
    for x, z, r_ in ((-70, -34, 9), (-58, -60, 6), (66, 40, 8), (58, 62, 5), (74, -52, 11), (-62, 58, 7), (44, -48, 4)): stone(d, 'det', g(x, z, -4), r_, 'rock', (1, .8, .75), 18)
    [stone(d, 'det', g(-30 + i*9 + U(-3, 3), 118 + U(-4, 4), -3), U(8, 13), 'rock', (1.3, .7, .55), 12) for i in range(9)]; [d.box('det', g(-22 + i*4.1 + U(-1, 1), 106 + U(-3, 3), U(2.2, 5)), (.7, .2, .5), 'g_win', b=.01) for i in range(16)] # 遠方的燈下村
    C('外面')
    finish(k, d, lamps, reds, 'ferry')
if __name__ == '__main__':
    for w in WHAT.split(','): fresh(); globals()[w]()
