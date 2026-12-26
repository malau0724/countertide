# 每把槍各出一張透明底側面圖：-- <glb資料夾> <輸出資料夾> <名稱,...> [寬]
import bpy, sys, math
from mathutils import Vector
A = sys.argv[sys.argv.index('--')+1:]; D, OUT, L = A[:3]; WX = int(A[3]) if len(A) > 3 else 900
for n in L.split(','):
    bpy.ops.wm.read_factory_settings(use_empty=True); bpy.ops.import_scene.gltf(filepath=f'{D}/{n}.glb')
    for o in list(bpy.data.objects):
        if o.name.startswith('hand'): bpy.data.objects.remove(o)
    bpy.context.view_layer.update()
    for m in bpy.data.materials:
        nt = m.node_tree; b = next((x for x in nt.nodes if x.type == 'BSDF_PRINCIPLED'), None)
        if not b: continue
        a = nt.nodes.new('ShaderNodeVertexColor'); u = nt.nodes.new('ShaderNodeUVMap'); u.uv_map = 'UVMap.001'; q = nt.nodes.new('ShaderNodeSeparateXYZ'); K = nt.links.new; K(u.outputs[0], q.inputs[0]); K(a.outputs[0], b.inputs['Base Color'])
        def mth(op, x, y):
            z = nt.nodes.new('ShaderNodeMath'); z.operation = op
            for i, v in enumerate((x, y)):
                if hasattr(v, 'node'): K(v, z.inputs[i])
                else: z.inputs[i].default_value = v
            return z.outputs[0]
        g = mth('GREATER_THAN', q.outputs[0], 1.5); K(mth('MULTIPLY', q.outputs[0], mth('SUBTRACT', 1, g)), b.inputs['Metallic']); K(q.outputs[1], b.inputs['Roughness']); K(a.outputs[0], b.inputs['Emission Color']); K(mth('MULTIPLY', g, 3.2), b.inputs['Emission Strength'])
        # 匯出時 V 軸翻轉過，讀進來的值就是粗糙度的 1-(1-r)；用雜訊加一點使用痕跡
        t = nt.nodes.new('ShaderNodeTexNoise'); t.inputs['Scale'].default_value = 260; bp = nt.nodes.new('ShaderNodeBump'); bp.inputs['Strength'].default_value = .05; K(t.outputs[0], bp.inputs['Height']); K(bp.outputs[0], b.inputs['Normal'])
    s = bpy.context.scene; s.render.engine = 'CYCLES'; s.cycles.samples = 96; s.cycles.use_denoising = True; s.render.film_transparent = True
    p = bpy.context.preferences.addons['cycles'].preferences; p.compute_device_type = 'OPTIX'; p.get_devices(); [setattr(d, 'use', d.type == 'OPTIX') for d in p.devices]; s.cycles.device = 'GPU'
    w = bpy.data.worlds.new('w'); s.world = w; w.use_nodes = True; bg = w.node_tree.nodes['Background']; bg.inputs[0].default_value = (.50, .62, .68, 1); bg.inputs[1].default_value = .55
    def area(loc, e, size, col):
        l = bpy.data.lights.new('a', 'AREA'); l.energy = e; l.size = size; l.color = col; o = bpy.data.objects.new('a', l); o.location = loc; o.rotation_euler = (Vector((0, -.06, 0)) - o.location).to_track_quat('-Z', 'Y').to_euler(); bpy.context.collection.objects.link(o)
    area((1.1, -.7, 1.1), 26, .7, (1, .93, .82)); area((.9, 1.0, .1), 9, .9, (.7, .9, 1)); area((-.5, -.3, .9), 16, .3, (1, .75, .55)); area((.8, -.1, -.9), 5, .8, (.5, .9, .9))
    c = bpy.data.cameras.new('c'); c.type = 'ORTHO'; c.ortho_scale = 1.03; co = bpy.data.objects.new('c', c); ct = Vector((0, -.115, -.035)); co.location = ct + Vector((2, -.62, .42)); co.rotation_euler = (ct - co.location).to_track_quat('-Z', 'Y').to_euler(); bpy.context.collection.objects.link(co); s.camera = co
    s.render.resolution_x = WX; s.render.resolution_y = int(WX * .46); s.view_settings.view_transform = 'AgX'; s.view_settings.look = 'AgX - Medium High Contrast'; s.render.filepath = f'{OUT}/{n}.png'; bpy.ops.render.render(write_still=True)
