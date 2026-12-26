# 把多個 GLB 排成一張預覽圖：-- <模型資料夾> <輸出png> <名稱:縮放:轉角,...>
import bpy, sys, math
from mathutils import Vector
D, OUT, L = sys.argv[sys.argv.index('--')+1:][:3]
bpy.ops.wm.read_factory_settings(use_empty=True); items = [x.split(':') for x in L.split(',')]; x = 0
for n, size, rot in items:
    before = set(bpy.data.objects); bpy.ops.import_scene.gltf(filepath=f'{D}/{n}.glb'); new = [o for o in bpy.data.objects if o not in before]; bpy.context.view_layer.update()
    pts = [o.matrix_world @ Vector(c) for o in new if o.type == 'MESH' for c in o.bound_box]; lo = Vector(min(p[i] for p in pts) for i in range(3)); hi = Vector(max(p[i] for p in pts) for i in range(3)); s = float(size)/max(hi-lo); e = bpy.data.objects.new('e', None); bpy.context.collection.objects.link(e); c = (lo+hi)/2
    for o in new:
        if o.parent is None: o.parent = e
    from mathutils import Matrix, Euler
    e.matrix_world = Matrix.Translation((x, 0, 0)) @ Euler((0, 0, math.radians(float(rot)))).to_matrix().to_4x4() @ Matrix.Scale(s, 4) @ Matrix.Translation(-c); x += 1.15
for m in bpy.data.materials:
    if m.name.split('.')[0] == 'Kit' and m.use_nodes:
        nt = m.node_tree; b = next(n for n in nt.nodes if n.type == 'BSDF_PRINCIPLED'); a = nt.nodes.new('ShaderNodeVertexColor'); u = nt.nodes.new('ShaderNodeUVMap'); u.uv_map = 'UVMap.001'; q = nt.nodes.new('ShaderNodeSeparateXYZ'); nt.links.new(u.outputs[0], q.inputs[0]); nt.links.new(a.outputs[0], b.inputs['Base Color']); nt.links.new(q.outputs[0], b.inputs['Metallic'])
        i = nt.nodes.new('ShaderNodeMath'); i.operation = 'SUBTRACT'; i.inputs[0].default_value = 1; nt.links.new(q.outputs[1], i.inputs[1]); nt.links.new(i.outputs[0], b.inputs['Roughness']); g = nt.nodes.new('ShaderNodeMath'); g.operation = 'GREATER_THAN'; g.inputs[1].default_value = 1.5; nt.links.new(q.outputs[0], g.inputs[0]); nt.links.new(a.outputs[0], b.inputs['Emission Color']); nt.links.new(g.outputs[0], b.inputs['Emission Strength'])
s = bpy.context.scene; s.render.engine = 'CYCLES'; s.cycles.samples = 24; s.cycles.use_denoising = True
p = bpy.context.preferences.addons['cycles'].preferences; p.compute_device_type = 'CUDA'; p.get_devices(); [setattr(d, 'use', True) for d in p.devices]; s.cycles.device = 'GPU'
w = bpy.data.worlds.new('w'); s.world = w; w.use_nodes = True; w.node_tree.nodes['Background'].inputs[0].default_value = (.55, .62, .68, 1); w.node_tree.nodes['Background'].inputs[1].default_value = .7
l = bpy.data.lights.new('s', 'SUN'); l.energy = 4; l.angle = .05; lo = bpy.data.objects.new('s', l); lo.rotation_euler = (.9, .2, -.5); bpy.context.collection.objects.link(lo)
c = bpy.data.cameras.new('c'); c.type = 'ORTHO'; c.ortho_scale = x; co = bpy.data.objects.new('c', c); co.location = ((x-1.15)/2, -10, 4); co.rotation_euler = (math.radians(68), 0, 0); bpy.context.collection.objects.link(co); s.camera = co
s.render.resolution_x = 1500; s.render.resolution_y = int(1500*1.05/x); s.render.filepath = OUT; bpy.ops.render.render(write_still=True)
