# 介面圖示：武器側視圖與 12 種改裝的小模型，算成透明背景 WebP
# 用法：blender -b --factory-startup --python tools/build_icons.py -- <countertide 資料夾> <guns|ups>
import sys, os; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from kit import *
from icons_loop import *
from icons_loot import *
D, WHAT = sys.argv[sys.argv.index('--') + 1:][:2]; OUT = f'{D}/ui'; os.makedirs(OUT, exist_ok=True)
def nodes(uv):
    for m in bpy.data.materials:
        if m.name.split('.')[0] != 'Kit': continue
        m.use_nodes = True; nt = m.node_tree; b = next(n for n in nt.nodes if n.type == 'BSDF_PRINCIPLED'); L = nt.links.new; a = nt.nodes.new('ShaderNodeVertexColor'); u = nt.nodes.new('ShaderNodeUVMap'); u.uv_map = uv; q = nt.nodes.new('ShaderNodeSeparateXYZ'); L(u.outputs[0], q.inputs[0]); L(a.outputs[0], b.inputs['Base Color']); L(q.outputs[0], b.inputs['Metallic'])
        i = nt.nodes.new('ShaderNodeMath'); i.operation = 'SUBTRACT'; i.inputs[0].default_value = 1; L(q.outputs[1], i.inputs[1]); L(i.outputs[0], b.inputs['Roughness']); g = nt.nodes.new('ShaderNodeMath'); g.operation = 'GREATER_THAN'; g.inputs[1].default_value = 1.5; L(q.outputs[0], g.inputs[0]); L(a.outputs[0], b.inputs['Emission Color']); k = nt.nodes.new('ShaderNodeMath'); k.operation = 'MULTIPLY'; k.inputs[1].default_value = 2.2; L(g.outputs[0], k.inputs[0]); L(k.outputs[0], b.inputs['Emission Strength'])
