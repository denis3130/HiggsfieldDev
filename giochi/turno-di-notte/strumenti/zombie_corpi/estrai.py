"""Primo passo, in Blender: legge gli FBX Rocketbox (MIT) una volta sola e salva maglia, pesi, ossa ed espressioni del viso in .npz.   bl estrai.py [sigle…]"""
import os, sys
import numpy as np
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import base, bpy


def vettori(raccolta, nome, n, tipo=np.float32):
    a = np.empty(len(raccolta) * n, tipo); raccolta.foreach_get(nome, a); return a.reshape(-1, n) if n > 1 else a


def estrai(sigla):
    ob, arm, tex = base.importa(sigla); me = ob.data; me.calc_loop_triangles(); giri = vettori(me.loop_triangles, 'loops', 3, np.int32); nomi = [b.name for b in arm.data.bones]; A = np.array(arm.matrix_world)
    d = dict(co=vettori(me.vertices, 'co', 3) * .01, tri=vettori(me.loop_triangles, 'vertices', 3, np.int32), mat=vettori(me.loop_triangles, 'material_index', 1, np.int32), uv=vettori(me.uv_layers[0].data, 'uv', 2)[giri], no=vettori(me.corner_normals, 'vector', 3)[giri],
             pesi=base.pesi(ob, nomi).astype(np.float32), ossa=np.array(nomi), riposo=np.array([A @ np.array(b.matrix_local) for b in arm.data.bones]), code=np.array([(A @ np.array([*b.tail_local, 1]))[:3] for b in arm.data.bones]),
             materiali=np.array([m.name for m in me.materials]), texture=np.array([f'{k}={v}' for k, v in tex.items()]))
    f = base.facciale(sigla)
    if f:
        bpy.ops.wm.read_factory_settings(use_empty=True); bpy.ops.wm.fbx_import(filepath=f); K = next(o for o in bpy.context.scene.objects if o.type == 'MESH').data.shape_keys.key_blocks; S = np.stack([vettori(k.data, 'co', 3) * .01 for k in K])
        assert S.shape[1] == len(d['co']) and np.abs(S[0] - d['co']).max() < 1e-4, sigla
        d.update(forme=S - S[0], nomi_forme=np.array([k.name for k in K]))
    os.makedirs(base.LAVORO + '/geo', exist_ok=True); np.savez_compressed(f'{base.LAVORO}/geo/{sigla}.npz', **d); print(sigla, d['co'].shape, d['tri'].shape, list(d['materiali']))


for s in sys.argv[1:] or base.TUTTI: estrai(s)
