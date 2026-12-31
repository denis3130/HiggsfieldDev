"""Parti comuni agli zombie: sigle, importazione dei personaggi Rocketbox (MIT), scheletro del gioco (43 ossa)."""
import glob, os, sys
import numpy as np

QUI = os.path.dirname(os.path.abspath(__file__)); PROGETTO = os.path.dirname(os.path.dirname(QUI)); sys.path.insert(0, os.path.dirname(QUI))
USCITA = os.path.join(PROGETTO, 'assets', 'zombie'); LAVORO = '/opt/lab/zombie_corpi'; AVATAR = ['/opt/asset/rb/av/Assets/Avatars', '/opt/asset/zombie_corpi/av/Assets/Avatars']; FACCIALI = '/opt/asset/zombie_corpi/facial'

SIGLE = dict(medico1='Professions/Medical_Male_01', medico3='Professions/Medical_Male_03', chirurgo='Professions/Medical_Male_04', barelliere='Professions/Medical_Male_02',
             infermiera='Professions/Medical_Female_01', dottoressa='Professions/Medical_Female_02', guardia='Professions/Security_Male_01',
             paziente1='Adults/Male_Adult_03', paziente2='Adults/Male_Adult_11', paziente3='Adults/Male_Adult_20', paziente4='Adults/Female_Adult_08')
CORPI = dict(corpo_m='Professions/Sports_Male_01', corpo_f='Professions/Sports_Female_01', tunica='Adults/Male_Adult_21')   # corpi a pelle nuda e scalzi, e la tunica da cui si ricava il camice dei degenti
TUTTI = {**SIGLE, **CORPI}

TRONCO = ['Pelvis', 'Spine', 'Spine1', 'Spine2', 'Neck', 'Head', 'MJaw']
LATO = ['Clavicle', 'UpperArm', 'Forearm', 'Hand', 'Finger0', 'Finger01', 'Finger1', 'Finger11', 'Finger2', 'Finger21', 'Finger3', 'Finger31', 'Finger4', 'Finger41', 'Thigh', 'Calf', 'Foot', 'Toe0']
OSSA = ['Bip01 ' + n for n in TRONCO] + [f'Bip01 {l} {n}' for l in 'LR' for n in LATO]


def cartella(sigla): return next(d for d in (os.path.join(a, TUTTI[sigla]) for a in AVATAR) if os.path.isdir(d))


def facciale(sigla):
    f = f'{FACCIALI}/{os.path.basename(TUTTI[sigla])}_facial.fbx'; return f if os.path.exists(f) else None


def importa(sigla):
    """Apre il personaggio in una scena vuota di Blender. Ritorna (mesh, armatura, {nome della texture: percorso})."""
    import bpy
    bpy.ops.wm.read_factory_settings(use_empty=True); d = cartella(sigla)
    bpy.ops.wm.fbx_import(filepath=[f for f in glob.glob(d + '/Export/*.fbx') if 'facial' not in f][0])
    S = bpy.context.scene.objects; ob = next(o for o in S if o.type == 'MESH'); arm = next(o for o in S if o.type == 'ARMATURE')
    tex = {os.path.basename(f).split('_', 1)[1][:-4].replace('color_blue', 'color'): f for f in sorted(glob.glob(d + '/Textures/*.tga'))}
    for m in ob.data.materials: m.name = m.name.split('.')[0].split('_', 1)[1]
    ob.data.uv_layers[0].name = 'UVMap'; bpy.context.view_layer.update()
    return ob, arm, tex


def pesi(ob, nomi):
    """Tabella vertici x ossa."""
    ix = {n: i for i, n in enumerate(nomi)}; g = {x.index: ix[x.name] for x in ob.vertex_groups if x.name in ix}; W = np.zeros((len(ob.data.vertices), len(nomi)), np.float64)
    for v in ob.data.vertices:
        for x in v.groups:
            if x.group in g: W[v.index, g[x.group]] += x.weight
    return W
