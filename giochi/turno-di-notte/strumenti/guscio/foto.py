"""Foto di controllo del guscio con Cycles e la resa del gioco.

    bl strumenti/guscio/foto.py <cartella> <vista>[@0][,<vista>[@0]…] [--w 960] [--h 540] [--c 48] [--soglia .02] [--scena …] [--assi 0]

Viste: i nomi di VISTE, oppure x:z:yaw:pitch[:y[:fov]] (angoli in gradi come nel gioco, yaw 0 = nord, positivo = verso ovest).
Con @0 si fotografa il gioco prima di riaccendere la corrente (file ..._emergenza.jpg): emergenze, luna, e solo le lampade con «emergenza» in
mappa.luci (l'atrio) al 62%.
"""
import argparse, json, math, os, sys
import bpy
import numpy as np

QUI = os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0, os.path.join(os.path.dirname(QUI), 'luce'))
from resa import resa, salva  # noqa: E402

VISTE = dict(
    atrio_n=(0, 9.6, 0, -4), atrio_s=(-2.5, 1.2, 193, -4), atrio_e=(-8.6, 5.2, -88, -5), atrio_o=(8.4, 8.8, 74, -5), corridoio_n=(.35, -1.0, 2, -5), corridoio_s=(-.4, -15.0, 181, -5), trasversale_e=(-9.2, -17.6, -88, -5), trasversale_o=(9.0, -18.2, 88, -5),
    ambulatorio=(2.6, -.9, -42, -6), radiologia=(9.3, -8.3, 40, -6), farmacia=(-2.6, -15.2, 145, -6), caldaia=(-2.7, -6.3, 128, -3), degenza_o=(.2, -20.6, 52, -6), degenza_e=(-12.2, -29.0, -118, -6), operatoria=(1.7, -20.6, -40, -7), operatoria_s=(9.2, -29.2, 150, -7),
    muro=(-.6, -4.6, 90, -12, 1.5, 60), pavimento=(.2, -6.0, 20, -38, 1.5, 60), porta=(-5.0, -18.3, 0, -8, 1.65, 60), porta_singola=(6.4, 1.6, 0, -8, 1.65, 60), porta_metallo=(-6.4, 1.6, 0, -8, 1.65, 60), lampada=(-.4, -5.0, 0, 50, 1.65, 60), assi=(-6.5, 9.6, 180, -4, 1.5, 60), assi_lato=(-7.8, 9.8, 215, -6, 1.5, 60), ingresso=(0, 8.4, 180, -4, 1.65, 74), finestra=(-7.5, -28.4, 0, -6, 1.6, 60), arco=(0, -13.6, 0, -2, 1.65, 66), buco=(-.9, -6.2, 0, 52, 1.65, 66), cartelli=(1.2, 1.8, -12, 4, 1.7, 50), oblo=(-.9, .9, -30, -6, 1.6, 55),
    sangue=(1.9, 6.3, 28, -38, 1.65, 60), colature=(-8.2, 8.7, 184, 20, 1.65, 55), piastrelle=(5.9, -28.3, 0, -10, 1.6, 60), termosifone=(5.4, 9.5, 215, -28, 1.6, 60), fuori=(-6.5, 10.2, 180, -3, 1.65, 74), lampada_tubo=(-4.4, -2.2, 10, 30, 1.65, 60), cartelli_nord=(4.6, -17.6, -30, 6, 1.65, 60), strisciata=(-.9, -1.6, -12, -40, 1.65, 60))


def spegni(scena):
    """Le lampade della corrente: spente, o al 62% dove c'e' il gruppo di continuita'. Le superfici restano al loro posto, senza bagliore."""
    vive = {l['stanza'] for l in json.load(open(os.path.join(QUI, '..', '..', 'dati', 'mappa.json')))['luci'] if l.get('emergenza')}; copie = {}
    for o in scena.objects:
        if o.get('strato') != 'L1': continue
        k = .62 if o.get('stanza') in vive else 0
        if o.type == 'LIGHT': o.data = o.data.copy(); o.data.energy *= k; continue
        for q in o.material_slots:
            m = q.material
            if (m.name, k) not in copie: n = copie[m.name, k] = m.copy(); e = next(x for x in n.node_tree.nodes if x.type == 'BSDF_PRINCIPLED').inputs['Emission Strength']; e.default_value *= k
            q.link = 'OBJECT'; q.material = copie[m.name, k]


def scatta(scena, cartella, viste, w, h, c, soglia, assi):
    bpy.ops.wm.open_mainfile(filepath=scena); S = bpy.context.scene; accesa = True
    for o in S.objects:
        if o.name.startswith('asse_') and not assi: o.hide_render = True
    k = bpy.data.cameras.new('occhio'); ob = bpy.data.objects.new('occhio', k); S.collection.objects.link(ob); S.camera = ob; k.clip_start = .03; k.sensor_fit = 'VERTICAL'
    R = S.render; R.engine = 'CYCLES'; R.resolution_x, R.resolution_y = w, h; R.threads_mode = 'FIXED'; R.threads = 2; R.use_persistent_data = True; I = R.image_settings; I.media_type = 'IMAGE'; I.file_format = 'OPEN_EXR'; I.color_depth = '32'; I.color_mode = 'RGB'
    C = S.cycles; C.device = 'CPU'; C.samples = c; C.use_adaptive_sampling = True; C.adaptive_threshold = soglia; C.use_denoising = True; C.max_bounces = 8; C.diffuse_bounces = 5; C.transparent_max_bounces = 16; C.sample_clamp_indirect = 8; C.caustics_reflective = C.caustics_refractive = False; C.use_light_tree = True; os.makedirs(cartella, exist_ok=True)
    for v, spenta in sorted(((v.split('@')[0], v.endswith('@0')) for v in viste), key=lambda q: q[1]):
        if spenta and accesa: spegni(S); accesa = False
        x, z, yaw, pitch, y, fov = (tuple(VISTE[v]) if v in VISTE else tuple(float(n) for n in v.split(':')))[:6] + (1.65, 74)[max(0, len(VISTE[v]) if v in VISTE else v.count(':') + 1) - 4:]; ob.location = (x, -z, y); ob.rotation_euler = (math.pi / 2 + math.radians(pitch), 0, math.radians(yaw)); k.angle = math.radians(fov); nome = v.replace(':', '_'); f = os.path.join(cartella, nome + '_emergenza' * spenta); R.filepath = f + '.exr'; bpy.ops.render.render(write_still=True)
        im = bpy.data.images.load(f + '.exr'); d = np.empty(w * h * im.channels, np.float32); im.pixels.foreach_get(d); bpy.data.images.remove(im); os.remove(f + '.exr'); d = d.reshape(h, w, -1)[::-1, :, :3]; salva(resa(d), f + '.jpg'); print('fatta', f + '.jpg', 'luminanza media %.4f' % d.mean(), flush=True)


if __name__ == '__main__':
    p = argparse.ArgumentParser(); p.add_argument('cartella'); p.add_argument('viste')
    for n, t, v in (('w', int, 960), ('h', int, 540), ('c', int, 48), ('scena', str, '/opt/lab/guscio/ospedale.blend'), ('soglia', float, .02), ('assi', int, 1)): p.add_argument('--' + n, type=t, default=v)
    a = p.parse_args(); scatta(a.scena, a.cartella, list(VISTE) if a.viste == 'tutte' else a.viste.split(','), a.w, a.h, a.c, a.soglia, a.assi)
