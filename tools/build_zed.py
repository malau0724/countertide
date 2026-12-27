# 屍潮的溺屍：用距離場雕出身體（布料厚度、破口、皺褶都在場裡），再轉成網格並算關節權重
# 用法：blender -b --factory-startup --python tools/build_zed.py -- <輸出資料夾> <名稱,名稱...>
# UVMap.002（Skin）＝(骨頭A + 16*骨頭B + 256*可換色布料, 骨頭B的權重)
import sys, os; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from kit import *
import openvdb as vdb
OUT, WHAT = sys.argv[sys.argv.index('--') + 1:][:2]
PEL, CHE, HEAD, JAW, UAL, LAL, UAR, LAR, THL, SHL, FTL, THR, SHR, FTR = range(14)
RG = np.random.default_rng(5); LAT = RG.random((32, 32, 32)).astype(np.float32)
def vn(x, y, z): # 平滑晶格雜訊 0–1
    r = 0; ix, iy, iz = np.floor(x).astype(int), np.floor(y).astype(int), np.floor(z).astype(int); fx, fy, fz = x - ix, y - iy, z - iz; fx, fy, fz = (f * f * (3 - 2 * f) for f in (fx, fy, fz))
    for a in (0, 1):
        for b in (0, 1):
            for c in (0, 1): r = r + LAT[(ix+a) & 31, (iy+b) & 31, (iz+c) & 31] * (fx if a else 1-fx) * (fy if b else 1-fy) * (fz if c else 1-fz)
    return r
def fb(x, y, z, s=1, o=0): x, y, z = x*s+o, y*s+o*1.7, z*s+o*.3; return vn(x, y, z) * .55 + vn(x*2.1, y*2.1, z*2.1) * .3 + vn(x*4.3, y*4.3, z*4.3) * .15
def smin(a, b, k): h = np.maximum(k - np.abs(a - b), 0) / k; return np.minimum(a, b) - h * h * k * .25
class P: # 圓錐膠囊；r 可以是 (前後壓扁)
    def __init__(s, a, b, ra, rb, bone, ch, s0=0, s1=1, k=.035, sq=1): s.a, s.b, s.ra, s.rb, s.bone, s.ch, s.s0, s.s1, s.k, s.sq = np.array(a, float), np.array(b, float), ra, rb, bone, ch, s0, s1, k, sq
    def d(s, x, y, z):
        ba = s.b - s.a; L = ba @ ba; px, py, pz = x - s.a[0], (y - s.a[1]), z - s.a[2]; t = np.clip((px*ba[0] + py*ba[1] + pz*ba[2]) / L, 0, 1); qx, qy, qz = px - ba[0]*t, (py - ba[1]*t) / s.sq, pz - ba[2]*t
        return (np.sqrt(qx*qx + qy*qy + qz*qz) - (s.ra + (s.rb - s.ra) * t)) * min(1, s.sq), s.s0 + (s.s1 - s.s0) * t
class E_: # 橢球
    def __init__(s, c, r, bone, ch, k=.05): s.c, s.r, s.bone, s.ch, s.k = c, r, bone, ch, k
    def d(s, x, y, z): px, py, pz = x - s.c[0], y - s.c[1], z - s.c[2]; a = np.sqrt((px/s.r[0])**2 + (py/s.r[1])**2 + (pz/s.r[2])**2) + 1e-6; b = np.sqrt((px/s.r[0]**2)**2 + (py/s.r[1]**2)**2 + (pz/s.r[2]**2)**2) + 1e-6; return a * (a - 1) / b, np.zeros_like(px)
class B_: # 圓角方塊
    def __init__(s, c, h, r, bone, ch, k=.015): s.c, s.h, s.r, s.bone, s.ch, s.k = c, h, r, bone, ch, k
    def d(s, x, y, z): q = [np.abs(v - s.c[i]) - s.h[i] + s.r for i, v in enumerate((x, y, z))]; return np.sqrt(sum(np.maximum(v, 0)**2 for v in q)) + np.minimum(np.maximum(np.maximum(q[0], q[1]), q[2]), 0) - s.r, np.zeros_like(x)
def field(prims, x, y, z):
    """合成距離、最近零件的部位、部位參數、最近的骨頭"""
    D = None; near = np.full(x.shape, 9e9, np.float32); ch = np.zeros(x.shape, np.int8); par = np.zeros(x.shape, np.float32)
    for p in prims:
        d, s = p.d(x, y, z); D = d if D is None else smin(D, d, p.k); m = d < near; near = np.where(m, d, near); ch = np.where(m, p.ch, ch); par = np.where(m, s, par)
    return D.astype(np.float32), ch, par
def bones(prims, x, y, z):
    W = np.full((14, x.size), 9e9)
    for p in prims: W[p.bone] = np.minimum(W[p.bone], p.d(x, y, z)[0])
    o = np.argsort(W, 0); i = np.arange(x.size); a, b = o[0], o[1]; g = W[b, i] - W[a, i]; w = .5 * np.clip(1 - g / .055, 0, 1) ** 1.3; return a, b, w
