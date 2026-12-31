"""Corpo a terra coperto da un lenzuolo. La persona fa solo da sagoma per la stoffa e non resta nel modello."""
import math, os, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import numpy as np
import comune as c, stoffa as s

SAGOMA = '/opt/asset/rb/av/Assets/Avatars/Adults/Male_Adult_03/Export/Male_Adult_03.fbx'
LENZUOLO = 'tela:#d9dbd6|foto=Fabric060|passo=.10|trama=1|sporco=1.3|aloni=.8'


def sagoma(z=0.0, y=0.0):
    """Persona supina: testa verso +Y, braccia lungo i fianchi, piedi molli in fuori. Schiena a quota `z`."""
    bpy = c.bpy; bpy.ops.wm.fbx_import(filepath=SAGOMA); arm = next(o for o in bpy.context.scene.objects if o.type == 'ARMATURE'); corpo = next(o for o in bpy.context.scene.objects if o.type == 'MESH' and o.parent is arm); V = bpy.context.view_layer; V.update(); A = arm.matrix_world.to_3x3().normalized()
    def gira(nome, asse, gradi):
        b = arm.pose.bones[f'Bip01 {nome}']; R = (A.inverted() @ c.Matrix.Rotation(math.radians(gradi), 3, asse) @ A).to_4x4(); T = c.Matrix.Translation(b.matrix.translation); b.matrix = T @ R @ T.inverted() @ b.matrix; V.update()
    for l, g in (('L', 1), ('R', -1)):
        gira(f'{l} UpperArm', 'Y', 33 * g); gira(f'{l} UpperArm', 'X', 9); gira(f'{l} Forearm', 'X', 6 if g > 0 else 12); gira(f'{l} Forearm', 'Y', -4 * g); gira(f'{l} Thigh', 'Y', (-4 if g > 0 else 5)); gira(f'{l} Thigh', 'Z', 20 if g > 0 else -27); gira(f'{l} Foot', 'X', 26)
    gira('Head', 'Z', 13); me = bpy.data.meshes.new_from_object(corpo.evaluated_get(bpy.context.evaluated_depsgraph_get())); me.transform(corpo.matrix_world); o = c._oggetto('sagoma', me, None); me.materials.clear(); me.materials.append(c.materiale('x'))
    for v in [k for k in bpy.context.scene.objects if k is not o and (k in (arm, corpo) or k.parent is arm or k.type == 'EMPTY')]: bpy.data.objects.remove(v)
    me.transform(c.Matrix.Rotation(math.radians(-90), 4, 'X')); P = np.array([v.co for v in me.vertices]); lo, hi = np.percentile(P, .4, axis=0), P.max(0); me.transform(c.Matrix.Translation((0, y - (P[:, 1].min() + P[:, 1].max()) / 2, z - lo[2]))); return o


def cala(urti, largo, lungo, alto, dx, giro, quanti, seme, passo=.023, y=.02):
    rng = np.random.default_rng(seme); f = rng.random(9) * 6.28
    def piega(u, v): a = math.radians(giro); X, Y = u * math.cos(a) - v * math.sin(a), u * math.sin(a) + v * math.cos(a); return (dx + X * .985, y + Y * .985, alto + .016 * math.sin(X * 11 + f[0]) * math.sin(Y * 6 + f[1]) + .010 * math.sin(X * 23 + Y * 9 + f[2]) + .006 * math.sin(Y * 27 - X * 13 + f[3]))
    # peso piu' che doppio: cosi' la stoffa segue la persona invece di fare una tenda
    t = s.telo(largo, lungo, passo, mat=LENZUOLO, nome='lenzuolo', piega=piega); s.stoffa(t, .24, 18, .12, 5, qualita=8, restringi=-.028, distanza=.004, distanza_se=.005, aria=1.0, attrito=6); c.bpy.context.scene.gravity = (0, 0, -24); s.simula([t], quanti); a = s.ferma(t); [c.bpy.data.objects.remove(o) for o in (t, *urti)]; return [[a]]


def a_terra():
    b = sagoma(.004); O = [s.ostacolo(b, .006, 5), s.ostacolo(c.scatola((6, 6, .1), (0, 0, -.05), 0, 1, 'x', nome='urto'), .003, 30)]; return cala(O, 1.42, 2.22, .40, .03, 4, 130, 21)


def sacco_corpo():
    c.pulisci(); (a,), = s.conserva('sacco_corpo', a_terra); b = s.orlo(s.alleggerisci(a, 4400, 'sacco_corpo'), .003); b.name = 'sacco_corpo'; P = np.array([v.co for v in b.data.vertices]); print(P.min(0).round(3), P.max(0).round(3), flush=True)
    m = c.atlante(b, 'sacco_corpo', 1024, seme=91, alte=[a], qualita=(84, 92, 80), spigolo=60); m['doppio'] = True; c.scrivi('sacco_corpo', [b], {'sacco_corpo': m}, [c.solido(-.30, -.92, 0, .30, .92, .26)], 'stoffa', 'corpo a terra sotto un lenzuolo: testa verso -z')


FAI = dict(sacco_corpo=sacco_corpo)
if __name__ == '__main__': sacco_corpo()
