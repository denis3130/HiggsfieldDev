"""Fotografa la scena con Cycles dallo stesso punto della pagina lab/luce.html: serve da confronto per il motore del gioco.

    bl strumenti/luce/vista.py scena.blend uscita.npy x z yaw pitch [--w 640] [--h 360] [--c 128] [--fov 74] [--y 1.65] [--strati L0,L1] [--mobili 1] [--assets cartella]
Scrive i valori lineari (.npy, float32) e un'anteprima .jpg con la stessa resa del gioco. Angoli in gradi, come nel gioco (yaw 0 = nord).
`--assets`: cartella con una copia ferma di materiali/ e arredi/, se quelle del progetto stanno cambiando.
"""
import argparse, math, os, sys
import bpy
import numpy as np

QUI = os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0, QUI)
from resa import resa, salva  # noqa: E402

p = argparse.ArgumentParser(); p.add_argument('scena'); p.add_argument('uscita')
for n in ('x', 'z', 'yaw', 'pitch'): p.add_argument(n, type=float)
for n, t, v in (('w', int, 640), ('h', int, 360), ('c', int, 128), ('fov', float, 74.), ('y', float, 1.65), ('strati', str, 'L0,L1'), ('assets', str, ''), ('mobili', int, 1), ('fili', int, 2)): p.add_argument('--' + n, type=t, default=v)
a = p.parse_args(sys.argv[1:])

bpy.ops.wm.open_mainfile(filepath=a.scena); S = bpy.context.scene; strati = set(a.strati.split(','))
for o in S.objects:
    if o.get('strato') and o['strato'] not in strati: o.hide_render = True
    if o.get('mobile') and not a.mobili: o.hide_render = True
    if o.type == 'MESH' and not o.visible_diffuse and o.visible_camera: o.visible_glossy = False  # vetro di una lampada: nei riflessi c'e' gia' la sua luce vera, non va contata due volte
if 'L0' not in strati and S.world: S.world = None
for im in bpy.data.images if a.assets else ():
    f = bpy.path.abspath(im.filepath).replace('\\', '/').split('/assets/')
    if len(f) > 1: im.filepath = os.path.join(a.assets, f[-1])
c = bpy.data.cameras.new('occhio'); ob = bpy.data.objects.new('occhio', c); S.collection.objects.link(ob); S.camera = ob
ob.location = (a.x, -a.z, a.y); ob.rotation_euler = (math.pi / 2 + math.radians(a.pitch), 0, math.radians(a.yaw)); c.clip_start = .03; c.sensor_fit = 'VERTICAL'; c.angle = math.radians(a.fov)
R = S.render; R.engine = 'CYCLES'; R.resolution_x, R.resolution_y = a.w, a.h; R.resolution_percentage = 100; R.threads_mode = 'FIXED'; R.threads = a.fili; R.film_transparent = False
C = S.cycles; C.device = 'CPU'; C.samples = a.c; C.use_adaptive_sampling = True; C.adaptive_threshold = .02; C.use_denoising = True; C.max_bounces = 8; C.diffuse_bounces = 6; C.sample_clamp_indirect = 8; C.caustics_reflective = C.caustics_refractive = False; C.use_light_tree = True
f = os.path.splitext(a.uscita)[0] + '.exr'; I = R.image_settings; I.media_type = 'IMAGE'; I.file_format = 'OPEN_EXR'; I.color_depth = '32'; I.color_mode = 'RGB'; R.filepath = f; bpy.ops.render.render(write_still=True)
im = bpy.data.images.load(f); d = np.empty(a.w * a.h * im.channels, np.float32); im.pixels.foreach_get(d); d = d.reshape(a.h, a.w, im.channels)[::-1, :, :3].copy(); np.save(a.uscita, d); os.remove(f)
salva(resa(d), os.path.splitext(a.uscita)[0] + '.jpg'); print('fatta', a.uscita, 'luminanza media', float(d.mean()))