def surf(f, lo, hi, h):
    ax = [np.arange(lo[i], hi[i], h) for i in range(3)]; X, Y, Z = np.meshgrid(*ax, indexing='ij'); d = f(X, Y, Z).astype(np.float32); b = 3 * h; g = vdb.FloatGrid(b); g.copyFromArray(np.clip(d, -b, b)); g.transform = vdb.createLinearTransform(voxelSize=h)
    V, T3, Q = g.convertToPolygons(isovalue=0, adaptivity=0); return V + np.array(lo), [tuple(q) for q in Q] + [tuple(t) for t in T3]
def mesh(V, F, tris):
    me = bpy.data.meshes.new('m'); me.from_pydata([tuple(v) for v in V], [], F); me.validate(); me.update(); o = bpy.data.objects.new('m', me); bpy.context.collection.objects.link(o)
    n = sum(len(p.vertices) - 2 for p in me.polygons); m = o.modifiers.new('d', 'DECIMATE'); m.ratio = min(1, tris / n); m.use_collapse_triangulate = True; dg = bpy.context.evaluated_depsgraph_get(); m2 = bpy.data.meshes.new_from_object(o.evaluated_get(dg)); o.modifiers.clear(); o.data = m2
    for p in m2.polygons: p.use_smooth = True
    m2.update(); nn = np.empty(len(m2.vertices) * 3, np.float32); m2.vertices.foreach_get('normal', nn); v = np.empty(len(m2.vertices) * 3, np.float32); m2.vertices.foreach_get('co', v); return o, v.reshape(-1, 3), nn.reshape(-1, 3)
def dress(o, v, n, col, me_, ro, skin, uvs=.9):
    me = o.data; li = np.empty(len(me.loops), np.int32); me.loops.foreach_get('vertex_index', li); ax = np.abs(n).argmax(1); uv = np.where((ax == 0)[:, None], v[:, [1, 2]], np.where((ax == 1)[:, None], v[:, [0, 2]], v[:, [0, 1]])) / uvs
    for nm, a in (('UVMap', uv), ('Data', np.stack([me_, 1 - ro], 1)), ('Skin', skin)): me.uv_layers.new(name=nm).data.foreach_set('uv', a[li].astype(np.float32).ravel())
    c = np.ones((len(li), 4), np.float32); c[:, :3] = col[li]; ca = me.color_attributes.new('Col', 'FLOAT_COLOR', 'CORNER'); ca.data.foreach_set('color', c.ravel()); me.color_attributes.active_color = ca
    me.materials.clear(); me.materials.append(bpy.data.materials.get('Kit') or bpy.data.materials.new('Kit')); return o
mix = lambda a, b, t: np.asarray(a) * (1 - t[:, None]) + np.asarray(b) * t[:, None]
ss = lambda a, b, x: (lambda t: t * t * (3 - 2 * t))(np.clip((x - a) / (b - a), 0, 1))
SKIN, SKIN2, BRUISE, ICHOR, BONE = (.34, .37, .28), (.135, .185, .135), (.20, .085, .115), (.060, .010, .012), (.60, .54, .42)

TOR, HD, ARL, ARR, LEL, LER, EXT = 1, 2, 3, 4, 5, 6, 7
def body(fat=1., thin=0., belly=0., neck=0., arm=1., leg=1.):
    t = 1 - thin; J = lambda s: dict(sh=(s*.185, .005, 1.415), el=(s*.330, .015, 1.165), wr=(s*.450, -.015, .960), hp=(s*.092, 0, .930), kn=(s*.108, -.012, .505), an=(s*.114, .025, .095))
    L = [E_((0, 0, 1.285), (.158*fat*t, .108*fat*t, .195), CHE, TOR), E_((0, .035, 1.40), (.150*fat*t, .075*fat, .085), CHE, TOR, .06), E_((0, .002, 1.075), (.128*fat*t, .092*fat*t, .150), CHE, TOR), E_((0, .005, .935), (.146*fat*t, .108*fat, .105), PEL, TOR, .05), P((0, .01, 1.42), (0, -.012, 1.565 + neck), .056*t, .047, HEAD, HD, k=.05), P((-.16, .01, 1.425), (.16, .01, 1.425), .060*t, .060*t, CHE, TOR, k=.05)]
    if belly: L += [E_((0, -.085, 1.09), (.245*belly, .235*belly, .255*belly), CHE, TOR, .09), E_((0, .03, 1.30), (.215*belly, .17*belly, .20), CHE, TOR, .08), E_((0, .03, .95), (.205*belly, .17*belly, .13), PEL, TOR, .08)]
    for s, ca, ua, la, cl, th, sh, ft in ((-1, ARL, UAL, LAL, LEL, THL, SHL, FTL), (1, ARR, UAR, LAR, LER, THR, SHR, FTR)):
        j = J(s); L += [P(j['sh'], j['el'], .052*arm, .038*arm, ua, ca, 0, 1, .045), P(j['el'], j['wr'], .038*arm, .026*arm, la, ca, 1, 2, .03), P(j['hp'], j['kn'], .080*leg, .053*leg, th, cl, 0, 1, .045), P(j['kn'], j['an'], .053*leg, .036*leg, sh, cl, 1, 2, .03), P((s*.114, .050, .062), (s*.124, -.115, .045), .043, .036, ft, cl, 2.05, 2.5, .03, 1)]
    return L
