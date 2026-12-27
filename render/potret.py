"""blender -b adegan.blend -P render/potret.py -- keluar.png lebar tinggi sampel exposure px py pz lx ly lz fov [panorama]   (koordinat y-atas)"""
import bpy, sys, math, time
from mathutils import Vector
a = sys.argv[sys.argv.index('--') + 1:]; sc = bpy.context.scene; o = sc.camera; v = [float(x) for x in a[1:12]]
p, l = Vector((v[4], -v[6], v[5])), Vector((v[7], -v[9], v[8])); o.location = p; o.rotation_euler = (l - p).to_track_quat('-Z', 'Y').to_euler()
sc.render.resolution_x, sc.render.resolution_y = int(v[0]), int(v[1]); sc.render.resolution_percentage = 100; sc.cycles.samples = int(v[2]); sc.view_settings.exposure = v[3]
if len(a) > 12 and a[12] == 'panorama':
    o.data.type = 'PANO'; o.data.panorama_type = 'EQUIRECTANGULAR'; o.rotation_euler = (math.pi / 2, 0, math.atan2(-(l - p).x, (l - p).y))
    c = o.data if hasattr(o.data, 'longitude_min') else o.data.cycles; BUJUR, LINTANG = 130, 50
    c.longitude_min, c.longitude_max, c.latitude_min, c.latitude_max = [math.radians(q) for q in (-BUJUR, BUJUR, -LINTANG, LINTANG)]
else: o.data.sensor_fit = 'VERTICAL'; o.data.angle = math.radians(v[10])
sc.render.image_settings.file_format = 'PNG'; sc.render.filepath = a[0]; t = time.time(); bpy.ops.render.render(write_still=True); print('WAKTU', round(time.time() - t))
