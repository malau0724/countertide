# 天空、海浪法線、PBR 材質、Poly Haven 道具最佳化
import sys, os; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from kit import *
SP, OUT, WHAT = sys.argv[sys.argv.index('--') + 1:][:3]; TEX, MOD = OUT + '/tex', OUT + '/../build/models'
def px(im): a = np.empty(im.size[0]*im.size[1]*4, np.float32); im.pixels.foreach_get(a); return a.reshape(im.size[1], im.size[0], 4)
def save(a, p, q=84):
    h, w = a.shape[:2]; o = bpy.data.images.new('o', w, h); o.colorspace_settings.name = 'Non-Color'; b = np.ones((h, w, 4), np.float32); b[..., :3] = a if a.ndim == 3 else a[..., None]; o.pixels.foreach_set(b.ravel()); o.filepath_raw = p; o.file_format = 'JPEG'; o.save(quality=q); print('IMG', os.path.basename(p), w, h, os.path.getsize(p)//1024, 'KB')
def load(p, s=None): im = bpy.data.images.load(p); im.colorspace_settings.name = 'Non-Color'; s and im.scale(s, s); return px(im)[..., :3].copy()
def sky():
    im = bpy.data.images.load(SP + '/ph2/sky.hdr'); a = px(im)[..., :3]; h, w = a.shape[:2]; l = a.sum(2); j, i = np.unravel_index(l.argmax(), l.shape); print('SUN u', i/w, 'elev', (j/h - .5)*180, 'max', l.max()/3, 'median', np.median(l[h//2:])/3)
    b = a[h//2:]; print('HORIZON', b[4:30].mean((0, 1)), 'ZENITH', b[-200:].mean((0, 1))); c = np.clip(b, 0, 60); save((c/(1+c))**(1/2.2), TEX + '/sky.jpg', 90)
def water():
    bpy.ops.mesh.primitive_plane_add(size=2); o = bpy.context.object; m = o.modifiers.new('o', 'OCEAN'); m.geometry_mode = 'GENERATE'; m.resolution = m.viewport_resolution = 16; m.spatial_size = 24; m.wind_velocity = 7; m.wave_scale = .9; m.choppiness = .6; m.wave_scale_min = .02; m.time = 3; m.random_seed = 4; m.wave_alignment = .2
    e = o.evaluated_get(bpy.context.evaluated_depsgraph_get()).to_mesh(); n = len(e.vertices); s = round(n**.5); v = np.empty(n*3, np.float32); e.vertices.foreach_get('co', v); z = v.reshape(-1, 3)[:, 2]; print('OCEAN', n, s, z.min(), z.max()); z = z.reshape(s, s)[:s-1, :s-1]; s -= 1; d = 24/s
    gx = (np.roll(z, -1, 1) - np.roll(z, 1, 1)) / (2*d); gy = (np.roll(z, -1, 0) - np.roll(z, 1, 0)) / (2*d); print('slope', gx.std()); q = .22/max(gx.std(), 1e-6); a = np.dstack([gx*q*.5 + .5, gy*q*.5 + .5, (z - z.min())/(z.max() - z.min())]); im = bpy.data.images.new('t', s, s, float_buffer=True); b = np.ones((s, s, 4), np.float32); b[..., :3] = np.clip(a, 0, 1); im.pixels.foreach_set(b.ravel()); im.scale(512, 512); save(px(im)[..., :3], TEX + '/water.jpg', 90)
def tex():
    J = dict(floor='concrete_floor_worn_001', wall='concrete_slab_wall_02', plate='metal_plate', top='metal_plate_02', corr='corrugated_iron_02', paint='green_metal_rust')
    for s, n in J.items():
        d = load(f'{SP}/ph2/{n}_Diffuse.jpg', 1024 if s != 'paint' else 1024); lin = d
        if s in ('paint', 'corr'): g = d @ np.array([.3, .59, .11], np.float32); g = (g - g.mean())/g.std(); d = np.clip(.74 + g*.10, .2, 1)
        else: # 壓低原圖彩度、拉到適合曝光的亮度
            g = (d @ np.array([.3, .59, .11], np.float32))[..., None]; d = g + (d - g)*(.55 if s != 'floor' else .8); t = dict(floor=.52, wall=.56, plate=.36, top=.38)[s]; d = np.clip(d * t/d.mean(), 0, 1)
        save(d, f'{TEX}/{s}_d.jpg', 84); save(load(f'{SP}/ph2/{n}_nor_gl.jpg', 1024 if s in ('floor', 'plate') else 512), f'{TEX}/{s}_n.jpg', 86); save(load(f'{SP}/ph2/{n}_arm.jpg', 512), f'{TEX}/{s}_r.jpg', 82)
def props():
    only = os.environ.get('ONLY')
    for n, tris, res in (('concrete_road_barrier', 3000, 768), ('concrete_road_barrier_02', 3000, 768), ('portable_generator', 9000, 512), ('utility_box_02', 4000, 512), ('Barrel_01', 2500, 512), ('barrel_03', 2500, 512), ('old_military_crate', 4000, 512)):
        if only and n not in only.split(','): continue
        fresh(); bpy.ops.import_scene.gltf(filepath=f'{SP}/pm/{n}/{n}.gltf'); O = [o for o in bpy.data.objects if o.type == 'MESH']
        if n == 'old_military_crate': print('CRATE', [(o.name, tuple(round(x, 2) for x in o.dimensions)) for o in O]); keep = [o for o in O if o.name.endswith('_a') and 'cloth' not in o.name]; [bpy.data.objects.remove(o) for o in O if o not in keep]; O = keep
        for o in bpy.data.objects: o.select_set(o in O)
        bpy.context.view_layer.objects.active = O[0]; bpy.ops.object.parent_clear(type='CLEAR_KEEP_TRANSFORM'); len(O) > 1 and bpy.ops.object.join(); o = bpy.context.object; bpy.ops.object.transform_apply(location=True, rotation=True, scale=True); t = sum(len(p.vertices)-2 for p in o.data.polygons)
        if t > tris: m = o.modifiers.new('d', 'DECIMATE'); m.ratio = tris/t; bpy.ops.object.modifier_apply(modifier='d')
        c = [Vector(v) for v in o.bound_box]; lo = Vector(min(v[i] for v in c) for i in range(3)); hi = Vector(max(v[i] for v in c) for i in range(3)); o.data.transform(Matrix.Translation((-(lo.x+hi.x)/2, -(lo.y+hi.y)/2, -lo.z))); print('PROP', n, t, '->', min(t, tris), tuple(round(x, 2) for x in hi - lo)); [im.scale(res, res) for im in bpy.data.images if im.size[0] > res]
        for b in [x for x in bpy.data.objects if x != o]: bpy.data.objects.remove(b)
        bpy.ops.export_scene.gltf(filepath=f'{MOD}/p_{n.lower()}.glb', export_format='GLB', export_image_format='JPEG', export_image_quality=76, export_animations=False, export_yup=True); print('  ', os.path.getsize(f'{MOD}/p_{n.lower()}.glb')//1024, 'KB')
for w in WHAT.split(','): fresh(); globals()[w]()
