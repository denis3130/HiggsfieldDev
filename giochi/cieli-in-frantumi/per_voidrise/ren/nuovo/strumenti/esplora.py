import sys, os, json, numpy as np
sys.path.insert(0, '/home/user/HiggsfieldDev/scripts/bivio/3d/cast/sets/corpi')
import mh
MP = os.path.join(os.path.dirname(os.path.abspath(__file__)), 'mh/anny_x/anny/data/mpfb2')
V0, F0, FT0, UV0, G0, NOMI_G = mh.carica_base(os.path.join(MP, '3dobjs', 'base.obj'))
print('verts', len(V0), 'faces', len(F0), 'groups', len(NOMI_G), list(NOMI_G.values())[:12])
GR = mh.carica_gruppi(os.path.join(MP, 'mesh_metadata', 'basemesh_vertex_groups.json'))
RIG = json.load(open(os.path.join(MP, 'rigs', 'standard', 'rig.default.json')))
ID_BODY = [k for k, v in NOMI_G.items() if v == 'body'][0]
body = np.unique(F0[G0 == ID_BODY].ravel())
print('body verts', len(body), 'bbox', V0[body].min(0).round(2), V0[body].max(0).round(2))
# facing: nose tip vs back of head
hv = V0[body]; top = hv[hv[:,1] > hv[:,1].max() - 2.5]
print('head region z range', top[:,2].min().round(2), top[:,2].max().round(2), 'x', top[:,0].min().round(2), top[:,0].max().round(2))
def J(name, end='head'): return mh.capo(V0, GR, RIG[name][end])
for n in ['root','spine05','spine04','spine03','spine02','spine01','neck01','head','upperarm01.L','lowerarm01.L','wrist.L','upperleg01.L','lowerleg01.L','foot.L','toe1-1.L']:
    print(f'{n:14s}', J(n).round(3))
