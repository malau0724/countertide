# 「守燈」模式：貨輪長庚號、暗礁、燈塔投光機、發電機、訊號電芯、燈塔日誌、補給艙、哨戒砲塔、拖纜
# 用法：blender -b --factory-startup --python tools/build_night.py -- <輸出資料夾> <名稱,...>
import sys, os; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from kit import *
import bmesh
from mathutils import noise
OUT, WHAT = sys.argv[sys.argv.index('--') + 1:][:2]
M['hull'] = ((.16, .032, .022), .1, .55, 0); M['hull2'] = ((.018, .040, .062), .1, .5, 0); M['rock'] = ((.050, .054, .056), 0, .75, 0); M['g_ice'] = ((.35, .80, 1), 2, 1, 0); M['g_red'] = ((1, .05, .03), 2, 1, 0)

def s_ship(): # 船頭朝 -Y，全長約 96 公尺，水線在 z=0
    k = Kit(6, 41); b = 'body'; Y = list(np.linspace(-48, 46, 40)); S = 12
    def w(y, t): # t：0 甲板邊、1 龍骨
        u = (y + 48) / 94; f = min(1, (u / .26)) ** (.55 + t * .55); s = min(1, (1 - u) / .10 + .72 - t * .35); return 7.6 * f * max(.05, s) * (1 - max(0, t - .72) / .28 * .55)
    def z(y, t): sheer = 7.2 + max(0, (-y - 24) / 24) ** 2 * 3.4; return sheer + (-5 - sheer) * t
    P = [[Vector((w(y, j / S), y - (1 - j / S) * max(0, (-y - 38) / 10) * 3.2, z(y, j / S))) for j in range(S + 1)] for y in Y]
    for part, a, c in (('hull2', 0, 7), ('hull', 7, S)):
        for sx in (1, -1):
            V, N, F = [], [], []; n = c - a + 1
            for i in range(len(Y)):
                for j in range(a, c + 1):
                    p = P[i][j]; du = P[min(i+1, len(Y)-1)][j] - P[max(i-1, 0)][j]; dv = P[i][min(j+1, S)] - P[i][max(j-1, 0)]; m = dv.cross(du); m = m.normalized() if m.length > 1e-6 else Vector((1, 0, 0))
                    if m.x < 0: m = -m
                    V.append((p.x * sx, p.y, p.z)); N.append((m.x * sx, m.y, m.z))
            for i in range(len(Y) - 1):
                for j in range(n - 1): o = i*n + j; f = (o, o+1, o+n+1, o+n); F.append(f if sx > 0 else f[::-1])
            k.add(b, V, N, F, part)
    V = [(P[i][0].x * s, P[i][0].y, P[i][0].z - .5) for i in range(len(Y)) for s in (1, -1)]; k.add(b, V, [(0, 0, 1)] * len(V), [(2*i, 2*i+2, 2*i+3, 2*i+1) for i in range(len(Y) - 1)], 'hull')
    st = P[-1]; k.add(b, [(p.x * s, p.y, p.z) for p in st for s in (1, -1)], [(0, 1, 0)] * (2 * len(st)), [(2*j, 2*j+1, 2*j+3, 2*j+2) for j in range(S)], 'hull2')
    k.box(b, (0, 0, 2.2), (15.35, 60, .28), 'white', b=.02); cols = ('verm', 'teal', 'ochre', 'gray', 'bone', 'gun')
    for r, y in enumerate(np.arange(-29, 20, 6.5)): # 貨櫃堆
        k.box(b, (0, y + 3.2, 7.6), (14.2, .5, 1.6), 'gun', b=.05); hw = 5 if y > -26 else 4
        for c in range(hw):
            x = (c - (hw - 1) / 2) * 2.62
            for l in range([3, 4, 4, 5, 4, 5, 4, 3][r % 8] - (1 if random.random() < .3 else 0)): k.box(b, (x, y, 8.0 + l * 2.6 + .3), (2.44, 6.05, 2.52), cols[random.randrange(6)], b=.06)
    k.box(b, (0, 33, 11.5), (13.4, 10.5, 9.6), 'bone', b=.2); k.box(b, (0, 32.6, 18.2), (12.0, 8.6, 4.2), 'white', b=.2); k.box(b, (0, 31.6, 22.0), (17.2, 6.2, 3.2), 'white', b=.2); k.box(b, (0, 28.42, 22.3), (15.8, .12, 1.3), 'g_warm', b=.02); [k.box(b, (s*8.62, 31.4, 22.3), (.12, 4.4, 1.2), 'g_warm', b=.02) for s in (-1, 1)]; k.box(b, (0, 32, 23.9), (13, 5, .5), 'verm', b=.05)
    for lv, zz, hx in ((0, 9.4, 6.75), (1, 12.2, 6.75), (2, 14.8, 6.75), (3, 18.4, 6.05)): # 艙窗
        for i in range(6):
            for s in (-1, 1): (random.random() < .78) and k.box(b, (s * hx, 28.9 + i * 1.6, zz), (.10, .75, .75), 'g_warm', b=.02)
            (random.random() < .7) and k.box(b, (-5 + i * 2, (27.72 if lv < 3 else 28.26), zz), (.75, .10, .75), 'g_warm', b=.02)
    k.lathe(b, [(0, 0), (2.1, 0), (1.8, 7.5), (1.5, 7.8), (0, 7.8)], 'verm', T((0, 39.8, 15.8), (0, 0, 0), (1, 1.35, 1)), 24); k.lathe(b, [(2.02, 0), (1.92, 2)], 'bone', T((0, 39.8, 19.2), (0, 0, 0), (1.02, 1.37, 1)), 24)
    k.rod(b, (0, 31.5, 24), (0, 31.5, 33), .22, 'gun'); k.box(b, (0, 31.5, 29), (5, .3, .3), 'gun'); k.ball(b, (0, 31.5, 33.2), .55, 'g_white', n=12); k.rod(b, (0, -41, 9), (0, -41, 21), .30, 'gun'); k.ball(b, (0, -41, 21.4), .60, 'g_white', n=12); k.ball(b, (-8.8, 31, 24.2), .6, 'g_red', n=12); k.ball(b, (8.8, 31, 24.2), .6, 'g_mint', n=12)
    [k.ball(b, (s * 7.1, y, 9.6), .30, 'g_warm', n=8) for s in (-1, 1) for y in range(-22, 28, 9)]; [k.rod(b, (s * 7.1, y, 7), (s * 7.1, y, 9.4), .09, 'gun', n=6) for s in (-1, 1) for y in range(-22, 28, 9)]
    for y in (-14, 8): k.rod(b, (0, y, 7), (0, y, 27), .55, 'ochre', n=12); k.rod(b, (0, y, 24), (0, y - 11, 29), .32, 'ochre', n=8); k.rod(b, (0, y, 27), (0, y - 11, 29), .07, 'black', n=5)
    for s in (-1, 1): k.box(b, (s * 7.4, 36, 10.6), (1.8, 6, 1.9), 'verm', b=.5); k.text(b, '長 庚', 3.4, 'white', T((s * 7.72, 37.5, 4.6), (H, 0, s * H))); k.text(b, 'CHANG GENG', 1.5, 'white', T((s * 7.72, 25, 4.9), (H, 0, s * H)))
    return k, {}, {}
