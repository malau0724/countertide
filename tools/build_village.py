# 燈下村（屍潮地圖）：讀取 js/layout_vill.js，建出碼頭、窄巷房屋、漁會大廳與海神廟，烘出環境遮蔽（R）、暖燈（G）、紅燈籠（B）
# 用法：blender -b --factory-startup --python tools/build_village.py -- <輸出資料夾> <貼圖資料夾> <名稱,...>；FAST=1 先看草稿
import sys, os; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import build_port as BP
from build_port import *
L = json.loads(open(os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'countertide', 'js', 'layout_vill.js'), encoding='utf8').read().split('export default', 1)[1].strip().rstrip(';').replace('"tower"', '"tower"')); HF = L['half']
M['red'] = ((.30, .022, .014), .05, .42, 1); M['gold'] = ((.55, .33, .07), .8, .35, 0); M['tileg'] = ((.030, .095, .075), .1, .30, 0); M['oldwood'] = ((.170, .118, .076), 0, .85, 0); M['net'] = ((.030, .062, .060), 0, .95, 0); M['rope'] = ((.26, .20, .12), 0, .9, 0); M['fish'] = ((.42, .47, .50), .55, .25, 0); M['ice'] = ((.52, .62, .68), .1, .25, 0); M['foam'] = ((.62, .60, .55), 0, .7, 0)
M['leaf'] = ((.022, .050, .018), 0, .8, 0); M['bark'] = ((.075, .060, .045), 0, .95, 0); M['cloth'] = ((.34, .035, .025), 0, .9, 0); M['clothb'] = ((.05, .11, .19), 0, .9, 0); M['clothw'] = ((.46, .44, .38), 0, .9, 0); M['g_win'] = ((.55, .25, .075), 2, 1, 0); M['g_lan'] = ((.46, .016, .006), 2, 1, 0); M['g_tv'] = ((.09, .22, .30), 2, 1, 0)
RN = random.Random(11); U = RN.uniform

class KitV(Kit): # 細小的方塊不做倒角，面數少三分之二
    def box(k, node, loc, size, mat, rot=(0, 0, 0), b=None, taper=None):
        x, y, z = (q/2 for q in size); V, N, F = [], [], []; L = max(size)
        if mat in ('oldwood', 'conc') and L > 1.3 and not taper: # 長條木料沿長邊多切幾段，燈光才烘得進去（角落都卡在牆裡會全黑）
            i = size.index(L); u, w = [q for q in range(3) if q != i]; n = max(3, round(L/.55)); E = lambda q, s: tuple(s if t == q else 0 for t in range(3)); h = (x, y, z)
            for a, s, c in ((u, 1, w), (u, -1, w), (w, 1, u), (w, -1, u)):
                for t in range(n):
                    j = len(V); f = []
                    for tt, cc in ((t, -1), (t + 1, -1), (t + 1, 1), (t, 1)): p = [0, 0, 0]; p[i] = h[i]*(2*tt/n - 1); p[c] = h[c]*cc; p[a] = h[a]*s; f.append(tuple(p))
                    q = (Vector(f[1]) - Vector(f[0])).cross(Vector(f[2]) - Vector(f[1])); V += f if q[a]*s > 0 else f[::-1]; N += [E(a, s)]*4; F.append((j, j+1, j+2, j+3))
            for s in (-1, 1):
                j = len(V); f = []
                for a, c in ((-1, -1), (1, -1), (1, 1), (-1, 1)): p = [0, 0, 0]; p[i] = h[i]*s; p[u] = h[u]*a; p[w] = h[w]*c; f.append(tuple(p))
                q = (Vector(f[1]) - Vector(f[0])).cross(Vector(f[2]) - Vector(f[1])); V += f if q[i]*s > 0 else f[::-1]; N += [E(i, s)]*4; F.append((j, j+1, j+2, j+3))
            return k.add(node, V, N, F, mat, T(loc, rot))
        if min(size) > .125: return super().box(node, loc, size, mat, rot, b, taper)
        for n, u, v in (((1,0,0),(0,1,0),(0,0,1)), ((-1,0,0),(0,0,1),(0,1,0)), ((0,1,0),(0,0,1),(1,0,0)), ((0,-1,0),(1,0,0),(0,0,1)), ((0,0,1),(1,0,0),(0,1,0)), ((0,0,-1),(0,1,0),(1,0,0))):
            i = len(V); V += [tuple((n[q] + u[q]*a + v[q]*c)*(x, y, z)[q] for q in range(3)) for a, c in ((-1,-1), (1,-1), (1,1), (-1,1))]; N += [n]*4; F.append((i, i+1, i+2, i+3))
        k.add(node, V, N, F, mat, T(loc, rot))
    def rod(k, node, a, b, r, mat, r2=None, n=12): # 細桿不做端面倒角
        if r > .06: return super().rod(node, a, b, r, mat, r2, n)
        k.tube(node, [a, b], r, mat, min(n, 5))
def merge(d, node, k, X): # 併入另一個 Kit 的零件
    for o in k.n.values(): p = d.n.setdefault(node, dict(v=[], n=[], f=[], c=[], d=[])); b = len(p['v']); R = X.to_3x3(); p['v'] += [X @ v for v in o['v']]; p['n'] += [(R @ n).normalized() for n in o['n']]; p['f'] += [tuple(i + b for i in f) for f in o['f']]; p['c'] += o['c']; p['d'] += o['d']
def grab(fn): # 借用沉港的道具：攔下輸出，只拿零件
    cap = []; was = BP.fin; BP.fin = lambda k, *a, **b: cap.append(k); fn(); BP.fin = was; return cap[0]
def frame(a, b): # 牆面座標：X 沿牆、Y 朝外、Z 向上
    A, B = g(*a), g(*b); u = (B - A).normalized(); o = Vector((u.y, -u.x, 0)); return Matrix(((u.x, o.x, 0, A.x), (u.y, o.y, 0, A.y), (0, 0, 1, 0), (0, 0, 0, 1))), (B - A).length

