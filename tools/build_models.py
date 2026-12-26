# 《逆潮》原創模型產生器：blender --background --factory-startup --python build_models.py -- <輸出資料夾>
# 每個模型由帶倒角的基本形組成，顏色寫進頂點色；發光件另用 "Glow" 材質。
# 座標：Blender Z 向上，模型正面朝 -Y（匯出 glTF 後為 +Z）。
import bpy, sys, os, math, random
from mathutils import Matrix, Vector, Euler

OUT = sys.argv[sys.argv.index("--") + 1]
os.makedirs(OUT, exist_ok=True)

C = dict(
    bone=(0.80, 0.76, 0.66), shell=(0.62, 0.66, 0.62), teal=(0.03, 0.20, 0.21), deep=(0.015, 0.07, 0.08),
    verm=(0.72, 0.09, 0.035), rust=(0.30, 0.09, 0.04), steel=(0.20, 0.23, 0.24), dark=(0.035, 0.042, 0.045),
    brass=(0.52, 0.30, 0.07), rubber=(0.018, 0.018, 0.02), white=(0.88, 0.88, 0.84),
    g_coral=(1.0, 0.22, 0.08), g_mint=(0.20, 1.0, 0.72), g_pale=(1.0, 0.82, 0.55),
)

def reset():
    bpy.ops.wm.read_factory_settings(use_empty=True)
    for name in ("Paint", "Glow"):
        m = bpy.data.materials.new(name)
        m.use_nodes = True
        nt = m.node_tree
        b = next(n for n in nt.nodes if n.type == "BSDF_PRINCIPLED")
        b.inputs["Roughness"].default_value = 0.55
        b.inputs["Metallic"].default_value = 0.25

def finish(o, col, bevel, node, segs=2):
    glow = col.startswith("g_")
    bpy.context.view_layer.objects.active = o
    for s in bpy.context.selected_objects: s.select_set(False)
    o.select_set(True)
    bpy.ops.object.transform_apply(location=True, rotation=True, scale=True)
    if bevel > 0:
        m = o.modifiers.new("b", "BEVEL"); m.width = bevel; m.segments = segs; m.limit_method = "ANGLE"
        m.angle_limit = math.radians(40)
        bpy.ops.object.modifier_apply(modifier="b")
    me = o.data
    me.materials.clear(); me.materials.append(bpy.data.materials["Glow" if glow else "Paint"])
    for a in list(me.color_attributes): me.color_attributes.remove(a)
    ca = me.color_attributes.new("Col", "FLOAT_COLOR", "CORNER")
    c = C[col]
    for p in me.polygons:
        # 朝下的面壓暗、每面微幅變化，讓平塗也有層次
        k = 1.0 if glow else (0.72 + 0.28 * max(0, min(1, p.normal.z * 0.5 + 0.7))) * random.uniform(0.94, 1.06)
        for li in p.loop_indices: ca.data[li].color = (c[0]*k, c[1]*k, c[2]*k, 1)
        p.use_smooth = True
    bpy.ops.object.shade_auto_smooth(angle=math.radians(35)) if hasattr(bpy.ops.object, "shade_auto_smooth") else None
    for md in list(o.modifiers): bpy.ops.object.modifier_apply(modifier=md.name)
    PARTS.setdefault(node, []).append(o)
    return o

PARTS = {}
def box(node, loc, size, col, rot=(0,0,0), bevel=None, taper=None):
    bpy.ops.mesh.primitive_cube_add(size=1, location=loc, rotation=rot)
    o = bpy.context.object; o.scale = size
    if taper:  # 上緣縮放 (x, y)
        for v in o.data.vertices:
            if v.co.z > 0: v.co.x *= taper[0]; v.co.y *= taper[1]
    return finish(o, col, min(size)*0.14 if bevel is None else bevel, node)

def cyl(node, loc, r, h, col, rot=(0,0,0), r2=None, n=20, bevel=None):
    bpy.ops.mesh.primitive_cone_add(vertices=n, radius1=r, radius2=r if r2 is None else r2, depth=h, location=loc, rotation=rot)
    return finish(bpy.context.object, col, min(r, h)*0.12 if bevel is None else bevel, node)