def s_reef():
    k = Kit(4, 42)
    for i, (x, y, r, h) in enumerate([(0, 0, 9, 8), (12, 5, 6, 4.5), (-11, 6, 7, 5.5), (-20, -2, 4.5, 3), (21, -3, 5, 6), (4, -12, 5, 3), (30, 6, 3.4, 2.4)]):
        bm = bmesh.new(); bmesh.ops.create_icosphere(bm, subdivisions=4, radius=1)
        for v in bm.verts: p = v.co.copy(); q = p * 1.3 + Vector((i * 7.1, 3, 1)); d = 1 + .55 * (noise.fractal(q, .9, 2.1, 5) ) + .25 * abs(noise.noise(q * 2.4)); v.co = Vector((p.x * r * d + x, p.y * r * d + y, p.z * h * d * (1.3 if p.z > 0 else 1) - 1))
        me = bpy.data.meshes.new('r'); bm.to_mesh(me); bm.free(); k.mesh('body', me, 'rock')
    return k, {}, {}
def s_lamp(): # 原點在塔軸心；head 可俯仰；燈口朝 -Y
    k = Kit(1.4, 43); b = 'yoke'; R = -3.72; Z = 10.25
    k.torus(b, (0, 0, 9.05), 2.55, .09, 'gun', n=48); k.torus(b, (0, 0, 9.28), 2.55, .06, 'brass', n=48); k.side(b, [(-4.0, 9.0), (-2.3, 9.0), (-2.3, 9.3), (-4.0, 9.2)], 1.7, 'teal', b=.05); k.side(b, [(-4.0, 8.95), (-2.4, 8.2), (-2.4, 8.5), (-3.2, 9.0)], .22, 'gun', b=.03)
    for s in (-1, 1): k.side(b, [(R - .28, 9.15), (R + .30, 9.15), (R + .18, Z + .22), (R - .16, Z + .22)], .16, 'verm', s * .92, .03); k.cyl(b, (s * 1.02, R, Z), .17, .14, 'brass', (0, H, 0), n=20); k.bolts(b, [(s * .92, R + y, 9.26) for y in (-.18, .2)], .035)
    d = 'head'; k.lathe(d, [(0, -.62), (.38, -.60), (.62, -.40), (.80, -.05), (.84, .55), (.90, .58), (.90, .74), (.82, .76), (.80, .62), (.0, .60)], 'bone', T((0, R, Z), (H, 0, 0)), 44, (5, 7)); k.lathe(d, [(.0, .63), (.30, .66), (.78, .64)], 'g_white', T((0, R, Z), (H, 0, 0)), 44, smooth=True)
    for r in (.24, .44, .62): k.torus(d, (0, R - .68, Z), r, .022, 'brass', (H, 0, 0), 40, 8)
    [k.box(d, (math.cos(a) * .72, R + .12, Z + math.sin(a) * .72), (.05, .55, .30), 'gun', (0, -a, 0), .01) for a in np.linspace(0, 2*PI, 13)[:-1]]; k.cyl(d, (0, R + .62, Z), .20, .22, 'gun', (H, 0, 0), n=20); k.tube(b, [(.3, R + .7, Z - .1), (.4, R + 1.0, Z - .6), (.3, -2.4, 9.2)], .05, 'rubber', 10, bend=.2); return k, {d: (0, R, Z)}, {d: b}
