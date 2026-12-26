# 道具透明底圖，自動取景：-- <glb資料夾> <輸出資料夾> <名稱,...>
import sys, math, bpy
src = open(__file__.replace('gearsheet', 'gunsheet'), encoding='utf-8').read()
a, z = src.split("    c = bpy.data.cameras.new('c')")
cam = """    pts = [o.matrix_world @ Vector(q) for o in bpy.data.objects if o.type == 'MESH' for q in o.bound_box]; lo = Vector(min(p[i] for p in pts) for i in range(3)); hi = Vector(max(p[i] for p in pts) for i in range(3)); ct = (lo + hi) / 2; R = (hi - lo).length; k = R / .9
    for o in bpy.data.objects:
        if o.type == 'LIGHT': p0 = Vector(o.location); o.location = ct + Vector((-p0.y * .9 - .25, -abs(p0.x), p0.z)) * k * 1.2; o.data.energy *= k * k * 1.3; o.data.size *= k; o.rotation_euler = (ct - o.location).to_track_quat('-Z', 'Y').to_euler()
    c = bpy.data.cameras.new('c'); c.type = 'ORTHO'; c.ortho_scale = R * 1.02; co = bpy.data.objects.new('c', c); co.location = ct + Vector((-.9, -2, .85)) * R; co.rotation_euler = (ct - co.location).to_track_quat('-Z', 'Y').to_euler(); bpy.context.collection.objects.link(co); s.camera = co
    s.render.resolution_x = 640; s.render.resolution_y = 640; s.view_settings.view_transform = 'AgX'; s.view_settings.look = 'AgX - Medium High Contrast'; s.render.filepath = f'{OUT}/{n}.png'; bpy.ops.render.render(write_still=True)
"""
exec(a + cam)
