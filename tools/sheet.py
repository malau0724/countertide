# 把透明圖示排成一張預覽：blender -b --python tools/sheet.py -- <ui資料夾> <輸出png> <名稱,...>
import bpy, sys, numpy as np
D, OUT, L = sys.argv[sys.argv.index('--')+1:][:3]; L = L.split(','); C = 6; R = -(-len(L) // C); im = np.ones((R*256, C*256, 4), np.float32); im[..., :3] = (.06, .27, .29)
for i, n in enumerate(L):
    a = bpy.data.images.load(f'{D}/{n}.webp'); p = np.array(a.pixels[:], np.float32).reshape(a.size[1], a.size[0], 4); y = (R-1-i//C)*256; x = i % C * 256; k = p[..., 3:]; im[y:y+256, x:x+256, :3] = im[y:y+256, x:x+256, :3]*(1-k) + p[..., :3]*k
o = bpy.data.images.new('o', C*256, R*256); o.pixels = im.ravel(); o.filepath_raw = OUT; o.file_format = 'PNG'; o.save()