def s_dyn(): # 發電機：fly 飛輪；off/on 指示燈由遊戲切換
    k = Kit(1.5, 44); b = 'body'; k.box(b, (0, 0, .12), (1.9, 1.15, .24), 'gun', b=.04); k.cyl(b, (.12, 0, .78), .50, 1.10, 'ochre', (0, H, 0), n=36); [k.torus(b, (x, 0, .78), .51, .035, 'gun', (0, H, 0), 40) for x in (-.30, .12, .54)]
    for i in range(10): a = i * PI / 5; k.box(b, (.12, math.cos(a) * .53, .78 + math.sin(a) * .53), (.70, .05, .09), 'gun', (a, 0, 0), .012)
    k.cyl('fly', (-.72, 0, .78), .56, .13, 'verm', (0, H, 0), n=40); k.cyl('fly', (-.80, 0, .78), .16, .10, 'brass', (0, H, 0), n=20); [k.box('fly', (-.80, math.cos(a) * .33, .78 + math.sin(a) * .33), (.03, .30, .08), 'bone', (a, 0, 0), .01) for a in (0, 2.09, 4.19)]
    k.box(b, (.80, 0, .92), (.34, .74, 1.0), 'teal', b=.04); k.box(b, (.98, 0, 1.12), (.03, .52, .34), 'glass', b=.008); k.tube(b, [(.1, .3, 1.2), (.1, .3, 1.75), (.1, .62, 1.85)], .07, 'rust', 12, bend=.14); k.rod(b, (.80, -.24, 1.4), (.80, -.24, 1.78), .035, 'gun')
    k.cyl('off', (.80, -.24, 1.88), .11, .20, 'g_coral', n=20); k.cyl('on', (.80, -.24, 1.88), .115, .21, 'g_mint', n=20); k.cyl(b, (.80, -.24, 2.0), .13, .04, 'gun', n=20); [k.box(n, (.999, y, 1.12), (.012, .10, .20), m, b=.003) for n, m in (('off', 'g_coral'), ('on', 'g_mint')) for y in (-.16, 0, .16)]; return k, {'fly': (-.72, 0, .78)}, {}