def hands(claw=1.):
    L = []
    for s, la, ca in ((-1, LAL, ARL), (1, LAR, ARR)):
        w = Vector((s*.450, -.015, .960)); d = Vector((s*.50, -.12, -.86)).normalized(); f = Vector((0, -1, 0)); f = (f - d * f.dot(d)).normalized(); q = d.cross(f); at = lambda a, b, c: tuple(w + d * a + q * b + f * c)
        L += [P(at(-.03, 0, 0), at(.035, 0, 0), .026, .030, la, ca, 1.8, 2, .02), P(at(.03, -.012, 0), at(.075, -.014, .004), .024, .021, la, ca, 2, 2.2, .02), P(at(.03, .014, 0), at(.075, .016, .004), .024, .020, la, ca, 2, 2.2, .02)]
        for i, b in enumerate((-.030, -.010, .011, .031)): l = (.040, .048, .046, .036)[i] * claw; m = at(.078 + l, b * 1.35, .014); L += [P(at(.074, b, .003), m, .0105, .0095, la, ca, 2.3, 2.6, .012), P(m, at(.078 + l * 1.75, b * 1.5, .042 + .012 * claw), .0095, .0060, la, ca, 2.6, 3, .010)]
        L += [P(at(.030, -s*.026, .012), at(.075, -s*.052, .034), .0125, .0095, la, ca, 2.3, 2.6, .014), P(at(.075, -s*.052, .034), at(.102, -s*.050, .056), .0095, .006, la, ca, 2.6, 3, .01)]
    return L
def head(neck=0., gape=0., hair=0., wide=1., seed=0):
    z = neck; pos = [E_((0, .012, 1.668+z), (.076*wide, .096, .100), HEAD, HD, .03), E_((0, -.040, 1.612+z), (.056*wide, .058, .070), HEAD, HD, .03), P((-.052*wide, -.058, 1.628+z), (.052*wide, -.058, 1.628+z), .018, .018, HEAD, HD, k=.02), P((-.05, -.080, 1.688+z), (.05, -.080, 1.688+z), .013, .013, HEAD, HD, k=.018), P((0, -.090, 1.672+z), (0, -.108, 1.634+z), .008, .011, HEAD, HD, k=.014)] + [E_((s*.077*wide, .018, 1.655+z), (.010, .022, .030), HEAD, HD, .01) for s in (-1, 1)]
    neg = [E_((s*.031, -.098, 1.662+z), (.0195, .026, .0165), HEAD, HD) for s in (-1, 1)] + [E_((0, -.108, 1.636+z), (.0085, .010, .010), HEAD, HD), E_((0, -.082, 1.582+z-gape*.016), (.030+gape*.006, .044, .017+gape*.026), HEAD, HD)] + [E_((s*.056, -.066, 1.603+z), (.014, .020, .022), HEAD, HD) for s in (-1, 1)]
    jaw = [P((s*.050, .0, 1.600+z-gape*.012), (s*.020, -.076, 1.560+z-gape*.052), .014, .015, JAW, HD, k=.02) for s in (-1, 1)] + [P((-.020, -.078, 1.560+z-gape*.052), (.020, -.078, 1.560+z-gape*.052), .016, .016, JAW, HD, k=.02)]
    return pos, neg, jaw
