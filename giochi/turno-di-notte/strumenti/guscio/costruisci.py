"""Costruisce l'edificio dell'ospedale da dati/mappa.json e salva la scena per il calcolo della luce (CONTRATTO §8).

    bl strumenti/guscio/costruisci.py [uscita.blend] [--stanze a,b]            (di solito /opt/lab/guscio/ospedale.blend)

Oggetti: `<stanza>_<materiale>` fermi; `macchie_…` decalcomanie; `lampada_…`, `telaio_…` modelli ripetuti; `porta_<id>_a|b` e `asse_<id>_<n>` mobili.
"""
import argparse, json, math, os, sys, time, zlib
import numpy as np
import bpy

QUI = os.path.dirname(os.path.abspath(__file__)); sys.path[:0] = [QUI, os.path.dirname(QUI)]
import edificio, stanze  # noqa: E402
from forme import Maglia, matrice, posa  # noqa: E402
from importa import materiale, modello  # noqa: E402

GIOCO = os.path.dirname(os.path.dirname(QUI))


class Scena:
    """Raccoglie la geometria e la porta in Blender."""
    def __init__(s, mappa, definizioni, solo=None):
        s.def_ = definizioni; s.passi = {k: d['passo'] for k, d in definizioni.items()}; s.casa = edificio.Casa(mappa); s.mappa = mappa; s.solo = solo; s.fisse, s.macchie, s.accese, s.modelli, s.posti, s.luci, s.conta = {}, {}, {}, {}, [], [], {}; s.sf = {}
        for l in mappa['luci']:
            if l['sf'] > 0: s.sf[l['id']] = 1 + s.conta.get(l['stanza'], 0) % 2; s.conta[l['stanza']] = s.conta.get(l['stanza'], 0) + 1
        s.conta = {}

    def __call__(s, stanza, mat): return s.fisse.setdefault((stanza, mat), Maglia(s.passi))
    def maglia(s): return Maglia(s.passi)
    def modello(s, chiave): return s.modelli.setdefault(chiave, Maglia(s.passi))
    def acceso(s, stanza, mat): return s.accese.setdefault((stanza, mat), Maglia(s.passi))
    def decalco(s, dove, foglio): return s.macchie.setdefault((dove, 'terra', foglio) if isinstance(dove, str) else (dove.stanza['id'], dove.nome, foglio), Maglia(s.passi))
    def metti_modello(s, nome, maglia, M, **p): s.posti.append((nome, maglia, M, p))
    def finitura(s, stanza): return edificio.FINITURE[stanza]['pavimento']
    def gruppo(s, l): return s.sf.get(l['id'], 0)
    def caso(s, nome): return np.random.default_rng(zlib.crc32(nome.encode()))
    def nome(s, base): s.conta[base] = s.conta.get(base, 0) + 1; return f'{base}_{s.conta[base]}'
    def luce(s, nome, tipo, M, energia, colore, lati=None, **p): s.luci.append((nome, tipo, M, energia, colore, lati, p))
    def vuole(s, stanza): return s.solo is None or stanza in s.solo

    # ---- in Blender ----
    def materiali(s):
        s.mat = {}; cartella = os.path.join(GIOCO, 'assets')
        for k, d in s.def_.items(): s.mat[k] = m = materiale({**d, 'nome': k}, cartella); m.use_backface_culling = not d.get('doppio', False); sporca(m)

    def tinta(s, stanza):
        """Colore «sporco»: moltiplica il materiale. Piu' scuro e caldo negli angoli, in basso e sotto il soffitto, con chiazze larghe."""
        q = s.casa.stanze[stanza]; x0, z0, x1, z1 = q['dentro']; h = q['h']; g = s.caso('sporco ' + stanza); onde = [(g.normal(0, 1, 3) * 2 * math.pi / g.uniform(1.6, 5.), g.uniform(0, 6.28)) for _ in range(7)]
        def f(P):
            dx, dz = np.minimum(P[:, 0] - x0, x1 - P[:, 0]).clip(0), np.minimum(P[:, 2] - z0, z1 - P[:, 2]).clip(0); muro = np.minimum(dx, dz); angolo = np.maximum(dx, dz); y = P[:, 1].clip(0, h); n = sum(np.sin(P @ a + b) for a, b in onde) / 3.
            k = .16 * np.exp(-y / .30) * np.exp(-muro / .35) + .08 * np.exp(-(h - y) / .35) + .10 * np.exp(-angolo / .40) * np.exp(-muro / .4) + .04 * np.exp(-muro / .7) + .035 * n + .02; k = k.clip(0, .38); return np.stack([1 - k * .92, 1 - k, 1 - k * 1.12], 1)
        return f

    def oggetto(s, nome, me, M=None, **p):
        o = bpy.data.objects.new(nome, me); s.col.objects.link(o)
        if M is not None: o.matrix_world = matrice(M)
        for k, v in p.items(): o[k] = v
        return o

    def fai(s):
        s.materiali(); s.col = bpy.context.scene.collection; tri = {}
        for (st, mat), m in s.fisse.items():
            if m.n: o = s.oggetto(f'{st}_{mat}', m.mesh(f'{st}_{mat}', s.mat, s.tinta(st) if st in s.casa.stanze else None), stanza=st); tri[o.name] = m.triangoli()
        for (st, dove, f), m in s.macchie.items(): o = s.oggetto(f'macchie_{st}_{dove}_{f}', m.mesh(f'macchie_{st}_{dove}_{f}', s.mat), stanza=st, decalco=1); o.visible_shadow = False; tri[o.name] = m.triangoli()
        for (st, mat), m in s.accese.items(): o = s.oggetto(f'acceso_{st}_{mat}', m.mesh(f'acceso_{st}_{mat}', s.mat), stanza=st, strato='L0', gruppo=0); tri[o.name] = m.triangoli()
        fatte = {}
        for nome, m, M, p in s.posti:
            if id(m) not in fatte: fatte[id(m)] = m.mesh(nome, s.mat)
            o = s.oggetto(nome, fatte[id(m)], M, **p); tri[nome] = m.triangoli()
            if p.get('acceso'): o.visible_diffuse = o.visible_shadow = False
        for nome, tipo, M, e, c, lati, p in s.luci:
            d = bpy.data.lights.new(nome, tipo); d.energy = e; d.color = c
            if tipo == 'AREA': d.shape = 'RECTANGLE'; d.size, d.size_y = lati
            if tipo == 'SPOT': d.shadow_soft_size, d.spot_size, d.spot_blend = lati
            if tipo == 'SUN': d.angle = lati
            if tipo == 'POINT': d.shadow_soft_size = lati
            o = bpy.data.objects.new(nome, d); s.col.objects.link(o); o.matrix_world = matrice(M @ DAVANTI_LUCE); o.visible_camera = False
            for k, v in p.items(): o[k] = v
        return tri

    def arreda(s):
        """Mette gli arredi della mappa (lista «arredi»: id, modello, stanza, x, y, z, giro, alza, piega, scala); quelli che non esistono ancora si saltano."""
        manca = set(); D = os.path.join(GIOCO, 'assets', 'arredi'); fatti = {}
        for a in s.mappa.get('arredi', []):
            f = os.path.join(D, a['modello'] + '.json')
            if not s.vuole(a['stanza']): continue
            if a['modello'] in manca: continue
            primi = []
            if a['modello'] not in fatti:
                try: primi = fatti[a['modello']] = modello(f, a['modello'] + '/')
                except (OSError, RuntimeError, ValueError): manca.add(a['modello']); continue          # non c'e' ancora, o lo stanno riscrivendo
            for i, o in enumerate(fatti[a['modello']]): q = o if o in primi else bpy.data.objects.new(o.name, o.data); q in primi or s.col.objects.link(q); q.name = f'{a["id"]}_{i}'; q.matrix_world = matrice(posa(a['x'], a.get('y', 0), a['z'], a.get('giro', 0), a.get('alza', 0), a.get('piega', 0), a.get('scala', 1))); q['stanza'] = a['stanza']
        if manca: print('arredi che mancano ancora:', ', '.join(sorted(manca)))


