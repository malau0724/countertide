# 海底隧道：讀取 js/layout_tunnel.js，建出兩條車道、維修廊道與通風井，烘出環境遮蔽（R）、鈉燈（G）、紅色警示燈（B）
# 用法：blender -b --factory-startup --python tools/build_tunnel.py -- <輸出資料夾> <貼圖資料夾> tunnel；FAST=1 先看草稿、CNT=1 只算面數
import sys, os; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from mapkit import *
L = load('tunnel'); HF = L['half']
def tunnel():
    k = Kit(1.0, 101); k.wear = False; d = KitV(1.6, 102); lamps, reds = [], []; C = Count(d); TOP = 6
    # ── 路面、路緣、標線 ──
    slab(k, 'floor', -46, -16, 46, -4, 0, .3, 4); slab(k, 'floor', -46, 4, 46, 16, 0, .3, 4); slab(k, 'floor', -8, -20, 8, -16, 0, .3, 4); slab(k, 'floor', -7, 16, 7, 19, 0, .3, 3.5)
    for a, b in ((-46, -34), (-27, -22), (22, 27), (34, 46)): slab(k, 'floor', a, -4, b, 4, 0, .3, 4)
    for z in (-10, 10): # 車道虛線與箭頭
        for x in range(-44, 45, 5): d.box('det', (x, -z, .006), (2.2, .14, .01), 'bone', b=.001)
    for z in (-15.2, -4.9, 4.9, 15.2):
        for a, b in (((-46, -8), (-8, 8), (8, 46)) if z == -15.2 else ((-46, -7), (7, 46)) if z == 15.2 else ((-46, -34), (-34, -27), (-22, -14.2), (-10.8, -2.2), (1.2, 10.8), (14.2, 22), (27, 34), (34, 46))): d.box('det', ((a+b)/2, -z, .006), (b-a-.1, .12, .01), 'yellow', b=.001)
    for s, z in ((1, -12.8), (-1, 12.8)): # 路面箭頭
        for x in (-26, 0, 26): d.box('det', (x, -z, .007), (2, .16, .01), 'bone', b=.001); [d.box('det', (x + s*.85, -z + e*.28, .007), (.8, .16, .01), 'bone', (0, 0, -e*s*.7), .001) for e in (-1, 1)]
    C('路面')
    # ── 側牆：每 4 公尺一節混凝土環片，下半部白色牆磚 ──
    def side(a, b, gaps=(), tile=True): # 沿著 a→b 的牆，正面朝外（法線側）
        X, W_ = frame(a, b); k.pre = d.pre = X; n = max(1, round(W_/4)); s = W_/n
        for i in range(n):
            c = (i+.5)*s; k.box('liner', (c, -.16, TOP/2), (s - .02, .32, TOP + .2), 'white', b=.02)
            if tile: k.box('tile', (c, .02, 1.55), (s - .05, .05, 2.3), 'white', b=.008); d.box('det', (c, .05, 2.74), (s, .07, .10), 'verm', b=.015)
            d.box('det', (c, .05, .22), (s, .12, .44), 'conc', b=.03); d.box('det', (i*s, .06, TOP/2), (.26, .18, TOP), 'conc', b=.03)
            d.box('det', (c, .10, 4.3), (s, .22, .05), 'steel', b=.01); [d.tube('det', [(i*s, .08 + q*.05, 4.37 + (q % 2)*.03), (c, .08 + q*.05, 4.36), (i*s + s, .08 + q*.05, 4.37 + (q % 2)*.03)], .022, ('black', 'black', 'verm', 'gray')[q], 5) for q in range(4)]
            for _ in range(3): d.ball('det', (c + U(-1.8, 1.8), .06, U(.1, 1.0)), U(.03, .08), 'shell' if RN.random() < .6 else 'weed', (1, .5, 1), 5)
            if RN.random() < .35: q = c + U(-1, 1); d.tube('det', [(q, .05, TOP), (q + .1, .07, 3.5), (q - .05, .06, U(.6, 2))], .035, 'weed', 5)
        k.pre = d.pre = Matrix(); return X, W_
    # frame 的外側＝朝向車道
    N = [side((-8, -16), (-46, -16)), side((46, -16), (8, -16))] if 0 else [side((-46, -16), (-8, -16)), side((8, -16), (46, -16))]
    S = [side((-7, 16), (-46, 16)), side((46, 16), (7, 16))]
    side((-8, -20), (8, -20)); side((-8, -16), (-8, -20)); side((8, -20), (8, -16)); side((-7, 19), (-7, 16)); side((7, 16), (7, 19))
    for x0, z0, x1, z1 in [b[:4] for b in L['block'] if b[5] == 'core']: # 中央隔牆
        for a, b in (((x1, z0), (x0, z0)), ((x0, z1), (x1, z1)), ((x0, z0), (x0, z1)), ((x1, z1), (x1, z0))): side(a, b, tile=abs(a[1]) == abs(b[1]) and a[1] == b[1])
    C('側牆')
    # ── 頂板、排風管、噴流風機、燈 ──
    for x0, z0, x1, z1, c in L['roof']:
        if c < 5: continue
        e0, e1 = (-46 if x0 == -40 else x0), (46 if x1 == 40 else x1); parts = [(e0, -16, e1, -4), (-8, -20, 8, -16)] if z0 == -20 else [(e0, z0, e1, z1)]
        for a, b, u, v in parts: n = max(1, round((u-a)/4)); [bx(k, 'liner', a + (u-a)*i/n + .01, b, a + (u-a)*(i+1)/n - .01, v, c, c + .3, b=.02) for i in range(n)]
    for z in (-10, 10):
        for i in range(24): x = -46 + i*4; d.box('det', (x, -z, TOP - .10), (.3, 12, .22), 'conc', b=.03)
        for x in (-30, -10, 12, 32): # 噴流風機
            d.lathe('det', [(.42, -1.5), (.56, -1.35), (.56, 1.35), (.42, 1.5), (.38, 1.45), (.38, -1.45), (.42, -1.5)], 'gray', T(g(x, z, TOP - .82), (0, H, 0)), 20); d.cyl('det', g(x, z, TOP - .82), .38, .06, 'black', (0, H, 0), n=16); [d.box('det', g(x, z, TOP - .82), (.10, .72, .10), 'gun', (a, 0, 0), .02) for a in (0, .785, 1.57, 2.356)]; [d.rod('det', g(x + e, z + s*.4, TOP), g(x + e, z + s*.4, TOP - .5), .03, 'gun', n=5) for e in (-.9, .9) for s in (-1, 1)]
    for z in (-13.4, -6.6, 6.6, 13.4): # 兩排鈉燈：有的熄了、有的吊著
        for i, x in enumerate(range(-42, 43, 6)):
            on = RN.random() < .62 or abs(x) > 35; drop = 0 if RN.random() < .85 else U(.3, .9); d.box('det', g(x, z, TOP - .20 - drop*.5), (1.2, .30, .14), 'gun', (0, drop*.6, 0), .03); d.box('det', g(x, z, TOP - .285 - drop*.5), (1.05, .22, .04), 'g_warm' if on else 'glass', (0, drop*.6, 0), .008); on and lamps.append((x, z, TOP - .5 - drop*.5, 150, 0))
    C('頂板')
    # ── 維修廊道 ──
    ST = dict(wall=('liner', 'yellow')); x0, z0, x1, z1, y, _ = L['plat'][0]; slab(k, 'plate', x0 + .4, z0 + .4, x1 - .4, z1 - .4, y, .1, 3.2); walls(k, d, lamps, reds, L['seg'], ST)
    for a, b in (((x1, z0), (x0, z0)), ((x0, z1), (x1, z1)), ((x0, z0), (x0, z1)), ((x1, z1), (x1, z0))): X, W_ = frame(a, b); k.pre = X; n = round(W_/4); [k.box('liner', ((i+.5)*W_/n, -.2, .72), (W_/n - .015, .4, 1.5), 'white', b=.02) for i in range(n)]; k.pre = Matrix(); d.pre = X; d.box('det', (W_/2, .03, 1.44), (W_, .10, .10), 'yellow', b=.02); d.pre = Matrix()
    bx(k, 'liner', x0, z0, x1, z1, 4.7, 4.85, b=.02); [bx(k, 'liner', a, b, u, v, 4.6, TOP, b=.01) for a, b, u, v in ((x0, z0, x1, z0 + .3), (x0, z1 - .3, x1, z1), (x0, z0, x0 + .3, z1), (x1 - .3, z0, x1, z1))]
    for r in L['ramp']: rampq(k, d, r, 'plate', 'liner', -.05)
    for z, r, m in ((-2.6, .16, 'verm'), (-2.15, .11, 'gray'), (2.6, .20, 'teal'), (2.15, .09, 'yellow')): d.tube('det', [g(-21.4, z, 4.38), g(-7, z, 4.36), g(7, z, 4.38), g(21.4, z, 4.38)], r, m, 10); [d.torus('det', g(x, z, 4.38), r + .02, .03, 'gun', (0, H, 0), 14, 5) for x in range(-20, 21, 5)]
    for i, x in enumerate(range(-20, 21, 5)): tubelamp(d, lamps, x, 0, 4.68, 1.4, True, i % 3 != 1, 80)
    for x in (-21.45, 21.45): alarm(d, reds, x, 0, 4.4, 1 if x < 0 else -1, 0, 70)
    for x, z in ((-16, -4.02), (-4.5, -4.02), (8.8, -4.02), (15.6, -4.02), (-16, 4.02), (-4.5, 4.02), (8.8, 4.02), (15.6, 4.02)): s = 1 if z > 0 else -1; alarm(d, reds, x, z, 4.2, 0, s, 50); d.box('det', g(x, z + s*.10, 2.55), (.7, .2, .9), 'verm', b=.03); d.box('det', g(x, z + s*.21, 2.55), (.56, .02, .74), 'glass', b=.01); d.torus('det', g(x, z + s*.23, 2.5), .19, .04, 'bone', (H, 0, 0), 16, 6)
    for x, on in ((-12.5, 1), (-.5, 1), (12.5, 1)): # 綠色逃生燈箱
        for s in (-1, 1): X, _w = frame((40, -4), (-40, -4)) if s < 0 else frame((-40, 4), (40, 4)); c = 40 - x if s < 0 else x + 40; d.pre = X; d.box('det', (c, .16, 4.35), (1.7, .22, .5), 'gun', b=.03); d.box('det', (c, .28, 4.35), (1.56, .02, .38), 'g_exit', b=.004); d.text('det', '維修廊道', .30, 'bone', Matrix(((1, 0, 0, c), (0, 0, 1, .295), (0, 1, 0, 4.35), (0, 0, 0, 1)))); d.pre = Matrix()
    for x, z, w in ((-4.6, -3.36, 1.2), (6.2 + 2.6, -3.36, 1.3), (-4.6, 3.36, 1.2), (15.4 - 7, 3.36, 1.3)): s = 1 if z < 0 else -1; d.box('det', g(x, z + s*.10, 2.9), (w, .2, 1.3), 'gray', b=.03); [d.box('det', g(x - w/2 + .2 + i*.28, z + s*.21, 3.1 + (i % 2)*.2), (.17, .02, .13), RN.choice(('g_mint', 'g_warm', 'glass')), b=.004) for i in range(int(w/.28))]
    C('廊道')
    # ── 通風井：往上直通海面的圓形豎井 ──
    x0, z0, x1, z1, y, _ = L['plat'][1]; slab(k, 'floor', x0, z0, x1, z1, y, .3, 3.5); bx(k, 'liner', x0, z0 - .02, x1, z0 + .25, -.1, y - .01, b=.01); d.box('det', (0, -z0 + .03, y - .06), (x1-x0, .10, .1), 'yellow', b=.02)
    for a, b in (((x0, z1), (x0, z0)), ((x1, z0), (x1, z1)), ((x1, z1), (x0, z1))):
        X, W_ = frame(a, b); k.pre = d.pre = X; n = round(W_/3.5)
        for i in range(n):
            for q in range(5): k.box('liner', ((i+.5)*W_/n, -.2, 1 + q*5), (W_/n - .02, .4, 4.98), 'white', b=.02)
            d.box('det', (i*W_/n, .06, 12), (.3, .2, 24), 'conc', b=.03)
        [d.box('det', (W_/2, .08, q), (W_, .22, .3), 'conc', b=.03) for q in (6, 11, 16, 21)]; [d.box('det', (W_/2, .12, q + .24), (W_, .16, .14), 'verm', b=.03) for q in (6, 16)]; k.pre = d.pre = Matrix()
    for q in range(1, 5): k.box('liner', (0, -18.8, 1 + q*5), (13.98, .4, 4.98), 'white', b=.02) if q > 1 else k.box('liner', (0, -18.8, 7.2), (13.98, .4, 2.6), 'white', b=.02)
    [d.rod('det', g(6.6, 24 + e, 1.5), g(6.6, 24 + e, 24), .035, 'yellow', n=6) for e in (-.25, .25)]; [d.rod('det', g(6.6, 23.75, 1.8 + i*.4), g(6.6, 24.25, 1.8 + i*.4), .02, 'yellow', n=5) for i in range(54)]; [d.torus('det', g(6.3, 24, 4 + i*1.6), .55, .025, 'yellow', (0, 0, 0), 14, 4) for i in range(12)]
    rr = 3.8; [d.box('det', g(math.cos(a)*rr, 25 + math.sin(a)*rr, 1.507), (.42, .16, .012), 'yellow', (0, 0, -a + H), .001) for a in np.linspace(0, 6.28, 45)[:-1]]; [d.box('det', g(a, 25 + b, 1.508), s, 'bone', b=.001) for a, b, s in ((-1, 0, (.4, 3.2, .012)), (1, 0, (.4, 3.2, .012)), (0, 0, (1.8, .4, .012)))]
    for x, z, nx, nz in ((-6.9, 25, 1, 0), (6.9, 28, -1, 0), (0, 30.9, 0, -1)): caged(d, lamps, x, z, 4.6, nx, nz, True, 150); alarm(d, reds, x, z, 9.5, nx, nz, 120)
    X, _ = frame((-7, 16), (-46, 16)); sign(d, X, '通風井　緊急出口', 2.4, 4.95, 3.8, .7, 'teal', 'bone', .12); X, _ = frame((46, 16), (7, 16)); sign(d, X, '通風井　緊急出口', 36.6, 4.95, 3.8, .7, 'teal', 'bone', .12)
    d.box('det', (0, -31 + .3, 1.5 + 1.2), (.01, .01, .01), 'gun') if 0 else None
    C('通風井')
    # ── 避車彎 ──
    X, _ = frame((-8, -20), (8, -20)); sign(d, X, '避車彎', 12.6, 4.9, 2.2, .7, 'navy', 'bone', .12); sign(d, X, 'SOS', 4.4, 3.3, 1.1, .6, 'yellow', 'verm', .12); [caged(d, lamps, x, -19.9, 4.8, 0, 1, True, 120) for x in (-2, 6.6)]
    # ── 指示牌 ──
    for x, s, t in ((-20, -1, '西口 1.2 公里'), (20, 1, '東口 0.8 公里')):
        for z in (-10, 10): d.box('det', g(x, z, 5.05), (.16, 5.2, .95), 'navy', b=.03); [d.rod('det', g(x, z + e, 5.4), g(x, z + e, 6), .04, 'gun', n=6) for e in (-2, 2)]; [d.text('det', t, .52, 'bone', Matrix(((0, 0, q, x + q*.09), (q, 0, 0, -z), (0, 1, 0, 5.05), (0, 0, 0, 1)))) for q in (-1, 1)]
    # ── 車輛 ──
    cols = ['verm', 'bone', 'tealcar', 'gray', 'ochre', 'steel', 'navy', 'white']; n = 0
    for x0, z0, x1, z1, y, kind in L['cover']:
        if kind == 'car': car(d, x0, z0, x1, z1, y, cols[(n*3 + 1) % 8], n % 4 == 2, z0 < 0, n % 2 == 0); n += 1
        elif kind == 'bus': # 客運：車頭朝西
            cx, cz, l, w = (x0+x1)/2, (z0+z1)/2, x1-x0, z1-z0 - .4; d.box('det', g(cx, cz, .85), (l - .1, w, 1.1), 'bone', b=.10); d.box('det', g(cx, cz, .62), (l - .06, w + .02, .30), 'teal', b=.03); d.box('det', g(cx, cz, 2.62), (l - .2, w - .06, .36), 'bone', b=.12); d.box('det', g(cx, cz, 1.95), (l - .24, w - .10, 1.0), 'glass', b=.06)
            for i in range(8): [d.box('det', g(x0 + .25 + i*(l - .5)/7, cz + s*(w/2 - .04), 1.95), (.10, .06, 1.06), 'bone', b=.01) for s in (-1, 1)]
            for x in (x0 + 1.9, x1 - 2.2): [(d.cyl('det', g(x, cz + s*(w/2 - .08), .46), .46, .28, 'rubber', (H, 0, 0), n=18), d.cyl('det', g(x, cz + s*(w/2 + .07), .46), .24, .03, 'steel', (H, 0, 0), n=12)) for s in (-1, 1)]
            d.box('det', g(x0 + .02, cz, 2.55), (.08, 1.7, .30), 'black', b=.01); d.text('det', '遠潮碼頭', .24, 'g_warm', Matrix(((0, 0, -1, x0 - .03), (-1, 0, 0, -cz), (0, 1, 0, 2.55), (0, 0, 0, 1)))); [d.box('det', g(x0 + .02, cz + s*.85, .72), (.08, .34, .2), 'g_warm' if s > 0 else 'glass', b=.02) for s in (-1, 1)]; lamps.append((x0 - .8, cz + .85, .9, 50, 0)); d.box('det', g(x0, cz, .42), (.2, w, .3), 'black', b=.05); d.box('det', g(x1, cz, .42), (.2, w, .34), 'black', b=.05); d.box('det', g(cx, cz, .32), (l - .5, w - .3, .3), 'black', b=.02); [d.box('det', g(x1 - .02, cz + e*.86, 1.12), (.08, .22, .34), 'verm', b=.02) for e in (-1, 1)]; d.box('det', g(x1 - .02, cz, .98), (.06, .5, .2), 'yellow', b=.01)
    for x, z, a in ((-24.5, -7, .3), (24.6, 9.6, .5), (-8, -5.6, 1.2), (17.5, -10.6, .2), (-24, 14, 1)): # 三角錐
        d.lathe('det', [(.18, .03), (.03, .62), (0, .63)], 'verm', T(g(x, z), (0, 0, a)), 14); d.lathe('det', [(.118, .27), (.085, .40)], 'bone', T(g(x, z), (0, 0, a)), 14); d.box('det', g(x, z, .02), (.42, .42, .04), 'black', (0, 0, a), .01)
    for _ in range(120): # 積水邊的碎石與海草
        x = U(-40, 40); z = RN.choice((-1, 1))*U(4.6, 15.6)
        if any(c[0]-.4 < x < c[2]+.4 and c[1]-.4 < z < c[3]+.4 for c in L['cover'] + L['cont'] + [r[:4] for r in L['ramp']]): continue
        stone(d, 'det', g(x, z, .01), U(.06, .20), 'rock', (1, 1, .6), 7) if RN.random() < .5 else [d.tube('det', [g(x, z, 0), g(x + math.cos(a)*.15, z + math.sin(a)*.15, .14), g(x + math.cos(a)*.42, z + math.sin(a)*.42, .04)], .02, 'weed', 4, bend=.1, seg=2) for a in np.linspace(0, 6, 5)]
    C('車輛')
    # ── 兩端：隧道往黑暗裡延伸，用塌下來的頂板收尾 ──
    for s in (-1, 1):
        for z in range(-16, 16, 4): bx(k, 'liner', *sorted((s*46, s*46.4))[:1], z, sorted((s*46, s*46.4))[1], z + 4, -.2, TOP + .2, b=.02)
        for _ in range(26): x = s*U(41.8, 45.5); z = U(-15.5, 15.5); d.box('det', g(x, z, U(.1, 1.5)), (U(.6, 1.8), U(.5, 1.6), U(.3, .8)), 'conc', (U(-.6, .6), U(-.6, .6), U(0, 3)), .04)
        for _ in range(10): x = s*U(42, 45); z = U(-15, 15); d.tube('det', [g(x, z, 6), g(x + U(-.4, .4), z, 4.6), g(x + U(-1, 1), z + U(-.6, .6), U(2.4, 3.8))], .02, 'rust', 4, bend=.4)
        for z in (-12, -4, 4, 12): alarm(d, reds, s*45.9, z, 4.8, -s, 0, 120)
    C('兩端')
    finish(k, d, lamps, reds, 'tunnel')
M['g_exit'] = ((.02, .55, .16), 2, 1, 0)
if __name__ == '__main__':
    for w in WHAT.split(','): fresh(); globals()[w]()
