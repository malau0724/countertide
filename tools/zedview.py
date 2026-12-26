# 近看：-- <資料夾> <輸出> <名稱,...>；每隻一格正面半身，偏夜間的側光
import bpy, sys, math
D, OUT, L = sys.argv[sys.argv.index('--')+1:][:3]; bpy.ops.wm.read_factory_settings(use_empty=True)
for i, n in enumerate(L.split(',')):
    b = set(bpy.data.objects); bpy.ops.import_scene.gltf(filepath=f'{D}/{n}.glb')
    for o in set(bpy.data.objects) - b: o.location.x += i * 1.0; o.rotation_mode = 'XYZ'; o.rotation_euler.z += .35
for m in bpy.data.materials:
    if m.name.split('.')[0] == 'Kit' and m.use_nodes:
        t = m.node_tree; p = next(x for x in t.nodes if x.type == 'BSDF_PRINCIPLED'); a = t.nodes.new('ShaderNodeVertexColor'); t.links.new(a.outputs[0], p.inputs['Base Color']); u = t.nodes.new('ShaderNodeUVMap'); u.uv_map = 'UVMap.001'; q = t.nodes.new('ShaderNodeSeparateXYZ'); t.links.new(u.outputs[0], q.inputs[0]); g = t.nodes.new('ShaderNodeMath'); g.operation = 'GREATER_THAN'; g.inputs[1].default_value = 1.5; t.links.new(q.outputs[0], g.inputs[0]); t.links.new(a.outputs[0], p.inputs['Emission Color']); t.links.new(g.outputs[0], p.inputs['Emission Strength']); p.inputs['Roughness'].default_value = .5
s = bpy.context.scene; s.render.engine = 'CYCLES'; s.cycles.samples = 24; s.cycles.use_denoising = True; w = bpy.data.worlds.new('w'); s.world = w; w.use_nodes = True; w.node_tree.nodes['Background'].inputs[0].default_value = (.10, .14, .18, 1)
p = bpy.context.preferences.addons['cycles'].preferences; p.compute_device_type = 'CUDA'; p.get_devices(); [setattr(d, 'use', True) for d in p.devices]; s.cycles.device = 'GPU'
for e, r, c in ((4.5, (1.0, .1, -.6), (1, .93, .82)), (1.6, (1.1, 0, 2.4), (.5, .75, 1))): l = bpy.data.lights.new('l', 'SUN'); l.energy = e; l.color = c; o = bpy.data.objects.new('l', l); o.rotation_euler = r; bpy.context.collection.objects.link(o)
n = len(L.split(',')); c = bpy.data.cameras.new('c'); c.type = 'ORTHO'; c.ortho_scale = n * 1.0; o = bpy.data.objects.new('c', c); o.location = ((n-1)/2, -6, 1.02); o.rotation_euler = (math.pi/2, 0, 0); bpy.context.collection.objects.link(o); s.camera = o; s.render.resolution_x = 1600; s.render.resolution_y = int(1600 / n * 1.95); s.render.filepath = OUT; bpy.ops.render.render(write_still=True)