def vill():
    k = Kit(1.0, 71); k.wear = False; d = KitV(1.6, 72); lamps, reds = [], []
    def lantern(x, z, y, r=.17, on=True): # 紅燈籠
        X = T(g(x, z, y)); d.lathe('det', [(0, -r*.92), (r*.55, -r*.88), (r*.98, -r*.45), (r*1.06, 0), (r*.98, r*.45), (r*.55, r*.88), (0, r*.92)], 'g_lan' if on else 'cloth', X, 10, smooth=True); [d.cyl('det', (0, 0, s*r*.93), r*.56, r*.16, 'gold', X=X @ T((0, 0, s*r*.93)), n=8, b=0) for s in (-1, 1)]; d.rod('det', X @ Vector((0, 0, r)), X @ Vector((0, 0, r*2.1)), .008, 'black', n=4); d.rod('det', X @ Vector((0, 0, -r*2.3)), X @ Vector((0, 0, -r)), .022, 'gold', r2=.010, n=6)
        on and reds.append((x, z, y - .30, 19*(r/.17)**2, 0, 'p', 0))
    def bulb(x, z, y, e=70, drop=.5, col='teal'): # 吊燈
        d.rod('det', g(x, z, y), g(x, z, y - drop), .012, 'black', n=5); d.lathe('det', [(0, .16), (.07, .16), (.25, 0), (.23, -.01), (.05, .12), (0, .12)], col, T(g(x, z, y - drop - .1)), 16); d.ball('det', g(x, z, y - drop - .05), .065, 'g_warm', n=10); lamps.append((x, z, y - drop - .22, e, 0))
    def wire(a, b, sag=.35, r=.012, n=7): A, B = g(*a), g(*b); d.tube('det', [A.lerp(B, t) - Vector((0, 0, sag*4*t*(1-t))) for t in np.linspace(0, 1, n)], r, 'black', 4)
    def sign(X, s, x, z, w, h, bg='red', fg='gold', out=.10): # 招牌：X 是牆面座標
        d.pre = X; d.box('det', (x, out, z), (w, .10, h), bg, b=.015); d.box('det', (x, out + .035, z), (w + .06, .05, h + .06), 'gun', b=.01); d.box('det', (x, out + .065, z), (w - .04, .02, h - .04), bg, b=.004); n = len(s); v = h > w; sz = min(h, w)*.70 if n > 1 else min(h, w)*.78
        for i, c in enumerate(s): px, pz = (x, z + ((n-1)/2 - i)*h/n) if v else (x + ((n-1)/2 - i)*-w/n, z); d.text('det', c, min(sz, (h if v else w)/n*.86), fg, Matrix(((1, 0, 0, px), (0, 0, 1, out + .078), (0, 1, 0, pz), (0, 0, 0, 1))))
        d.pre = Matrix()

    last = [0]
    def CNT(n): t = sum(len(f) - 2 for f in d.n['det']['f']); print('AO', n, (t - last[0])//1000, 'k'); last[0] = t
    # ── 碼頭：北、西是水泥，東、南是木棧道 ──
    B = L['block'] + [[*r[:4]] for r in L['roof']]; wood = lambda x, z: x > 27.99 or z > 27.99
    for i in range(16):
        for j in range(16):
            x, z = -32 + i*4, -32 + j*4
            if wood(x, z): continue
            if any(b[0] <= x and b[2] >= x+4 and b[1] <= z and b[3] >= z+4 for b in L['block']): continue
            bx(k, 'floor', x + .012, z + .012, x + 4 - .012, z + 4 - .012, -.5, 0, b=.016)
    for x0, z0, x1, z1 in ((28, -32, 32, 28), (-32, 28, 32, 32)): # 木棧板：每片微微高低不齊，不影響碰撞
        n = int(((z1-z0) if x1-x0 < 5 else (x1-x0)) / .25)
        for i in range(n):
            e = U(-.012, .004); o = U(-.05, .03)
            if x1-x0 < 5: bx(k, 'plank', x0 + .01, z0 + i*.25 + .008, x1 + o, z0 + i*.25 + .242, -.09, e, b=.008)
            else: bx(k, 'plank', x0 + i*.25 + .008, z0 + .01, x0 + i*.25 + .242, z1 + o, -.09, e, b=.008)
    for i in range(13): # 棧道底下的樁與橫樑
        for a, c in (((28.4, -30 + i*4.8), (31.6, -30 + i*4.8)), ((-30 + i*4.8, 28.4), (-30 + i*4.8, 31.6))):
            for q in (a, c):
                d.rod('det', g(*q, -6), g(*q, -.1), .17, 'oldwood', r2=.15, n=10); [d.ball('det', g(q[0] + math.cos(t)*.17, q[1] + math.sin(t)*.17, U(-3.2, -2.2)), U(.04, .08), 'shell', n=5) for t in (0, 1.3, 2.5, 4, 5.2)]
            d.box('det', ((a[0]+c[0])/2, -(a[1]+c[1])/2, -.22), (abs(a[0]-c[0]) + .5 if a[1] == c[1] else .22, abs(a[1]-c[1]) + .5 if a[0] == c[0] else .22, .24), 'oldwood', b=.02)
    [d.box('det', (x, 2, -.22), (.2, 60, .22), 'oldwood', b=.02) for x in (28.2, 31.7)]; [d.box('det', (0, -z, -.22), (63.4, .2, .22), 'oldwood', b=.02) for z in (28.2, 31.7)]
    def quay(a, b, bare=False): # 水泥碼頭立面
        X, W = frame(a, b); n = max(1, round(W/4)); s = W/n; k.pre = d.pre = X
        for i in range(n):
            c = (i+.5)*s; k.box('wall', (c, -.25, -2.6), (s - .02, .5, 4.4), 'white', b=.03)
            if bare: continue
            d.box('det', (c, .02, -.13), (s - .03, .36, .27), 'conc', b=.04)
            if i % 3 == 0: d.torus('det', (c, .22, -1.1), .36, .14, 'rubber', (H, 0, 0), 14, 6); d.rod('det', (c, .2, -.75), (c, .1, -.06), .018, 'steel', n=6)
            if i % 4 == 2: [d.rod('det', (c + e, .16, -3.6), (c + e, .16, -.02), .028, 'rust', n=8) for e in (-.22, .22)]; [d.rod('det', (c - .22, .16, -3.4 + q*.32), (c + .22, .16, -3.4 + q*.32), .018, 'rust', n=6) for q in range(11)]
            if i % 3 == 1: d.cyl('det', (c, -.5, .09), .19, .18, 'gun', n=18); d.cyl('det', (c, -.5, .22), .25, .08, 'gun', n=18)
            for q in range(int(s*4)): d.ball('det', (i*s + U(0, s), .02, U(-3.6, -2)), U(.03, .08), 'shell' if RN.random() < .7 else 'weed', (1, .6, 1), 5)
        k.pre = d.pre = Matrix()
    quay((32, -32), (-32, -32)); quay((-32, -32), (-32, 32)); quay((-32, 28), (28, 28), True); quay((28, 28), (28, -32), True)

    CNT('碼頭')
    # ── 房屋 ──
    def roof(x0, z0, x1, z1, h, kind, rise=None, o=.38, gable=None):
        zc, hw = (z0+z1)/2, (z1-z0)/2; rise = rise or min(1.5, hw*.30); a = math.atan2(rise, hw); l = (hw + o)/math.cos(a)
        for s in (-1, 1): k.box(kind, ((x0+x1)/2, -(zc + s*(hw + o)/2), h + rise - (hw + o)/2*math.tan(a) + .04), (x1-x0 + 2*o, l, .05), 'white', (s*a, 0, 0), .006)
        for x, s in ((x0 + .06, -1), (x1 - .06, 1)): f = [g(x, z0, h), g(x, z1, h), g(x, zc, h + rise)]; q = Vector((s, 0, 0)); f = f if (f[1]-f[0]).cross(f[2]-f[1]).x*s > 0 else f[::-1]; quad(k, gable or 'wall', f, q)
        d.box('det', ((x0+x1)/2, -zc, h + rise + .06), (x1-x0 + 2*o + .04, .34, .07), 'rust', b=.02)
        for s in (-1, 1): e = zc + s*(hw + o); y = h - o*math.tan(a); d.box('det', ((x0+x1)/2, -e, y - .02), (x1-x0 + 2*o, .05, .16), 'oldwood', b=.01); [d.rod('det', g(x, zc + s*hw, h - .04), g(x, e, y - .02), .03, 'oldwood', n=5) for x in np.arange(x0 + .3, x1, 1.25)]; (RN.random() < .6) and d.tube('det', [g(x0 - o, e + s*.07, y - .05), g(x1 + o, e + s*.07, y - .10)], .06, 'rust', 8)
        for i in range(int((x1-x0)*(z1-z0)/14)): # 壓屋頂的石塊與輪胎
            x, t, s = U(x0 + .5, x1 - .5), U(.2, .85), RN.choice((-1, 1)); p = g(x, zc + s*hw*t, h + rise*(1-t) + .1); (stone(d, 'det', p, U(.10, .17), 'rock', (1, 1, .7), 8) if RN.random() < .65 else d.torus('det', p, .27, .09, 'rubber', (s*a, 0, 0), 12, 5))
    def face(a, b, h, front, style): # 一面牆的細節；凸出不超過 25 公分，跟碰撞對得上
        X, W = frame(a, b); m = X @ Vector((W/2, .3, 0))
        d.pre = X; n = max(1, round(W/2.5)); s = W/n; two = h > 4.4; tr = 'oldwood' if style == 'plank' else 'conc'
        d.box('det', (W/2, .02, .16), (W + .02, .09, .34), 'conc', b=.02); [d.box('det', (x, .01, h/2), (.16, .12, h), tr, b=.015) for x in (.06, W - .06)]
        if two: d.box('det', (W/2, .03, 2.86), (W, .14, .18), tr, b=.02)
        for i in range(n):
            c = (i+.5)*s; t = RN.random()
            def win(z, w=1.05, hh=1.05, lit=None): # 窗：百葉、鐵窗或亮著的玻璃
                lit = RN.random() < .20 if lit is None else lit; d.box('det', (c, .03, z), (w + .16, .10, hh + .16), tr if style == 'plank' else 'teal' if RN.random() < .5 else 'gray', b=.012); d.box('det', (c, .075, z), (w, .03, hh), 'g_win' if lit else 'glass', b=.004); [d.box('det', (c + e, .095, z), (.05, .03, hh), 'gun', b=.006) for e in (-w/4, 0, w/4)]; d.box('det', (c, .095, z), (w, .03, .05), 'gun', b=.006)
                if lit: lamps.append((*[(X @ Vector((c, .7, 0)))[0], -(X @ Vector((c, .7, 0)))[1]], z - .1, 16, 0))
                elif RN.random() < .4: [d.box('det', (c, .11, z - hh/2 + .1 + q*.17), (w + .3, .025, .14), 'oldwood', (U(-.03, .03), U(-.05, .05), 0), .006) for q in range(int(hh/.17))]
                if RN.random() < .5: d.box('det', (c, .16, z + hh/2 + .16), (w + .4, .24, .04), 'rust', (-.28, 0, 0), .006)
            if t < .24 or (front and i == n//2): # 門
                mt = RN.choice(('teal', 'verm', 'gray', 'oldwood')); d.box('det', (c, .03, 1.08), (1.14, .12, 2.16), tr, b=.012); d.box('det', (c, .07, 1.05), (.94, .06, 2.02), mt, b=.01); [d.box('det', (c, .105, z), (.70, .02, .62), mt, b=.012) for z in (.55, 1.45)]; d.ball('det', (c + .36, .13, 1.02), .035, 'brass', n=5); d.box('det', (c, .12, .05), (1.2, .24, .10), 'conc', b=.02)
                if RN.random() < .55: d.box('det', (c, .108, 1.95), (.9, .015, .16), 'red', b=.002); [d.box('det', (c + e, .055, 1.12), (.13, .10, 1.3), 'red', b=.002) for e in (-.64, .64)]
                if RN.random() < .5: q = X @ Vector((c + .75, .22, 0)); d.pre = Matrix(); lantern(q.x, -q.y, 2.25, .13); d.pre = X
            elif t < .40 and s > 2.1 and style != 'plank': # 鐵捲門
                w = min(2.2, s - .3); d.box('det', (c, .03, 1.2), (w + .2, .10, 2.4), 'gun', b=.01); [d.box('det', (c, .08, .10 + q*.115), (w, .035, .105), 'gray', b=.014) for q in range(20)]; d.box('det', (c, .14, 2.46), (w + .2, .22, .26), 'rust', b=.03)
            elif t < .80: win(1.55)
            else: # 雜物靠牆：木板、浮球、網子
                if RN.random() < .5: [d.box('det', (c + U(-.5, .5), .12, 1.0), (.14, .04, U(1.7, 2.2)), 'oldwood', (-.06, U(-.12, .12), 0), .006) for _ in range(4)]
                else: [d.ball('det', (c + U(-.45, .45), .13, U(1.2, 1.9)), .11, RN.choice(('verm', 'ochre', 'foam')), n=7) for _ in range(5)]; d.tube('det', [(c - .6, .05, 2.05), (c, .09, 1.75), (c + .6, .05, 2.05)], .018, 'rope', 5, bend=.2)
            if two:
                win(4.05, lit=RN.random() < .28)
                if RN.random() < .4: # 小陽台：高 2.9 以上，從巷子上方探出來
                    w = min(1.9, s - .3); d.box('det', (c, .38, 3.02), (w, .72, .08), 'conc' if style != 'plank' else 'oldwood', b=.02); [d.rod('det', (c - w/2 + .04 + q*(w - .08)/6, .72, 3.06), (c - w/2 + .04 + q*(w - .08)/6, .72, 3.78), .014, 'gun', n=5) for q in range(7)]; d.box('det', (c, .72, 3.80), (w, .05, .05), 'rust', b=.01); [d.rod('det', (c + e*w/2, .02, 3.80), (c + e*w/2, .72, 3.80), .018, 'gun', n=5) for e in (-.96, .96)]; [d.tube('det', [(c + e*w*.4, .05, 2.55), (c + e*w*.4, .5, 2.98)], .03, 'gun', 6) for e in (-1, 1)]
                    for q in range(4): d.box('det', (c - w/2 + .3 + q*w/4.4, .76, 3.52), (.34, .012, U(.45, .65)), RN.choice(('cloth', 'clothb', 'clothw')), (U(-.05, .05), 0, 0), .002)
            if RN.random() < .28: z = 2.5 if not two else RN.choice((2.42, 4.95)); d.box('det', (c + s*.30, .13, z), (.72, .26, .46), 'bone', b=.03); d.cyl('det', (c + s*.30 + .12, .265, z), .17, .02, 'black', (H, 0, 0), n=18); d.tube('det', [(c + s*.30 - .3, .1, z - .2), (c + s*.30 - .3, .05, z - .7), (c + s*.30 - .3, .05, .3)], .015, 'foam', 5)
        if RN.random() < .8: x = RN.choice((.25, W - .25)); d.tube('det', [(x, .06, h - .1), (x, .06, .12), (x, .16, .05)], .045, 'rust', 8, bend=.05); d.box('det', (x + (.4 if x < 1 else -.4), .08, 1.45), (.32, .14, .42), 'gray', b=.015)
        for _ in range(int(W/3)): x, z = U(.4, W - .4), U(1.2, 2.2); d.box('det', (x, .008, z), (.24, .006, .34), RN.choice(('paper', 'clothw', 'cloth')), (0, U(-.08, .08), 0), .001)
        d.pre = Matrix(); return X, W
    for x0, z0, x1, z1, h, w, r in L['block']:
        if w == 'temple': continue
        bx(k, w, x0, z0, x1, z1, -.1, h, b=.02)
        if r == 'none': d.box('det', ((x0+x1)/2, -(z0+z1)/2, h + .05), (x1-x0 + .14, z1-z0 + .14, .12), 'conc', b=.03)
        else: roof(x0, z0, x1, z1, h, r, gable=w)
        for a, b in (((x1, z0), (x0, z0)), ((x0, z1), (x1, z1)), ((x0, z0), (x0, z1)), ((x1, z1), (x1, z0))): face(a, b, h, RN.random() < .5, w)

    CNT('房屋')
    # ── 可以封的三棟：漁會大廳與兩間木屋 ──
    cov = lambda x, z: any(r[0] < x < r[2] and r[1] < z < r[3] for r in L['roof'])
    for ax, c, a, b, y, top, st, doors in L['seg']:
        X = ax == 'x'; pt = (lambda t, o: (t, c + .25 + o)) if X else (lambda t, o: (c + .25 + o, t)); ins = 1 if cov(*pt((a+b)/2, .6)) else -1; fr = 'oldwood' if st == 'plank' else 'conc'
        sz = lambda l, t, h: (l, t, h) if X else (t, l, h)
        def W(u, v, y0, y1): v - u > .01 and y1 - y0 > .01 and (bx(k, st, u, c, v, c + .5, y0, y1, b=.012) if X else bx(k, st, c, u, c + .5, v, y0, y1, b=.012))
        u = a
        for d0, d1, kind, h, sill in sorted(doors):
            W(u, d0, -.1, top + .1); W(d0, d1, h, top + .1); sill and W(d0, d1, -.1, sill); u = d1; m = (d0+d1)/2
            for q in (d0 - .04, d1 + .04): p = pt(q, 0); d.box('det', (p[0], -p[1], (h + sill)/2), sz(.16, .64, h - sill + .1), 'oldwood', b=.02)
            p = pt(m, 0); d.box('det', (p[0], -p[1], h + .07), sz(d1-d0 + .4, .66, .18), 'oldwood', b=.02); sill and d.box('det', (p[0], -p[1], sill - .03), sz(d1-d0 + .34, .70, .08), 'oldwood', b=.015)
            q = pt(m, -ins*.75); d.rod('det', g(*pt(m, -ins*.25), h + .55), g(*q, h + .62), .02, 'gun', n=6); d.lathe('det', [(0, .12), (.05, .12), (.19, 0), (.17, -.01), (.04, .09), (0, .09)], 'verm', T(g(*q, h + .47)), 14); d.ball('det', g(*q, h + .47), .05, 'g_warm', n=8); lamps.append((*q, h + .36, 46 if kind == 'win' else 80, 0))
        W(u, b, -.1, top + .1); n = max(1, round((b-a)/3))
        for i in range(n + 1): # 內外立柱
            t = a + i*(b-a)/n
            if any(d0 - .3 < t < d1 + .3 for d0, d1, *_ in doors): continue
            for s in (-1, 1): p = pt(t, s*.29); d.box('det', (p[0], -p[1], top/2), sz(.2, .10, top), fr, b=.015)
        p = pt((a+b)/2, -ins*.29); free = [q for q in np.arange(a + .7, b - .5, 1.1) if not any(d0 - .7 < q < d1 + .7 for d0, d1, *_ in doors)]
        for t in free: # 外牆：海報、漁具
            p = pt(t, -ins*.30); r = RN.random()
            if r < .4: d.box('det', (p[0], -p[1], 1.5), sz(.42, .02, .58), RN.choice(('paper', 'cloth', 'clothw')), b=.002)
            elif r < .7: [d.ball('det', g(*pt(t + e, -ins*.36), z), .10, RN.choice(('verm', 'ochre', 'foam')), n=7) for e, z in ((-.12, 1.7), (.1, 1.55), (-.03, 1.38))]
        for t in free[::2]: # 內牆：網子、掛鉤、雨衣
            p = pt(t, ins*.33); r = RN.random(); d.rod('det', g(*pt(t, ins*.25), 1.95), g(*pt(t, ins*.42), 1.98), .015, 'steel', n=5); d.box('det', (p[0], -p[1], 1.42), sz(.40, .10, .95), RN.choice(('ochre', 'net', 'clothb')), b=.045)
    for i, (x0, z0, x1, z1, c) in enumerate(L['roof']):
        n = int((x1-x0)/.3); [bx(k, 'plank', x0 + .02 + j*(x1-x0-.04)/n + .004, z0 + .02, x0 + .02 + (j+1)*(x1-x0-.04)/n - .004, z1 - .02, c + U(0, .008), c + .10, b=.004) for j in range(n)]; roof(x0, z0, x1, z1, c + .1, ('corr2', 'corr', 'corr')[i], 1.5 if i == 0 else 1.1, .55, 'wall' if i == 0 else 'plank')
        [d.box('det', (x, -(z0+z1)/2, c - .13), (.16, z1-z0 - .8, .24), 'oldwood', b=.02) for x in np.linspace(x0 + 1, x1 - 1, max(3, int((x1-x0)/2.4)))]; d.box('det', ((x0+x1)/2, -(z0+z1)/2, c - .30), (x1-x0 - .9, .16, .16), 'oldwood', b=.02)
    for x, z, c, e in ((-5.5, -3, 4.4, 130), (4.5, -3, 4.4, 130), (-5.5, 3, 4.4, 130), (4.5, 3.4, 4.4, 130), (0, 0, 4.4, 120), (-24.4, -17.4, 3.6, 90), (-20, -14, 3.6, 90), (19.8, 13.4, 3.6, 90), (24.2, 17, 3.6, 90)): bulb(x, z, c - .24, e, .7)
    X, W_ = frame((-9, 6), (9, 6)); sign(X, '燈下村漁會', 9, 3.82, 4.6, .78); X, W_ = frame((9, -6), (-9, -6)); sign(X, '燈下漁市', 8.5, 3.82, 3.9, .74, 'teal', 'bone')
    X, W_ = frame((-17, -11), (-17, -20)); sign(X, '鹽', 2.6, 2.7, .6, .6, 'teal', 'bone'); X, W_ = frame((17, 11), (17, 20)); sign(X, '船具', 6.6, 2.4, .5, 1.1, 'red', 'gold')
    for (a, b), s, x, z, w, h, c in (((( -4, -20), (-14, -20)), '冰', 2.2, 3.4, .7, .7, 0), (((-4, -27), (-4, -20)), '海產', 3.2, 3.6, .55, 1.3, 1), (((10, 9), (2, 9)), '茶', 4.2, 2.7, .62, .62, 1), (((-1, 16), (-1, 9)), '旅社', 3.6, 3.7, .55, 1.3, 0), (((13, -17), (13, -27)), '製冰廠', 3.4, 3.5, .62, 1.9, 0), (((-12, 3), (-12, -6)), '理髮', 4.5, 3.6, .5, 1.2, 1), (((20, -1), (20, 8)), '當', 4.5, 3.4, .8, .8, 1), (((9, 18), (9, 27)), '酒', 4, 3.3, .7, .7, 1)):
        X, W_ = frame(a, b); q = X @ Vector((x, 0, 0)); inb = any(r[0] - .01 <= q.x <= r[2] + .01 and r[1] - .01 <= -q.y <= r[3] + .01 for r in L['block']); m = X @ Vector((x, .4, 0)); bad = any(r[0] < m.x < r[2] and r[1] < -m.y < r[3] for r in L['block'])
        if bad: X, W_ = frame(b, a); x = W_ - x
        sign(X, s, x, z, w, h, *(('teal', 'bone') if c == 0 else ('red', 'gold')))

    CNT('三棟')
    # ── 海神廟：正面朝北，對著廣場 ──
    x0, z0, x1, z1, h, _, _ = next(b for b in L['block'] if b[5] == 'temple'); cx = (x0+x1)/2; bx(k, 'wallr', x0, z0, x1, z1, -.1, h, b=.02); X, W_ = frame((x1, z0), (x0, z0)); d.pre = X
    d.box('det', (W_/2, .02, .20), (W_, .10, .42), 'conc', b=.02); [d.cyl('det', (x, .02, 2.0), .21, 3.7, 'red', n=20) for x in (.3, 2.9, 6.1, 8.7)]; [d.cyl('det', (x, .02, .16), .26, .30, 'conc', n=20) for x in (.3, 2.9, 6.1, 8.7)]; d.box('det', (4.5, .04, 1.55), (2.9, .10, 3.0), 'gold', b=.02); [d.box('det', (4.5 + s*.70, .08, 1.5), (1.34, .08, 2.8), 'red', b=.015) for s in (-1, 1)]; [d.ball('det', (4.5 + s*.70 + a*.42, .125, .55 + q*.36), .045, 'gold', n=8) for s in (-1, 1) for a in (-1, 0, 1) for q in range(7)]; [d.torus('det', (4.5 + s*.18, .16, 1.45), .09, .018, 'gold', (H, 0, 0), 18, 6) for s in (-1, 1)]
    d.box('det', (W_/2, .06, 3.95), (W_, .20, .44), 'red', b=.03); [d.box('det', (.5 + i*1.0, .17, 3.95), (.6, .03, .22), 'gold', b=.01) for i in range(9)]; [[d.box('det', (.4 + i*.82, .05 + q*.05, 4.28 + q*.15), (.5 - q*.08, .10 + q*.06, .12), 'tileg' if q % 2 else 'red', b=.012) for q in range(4)] for i in range(11)]
    for x in (1.6, 7.4): d.cyl('det', (x, .06, 1.9), .62, .10, 'conc', (H, 0, 0), n=32); d.cyl('det', (x, .085, 1.9), .50, .08, 'g_win', (H, 0, 0), n=28); [d.rod('det', (x + math.cos(a)*.5, .14, 1.9 + math.sin(a)*.5), (x - math.cos(a)*.5, .14, 1.9 - math.sin(a)*.5), .025, 'red', n=6) for a in (0, .785, 1.57, 2.356)]; lamps.append(((X @ Vector((x, .9, 0))).x, -(X @ Vector((x, .9, 0))).y, 1.9, 40, 0))
    d.pre = Matrix(); sign(X, '海神廟', 4.5, 3.42, 2.3, .66, 'red', 'gold', .16); [lantern(*[(X @ Vector((x, .55, 0))).x, -(X @ Vector((x, .55, 0))).y], 3.15, .30) for x in (1.6, 3.1, 5.9, 7.4)]
    for a, b in (((x0, z1), (x1, z1)), ((x0, z0), (x0, z1)), ((x1, z1), (x1, z0))): face(a, b, 4.0, False, 'wallr')
    zc, hw, rise, o = (z0+z1)/2, (z1-z0)/2, 2.4, .75; cv = lambda t: h + .15 + rise*(1-t)**1.35 - .05 + .10*max(0, t-.9)*10 # 屋面微微下凹
    for s in (-1, 1):
        ts = np.linspace(0, 1 + o/hw, 12); V, N = [], []
        for t in ts:
            for x in (x0 - o, x1 + o): V.append(g(x, zc + s*hw*t, cv(min(t, 1)) - max(0, t-1)*.9 + .12*max(0, (t-.8))*2)); N.append(Vector((0, -s*.45, .9)).normalized())
        F = [(2*i, 2*i+1, 2*i+3, 2*i+2) for i in range(11)]; F = [f if (V[f[1]]-V[f[0]]).cross(V[f[2]]-V[f[1]]).z > 0 else f[::-1] for f in F]; d.add('det', V, N, F, 'tileg'); d.add('det', [v - Vector((0, 0, .07)) for v in V], [-n for n in N], [f[::-1] for f in F], 'red')
        for x in np.arange(x0 - o + .15, x1 + o, .31): d.tube('det', [Vector((x, V[2*i].y, V[2*i].z + .03)) for i in range(0, 12, 2)] + [V[22] + Vector((x - V[22].x, 0, .03))], .055, 'tileg', 5); d.cyl('det', (x, V[22].y, V[22].z + .02), .07, .05, 'gold', (H, 0, 0), n=10)
    [k.add('wallr', f, [Vector((s, 0, 0))]*3, [(0, 1, 2) if (f[1]-f[0]).cross(f[2]-f[1]).x*s > 0 else (2, 1, 0)], 'white') for s, x in ((-1, x0), (1, x1)) for f in [[g(x, z0, h), g(x, z1, h), g(x, zc, h + rise)]]]
    R = [Vector((cx + t*(4.5 + o), -zc, h + rise + .28 + abs(t)**3*.55)) for t in np.linspace(-1, 1, 21)]; d.tube('det', R, .17, 'red', 10); d.tube('det', [p + Vector((0, 0, .2)) for p in R], .07, 'gold', 8); [d.tube('det', [R[i], R[i] + Vector((s*.35, 0, .35)), R[i] + Vector((s*.45, 0, .85))], .09, 'gold', 8, bend=.3) for i, s in ((0, -1), (20, 1))]; d.ball('det', (cx, -zc, h + rise + .82), .28, 'g_lan', n=18); reds.append((cx, zc, h + rise + 1.3, 40, 0, 'p', 0))
    for s in (-1, 1): d.tube('det', [Vector((cx + s*(.6 + 2.4*t), -zc, h + rise + .62 + .25*math.sin(t*9) + .15*(1-t))) for t in np.linspace(0, 1, 18)], .10, 'tileg', 8); d.ball('det', (cx + s*.62, -zc, h + rise + .82), .17, 'gold', (1.4, .8, .9), 12)

    CNT('廟')
    # ── 曬網台 ──
    x0, z0, x1, z1, h, _ = L['plat'][0]; bx(k, 'floor', x0, z0, x1, z1, h - .32, h, b=.03); bx(k, 'wall', x0 + .05, z0 + .05, x1 - .05, z1 - .05, -.1, h - .3, b=.02)
    for x in (x0 + .02, x1 - .02): [d.box('det', (x, -z, 1.05), (.12, .5, 2.2), 'conc', b=.03) for z in np.linspace(z0 + .4, z1 - .4, 5)]
    for a, b in (((x0, z0), (x0, z1)), ((x1, z0), (x1, z1))): # 矮欄索：不擋人
        P_ = [g(a[0] + (.08 if a[0] == x0 else -.08), z, h) for z in np.linspace(z0 + .2, z1 - .2, 5)]; [d.rod('det', p, p + Vector((0, 0, .5)), .035, 'rust', n=7) for p in P_]; [d.tube('det', [p + Vector((0, 0, .46)), (p + q)/2 + Vector((0, 0, .36)), q + Vector((0, 0, .46))], .015, 'rope', 5) for p, q in zip(P_, P_[1:])]
    for x0_, z0_, x1_, z1_, ax, h0, h1 in L['ramp']:
        lo, hi = (z0_, z1_) if h1 > h0 else (z1_, z0_); c = [g(x0_, z0_, h0), g(x1_, z0_, h0), g(x1_, z1_, h1), g(x0_, z1_, h1)]; m = (c[1]-c[0]).cross(c[3]-c[0]); m = m if m.z > 0 else -m; quad(k, 'floor', c if (c[1]-c[0]).cross(c[2]-c[1]).z > 0 else c[::-1], m.normalized())
        for s, x in ((-1, x0_), (1, x1_)): f = [g(x, lo, 0), g(x, hi, 0), g(x, hi, max(h0, h1))]; f = f if (f[1]-f[0]).cross(f[2]-f[1]).x*s > 0 else f[::-1]; quad(k, 'wall', f, Vector((s, 0, 0)))
        [d.box('det', ((x0_+x1_)/2, -(lo + (hi-lo)*t), max(h0, h1)*t + .012), (2.6, .07, .03), 'conc', b=.008) for t in np.linspace(.08, .95, 14)]
    for x in (12.7, 16.4): d.rod('det', g(x, -5.6, h), g(x, -5.6, h + 2.7), .05, 'oldwood', n=8); d.rod('det', g(x, 2.6, h), g(x, 2.6, h + 2.7), .05, 'oldwood', n=8); wire((x, -5.6, h + 2.6), (x, 2.6, h + 2.6), .15, .016)
    for i in range(9): # 掛著的網：高過頭頂，不擋人
        z = -4.8 + i*.85; [d.tube('det', [g(x, z, h + 2.5), g(x + .06, z + .1, h + 2.2), g(x - .04, z + .22, h + 2.05), g(x, z + .8, h + 2.5)], .012, 'net', 4, bend=.1) for x in (12.7, 16.4)]; d.box('det', (16.4, -z - .3, h + 2.28), (.012, .5, .36), 'net', b=.002)

    CNT('台')
    # ── 魚攤、貨箱、漁網堆 ──
    for x0, z0, x1, z1, y, kind in L['cover']:
        w, dd = x1-x0, z1-z0; X = T(g((x0+x1)/2, (z0+z1)/2, y), (0, 0, 0 if w >= dd else H)); W, D = max(w, dd), min(w, dd); d.pre = X
        if kind == 'counter':
            d.box('det', (0, 0, .42), (W - .1, D - .16, .84), 'teal', b=.02); d.box('det', (0, 0, .90), (W, D, .10), 'steel', b=.02); [d.box('det', (0, s*(D/2 - .03), .97), (W, .06, .10), 'steel', b=.01) for s in (-1, 1)]; [d.ball('det', (U(-W/2 + .1, W/2 - .1), U(-.4, .4), .95), U(.04, .08), 'ice', n=6) for _ in range(46)]
            for _ in range(16): a = U(-.5, .5); q = (U(-W/2 + .3, W/2 - .3), U(-.28, .28), 1.0); d.ball('det', q, .17, 'fish', (1, .30, .34), 10, (0, 0, a)); d.ball('det', (q[0] - .19*math.cos(a), q[1] - .19*math.sin(a), q[2]), .06, 'fish', (.5, .9, .25), 6, (0, 0, a))
        elif kind == 'crates':
            for l in range(3):
                for i in range(2):
                    if l == 2 and i: continue
                    a = U(-.06, .06); q = ((i - .5)*W/2.05, 0, l*.33 + .165); d.box('det', q, (W/2.1, D*.92, .30), RN.choice(('teal', 'verm', 'ochre', 'clothb')), (0, 0, a), .025); d.box('det', (q[0], q[1], q[2] + .152), (W/2.1 - .1, D*.92 - .1, .01), 'black', (0, 0, a), .001); l == 2 and [d.ball('det', (q[0] + U(-.3, .3), U(-.3, .3), q[2] + .17), .13, 'fish', (1, .32, .35), 8, (0, 0, U(-1, 1))) for _ in range(7)]
        else:
            stone(d, 'det', (0, 0, .30), .62, 'net', (W/1.35, D/1.35, .92), 26); [d.tube('det', [(math.cos(a + t)*W*.46*(1 - t*.25), math.sin(a + t)*D*.46*(1 - t*.25), .15 + t*.42) for t in np.linspace(0, 1.6, 9)], .022, 'rope', 5) for a in (0, 1.1, 2.4, 3.6, 5)]; [d.ball('det', (U(-W*.4, W*.4), U(-D*.38, D*.38), U(.62, .86)), .11, RN.choice(('verm', 'ochre', 'foam')), n=7) for _ in range(9)]
        d.pre = Matrix()

    CNT('攤')
    # ── 老榕樹 ──
    tx, tz, tr, _ = L['tower'][0]; d.lathe('det', [(1.0, 0), (.80, .5), (.66, 1.6), (.62, 3), (.4, 4.4), (0, 4.6)], 'bark', T(g(tx, tz, 0)), 16, smooth=True)
    for i in range(13): a = i*.485; r = U(.62, .78); d.tube('det', [g(tx + math.cos(a)*r*1.12, tz + math.sin(a)*r*1.12, 0), g(tx + math.cos(a + .3)*r*.88, tz + math.sin(a + .3)*r*.88, 1.4), g(tx + math.cos(a + .7)*.5, tz + math.sin(a + .7)*.5, 3.2), g(tx + math.cos(a + .8)*1.3, tz + math.sin(a + .8)*1.3, 4.7), g(tx + math.cos(a + .8)*U(2.4, 3.8), tz + math.sin(a + .8)*U(2.4, 3.8), U(5.4, 7))], .17, 'bark', 7, bend=.7)
    for i in range(40): a = U(0, 6.28); r = U(1.1, 3.6); y = U(4.6, 5.6); lo = U(2.7, 4.2); d.tube('det', [g(tx + math.cos(a)*r, tz + math.sin(a)*r, y), g(tx + math.cos(a)*r + U(-.1, .1), tz + math.sin(a)*r + U(-.1, .1), lo)], .015, 'bark', 4)
    V, N, F = [], [], []
    for i in range(2400): # 葉：正反兩面的小菱形
        a, b, q = U(0, 6.28), U(-.35, 1.4), U(.75, 1.05); c = g(tx + math.cos(a)*math.cos(b)*4.6*q, tz + math.sin(a)*math.cos(b)*4.6*q, 5.7 + math.sin(b)*2.3*q); c += noise.noise_vector(c*.55)*1.0; n = Vector((U(-1, 1), U(-1, 1), U(-.2, 1))).normalized(); u = n.orthogonal().normalized(); v = n.cross(u); e = U(.17, .29); j = len(V); V += [c + u*e, c + v*e*.55, c - u*e, c - v*e*.55]*2; N += [n]*4 + [-n]*4; F += [(j, j+1, j+2, j+3), (j+7, j+6, j+5, j+4)]
    d.add('det', V, N, F, 'leaf'); [d.torus('det', g(tx, tz, z), .72, .05, 'cloth', (.06, 0, 0), 26, 6) for z in (1.35, 1.5)]
    for i in range(18): a = i*.349; d.box('det', g(tx + math.cos(a)*.78, tz + math.sin(a)*.78, 1.12), (.09, .012, U(.35, .55)), 'cloth' if i % 3 else 'gold', (0, 0, -a + H), .001)
    for a, r, y in ((.5, 2.6, 3.6), (2.2, 3, 3.9), (3.9, 2.4, 3.5), (5.3, 2.9, 3.8)): lantern(tx + math.cos(a)*r, tz + math.sin(a)*r, y, .22); d.rod('det', g(tx + math.cos(a)*r, tz + math.sin(a)*r, y + .4), g(tx + math.cos(a)*r, tz + math.sin(a)*r, 5.4), .008, 'black', n=4)

    CNT('樹')
    # ── 巷子上方：燈籠串、電線、曬衣 ──
    for a, b, y, n in (((-14, -18.5), (-1, -18.4), 3.5, 7), ((-5.5, -16.4), (-5.4, -9), 3.4, 4), ((-10.5, -5), (-10.4, 5), 3.5, 5), ((-9, 7.4), (10, 7.5), 3.7, 9), ((.5, 9), (.5, 27), 3.5, 7), ((-14, 17.4), (12, 17), 3.6, 11), ((18.5, -3), (18.6, 9), 3.6, 5), ((10.6, 10), (16.8, 12.4), 3.5, 3), ((-19.2, 4.2), (-12, 3.2), 3.6, 4), ((11.6, -27), (11.6, -17), 3.5, 4), ((-15.5, -23), (-15.4, -9), 3.3, 5), ((-26, 16.6), (-14, 19), 3.7, 5), ((7.4, -16), (7.6, -9), 3.4, 3)):
        wire((*a, y + .55), (*b, y + .55), .3); 
        for i in range(n): t = (i + .5)/n; lantern(a[0] + (b[0]-a[0])*t, a[1] + (b[1]-a[1])*t, y + .20 - .3*4*t*(1-t) + .16, U(.15, .20), RN.random() < .82)
    for a, b in (((-4, -21, 4.9), (-1, -21.6, 3.4)), ((10, -22, 3.4), (13, -23, 4.6)), ((-4, -25, 5.2), (-1, -26, 3.3)), ((6, -12, 4.8), (9, -13, 2.9)), ((-17, -2, 4.8), (-20, -3, 3.3)), ((-1, 12, 4.9), (2, 12, 3.2)), ((-4, 22, 3.3), (-1, 21, 5.0)), ((9, 20, 5), (17, 17, 3.4)), ((20, 5, 4.9), (17, 12, 3.4)), ((-7, -11, 3.2), (-4, -11.6, 5))): [wire(tuple(p + U(-.2, .2) for p in a), tuple(p + U(-.2, .2) for p in b), U(.15, .4), .014, 6) for _ in range(3)]
    for a, b, y in (((-4, -13.4), (-7, -13.2), 3.1), ((-17, .4), (-20, .2), 3.3), ((-4, 24.4), (-1, 24.6), 3.2), ((10, -25), (13, -25.2), 3.4)):
        wire((*a, y), (*b, y), .12, .010); [d.box('det', g(a[0] + (b[0]-a[0])*t, a[1] + (b[1]-a[1])*t, y - .42), (.46, .015, U(.55, .75)), RN.choice(('cloth', 'clothb', 'clothw', 'clothw')), (U(-.08, .08), 0, U(-.1, .1)), .002) for t in (.22, .5, .78)]
    CNT('燈籠')
    # ── 路燈、木樁、繫船柱、水上的東西 ──
    for x, z in L['lamp']: sx = -1 if x > 0 else 1; d.rod('det', g(x, z, 0), g(x, z, 4.6), .08, 'oldwood', r2=.06, n=10); d.tube('det', [g(x, z, 4.4), g(x + sx*.25, z, 4.75), g(x + sx*.9, z, 4.72)], .03, 'gun', 7, bend=.2); d.lathe('det', [(0, .16), (.07, .16), (.27, 0), (.25, -.01), (.05, .12), (0, .12)], 'verm', T(g(x + sx*.9, z, 4.5)), 16); d.ball('det', g(x + sx*.9, z, 4.52), .07, 'g_warm', n=10); lamps.append((x + sx*.9, z, 4.34, 200, 1))
    boat = grab(BP.s_boat)
    for x, z, a, y in ((35.4, -18, 1.45, -3.1), (35.6, 8, 1.62, -3.05), (-6, 35.6, .08, -3.1), (-36, -4, 1.5, -3.1)):
        merge(d, 'det', boat, T(g(x, z, y), (U(-.06, .06), U(-.03, .03), a))); e = (31.6 if x > 32 else -31.6 if x < -32 else x, 31.6 if z > 32 else -31.6 if z < -32 else z); d.rod('det', g(*e, -.05), g(*e, .5), .10, 'oldwood', n=8); d.tube('det', [g(*e, .35), g((e[0]+x)/2, (e[1]+z)/2, -1.9), g(x, z, -1.9)], .025, 'rope', 6, bend=.8)
    for _ in range(34): # 蚵架與浮球
        a = U(0, 6.28); r = U(40, 62); x, z = math.cos(a)*r, math.sin(a)*r; d.ball('det', g(x, z, -2.95), U(.22, .4), RN.choice(('verm', 'ochre', 'foam')), n=7)
    for cx, cz in ((52, -14), (47, 34), (-50, 20)):
        for i in range(5):
            for j in range(4): d.rod('det', g(cx + i*1.8, cz + j*1.8, -6), g(cx + i*1.8 + U(-.1, .1), cz + j*1.8, -1.7 + U(0, .5)), .06, 'oldwood', n=5)
        [d.rod('det', g(cx - .4, cz + j*1.8, -1.95), g(cx + 7.6, cz + j*1.8, -1.95), .05, 'oldwood', n=5) for j in range(4)]; [d.rod('det', g(cx + i*1.8, cz - .4, -1.9), g(cx + i*1.8, cz + 5.8, -1.9), .05, 'oldwood', n=5) for i in range(5)]
    CNT('水上')
    # ── 遠處：遠潮號，三十年前沉在外海的渡輪，船頭露出水面 ──
    X = T(g(-14, -92, -9), (.30, -.24, .12)); d.pre = X; S = np.linspace(0, 1, 15); hull = lambda t, y, s: Vector((-34 + 68*t, s*7.4*min(1, (1-abs(2*t-1)**3.2))**.6*(.72 + .28*min(1, y/9)), y + 3.2*max(0, abs(2*t-1) - .55)**1.5*(y/12)))
    for s in (-1, 1):
        ys = np.linspace(0, 12, 6)
        for q in range(5):
            V, N, F = [], [], []
            for t in S:
                for y in (ys[q], ys[q+1]): V.append(hull(t, y, s)); N.append(Vector((0, s, .12)).normalized())
            F = [(2*i, 2*i+2, 2*i+3, 2*i+1) for i in range(14)]; F = [f if (V[f[1]]-V[f[0]]).cross(V[f[2]]-V[f[1]]).y*s > 0 else f[::-1] for f in F]; d.add('det', V, N, F, 'rust' if q in (0, 1) else 'ship')
        [d.box('det', (x, s*4.9, z), (1.1, .12, .9), 'glass', b=.02) for x in np.arange(-18, 22, 2.2) for z in (14.2, 17.4)]; [d.box('det', (-22 + i*4, s*7.1, 8), (.7, .5, .7), 'black', b=.02) for i in range(11)]
    dk = [hull(t, 12, -1) for t in S] + [hull(t, 12, 1) for t in S[::-1]]; d.add('det', dk, [(0, 0, 1)]*30, [tuple(range(30))], 'rust'); [d.box('det', (x, 0, z), (l, w, hh), 'ship', b=.08) for x, z, l, w, hh in ((2, 14, 44, 9.7, 3.6), (2, 17.4, 38, 9.7, 3.0), (-12, 20.4, 10, 8, 2.8))]; d.cyl('det', (8, 0, 21.8), 2, 6, 'verm', (.0, -.16, 0), n=20); d.rod('det', (-14, 0, 21), (-15, 0, 32), .22, 'rust'); d.rod('det', (24, 0, 12), (25, 0, 26), .25, 'rust'); d.box('det', (-9, 0, 21), (3, 8.2, .8), 'g_win', b=.02); d.pre = Matrix()
    for x, z, r_ in ((-64, -48, 9), (-70, -40, 6), (70, 44, 8), (62, 58, 5), (78, -60, 11), (-58, 66, 7)): stone(d, 'det', g(x, z, -4), r_, 'rock', (1, .8, .75), 18)
    CNT('遠處')
    def after(dd, lights): # 小零件的燈光烘進頂點色的透明值
        ob = dd['det']; me = ob.data; c = me.color_attributes.new('LM', 'FLOAT_COLOR', 'CORNER'); me.color_attributes.active_color = c; [q.select_set(q is ob) for q in bpy.data.objects]; bpy.context.view_layer.objects.active = ob; bpy.ops.object.bake(type='DIFFUSE', pass_filter={'DIRECT', 'INDIRECT'}, target='VERTEX_COLORS')
        n = len(me.loops); a = np.empty(n*4, np.float32); me.color_attributes['LM'].data.foreach_get('color', a); q = np.empty(n*4, np.float32); me.color_attributes['Col'].data.foreach_get('color', q); q[3::4] = np.sqrt(np.clip(a[::4]/4, 0, 1)); me.color_attributes['Col'].data.foreach_set('color', q); me.color_attributes.remove(me.color_attributes['LM']); me.color_attributes.active_color = me.color_attributes['Col']; print('AO', 'det light', a[::4].mean(), round(time.time()-BP.T0), 's')
    # 給遊戲用的燈位（殭屍靠近時會被照亮）
    open(os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'build', 'vill', 'lamps.json'), 'w').write(json.dumps([[round(v, 2) for v in l[:4]] for l in lamps if l[3] >= 80]))
    bake_all(k, d, lamps, reds, 'vill', lambda: None, after)

def s_plank(): # 釘門窗的木板：沿 X 長 2.4，兩端各兩根釘
    k = Kit(.8, 81); r = random.Random(4); k.box('body', (0, 0, 0), (2.4, .05, .26), 'wood', b=.012); [k.box('body', (x, -.002, z), (w, .054, .012), 'oldwood', b=.002) for x, z, w in ((-.4, .05, 1.1), (.5, -.04, .9), (0, .09, 1.6))]
    [k.cyl('body', (s*1.12, -.03, z), .016, .02, 'steel', (H, 0, 0), n=8) for s in (-1, 1) for z in (-.06, .06)]; [k.cyl('body', (s*1.12, .03, z), .016, .02, 'steel', (H, 0, 0), n=8) for s in (-1, 1) for z in (-.06, .06)]; BP.fin(k, 's_plank')

def plank(): # 木板貼圖：八條木板，年輪、節疤、接縫與釘孔；可無縫拼貼
    S = 1024; rng = np.random.default_rng(8); fx = np.fft.fftfreq(S)[:, None]*S; fy = np.fft.fftfreq(S)[None]*S
    def nz(p, sx=1, sy=1, lo=1, hi=400): fr = np.hypot(fx*sy, fy*sx); fr[0, 0] = 1; q = np.fft.ifft2(np.fft.fft2(rng.standard_normal((S, S))) * fr**(-p) * ((fr >= lo) & (fr <= hi))).real; return (q - q.mean())/q.std()
    n = 8; y = np.arange(S)[None]; b = (y*n//S).repeat(S, 0); u = (y*n/S % 1).repeat(S, 0); tone = rng.uniform(.62, 1.12, n)[b]; hue = rng.uniform(-.02, .035, n)[b]; off = rng.integers(0, S, n)
    def sh(a): o = a.copy(); [o.__setitem__((slice(None), slice(i*S//n, (i+1)*S//n)), np.roll(a, off[i], 0)[:, i*S//n:(i+1)*S//n]) for i in range(n)]; return o # 每條木板的紋路各自錯開
    grain = sh(nz(1.1, 1, 9, 6, 500)); wide = sh(nz(1.8, 1, 6, 2, 60)); ring = np.sin(wide*3.2 + u*9); dirt = nz(2.0, 1, 1, 1, 60); edge = np.minimum(u, 1-u); gap = np.clip(1 - edge/.022, 0, 1); worn = np.clip(1 - edge/.09, 0, 1)
    h = grain*.05 + ring*.05 + wide*.03 - gap*1.6 - worn*.12; v = np.clip(tone*(.70 + grain*.055 + ring*.05 + wide*.035) - dirt*.05, .05, 1)*(1 - gap*.85)
    for i in range(n): # 釘孔與鏽痕
        for r in (S//8, S//2 + S//8):
            for q in (.25, .75): cx = int((i + q)*S/n); yy, xx = np.ogrid[0:S, 0:S]; m = (xx-cx)**2 + (yy-r)**2; v = np.where(m < 16, v*.25, v); v *= 1 - .45*np.exp(-(((xx-cx)/5)**2 + (np.clip(yy-r, 0, None)/60)**2))*(yy > r)
    c = np.dstack([v*(.80 + hue), v*(.70 + hue*.3), v*(.60 - hue)]); dx, dy = (np.roll(h, -1, 1) - np.roll(h, 1, 1))*2.2, (np.roll(h, -1, 0) - np.roll(h, 1, 0))*2.2; nn = np.dstack([-dx, -dy, np.ones_like(h)]); nn /= np.linalg.norm(nn, axis=2, keepdims=True); ro = np.clip(.80 + grain*.03 - wide*.03, .5, 1); z = np.zeros_like(h)
    for nm, a, q in (('plank_d', c, 86), ('plank_n', nn*.5 + .5, 86), ('plank_r', np.dstack([np.ones_like(h), ro, z]), 78)): im = bpy.data.images.new(nm, S, S); im.colorspace_settings.name = 'Non-Color'; im.pixels.foreach_set(np.dstack([np.clip(a, 0, 1), np.ones_like(h)]).astype(np.float32).ravel()); im.filepath_raw = f'{TEX}/{nm}.jpg'; im.file_format = 'JPEG'; im.save(quality=q); print('IMG', nm, os.path.getsize(f'{TEX}/{nm}.jpg')//1024, 'KB')
if os.environ.get('CNT'): bake_all = lambda *a, **b: None
if __name__ == '__main__':
    for w in WHAT.split(','): fresh(); globals()[w]()