def ball(node, loc, r, col, scale=(1,1,1), n=20):
    bpy.ops.mesh.primitive_uv_sphere_add(segments=n, ring_count=n//2, radius=r, location=loc)
    bpy.context.object.scale = scale
    return finish(bpy.context.object, col, 0, node)

def torus(node, loc, R, r, col, rot=(0,0,0), n=28):
    bpy.ops.mesh.primitive_torus_add(major_radius=R, minor_radius=r, major_segments=n, minor_segments=8, location=loc, rotation=rot)
    return finish(bpy.context.object, col, 0, node)

def rod(node, a, b, r, col, r2=None, n=12):
    a, b = Vector(a), Vector(b); d = b - a
    return cyl(node, (a+b)/2, r, d.length, col, rot=d.to_track_quat("Z", "Y").to_euler(), r2=r2, n=n)

def export(name, pivots=None, parents=None):
    """每個 node 併成單一物件，pivot 設為動畫軸心，再輸出 GLB。"""
    pivots, parents, objs = pivots or {}, parents or {}, {}
    for node, lst in PARTS.items():
        for s in bpy.context.selected_objects: s.select_set(False)
        for o in lst: o.select_set(True)
        bpy.context.view_layer.objects.active = lst[0]
        if len(lst) > 1: bpy.ops.object.join()
        o = bpy.context.object; o.name = node
        p = Vector(pivots.get(node, (0, 0, 0)))
        o.data.transform(Matrix.Translation(-p)); o.location = p
        objs[node] = o
    bpy.context.view_layer.update()
    for ch, pa in parents.items():
        w = objs[ch].matrix_world.copy(); objs[ch].parent = objs[pa]
        objs[ch].matrix_parent_inverse = objs[pa].matrix_world.inverted()
    tris = sum(len(p.vertices) - 2 for o in objs.values() for p in o.data.polygons)
    bpy.ops.export_scene.gltf(filepath=os.path.join(OUT, name + ".glb"), export_format="GLB",
        export_vertex_color="ACTIVE", export_all_vertex_colors=False, export_animations=False, export_texcoords=False, export_yup=True)
    print("MODEL", name, "tris", tris, "nodes", list(objs))
    PARTS.clear(); reset()

H = math.pi / 2
random.seed(4)
reset()

# ── 武器（槍口朝 -Y）────────────────────────────────
def grip(y=0.10, col="rubber"):
    box("body", (0, y, -0.105), (0.040, 0.058, 0.15), col, rot=(-0.28, 0, 0))
    torus("body", (0, y-0.065, -0.055), 0.030, 0.006, "steel", rot=(0, H, 0))

# 鉚釘槍：氣動連發，側面掛氣瓶與釘帶鼓
box("body", (0, 0.02, 0.0), (0.070, 0.36, 0.090), "bone", taper=(0.72, 0.96))
box("body", (0, -0.20, 0.004), (0.054, 0.16, 0.066), "teal")
for i in range(4): box("body", (0, -0.15-0.030*i, 0.040), (0.058, 0.012, 0.012), "verm")
cyl("body", (0, -0.36, 0.008), 0.017, 0.24, "steel", rot=(H, 0, 0))
cyl("body", (0, -0.47, 0.008), 0.027, 0.055, "dark", rot=(H, 0, 0), n=8)
cyl("body", (0.050, -0.10, -0.030), 0.021, 0.21, "brass", rot=(H, 0, 0))
ball("body", (0.050, -0.205, -0.030), 0.021, "brass")
box("body", (0, 0.27, -0.022), (0.040, 0.17, 0.085), "teal", taper=(0.8, 1))
box("body", (0, 0.355, -0.022), (0.046, 0.022, 0.115), "rubber")
grip()
box("body", (0, -0.02, 0.066), (0.020, 0.15, 0.018), "dark")
torus("body", (0, 0.035, 0.103), 0.026, 0.005, "dark", rot=(H, 0, 0))
torus("body", (0, 0.035, 0.103), 0.0205, 0.0014, "g_mint", rot=(H, 0, 0))
box("body", (-0.0365, 0.05, 0.012), (0.004, 0.09, 0.014), "g_coral", bevel=0)
cyl("mag", (0, -0.075, -0.085), 0.058, 0.052, "verm", rot=(0, H, 0), n=24)
cyl("mag", (0, -0.075, -0.085), 0.024, 0.060, "steel", rot=(0, H, 0))
export("w_rivet", {"mag": (0, -0.075, -0.085)})

# 碎浪：雙管水壓霰射器
box("body", (0, 0.06, 0.0), (0.082, 0.27, 0.098), "verm", taper=(0.75, 0.94))
for s in (-1, 1):
    cyl("body", (s*0.026, -0.24, 0.018), 0.024, 0.38, "steel", rot=(H, 0, 0))
    cyl("body", (s*0.026, -0.43, 0.018), 0.030, 0.040, "brass", rot=(H, 0, 0))
box("mag", (0, -0.20, -0.030), (0.074, 0.15, 0.048), "bone")
for i in range(5): box("mag", (0, -0.145-0.026*i, -0.030), (0.080, 0.010, 0.052), "teal")
box("body", (0, 0.27, -0.030), (0.044, 0.19, 0.082), "bone", taper=(0.8, 1))
box("body", (0, 0.365, -0.030), (0.050, 0.022, 0.110), "rubber")
grip(0.13)
cyl("body", (0, 0.05, 0.062), 0.024, 0.13, "teal", rot=(H, 0, 0))
box("body", (0, 0.05, 0.086), (0.014, 0.08, 0.005), "g_coral", bevel=0)
box("body", (0, -0.42, 0.052), (0.007, 0.018, 0.020), "g_mint", bevel=0)
export("w_breaker", {"mag": (0, -0.20, -0.030)})

# 引弧：線圈環放電器
box("body", (0, 0.08, 0.0), (0.066, 0.25, 0.10), "teal", taper=(0.7, 0.92))
rod("body", (0, 0.0, 0.012), (0, -0.46, 0.012), 0.012, "brass")
for i in range(5): torus("body", (0, -0.10-0.075*i, 0.012), 0.046-0.004*i, 0.009, "bone" if i % 2 else "steel", rot=(H, 0, 0))
for s in (-1, 1): rod("body", (s*0.050, -0.06, -0.012), (s*0.030, -0.42, 0.0), 0.007, "dark")
ball("body", (0, -0.475, 0.012), 0.019, "g_mint")
box("body", (0, 0.28, -0.020), (0.036, 0.18, 0.075), "steel", taper=(0.8, 1))
box("body", (0, 0.37, -0.020), (0.044, 0.022, 0.105), "rubber")
grip(0.12)
torus("body", (0, 0.03, 0.090), 0.026, 0.005, "dark", rot=(H, 0, 0))
cyl("mag", (0, 0.02, -0.080), 0.030, 0.11, "g_mint", n=16)
for z in (-0.030, -0.135): cyl("mag", (0, 0.02, z), 0.037, 0.022, "dark", n=16)
export("w_arc", {"mag": (0, 0.02, -0.080)})

# 浮標雷
ball("body", (0, 0, 0), 0.13, "verm"); torus("body", (0, 0, 0), 0.133, 0.022, "bone")
cyl("body", (0, 0, 0.15), 0.03, 0.09, "dark"); ball("body", (0, 0, 0.21), 0.034, "g_mint")
export("buoy")

# ── 敵人：全為失控的港務機械 ──────────────────────
# 螯工：扁殼六足清淤機
ball("body", (0, 0, 0.52), 0.50, "verm", (1.05, 0.88, 0.42), 24)
ball("body", (0, 0.05, 0.46), 0.47, "dark", (1.05, 0.92, 0.36))
for s in (-1, 0, 1): box("body", (s*0.27, 0.10, 0.70-0.05*abs(s)), (0.11, 0.42, 0.06), "bone", rot=(0, s*0.32, 0))
ball("body", (0, -0.40, 0.55), 0.125, "g_coral", (1.5, 0.7, 0.75))
torus("body", (0, -0.40, 0.55), 0.15, 0.028, "steel", rot=(H, 0, 0))
cyl("body", (0.20, 0.30, 0.82), 0.016, 0.34, "dark")
piv, par = {}, {}
for i, (s, y) in enumerate([(s, y) for y in (-0.22, 0.04, 0.30) for s in (-1, 1)]):
    n = f"leg{i}"; hip = (s*0.42, y, 0.50); knee = (s*0.84, y*1.35, 0.72); foot = (s*1.02, y*1.6, 0.0)
    ball(n, hip, 0.085, "steel", n=12); rod(n, hip, knee, 0.050, "teal"); ball(n, knee, 0.068, "brass", n=12)
    rod(n, knee, foot, 0.052, "steel", r2=0.016); piv[n] = hip; par[n] = "body"
for s, n in ((-1, "clawL"), (1, "clawR")):
    a = (s*0.33, -0.33, 0.47); b = (s*0.50, -0.68, 0.46)
    rod(n, a, b, 0.055, "steel"); box(n, (s*0.52, -0.80, 0.48), (0.17, 0.24, 0.13), "bone", taper=(0.8, 0.9))
    box(n, (s*0.57, -1.00, 0.48), (0.055, 0.26, 0.085), "brass", rot=(0, 0, s*0.22)); box(n, (s*0.45, -1.00, 0.48), (0.050, 0.24, 0.08), "brass", rot=(0, 0, -s*0.22))
    piv[n] = a; par[n] = "body"
export("e_pincer", piv, par)

# 浮燈：四槳航標燈
cyl("body", (0, 0, 0), 0.25, 0.30, "bone", n=8, r2=0.20); cyl("body", (0, 0, 0.21), 0.21, 0.13, "verm", r2=0.07, n=8)
cyl("body", (0, 0, -0.20), 0.18, 0.11, "teal", r2=0.24, n=8); torus("body", (0, 0, 0.0), 0.262, 0.026, "dark")
ball("body", (0, -0.20, 0.0), 0.12, "g_coral", (1, 0.7, 1)); cyl("body", (0, 0, 0.36), 0.013, 0.20, "dark")
rod("body", (0, -0.10, -0.23), (0, -0.42, -0.23), 0.028, "dark")
piv, par = {}, {}
for i in range(4):
    a = math.pi/4 + i*H; x, y = math.cos(a)*0.56, math.sin(a)*0.56
    rod("body", (x*0.35, y*0.35, 0.05), (x, y, 0.11), 0.026, "steel"); torus("body", (x, y, 0.12), 0.205, 0.020, "teal", n=20)
    n = f"rotor{i}"; box(n, (x, y, 0.13), (0.37, 0.042, 0.012), "dark", bevel=0); cyl(n, (x, y, 0.13), 0.034, 0.05, "brass", n=10)
    piv[n] = (x, y, 0.13); par[n] = "body"
export("e_lantern", piv, par)

# 閘衛：三足閘門機，正面閘板、背後露出泵心
cyl("body", (0, 0.06, 1.62), 0.46, 0.72, "teal", n=10, r2=0.38); cyl("body", (0, 0.06, 2.07), 0.40, 0.20, "bone", n=10, r2=0.22)
cyl("body", (0, 0.06, 1.20), 0.28, 0.18, "dark"); torus("body", (0, 0.06, 1.62), 0.455, 0.040, "brass")
ball("body", (0, 0.50, 1.62), 0.215, "g_mint"); torus("body", (0, 0.47, 1.62), 0.25, 0.050, "steel", rot=(H, 0, 0))
box("body", (0, -0.30, 2.02), (0.36, 0.14, 0.085), "g_coral", bevel=0.01)
for s in (-1, 1): rod("body", (s*0.40, 0.02, 1.78), (s*0.62, -0.20, 1.74), 0.10, "steel")
cyl("gun", (0.70, -0.48, 1.74), 0.10, 0.60, "dark", rot=(H, 0, 0)); cyl("gun", (0.70, -0.82, 1.74), 0.065, 0.22, "brass", rot=(H, 0, 0)); box("gun", (0.70, -0.20, 1.76), (0.27, 0.32, 0.29), "bone")
box("shield", (-0.10, -0.74, 1.36), (0.98, 0.10, 1.34), "verm", bevel=0.03)
for z in (0.88, 1.20, 1.52, 1.84): box("shield", (-0.10, -0.80, z), (0.90, 0.05, 0.065), "bone")
for s in (-1, 1): box("shield", (-0.10+s*0.46, -0.76, 1.36), (0.09, 0.15, 1.40), "steel")
rod("shield", (-0.55, -0.22, 1.72), (-0.30, -0.72, 1.45), 0.075, "steel")
piv = {"gun": (0.70, -0.20, 1.74), "shield": (-0.55, -0.22, 1.72)}; par = {"gun": "body", "shield": "body"}
for i, a in enumerate((-H-0.75, -H+0.75, H)):
    n = f"leg{i}"; cx, cy = math.cos(a), math.sin(a)
    hip = (cx*0.24, cy*0.24+0.06, 1.18); knee = (cx*0.70, cy*0.70+0.06, 0.92); foot = (cx*0.76, cy*0.76+0.06, 0.09)
    ball(n, hip, 0.13, "steel", n=14); rod(n, hip, knee, 0.095, "bone"); ball(n, knee, 0.12, "brass", n=14)
    rod(n, knee, foot, 0.105, "teal", r2=0.07); cyl(n, (foot[0], foot[1], 0.06), 0.20, 0.12, "dark", r2=0.14, n=10)
    piv[n] = hip; par[n] = "body"
export("e_sluice", piv, par)

# 頭目 疏浚母機：四足駁船身＋鏈斗輪
box("body", (0, 0.35, 3.10), (3.0, 4.2, 1.20), "teal", bevel=0.18, taper=(1.12, 1.04)); box("body", (0, 0.45, 3.86), (2.3, 3.2, 0.46), "bone", bevel=0.10, taper=(0.85, 0.9))
box("body", (0, 0.95, 4.55), (1.25, 1.35, 1.05), "verm", bevel=0.10, taper=(0.86, 0.86)); box("body", (0, 0.26, 4.66), (1.00, 0.10, 0.30), "g_coral", bevel=0.02)
for s in (-1, 1):
    cyl("body", (s*0.85, 1.95, 4.55), 0.22, 1.30, "dark"); torus("body", (s*0.85, 1.95, 5.15), 0.23, 0.05, "verm")
    for y in (-1.2, -0.3, 0.6, 1.5): box("body", (s*1.66, y, 3.15), (0.10, 0.55, 0.55), "bone")
    rod("arm", (s*0.62, -1.30, 3.25), (s*0.62, -3.05, 2.35), 0.17, "bone"); rod("arm", (s*0.40, -1.35, 3.85), (s*0.55, -2.70, 2.60), 0.08, "brass")
ball("core", (0, 0.35, 2.42), 0.62, "g_mint", (1, 1, 0.8), 28); torus("core", (0, 0.35, 2.50), 0.72, 0.13, "steel")
cyl("wheel", (0, -3.05, 2.35), 1.12, 0.52, "steel", rot=(0, H, 0), n=28); torus("wheel", (0, -3.05, 2.35), 1.12, 0.11, "verm", rot=(0, H, 0)); cyl("wheel", (0, -3.05, 2.35), 0.32, 1.10, "dark", rot=(0, H, 0))
for i in range(9):
    a = i*2*math.pi/9; box("wheel", (0, -3.05+math.cos(a)*1.30, 2.35+math.sin(a)*1.30), (0.78, 0.42, 0.34), "brass", rot=(a, 0, 0), bevel=0.05)
piv = {"wheel": (0, -3.05, 2.35), "arm": (0, -1.30, 3.35), "core": (0, 0.35, 2.42)}; par = {"arm": "body", "wheel": "arm", "core": "body"}
for i, (sx, sy) in enumerate(((-1, -1), (1, -1), (-1, 1), (1, 1))):
    n = f"leg{i}"; hip = (sx*1.45, 0.35+sy*1.45, 3.0); knee = (sx*2.65, 0.35+sy*2.05, 3.75); foot = (sx*3.05, 0.35+sy*2.35, 0.2)
    ball(n, hip, 0.42, "steel"); rod(n, hip, knee, 0.27, "bone"); ball(n, knee, 0.36, "brass"); rod(n, knee, foot, 0.31, "teal", r2=0.18)
    cyl(n, (foot[0], foot[1], 0.16), 0.58, 0.32, "dark", r2=0.42, n=12); piv[n] = hip; par[n] = "body"
export("e_dredger", piv, par)

# ── 場景大件 ───────────────────────────────────
# 潮汐渦輪塔（中央地標，底座 8x8 由程式碰撞處理）
cyl("tower", (0, 0, 9.0), 2.6, 9.0, "bone", r2=1.9, n=32); cyl("tower", (0, 0, 4.75), 3.4, 0.6, "teal", n=32)
for z in (6.2, 9.0, 11.8): torus("tower", (0, 0, z), 2.62-0.075*(z-4.5), 0.16, "verm", n=40)
for i in range(12):
    a = i*math.pi/6; box("tower", (math.cos(a)*2.45, math.sin(a)*2.45, 7.6), (0.30, 0.30, 1.6), "g_mint" if i % 3 == 0 else "teal", rot=(0, 0, a), bevel=0.03)
cyl("tower", (0, 0, 13.9), 2.5, 0.9, "teal", r2=2.0, n=32); cyl("tower", (0, 0, 14.9), 0.5, 1.4, "dark")
cyl("rotor", (0, 0, 16.0), 0.95, 1.1, "verm", n=24); ball("rotor", (0, 0, 16.7), 0.75, "bone")
for i in range(5):
    a = i*2*math.pi/5; box("rotor", (math.cos(a)*4.1, math.sin(a)*4.1, 16.0), (6.4, 1.25, 0.16), "bone", rot=(0.32, 0, a), bevel=0.05)
    box("rotor", (math.cos(a)*7.0, math.sin(a)*7.0, 16.0), (0.8, 1.28, 0.18), "verm", rot=(0.32, 0, a), bevel=0.04)
export("s_turbine", {"rotor": (0, 0, 16.0)})

# 門式起重機
for x in (-7, 7):
    for y in (-2, 2): rod("body", (x, y*1.25, 0), (x, y*0.7, 13), 0.36, "verm", n=8)
    for z in (4, 8.5): rod("body", (x, -2.1, z), (x, 2.1, z), 0.18, "bone", n=8)
    rod("body", (x, -2.3, 0.8), (x, 1.9, 8.3), 0.12, "bone", n=8)
for y in (-1.4, 1.4):
    box("body", (3.5, y, 13.3), (30, 0.5, 0.8), "verm", bevel=0.05)
    for i in range(10): rod("body", (-10+i*2.9, y, 13.7), (-8.6+i*2.9, y, 15.0), 0.09, "bone", n=6); rod("body", (-8.6+i*2.9, y, 15.0), (-7.1+i*2.9, y, 13.7), 0.09, "bone", n=6)
box("body", (12, 0, 12.4), (2.2, 2.2, 1.5), "teal", bevel=0.12); box("body", (13.12, 0, 12.4), (0.06, 1.7, 0.7), "g_pale", bevel=0)
rod("body", (12, 0, 11.7), (12, 0, 7.5), 0.05, "dark"); box("body", (12, 0, 7.2), (1.8, 0.5, 0.5), "brass")
export("s_crane")

# 遠景海上風機／驗潮塔
cyl("body", (0, 0, 6), 1.2, 14, "bone", r2=0.6, n=16); cyl("body", (0, 0, 1), 2.4, 3, "verm", r2=2.0, n=16); torus("body", (0, 0, 2.6), 2.5, 0.12, "teal"); cyl("body", (0, 0, 13.6), 1.1, 1.4, "verm", r2=0.9, n=12); ball("body", (0, 0, 14.8), 0.5, "g_coral")
export("s_beacon")

# 泵站：每波之間的補給點
box("body", (0, 0, 0.5), (1.5, 1.0, 1.0), "teal", bevel=0.08); cyl("body", (-0.35, 0, 1.25), 0.33, 0.65, "bone"); cyl("body", (0.42, 0, 1.15), 0.22, 0.42, "brass")
torus("body", (-0.35, 0, 1.66), 0.27, 0.045, "verm"); torus("body", (0.42, -0.56, 0.62), 0.20, 0.035, "verm", rot=(H, 0, 0)); box("body", (-0.30, -0.51, 0.58), (0.62, 0.03, 0.34), "g_mint", bevel=0)
rod("body", (0.42, 0, 1.36), (0.42, 0, 1.62), 0.09, "dark"); export("s_pump")

# 纜樁、油桶
cyl("body", (0, 0, 0.45), 0.36, 0.9, "verm", n=20); torus("body", (0, 0, 0.30), 0.365, 0.028, "dark"); torus("body", (0, 0, 0.62), 0.365, 0.028, "dark"); cyl("body", (0, 0, 0.91), 0.31, 0.03, "bone")
export("s_drum")
cyl("body", (0, 0, 0.10), 0.42, 0.20, "dark"); cyl("body", (0, 0, 0.42), 0.20, 0.55, "steel"); cyl("body", (0, 0, 0.72), 0.32, 0.16, "bone")
export("s_bollard")
print("DONE")