def s_fuse(): # 訊號電芯（要搬的）
    k = Kit(.8, 45); b = 'body'; k.cyl(b, (0, 0, .45), .17, .52, 'g_warm', n=28)
    for z in (.12, .78): k.lathe(b, [(0, -.10), (.22, -.10), (.26, -.06), (.26, .06), (.22, .10), (0, .10)], 'teal', T((0, 0, z)), 32, (1, 3))
    [k.rod(b, (math.cos(a) * .22, math.sin(a) * .22, .12), (math.cos(a) * .22, math.sin(a) * .22, .78), .024, 'brass', n=10) for a in np.linspace(0, 2*PI, 6)[:-1]]; k.tube(b, [(-.15, 0, .86), (-.15, 0, 1.04), (.15, 0, 1.04), (.15, 0, .86)], .03, 'verm', 10, bend=.08); k.torus(b, (0, 0, .45), .185, .02, 'gun', n=30); return k, {}, {}
def s_log(): # 燈塔日誌：防水鐵盒裡的本子
    k = Kit(.5, 46); b = 'body'; k.box(b, (0, 0, .045), (.34, .46, .09), 'gun', b=.015); k.box(b, (0, 0, .10), (.28, .40, .06), 'bone', b=.008); k.box(b, (0, 0, .135), (.30, .42, .018), 'teal', b=.006); k.box(b, (-.14, 0, .10), (.03, .42, .085), 'brass', b=.008); k.lathe(b, [(0, 0), (.07, 0), (.07, .012), (0, .012)], 'g_warm', T((.02, .04, .143)), 5); k.text(b, '燈', .11, 'brass', T((.02, -.11, .146))); return k, {}, {}
def s_pod(): # 補給艙，落地後 lid 打開
    k = Kit(1.4, 47); b = 'body'; k.lathe(b, [(0, 0), (.30, .02), (.52, .20), (.56, .34), (.56, 1.60), (.50, 1.70), (0, 1.70)], 'bone', Matrix(), 36, (1, 2, 4)); [k.torus(b, (0, 0, z), .565, .035, 'gun', n=40) for z in (.42, 1.0, 1.56)]
    for a in (H, PI + H, 0, PI): c, s = math.cos(a), math.sin(a); k.pre = T((0, 0, 0), (0, 0, a)); k.side(b, [(.50, .9), (.92, .2), (.98, .0), (.90, .0), (.50, .4)], .08, 'verm', b=.02); k.pre = Matrix()
    k.box(b, (0, -.50, 1.02), (.62, .18, .82), 'black', b=.03); [k.cyl(b, (x, -.56, .96), .085, .44, 'g_mint', n=16) for x in (-.18, .0, .18)]; k.box('lid', (0, -.60, 1.02), (.70, .06, .92), 'verm', b=.02); k.lathe(b, [(0, 1.70), (.44, 1.70), (.40, 1.92), (.20, 2.08), (0, 2.12)], 'verm', Matrix(), 32, smooth=True); k.ball(b, (0, 0, 2.16), .08, 'g_warm'); return k, {'lid': (0, -.60, .56)}, {}
def s_sentry():
    k = Kit(1.2, 48); b = 'body'; k.cyl(b, (0, 0, .62), .16, .55, 'gun', n=24); k.cyl(b, (0, 0, .92), .24, .10, 'brass', n=28)
    for a in (H, H + 2.09, H - 2.09): c, s = math.cos(a), math.sin(a); k.rod(b, (c * .12, s * .12, .62), (c * .66, s * .66, .10), .055, 'gun', n=12); k.box(b, (c * .70, s * .70, .05), (.28, .18, .08), 'verm', (0, 0, a), .02)
    d = 'head'; k.side(d, [(-.38, 1.0), (.42, 1.0), (.50, 1.14), (.42, 1.42), (-.22, 1.46), (-.40, 1.28)], .46, 'bone', b=.04); k.side(d, [(-.10, 1.40), (.32, 1.38), (.28, 1.52), (-.04, 1.54)], .30, 'teal', b=.02); k.box(d, (0, -.36, 1.34), (.26, .10, .07), 'g_mint', b=.015)
    for s in (-1, 1): k.cyl(d, (s * .13, -.68, 1.16), .042, .72, 'steel', (H, 0, 0), n=16); k.cyl(d, (s * .13, -1.0, 1.16), .062, .14, 'gun', (H, 0, 0), n=18); k.cyl(d, (s * .34, .08, 1.18), .17, .20, 'ochre', (0, H, 0), n=24)
    return k, {d: (0, 0, .96)}, {d: b}