DAVANTI_LUCE = np.array([[1, 0, 0, 0], [0, 0, 1, 0], [0, -1, 0, 0], [0, 0, 0, 1.]])      # in Blender le luci guardano in giu': qui guardano come gli oggetti, verso +z
ARCHITETTURA = ('intonaco', 'smalto_verde', 'smalto_crema', 'piastrelle', 'linoleum', 'linoleum_verde', 'graniglia', 'controsoffitto', 'cemento', 'grezzo', 'blocchi', 'blocchi_scuri', 'sguscia', 'filetto')


def sporca(m):
    """Moltiplica il colore del materiale per l'attributo «sporco» dei vertici (solo le superfici dell'edificio)."""
    if m.name not in ARCHITETTURA: return
    N, L = m.node_tree.nodes, m.node_tree.links; b = next(n for n in N if n.type == 'BSDF_PRINCIPLED'); presa = b.inputs['Base Color'].links[0].from_socket; a = N.new('ShaderNodeAttribute'); a.attribute_name = 'sporco'; x = N.new('ShaderNodeMix'); x.data_type = 'RGBA'; x.blend_type = 'MULTIPLY'; x.inputs['Factor'].default_value = 1; rgba = [i for i in x.inputs if i.type == 'RGBA']; L.new(presa, rgba[0]); L.new(a.outputs['Color'], rgba[1]); L.new([o for o in x.outputs if o.type == 'RGBA'][0], b.inputs['Base Color'])


def costruisci(uscita, solo=None):
    t = time.time(); bpy.ops.wm.read_factory_settings(use_empty=True); mappa = json.load(open(os.path.join(GIOCO, 'dati', 'mappa.json'))); d = json.load(open(os.path.join(GIOCO, 'dati', 'materiali.json'))); S = Scena(mappa, d, solo); stanze.tutto(S); tri = S.fai(); S.arreda()
    w = bpy.data.worlds.new('notte'); w.use_nodes = True; b = next(n for n in w.node_tree.nodes if n.type == 'BACKGROUND'); b.inputs[0].default_value = (.010, .016, .032, 1); b.inputs[1].default_value = 1; bpy.context.scene.world = w
    os.makedirs(os.path.dirname(uscita), exist_ok=True); bpy.context.preferences.filepaths.save_version = 0; bpy.ops.wm.save_as_mainfile(filepath=uscita, compress=True); per = {}
    for n, k in tri.items(): c = n.split('_')[0]; c = c if c in ('macchie', 'acceso', 'lampada', 'vetro', 'telaio', 'porta', 'asse', 'termosifone', 'fuori') else 'stanza ' + c; per[c] = per.get(c, 0) + k
    print(f'{uscita}: {len(bpy.data.objects)} oggetti, {sum(tri.values())} triangoli, {len(S.luci)} luci, {time.time() - t:.0f} s'); print('  ' + ', '.join(f'{k} {v}' for k, v in sorted(per.items(), key=lambda x: -x[1])))


if __name__ == '__main__':
    p = argparse.ArgumentParser(); p.add_argument('uscita', nargs='?', default='/opt/lab/guscio/ospedale.blend'); p.add_argument('--stanze', default=''); a = p.parse_args(); costruisci(a.uscita, set(a.stanze.split(',')) if a.stanze else None)