def shoot(name, rx, ry, view, pad=1.08):
    s = bpy.context.scene; cycles(64, 1); s.cycles.use_denoising = True; s.render.film_transparent = True; s.view_settings.view_transform = 'AgX'; s.view_settings.look = 'AgX - Medium High Contrast'; w = s.world; w.use_nodes = True; bg = w.node_tree.nodes.get('Background') or w.node_tree.nodes.new('ShaderNodeBackground'); bg.inputs[0].default_value = (.55, .70, .78, 1); bg.inputs[1].default_value = .55
    for e, r, c, a in ((5.5, (.75, .1, -.7), (1, .86, .68), .12), (3.2, (1.2, 0, 2.4), (.55, .95, 1), .3)): l = bpy.data.lights.new('l', 'SUN'); l.energy = e; l.color = c; l.angle = a; o = bpy.data.objects.new('l', l); o.rotation_euler = r; bpy.context.collection.objects.link(o)
    d = Vector(view).normalized(); q = d.to_track_quat('Z', 'Y'); R = q.to_matrix(); bpy.context.view_layer.update(); P = [R.transposed() @ (o.matrix_world @ v.co) for o in bpy.data.objects if o.type == 'MESH' for v in o.data.vertices]; lo = [min(p[i] for p in P) for i in (0, 1)]; hi = [max(p[i] for p in P) for i in (0, 1)]
    c = bpy.data.cameras.new('c'); c.type = 'ORTHO'; W, Hh = hi[0]-lo[0], hi[1]-lo[1]; c.ortho_scale = max(W, Hh * rx/ry) * pad; c.sensor_fit = 'HORIZONTAL'; c.clip_end = 200; o = bpy.data.objects.new('c', c); o.location = R @ Vector(((lo[0]+hi[0])/2, (lo[1]+hi[1])/2, 0)) + d * 50; o.rotation_euler = q.to_euler(); bpy.context.collection.objects.link(o); s.camera = o
    s.render.resolution_x, s.render.resolution_y = rx, ry; s.render.resolution_percentage = 100; s.render.image_settings.file_format = 'WEBP'; s.render.image_settings.color_mode = 'RGBA'; s.render.image_settings.quality = 88; s.render.filepath = f'{OUT}/{name}.webp'; bpy.ops.render.render(write_still=True); print('IMG', name, os.path.getsize(f'{OUT}/{name}.webp') // 1024, 'KB')
def load(n):
    bpy.ops.import_scene.gltf(filepath=f'{D}/../build/models/{n}.glb')
    for o in [o for o in bpy.data.objects if o.name.startswith('hand')]: bpy.data.objects.remove(o)
def rivet(k): [(k.lathe('b', [(0, -.9), (.13, -.86), (.15, -.8), (.15, .35), (.34, .38), (.36, .46), (.30, .66), (.16, .78), (0, .82)], m, T((x, y, z), (0, r, 0)), 32, (1,), True), k.torus('b', (x + math.sin(r)*.18, y, z + .18), .155, .022, 'verm', (0, r, 0))) for x, y, z, r, m in ((-.55, .2, -.05, -.22, 'steel'), (0, -.2, .1, 0, 'brass'), (.55, .2, -.05, .22, 'steel'))]
def bore(k):
    for x in (-.34, .34): k.lathe('b', [(.24, -1.1), (.24, .3), (.40, .62), (.42, .70), (.36, .72), (.20, .3), (.20, -.6)], 'gun', T((x, 0, 0), (H, 0, 0)), 36, (3,)); k.torus('b', (x, -.70, 0), .40, .035, 'verm', (H, 0, 0)); k.cyl('b', (x, -.1, 0), .20, .04, 'g_warm', (H, 0, 0))
    k.box('b', (0, .35, 0), (1.3, .22, .22), 'bone', b=.04); k.box('b', (0, .85, 0), (1.3, .3, .5), 'teal', b=.06)
def coil(k): k.cyl('b', (0, 0, 0), .16, 1.7, 'g_mint'); [k.torus('b', (0, 0, -.6 + i*.24), .46, .085, 'brass' if i % 2 else 'bone', n=40, m=14) for i in range(6)]; [k.cyl('b', (0, 0, z), .56, .16, 'gun', n=32) for z in (-.92, .92)]; [k.rod('b', (math.cos(a)*.5, math.sin(a)*.5, -.9), (math.cos(a)*.5, math.sin(a)*.5, .9), .04, 'steel') for a in (.6, 2.7, 4.8)]
def hull(k):
    S = [(-.8, .75), (0, .95), (.8, .75), (.72, -.25), (0, -1.0), (-.72, -.25)]; X = Matrix.Rotation(H, 4, 'X'); k.prism('b', S, .16, 'gun', T((.14, .22, .06)) @ X, .05); k.prism('b', S, .18, 'teal', X, .06); k.prism('b', [(x*.68, y*.68) for x, y in S], .10, 'bone', T((0, -.12, 0)) @ X, .04); [k.cyl('b', (x*.85, -.11, y*.85), .055, .06, 'steel', (H, 0, 0), n=6) for x, y in S]; [k.box('b', (0, -.19, 0), s, 'verm', b=.02) for s in ((.17, .06, .62), (.62, .06, .17))]
def quick(k): k.side('b', [(-.35, -.9), (.30, -.9), (.42, .55), (-.23, .55)], .34, 'teal', b=.05); k.side('b', [(-.40, -.98), (.33, -.98), (.33, -.84), (-.40, -.84)], .40, 'gun', b=.03); [k.box('b', (0, -.30 + i*.05, -.5 + i*.36), (.36, .04, .16), 'gray', b=.01) for i in range(3)]; [k.lathe('b', [(.10, -.35), (.10, .18), (.06, .34), (0, .42)], 'brass', T((0, .08, .66 + z), (H, 0, 0)), 20, smooth=True) for z in (0, .2)]; k.tube('b', [(0, math.cos(a)*1.05, math.sin(a)*1.05) for a in np.linspace(-2.4, 1.2, 24)], .06, 'verm', 12); a = 1.2; k.cyl('b', (0, math.cos(a)*1.05 - .06, math.sin(a)*1.05 + .05), .17, .34, 'verm', (-a, 0, 0), r2=.01, b=.004)
def jet(k): k.lathe('b', [(.22, .9), (.34, .8), (.34, .35), (.20, .22), (.46, -.42), (.50, -.45), (.46, -.48), (.16, .15)], 'gun', Matrix(), 40, (4, 5)); [k.torus('b', (0, 0, z), .35, .035, 'verm') for z in (.42, .72)]; k.lathe('b', [(0, -1.15), (.14, -.85), (.27, -.45), (.2, -.2), (0, -.1)], 'g_warm', Matrix(), 30, smooth=True); [k.box('b', (math.cos(a)*.5, math.sin(a)*.5, .56), (.34, .08, .42), 'bone', (0, 0, a), .025) for a in (0, 2.09, 4.19)]
def pump(k): k.lathe('b', [(0, -.9), (.48, -.9), (.52, -.84), (.52, .45), (.40, .70), (.20, .80), (0, .82)], 'verm', Matrix(), 40, (1, 3), True); [k.torus('b', (0, 0, z), .525, .035, 'gun', n=40) for z in (-.62, .32)]; k.cyl('b', (0, 0, .9), .10, .2, 'brass'); k.torus('b', (0, 0, 1.05), .24, .035, 'bone'); k.cyl('b', (0, -.5, -.15), .33, .10, 'bone', (H, 0, 0), n=36); [k.box('b', (0, -.57, -.15), s, 'g_mint', b=.012) for s in ((.13, .04, .44), (.44, .04, .13))]
def boots(k): k.side('b', [(-1.0, -.62), (.55, -.62), (.55, .95), (-.05, .95), (-.10, .20), (-.45, -.02), (-.95, -.16), (-1.05, -.40)], .56, 'teal', b=.10); k.side('b', [(-1.08, -.86), (.62, -.86), (.62, -.60), (-1.08, -.60)], .64, 'rubber', b=.05); [k.box('b', (0, y, -.90), (.62, .12, .10), 'rubber', b=.02) for y in np.linspace(-.95, .5, 7)]; k.side('b', [(-.12, .62), (.60, .62), (.60, .80), (-.12, .80)], .62, 'verm', b=.03); [k.box('b', (0, -.12 - i*.16, .16 - i*.10), (.60, .08, .07), 'bone', (.5, 0, 0), .02) for i in range(3)]; k.side('b', [(.22, .40), (.02, .02), (.18, .02), (.10, -.34), (.40, .12), (.24, .12), (.38, .40)], .62, 'g_mint', b=.01)
def gyro(k): k.torus('b', (0, 0, 0), .95, .07, 'gun', (H, 0, .3), 56, 14); k.torus('b', (0, 0, 0), .76, .06, 'verm', (.5, .5, 0), 50, 14); k.torus('b', (0, 0, 0), .57, .05, 'bone', (1.2, -.6, 0), 44, 14); k.ball('b', (0, 0, 0), .28, 'brass', n=32); k.torus('b', (0, 0, 0), .30, .025, 'g_mint', (.3, .4, 0), 36)
def fins(k):
    k.lathe('b', [(0, -.35), (.24, -.35), (.28, -.28), (.28, .15), (.18, .38), (0, .46)], 'verm', T((0, 0, 0), (H, 0, 0)), 32, (1,), True)
    for i in range(4):
        X = Matrix.Rotation(i*H + .35, 4, 'Y') @ T((0, 0, 0), (0, 0, .55)); k.prism('b', [(-.13, .22), (.14, .22), (.38, .62), (.32, .98), (.02, 1.08), (-.28, .86), (-.26, .5)], .07, 'teal' if i % 2 else 'bone', X @ Matrix.Rotation(H, 4, 'X'), .025)
    k.torus('b', (0, .05, 0), 1.16, .05, 'gun', (H, 0, 0), 60, 12)
def last(k): [(k.cyl('b', (x, y, -.35), .20, 1.0, 'brass' if m != 'g_coral' else 'steel', n=30), k.cyl('b', (x, y, -.84), .22, .08, 'gun', n=30), k.lathe('b', [(.18, .14), (.18, .32), (.12, .62), (0, .80)], m, T((x, y, 0)), 30, smooth=True), k.torus('b', (x, y, .12), .19, .02, 'gun')) for x, y, m in ((-.5, .22, 'gun'), (.5, .22, 'gun'), (0, -.2, 'g_coral'))]
# 主動技能與刀
def k_tide(k):
    for i, (R0, z, m) in enumerate(((.34, .05, 'g_mint'), (.68, -.10, 'teal'), (1.02, -.26, 'bone'))): k.torus('b', (0, 0, z), R0, .085 - i*.012, m, n=60, m=14)
    k.lathe('b', [(0, -.40), (.24, -.40), (.26, -.34), (.20, .20), (.12, .30), (0, .32)], 'verm', Matrix(), 36, (1,), True)
    for i in range(6): a = i*PI/3 + .3; k.side('b', [(-.06, 0), (.06, 0), (.0, .34)], .10, 'g_mint', b=.02) if 0 else k.prism('b', [(.80, -.13), (1.28, 0), (.80, .13)], .10, 'g_mint', T((0, 0, .02), (0, 0, a)), .03)
def k_hook(k):
    X = T((0, 0, 0), (0, .55, 0)); k.lathe('b', [(0, -.55), (.10, -.55), (.12, -.50), (.12, .20), (.17, .26), (.17, .42), (.05, .62), (0, .66)], 'gun', X, 28, (1,), True)
    k.pre = X
    for i in range(3): a = i*2.094 + .4; c, q = math.cos(a), math.sin(a); k.tube('b', [(c*.10, q*.10, .30), (c*.42, q*.42, .52), (c*.74, q*.74, .16), (c*.66, q*.66, -.12)], .070, 'bone', 12, bend=.22); k.cyl('b', (c*.655, q*.655, -.17), .066, .18, 'verm', (0, 0, 0), r2=.012, b=.004)
    k.torus('b', (0, 0, -.66), .13, .04, 'brass', (H, 0, 0), 26, 10); k.pre = Matrix(); k.tube('b', [(-.40, 0, -.62), (-.62, 0, -1.02), (-.10, -.1, -1.18), (.52, 0, -1.02), (.78, 0, -.62)], .055, 'g_mint', 12, bend=.3)
def k_sonar(k):
    k.cyl('b', (0, 0, 0), 1.0, .18, 'gun', (H, 0, 0), n=64); k.torus('b', (0, -.06, 0), .98, .075, 'verm', (H, 0, 0), 64, 14); k.cyl('b', (0, -.10, 0), .88, .03, 'glass', (H, 0, 0), n=64)
    [k.torus('b', (0, -.125, 0), r, .017, 'g_mint', (H, 0, 0), 60, 8) for r in (.26, .52, .78)]; k.prism('b', [(0, 0)] + [(math.cos(a)*.80, math.sin(a)*.80) for a in np.linspace(.6, 1.35, 9)], .02, 'g_mint', T((0, -.125, 0), (H, 0, 0)), .004)
    [k.ball('b', (x, -.13, z), r, 'g_coral', (1, .5, 1), 20) for x, z, r in ((-.42, .18, .085), (.18, -.50, .070), (-.20, -.36, .055))]
# 過載：燒紅的槍管與往上的箭頭
def k_over(k):
    k.lathe('b', [(.10, -1.0), (.24, -1.0), (.26, -.92), (.26, .62), (.32, .66), (.32, .92), (.12, .94), (.10, .5)], 'gun', T((-.42, 0, 0)), 36, (2, 5)); [k.torus('b', (-.42, 0, -.55 + i*.34), .285, .062, 'g_coral', n=40, m=14) for i in range(4)]
    F = Matrix.Rotation(H, 4, 'X'); [k.prism('b', [(.02, z), (.44, z + .40), (.86, z), (.86, z - .26), (.44, z + .14), (.02, z - .26)], .22, m, F, .03) for z, m in ((-.62, 'verm'), (-.06, 'ochre'), (.50, 'g_warm'))]
# 刀的升級：加長刀身、帶電刀刃
def blade(k, L, m):
    X = T((0, 0, 0), (0, .62, 0)); k.pre = X; F = Matrix.Rotation(H, 4, 'X')
    k.prism('b', [(-.21, -.42), (.21, -.42), (.21, L - .42), (.02, L), (-.21, L - .22)], .12, m, F, .03); k.prism('b', [(.10, -.40), (.235, -.40), (.235, L - .44), (.05, L - .06), (.10, L - .34)], .15, 'bone', F, .03)
    k.box('b', (0, 0, -.50), (.66, .30, .14), 'gun', b=.04); k.lathe('b', [(0, -1.22), (.13, -1.22), (.16, -1.14), (.13, -.90), (.15, -.58), (0, -.56)], 'ochre', Matrix(), 28, smooth=True); [k.torus('b', (0, 0, -.70 - i*.14), .145, .022, 'rubber') for i in range(4)]; k.cyl('b', (0, 0, -1.25), .17, .10, 'steel', n=28)
def edge(k):
    blade(k, 1.42, 'steel'); [k.prism('b', [(-.17, z), (0, z + .15), (.09, z + .05), (.09, z - .07), (0, z + .03), (-.17, z - .12)], .19, 'verm', Matrix.Rotation(H, 4, 'X'), .015) for z in (.02, .32, .62)]; k.pre = Matrix()
def shock(k):
    blade(k, 1.05, 'gun'); [k.tube('b', [(x*sx, -.14, z) for x, z in ((.42, -.30), (.62, .02), (.36, .22), (.60, .56), (.34, .80), (.46, 1.12))], .050, 'g_mint', 10, bend=.02) for sx in (1, -1)]; k.prism('b', [(-.13, -.30), (.02, -.30), (.02, .62), (-.13, .70)], .17, 'g_mint', Matrix.Rotation(H, 4, 'X'), .01); k.pre = Matrix()
if WHAT == 'w_knife': fresh(); load('w_knife'); nodes('UVMap.001'); shoot('w_knife', 420, 160, (1, 0, .10))
elif WHAT[:2] == 'w_': fresh(); load(f'../guns/{WHAT}'); nodes('UVMap.001'); shoot(WHAT, 560, 200, (1, 0, .10))
elif WHAT == 'l_med': fresh(); load('../guns/e_i_med'); nodes('UVMap.001'); shoot('l_med', 256, 256, (.8, -1, .55))
elif WHAT in ('i_plate', 'i_frost', 'i_oil', 'i_flash', 'k_heal', 'k_decoy', 'k_wall'): fresh(); load('../guns/e_' + WHAT); nodes('UVMap.001'); shoot(WHAT, 256, 256, (.35, -1, .30) if WHAT == 'i_plate' else (.7, -1, .5) if WHAT == 'k_wall' else (.8, -1, .45))
elif WHAT == 'guns':
    for n in ('w_rivet', 'w_breaker', 'w_arc'): fresh(); load(n); nodes('UVMap.001'); shoot(n, 560, 200, (1, 0, .10))
    fresh(); load('buoy'); nodes('UVMap.001'); shoot('u_buoy', 256, 256, (.8, -1, .6))
else:
    for n in WHAT.split(','): fresh(); k = Kit(1, 5); globals()[n](k); k.build(); nodes('Data'); shoot(n if n[1] == '_' else 'u_' + n, 256, 256, (.5, -1, 1.1) if n == 'k_tide' else (.8, -1, .55) if n not in ('fins', 'hull', 'gyro', 'k_sonar', 'k_hook') else (.45, -1, .30))
