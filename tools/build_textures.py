# CC0 材質 → 中性灰階細節圖（平均亮度約 0.72，方便在遊戲中上色），法線圖原樣縮小。
# blender --background --factory-startup --python build_textures.py -- <來源> <輸出>
import bpy, sys, os
import numpy as np
SRC, OUT = sys.argv[sys.argv.index("--")+1:][:2]
os.makedirs(OUT, exist_ok=True)
S = bpy.context.scene.render.image_settings
S.file_format = "JPEG"; S.quality = 84
bpy.context.scene.view_settings.view_transform = "Standard"
JOBS = dict(plate="metal_plate", floor="hangar_concrete_floor", cont="container_side", wall="concrete_slab_wall", paint="rusty_painted_metal")
for short, src in JOBS.items():
    for kind in ("Diffuse", "nor_gl"):
        im = bpy.data.images.load(os.path.join(SRC, f"{src}_{kind}.jpg"), check_existing=False)
        im.colorspace_settings.name = "Non-Color"
        size = 1024 if kind == "Diffuse" else 512
        im.scale(size, size)
        a = np.empty(size*size*4, dtype=np.float32); im.pixels.foreach_get(a); a = a.reshape(-1, 4)
        if kind == "Diffuse":
            g = a[:, :3] @ np.array([.3, .59, .11], dtype=np.float32)
            g = (g - g.mean()) / max(g.std(), 1e-4)
            g = np.clip(0.72 + g * 0.11, 0.25, 1.0)
            a[:, :3] = g[:, None]
        out = bpy.data.images.new(short+kind, size, size); out.colorspace_settings.name = "Non-Color"
        out.pixels.foreach_set(a.ravel()); out.update()
        out.file_format = "JPEG"; out.filepath_raw = os.path.join(OUT, f"{short}_{'d' if kind=='Diffuse' else 'n'}.jpg")
        out.save(quality=84)
        print("TEX", out.filepath_raw, os.path.getsize(out.filepath_raw))