def e_hook(): # 拖纜：四足絞盤機，射出鋼纜把人拖走
    k = Kit(1.2, 49); b = 'body'; k.box(b, (0, .05, .82), (.78, 1.00, .30), 'gray', b=.06); k.side(b, [(-.62, .72), (-.40, .66), (-.38, .98), (-.56, 1.02)], .56, 'teal', b=.03); k.box(b, (0, -.60, .88), (.34, .04, .06), 'g_coral', b=.01)
    for s in (-1, 1): k.side(b, [(-.22, .95), (.42, .95), (.26, 1.52), (-.02, 1.52)], .08, 'verm', s * .37, .02); k.cyl(b, (s * .44, .12, 1.34), .10, .08, 'brass', (0, H, 0), n=18); k.cyl(b, (s * .27, .50, .92), .10, .34, 'g_coral', n=18); [k.torus(b, (s * .27, .50, z), .105, .018, 'gun', n=20, m=8) for z in (.80, 1.04)]
    d = 'drum'; k.cyl(d, (0, .12, 1.34), .25, .60, 'black', (0, H, 0), n=30); [k.torus(d, (x, .12, 1.34), .26, .028, 'steel', (0, H, 0), 30, 8) for x in np.linspace(-.22, .22, 8)]; [k.cyl(d, (s * .32, .12, 1.34), .36, .05, 'ochre', (0, H, 0), n=30) for s in (-1, 1)]
    g = 'gun'; k.cyl(g, (0, -.42, 1.14), .10, .70, 'gun', (H, 0, 0), n=22); k.torus(g, (0, -.74, 1.14), .11, .03, 'brass', (H, 0, 0), 24); k.lathe(g, [(.05, -.05), (.09, 0), (.05, .22), (0, .34)], 'steel', T((0, -.76, 1.14), (H, 0, 0)), 16); [k.rod(g, (math.cos(a) * .06, -.92, 1.14 + math.sin(a) * .06), (math.cos(a) * .20, -.78, 1.14 + math.sin(a) * .20), .024, 'verm', n=8) for a in (H, H + 2.09, H - 2.09)]
    pv, pa = {d: (0, .12, 1.34), g: (0, -.10, 1.14)}, {d: b, g: b}
    for i, a in enumerate((PI/4, 3*PI/4, 5*PI/4, 7*PI/4)):
        n = f'leg{i}'; c, s = math.cos(a), math.sin(a); h = (c*.48, s*.55, .80); kn = (c*.90, s*.98, 1.08); f = (c*1.16, s*1.24, .06); k.ball(n, h, .11, 'gun'); k.rod(n, h, kn, .065, 'verm', n=12); k.ball(n, kn, .09, 'brass'); k.rod(n, kn, f, .06, 'gun', .035, 12); k.lathe(n, [(0, 0), (.12, 0), (.13, .02), (.09, .08), (0, .09)], 'gun', T((f[0], f[1], 0)), 16); pv[n] = h; pa[n] = b
    return k, pv, pa
D = dict(s_ship=4, s_reef=5, s_lamp=.4, s_dyn=.4, s_fuse=.15, s_log=.08, s_pod=.3, s_sentry=.3, e_hook=.4)
for n in WHAT.split(','): fresh(); k, pv, pa = globals()[n](); o = k.build(pv, pa); ao_vertex([v for q, v in o.items() if q not in ('on', 'off')], n in ('s_dyn', 's_pod', 's_sentry'), D[n], 1.1, 24 if n in ('s_ship', 's_reef') else 32); export(f'{OUT}/{n}.glb')