def make(name, bodyk={}, headk={}, claw=1., sl=(1.5, .6), tr=(1.75, 1.2), hem=.93, cloth=(.18, .24, .28), pants=(.09, .10, .12), shoe=(.03, .028, .026), bare=0, hole=.62, tris=(3300, 1500, 900), extra=None, exk=None, hood=None, hair=None, gore=1., skirt=0, seed=1, naked=0):
    fresh(); random.seed(seed); L = body(**bodyk); X = extra() if extra else []; objs = []
    def mask(ch, s, x, y, z): # 1＝有布料
        n = (fb(x, y, z, 17, seed * 3.1) - .5) * .55; big = fb(x, y, z, 7, seed * 1.7 + 9); m = np.zeros(x.shape, bool); sk = np.zeros(x.shape, np.int8)
        for c, lim in ((ARL, sl[0]), (ARR, sl[1])): m |= (ch == c) & (s < lim + n * .8)
        for c, lim in ((LEL, tr[0]), (LER, tr[1])): m |= (ch == c) & (s < lim + n * .7)
        shirt = (ch == TOR) & (z > hem + n * .12) & (z < 1.455 + (y > 0) * .03); pan = (ch == TOR) & (z <= 1.0); holes = (big > hole) & (z > 1.0) & (ch != EXT); m |= (shirt & ~holes) | pan | (ch == EXT) & (s < .86 + n * .5); m &= ~(holes & ((ch == ARL) | (ch == ARR))); kind = np.where((ch == LEL) | (ch == LER) | (pan & ~shirt), 2, 1); return m, kind
    def bf(x, y, z):
        d, ch, s = field(L, x, y, z); m, kd = mask(ch, s, x, y, z); w = (fb(x, y, z * .55, 13, seed) - .5); rib = np.sin((z + np.abs(x) * .35) * 118) * .0035 * ((ch == TOR) & (z > 1.12) & (z < 1.37) & (y < .03)); d = d + np.where(m, -.011 - w * .026, (fb(x, y, z, 24, 2) - .5) * .008 + rib * (1 + 2 * bodyk.get('thin', 0)))
        shoes = ((ch == LEL) | (ch == LER)) & (s > 2.02) & ~((bare == 1) & (ch == LER)); d = d - shoes * .010
        return np.maximum(d, .004 - z)
    def paint(x, y, z, ch, s, n):
        m, kd = mask(ch, s, x, y, z); a, b, c = fb(x, y, z, 9, 4), fb(x, y, z, 22, 7), fb(x, y, z, 5, seed + 20); col = mix(np.tile(SKIN, (x.size, 1)), SKIN2, ss(.38, .60, a)); col = mix(col, BRUISE, ss(.50, .66, c) * .85); col = mix(col, (.07, .05, .06), ss(.60, .66, np.abs(fb(x, y, z, 6, 12) - .5) * -4 + .72) * .55); ro = np.full(x.size, .42); g = ss(.60, .66, fb(x, y, z, 11, seed + 40)) * gore; col = mix(col, ICHOR, g * .9)
        base = np.where((kd == 2)[:, None], np.tile(pants, (x.size, 1)), np.tile(cloth, (x.size, 1))) * (.62 + .75 * a)[:, None]; base = mix(base, (.050, .062, .040), ss(.50, .66, c) * .55); base = mix(base, ICHOR, ss(.60, .68, fb(x, y, z, 8, seed + 60)) * .8 * gore); col = np.where(m[:, None], base, col); ro = np.where(m, .72, ro)
        sh = ((ch == LEL) | (ch == LER)) & (s > 2.02) & ~((bare == 1) & (ch == LER)); col = np.where(sh[:, None], np.array(shoe) * (.7 + .6 * b)[:, None], col); ro = np.where(sh, .5, ro); hand = ((ch == ARL) | (ch == ARR)) & (s > 1.9); col = np.where(hand[:, None], mix(col, ICHOR, np.clip(ss(2.2, 2.9, s) * .8 + ss(.5, .6, b) * .3, 0, 1)), col); return col, ro, (m & (kd == 1)).astype(float)
    def part(f, prims, lo, hi, h, n, hd=None):
        V, F = surf(f, lo, hi, h); o, v, nn = mesh(V, F, n); x, y, z = v.T.astype(np.float64); g = bf(x + nn[:, 0] * .01, y + nn[:, 1] * .01, z + nn[:, 2] * .01) if hd is None else None
        e = .004; q = f(*(v + nn * e).T) - f(*(v - nn * e).T)
        if np.median(q) < 0: o.data.flip_normals(); nn = -nn
        _, ch, s = field(prims, x, y, z); col, ro, tint = paint(x, y, z, ch, s, nn) if hd is None else hd(x, y, z, nn); a, b, w = bones(prims, x, y, z); objs.append(dress(o, v, nn, col, np.zeros(len(v)), ro, np.stack([a + 16 * b + 256 * (tint > .5), w], 1)))
    part(bf, L, (-.50, -.44, -.01), (.50, .34, 1.60), .0085, tris[0])
    hL = hands(claw); part(lambda x, y, z: field(hL, x, y, z)[0], hL, (-.66, -.20, .66), (-.38, .10, 1.0), .0042, tris[2] // 2); part(lambda x, y, z: field(hL, x, y, z)[0], hL, (.38, -.20, .66), (.66, .10, 1.0), .0042, tris[2] // 2)
    if not naked:
        pos, neg, jw = head(**headk); zz = headk.get('neck', 0); gp = headk.get('gape', 0)
        def hf(x, y, z):
            d = field(pos, x, y, z)[0]
            for q in neg: d = -smin(-d, q.d(x, y, z)[0], .012)
            d = d + (fb(x, y, z, 30, seed) - .5) * .007
            if hair: # 濕髮：貼著頭皮的厚度＋往下垂的條
                hz = hair['line'] + (np.abs(x) * .6) + (fb(x, y, z * .3, 60, 3) - .5) * .05; hm = (z - zz > hz - (y + .02) * hair['back']) & (y > -.088 + (z - zz - 1.70) * .25); d = d - hm * (.009 + .009 * np.sin(np.arctan2(x, y - .01) * 34 + fb(x, y, z, 12, 1) * 5))
            return d
        def hp(x, y, z, nn):
            a, b = fb(x, y, z, 14, seed + 4), fb(x, y, z, 34, seed); col = mix(np.tile(SKIN, (x.size, 1)), SKIN2, ss(.38, .60, a)); col = mix(col, BRUISE, ss(.48, .66, b) * .6); col = mix(col, (.07, .05, .06), ss(.60, .66, np.abs(fb(x, y, z, 9, 12) - .5) * -4 + .72) * .5); ro = np.full(x.size, .38)
            for s_ in (-1, 1): col = mix(col, (.05, .03, .035), 1 - ss(.018, .040, np.sqrt((x - s_*.031)**2 + (y + .095)**2 + (z - zz - 1.662)**2)))
            mo = np.sqrt((x / 1.3)**2 + (y + .095)**2 + ((z - zz - 1.578 + gp * .02) / 1.05)**2); col = mix(col, ICHOR, 1 - ss(.028, .056 + gp * .02, mo + (b - .5) * .03))
            if hair: hz = hair['line'] + np.abs(x) * .6 + (fb(x, y, z * .3, 60, 3) - .5) * .05; hm = (z - zz > hz - (y + .02) * hair['back']) & (y > -.088 + (z - zz - 1.70) * .25); col = np.where(hm[:, None], np.array(hair['c']) * (.6 + .8 * b)[:, None], col); ro = np.where(hm, .30, ro)
            return col, ro, np.zeros(x.size)
        part(hf, pos, (-.12, -.15, 1.50 + zz), (.12, .15, 1.80 + zz), .0042, tris[1], hp); part(lambda x, y, z: field(jw, x, y, z)[0] + (fb(x, y, z, 30, 8) - .5) * .005, jw, (-.10, -.13, 1.44 + zz), (.10, .06, 1.66 + zz), .0045, 260, hp)
    if hood: # 雨衣帽兜
        zz = headk.get('neck', 0); hL2 = [E_((0, .022, 1.672 + zz), (.112, .128, .134), HEAD, HD, .03), P((0, .055, 1.56 + zz), (0, .06, 1.42), .098, .125, HEAD, HD, k=.05)]
        def hdf(x, y, z): d = field(hL2, x, y, z)[0] - (fb(x, y, z * .6, 16, 5) - .5) * .02; d = np.maximum(d, -(d + .012)); return np.maximum(d, -E_((0, -.125, 1.625 + zz), (.074, .112, .108), 0, 0).d(x, y, z)[0])
        part(hdf, hL2, (-.18, -.17, 1.38), (.18, .22, 1.86 + zz), .0055, 900, lambda x, y, z, nn: (np.where((np.sum(nn * np.stack([x, y - .02, z - 1.65], 1), 1) < 0)[:, None], np.array(hood) * .35, np.array(hood) * (.60 + .8 * fb(x, y, z, 9, 4))[:, None]), np.full(x.size, .36), np.ones(x.size)))
    if skirt: # 衣襬：薄殼，邊緣撕破，跟著骨盆和大腿動
        top, bot = P((0, .0, 1.06), (0, .012, .56), .158, .222, PEL, EXT, 0, 1, .04, .84), [P((s*.092, 0, .80), (s*.10, 0, .50), .1, .1, b, EXT) for s, b in ((-1, THL), (1, THR))]
        def sf(x, y, z): d = top.d(x, y, z)[0] - np.sin(np.arctan2(x, y) * 7 + fb(x, y, z, 6, 2) * 4) * .012 * np.clip((1.0 - z) * 3, 0, 1); d = np.maximum(d, -(d + .013)); hem_ = .64 + (fb(x, y, z * .3, 15, seed + 3) - .5) * .42; return np.maximum(np.maximum(d, (hem_ - z) * .5), z - 1.05)
        part(sf, [top] + bot, (-.30, -.26, .38), (.30, .27, 1.10), .0075, 1300, lambda x, y, z, nn: (mix(np.array(cloth) * (.55 + .8 * fb(x, y, z, 9, 4))[:, None] * np.where(np.sum(nn[:, :2] * np.stack([x, y], 1), 1) < 0, .4, 1)[:, None], ICHOR, ss(.60, .70, fb(x, y, z, 8, seed + 60)) * .8 * gore), np.full(x.size, .6), np.ones(x.size)))
    for (c, h, r, bn, colr, ro) in X: # 救生衣之類的外加塊
        pr = [B_(c, h, r, bn, TOR)]; part(lambda x, y, z: field(pr, x, y, z)[0] - (fb(x, y, z, 14, 6) - .5) * .022, pr, tuple(c[i] - h[i] - .03 for i in range(3)), tuple(c[i] + h[i] + .03 for i in range(3)), .008, 260, lambda x, y, z, nn: (mix(np.array(colr) * (.65 + .7 * fb(x, y, z, 9, 4))[:, None], ICHOR, ss(.58, .68, fb(x, y, z, 10, 33)) * .85), np.full(x.size, ro), np.zeros(x.size)))
    k = Kit(1.0, seed)
    if not naked:
        zz = headk.get('neck', 0); gp = headk.get('gape', 0)
        for s in (-1, 1): k.ball(f'b{HEAD}', (s*.031, -.0765, 1.661 + zz), .0098, 'g_eye', n=10)
        for i in range(7): a = (i - 3) * .0085; k.box(f'b{HEAD}', (a, -.093 + abs(i-3)*.0035, 1.597 + zz), (.0070, .006, .014), 'tooth', b=.0015); k.box(f'b{JAW}', (a, -.088 + abs(i-3)*.0035, 1.572 + zz - gp*.052), (.0070, .006, .013), 'tooth', b=.0015)
    if exk: exk(k)
    for n, o in k.build().items():
        me = o.data; b = int(n[1:]); u = me.uv_layers.new(name='Skin'); a = np.empty(len(me.loops) * 2, np.float32); a[::2] = b + 16 * b; a[1::2] = 0; u.data.foreach_set('uv', a); objs.append(o)
    for o in bpy.context.selected_objects: o.select_set(False)
    for o in objs: o.select_set(True)
    bpy.context.view_layer.objects.active = objs[0]; bpy.ops.object.join(); o = bpy.context.object; o.name = o.data.name = 'zed'
    ao_vertex([o], False, .22, 1.15, 40)
    me = o.data; li = np.empty(len(me.loops), np.int32); me.loops.foreach_get('vertex_index', li); c = np.empty(len(li) * 4, np.float32); at = me.color_attributes['Col'].data; at.foreach_get('color', c); c = c.reshape(-1, 4); n = np.bincount(li, minlength=len(me.vertices))
    for i in range(3): c[:, i] = (np.bincount(li, c[:, i], len(me.vertices)) / np.maximum(1, n))[li]
    at.foreach_set('color', c.ravel()); export(f'{OUT}/{name}.glb', [o])
M['g_eye'] = ((1, .58, .20), 2, 1, 0); M['tooth'] = ((.52, .46, .33), 0, .45, 0); M['canvas'] = ((.20, .165, .105), 0, .85, 0); M['brassd'] = ((.40, .245, .085), .9, .38, 1); M['verd'] = ((.10, .27, .20), .5, .6, 0); M['lead'] = ((.10, .11, .115), .7, .55, 1); M['g_port'] = ((1, .42, .10), 2, 1, 0); M['rope'] = ((.27, .21, .13), 0, .95, 0)

def z_crew(): make('z_crew', headk=dict(gape=.35), sl=(1.65, .75), tr=(1.8, 1.35), cloth=(.115, .185, .235), pants=(.095, .125, .15), hair=dict(line=1.725, back=.75, c=(.022, .020, .018)), seed=1)
def z_vest():
    O = (.62, .155, .025); ex = lambda: [((s*.072, -.122, 1.265), (.058, .040, .165), .028, CHE, O, .55) for s in (-1, 1)] + [((0, .118, 1.27), (.125, .036, .165), .028, CHE, O, .55)] + [((s*.098, .0, 1.468), (.034, .115, .030), .024, CHE, O, .55) for s in (-1, 1)]
    def exk(k): b = f'b{CHE}'; [k.torus(b, (0, .0, z), .150, .0085, 'black', (0, 0, 0), 26, 6) for z in ()]; [k.box(b, (0, -.170, z), (.215, .010, .022), 'black', b=.003) for z in (1.19, 1.33)]; [k.box(b, (s*.072, -.166, 1.385), (.070, .008, .022), 'white', b=.003) for s in (-1, 1)]
    make('z_vest', bodyk=dict(fat=1.04), headk=dict(gape=.2, wide=1.06), sl=(.75, 1.25), tr=(1.2, 1.75), cloth=(.42, .40, .34), pants=(.13, .10, .075), bare=1, extra=ex, exk=exk, hole=.75, hair=dict(line=1.745, back=.35, c=(.10, .085, .07)), seed=2)
def z_coat(): make('z_coat', bodyk=dict(thin=.10), headk=dict(gape=.55, neck=.0), claw=1.15, sl=(1.85, 1.7), tr=(1.4, 1.75), hem=.90, cloth=(.62, .43, .050), pants=(.055, .065, .085), hood=(.62, .43, .050), hole=.80, skirt=1, seed=3, bare=1)
def z_bloat(): make('z_bloat', bodyk=dict(belly=1.0, arm=1.35, leg=1.3, fat=1.1), headk=dict(gape=.45, wide=1.22), sl=(.55, .35), tr=(1.1, 1.45), hem=1.20, cloth=(.34, .33, .30), pants=(.10, .12, .13), hole=.60, tris=(4000, 1300, 900), hair=dict(line=1.765, back=.25, c=(.03, .028, .025)), seed=4)
def z_howl():
    def exk(k): # 垂到胸前的長髮
        for i in range(26): a = (i / 25 - .5) * 4.6; x, y = math.sin(a) * .084, .012 + math.cos(a) * .092; l = random.uniform(.24, .46); k.tube(f'b{HEAD}', [(x * .45, y * .45, 1.822), (x * 1.08, y * 1.05, 1.755), (x * 1.18, y * 1.12, 1.69), (x * 1.25, y * 1.18, 1.62 - l * .4), (x * 1.15 + random.uniform(-.02, .02), y * 1.2, 1.62 - l)], random.uniform(.009, .015), 'black', 5)
    make('z_howl', bodyk=dict(thin=.24, arm=.82, leg=.85, neck=.05), headk=dict(gape=1.5, neck=.05), claw=1.5, sl=(.35, .55), tr=(.9, .6), hem=.86, cloth=(.46, .45, .42), pants=(.40, .39, .36), hole=.58, skirt=1, bare=1, exk=exk, hair=dict(line=1.70, back=.9, c=(.018, .017, .017)), seed=5, gore=.8)
def z_diver():
    def exk(k):
        h, c, p = f'b{HEAD}', f'b{CHE}', f'b{PEL}'; k.ball(h, (0, 0, 1.660), .165, 'brassd', (1, 1.03, 1.04), 30); k.cyl(h, (0, 0, 1.505), .150, .05, 'brassd', n=28); k.torus(h, (0, 0, 1.525), .152, .014, 'verd', n=30, m=8); k.ball(h, (0, .01, 1.70), .163, 'verd', (.96, .99, .92), 24, lo=.1)
        for loc, r, rot in (((0, -.158, 1.655), .068, (H, 0, 0)), ((-.158, -.02, 1.665), .046, (0, -H, 0)), ((.158, -.02, 1.665), .046, (0, H, 0))): k.cyl(h, loc, r * 1.28, .036, 'brassd', rot, n=24); k.ring_bolts(h, loc, r * 1.13, 8, r * .12, rot); k.ball(h, tuple(q * .985 for q in loc[:2]) + (loc[2],), r, 'g_port', (1, 1, 1) if False else (1, .55, 1) if loc[0] == 0 else (.45, 1, 1), 20)
        for a in (-.4, 0, .4): k.rod(h, (a * .10, -.190, 1.585), (a * .10, -.190, 1.725), .006, 'brassd', n=8)
        k.rod(h, (-.066, -.190, 1.655), (.066, -.190, 1.655), .006, 'brassd', n=8); k.cyl(h, (.05, .13, 1.80), .020, .06, 'brassd', (-.6, 0, 0), n=12); k.tube(h, [(.05, .15, 1.83), (.08, .26, 1.80), (.10, .29, 1.60), (.09, .26, 1.44)], .017, 'rubber', 9, bend=.08)
        k.lathe(c, [(.215, -.03), (.235, .0), (.215, .05), (.165, .10), (.150, .115)], 'brassd', T((0, .0, 1.395), (0, 0, 0), (1.08, .86, 1)), 30, (0, 3)); k.ring_bolts(c, (0, 0, 1.415), .205, 12, .013)
        k.box(c, (0, -.158, 1.225), (.17, .045, .15), 'lead', b=.016); k.box(c, (0, .215, 1.20), (.27, .10, .36), 'lead', b=.03)
        for s in (-1, 1): k.cyl(c, (s*.075, .285, 1.20), .066, .40, 'brassd', n=20, b=.025); k.ball(c, (s*.075, .345, 1.20), .030, 'g_port', n=14); k.tube(c, [(s*.12, -.10, 1.44), (s*.11, -.185, 1.32), (s*.08, -.185, 1.27)], .010, 'rope', 7)
        k.torus(p, (0, 0, .985), .185, .024, 'black', n=30, m=8)
        for i in range(6): a = i * 1.047 + .5; k.box(p, (math.sin(a)*.195, -math.cos(a)*.180, .975), (.055, .05, .085), 'lead', (0, 0, a), .012)
        for s, f in ((-1, FTL), (1, FTR)): k.side(f'b{f}', [(-.185, 0), (.10, 0), (.10, .11), (.03, .135), (-.08, .11), (-.185, .065)], .135, 'lead', s*.118, .02); k.box(f'b{f}', (s*.118, -.02, .125), (.15, .035, .03), 'rope', b=.008)
        # 右手拖著船錨
        a = f'b{LAR}'; k.rod(a, (.500, -.055, 1.02), (.585, -.075, .50), .017, 'lead', n=10); k.torus(a, (.492, -.053, 1.045), .034, .010, 'lead', (H, 0, .3), 18, 7); k.tube(a, [(.40, -.075, .66), (.46, -.08, .53), (.587, -.077, .47), (.71, -.075, .55), (.75, -.075, .68)], .021, 'lead', 9, bend=.05)
        for q in ((.40, -.075, .67, .35), (.75, -.075, .69, -.35)): k.prism(a, [(-.045, -.03), (.045, -.03), (0, .07)], .028, 'lead', T(q[:3], (H, q[3], 0)), .008)
        k.rod(a, (.44, -.060, .965), (.575, -.060, .985), .014, 'lead', n=8)
    make('z_diver', bodyk=dict(fat=1.28, arm=1.55, leg=1.45), claw=.8, sl=(1.92, 1.92), tr=(2.0, 2.0), hem=.8, cloth=(.24, .195, .12), pants=(.22, .18, .11), hole=.9, tris=(3600, 0, 900), exk=exk, seed=6, naked=1, gore=.6)
M['g_sac'] = ((.50, 1, .16), 2, 1, 0); M['sac'] = ((.30, .36, .12), 0, .28, 0); M['spine'] = ((.62, .56, .43), 0, .5, 0)
def z_spit(): # 嘔屍：船上的廚子，喉嚨和胸口鼓著發光的鹹水泡
    def exk(k):
        c, h = f'b{CHE}', f'b{HEAD}'; k.ball(h, (0, -.050, 1.515), .072, 'sac', (1.05, .95, .85), 18); k.ball(h, (.012, -.098, 1.512), .036, 'g_sac', (1.1, .8, 1), 14); k.ball(h, (-.045, -.082, 1.530), .020, 'g_sac', n=10)
        for x, y, z, r in ((.070, -.112, 1.395, .050), (-.060, -.118, 1.350, .042), (.020, -.135, 1.290, .060), (-.095, -.095, 1.420, .030), (.115, -.090, 1.300, .034), (-.050, .105, 1.400, .046), (.060, .112, 1.350, .036)): k.ball(c, (x, y, z), r, 'sac', n=14); k.ball(c, (x * 1.04, y * 1.20, z + r * .1), r * .62, 'g_sac', n=12)
        for s in (-1, 1): k.tube(h, [(s*.022, -.085, 1.560), (s*.026, -.118, 1.520), (s*.020, -.122, 1.44 - (s > 0) * .05)], .0065, 'g_sac', 6)
    make('z_spit', bodyk=dict(belly=.55, arm=1.0, leg=.95, fat=1.02), headk=dict(gape=1.7, neck=.02, wide=1.05), claw=1.05, sl=(1.25, .9), tr=(1.8, 1.5), hem=.90, cloth=(.55, .53, .47), pants=(.12, .125, .135), hole=.66, skirt=1, exk=exk, hair=dict(line=1.765, back=.3, c=(.05, .042, .032)), seed=8, gore=.7)
def z_climb(): # 攀屍：輪機工，赤膊、骨頭頂出皮膚，手指長成鉤子
    global SKIN, SKIN2; keep = SKIN, SKIN2; SKIN, SKIN2 = (.43, .42, .36), (.22, .25, .22)
    def exk(k):
        c, p, h = f'b{CHE}', f'b{PEL}', f'b{HEAD}'
        for i in range(8): z = 1.02 + i * .058; k.ball(c if i > 1 else p, (0, .098 + .020 * math.sin(i * .5), z), .022, 'spine', (.55, 1.9 - abs(i - 5) * .12, .62), 10)
        for s in (-1, 1):
            k.ball(c, (s*.120, .075, 1.375), .046, 'spine', (.5, .9, 1.7), 12); k.ball(f'b{UAL if s < 0 else UAR}', (s*.205, .012, 1.440), .036, 'spine', (1, 1, .8), 12); a = f'b{LAL if s < 0 else LAR}'; k.tube(a, [(s*.332, .030, 1.175), (s*.350, .085, 1.235), (s*.352, .120, 1.320)], .014, 'spine', 7)
            w, d = Vector((s*.450, -.015, .960)), Vector((s*.50, -.12, -.86)).normalized(); f = Vector((0, -1, 0)); f = (f - d * f.dot(d)).normalized(); g = d.cross(f)
            for i, b in enumerate((-.030, -.010, .011, .031)): k.tube(a, [tuple(w + d * u + g * b * v + f * y) for u, v, y in ((.095, 1.2, .004), (.185, 1.7, .030), (.265, 1.9, .085), (.300, 1.9, .135))], .0072, 'spine', 6)
        k.torus(p, (0, 0, .965), .152, .014, 'black', n=26, m=6); k.box(p, (.09, -.115, .955), (.05, .03, .06), 'brassd', b=.006)
    make('z_climb', bodyk=dict(thin=.22, arm=.95, leg=.92), headk=dict(gape=.9, wide=.95), claw=1.7, sl=(-1, -1), tr=(1.05, .7), hem=1.6, cloth=(.30, .12, .06), pants=(.115, .10, .085), hole=.9, bare=1, exk=exk, seed=9, gore=.55); SKIN, SKIN2 = keep
for n in WHAT.split(','): globals()[n]()
