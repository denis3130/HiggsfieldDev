"""Fa cadere davvero gli oggetti (corpi rigidi di Blender) e salva dove si fermano:  bl cadi.py scatole | scatoloni | ...
Scrive pose/<nome>.json: elenco di matrici 4x4 nell'ordine degli oggetti. Gli arredi leggono solo quel file."""
import bpy, sys, os, json, math, random
from mathutils import Matrix, Euler
QUI = os.path.dirname(os.path.abspath(__file__)); sys.path[:0] = [QUI]
FORMATI = [(.115, .055, .022), (.120, .062, .030), (.105, .050, .048), (.095, .045, .055), (.140, .075, .035), (.085, .060, .050), (.150, .060, .045), (.110, .080, .028)]; FL = [(.026, .085), (.030, .105), (.021, .068), (.034, .125)]   # le stesse di oggetti/farmacia.py


def scatola(w, h, d):
    x, y = w / 2, h / 2; v = [(-x, -y, 0), (x, -y, 0), (x, y, 0), (-x, y, 0), (-x, -y, d), (x, -y, d), (x, y, d), (-x, y, d)]; f = [(3, 2, 1, 0), (4, 5, 6, 7), (0, 1, 5, 4), (1, 2, 6, 5), (2, 3, 7, 6), (3, 0, 4, 7)]; return v, f


def cilindro(r, h, n=16):
    v = [(r * math.cos(2 * math.pi * i / n), r * math.sin(2 * math.pi * i / n), z) for z in (0, h) for i in range(n)]; return v, [tuple(range(n))[::-1], tuple(range(n, 2 * n))] + [(i, (i + 1) % n, n + (i + 1) % n, n + i) for i in range(n)]


def _passo(corpi, fermi, passi, attrito):
    """Una caduta: corpi = [(vertici centrati, facce, matrice, massa)] -> matrici finali. Tutto ingrandito 10 volte: i corpi piccoli si attraversano."""
    S = bpy.context.scene
    for o in list(bpy.data.objects): bpy.data.objects.remove(o)
    if S.rigidbody_world: bpy.ops.rigidbody.world_remove()
    S.frame_set(1); bpy.ops.rigidbody.world_add(); W = S.rigidbody_world; W.substeps_per_frame = 30; W.solver_iterations = 30; W.point_cache.frame_end = passi; S.render.fps = 30; O = []
    for k, (v, f, M, m) in enumerate(corpi + [(*q, 0) for q in fermi]):
        me = bpy.data.meshes.new(f'm{k}'); me.from_pydata([[x * 10 for x in q] for q in v], [], f); o = bpy.data.objects.new(f'o{k}', me); S.collection.objects.link(o); N = M.copy(); N.translation = M.translation * 10; o.matrix_world = N; bpy.context.view_layer.objects.active = o; o.select_set(True); bpy.ops.rigidbody.object_add(type='ACTIVE' if m else 'PASSIVE'); o.select_set(False)
        r = o.rigid_body; r.collision_shape = 'CONVEX_HULL' if m else 'BOX'; r.friction = attrito; r.restitution = .0; r.use_margin = True; r.collision_margin = .002; r.linear_damping = .05; r.angular_damping = .15
        if m: r.mass = m; O.append(o)
    for q in range(1, passi + 1): S.frame_set(q)
    d = bpy.context.evaluated_depsgraph_get(); R = []
    for o in O: N = o.evaluated_get(d).matrix_world.copy(); N.translation = N.translation / 10; R.append(N)
    return R


def simula(nome, corpi, tempi, attrito=.6):
    """tempi: [(passi, ostacoli fermi)] uno dopo l'altro, ripartendo da dove si erano fermati."""
    C, T = [], []
    for v, f, M, m in corpi: c = [(min(q[i] for q in v) + max(q[i] for q in v)) / 2 for i in range(3)]; C.append(([[q[i] - c[i] for i in range(3)] for q in v], f, M @ Matrix.Translation(c), m)); T.append(Matrix.Translation([-x for x in c]))   # il baricentro sta nell'origine
    for passi, fermi in tempi: N = _passo(C, fermi, passi, attrito); C = [(v, f, M, m) for (v, f, _, m), M in zip(C, N)]
    R = [[[round(x, 5) for x in r] for r in q[2] @ t] for q, t in zip(C, T)]; os.makedirs(QUI + '/pose', exist_ok=True); json.dump(R, open(f'{QUI}/pose/{nome}.json', 'w'), separators=(',', ':')); z = [q[2].translation.z for q in C]; print(nome, len(R), 'corpi, centri tra', round(min(z), 3), 'e', round(max(z), 3), 'raggio', round(max(math.hypot(*q[2].translation[:2]) for q in C), 3))


def blocco(x0, y0, z0, x1, y1, z1): w, h, d = x1 - x0, y1 - y0, z1 - z0; v, f = scatola(w, h, d); return [(a, b, c - d / 2) for a, b, c in v], f, Matrix.Translation(((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2))


PAVIMENTO = blocco(-3, -3, -.3, 3, 3, 0)
def pareti(a, b, h=8.): return [blocco(-a - .3, -b - .3, 0, -a, b + .3, h), blocco(a, -b - .3, 0, a + .3, b + .3, h), blocco(-a, -b - .3, 0, a, -b, h), blocco(-a, b, 0, a, b + .3, h)]
def storta(R, x, y, z): return Matrix.Translation((x, y, z)) @ Euler([R.uniform(0, 6.28) for _ in range(3)]).to_matrix().to_4x4()


def scatole():
    R = random.Random(23); C = [(*scatola(*FORMATI[(n * 7 + 3) % 22 % 8]), storta(R, R.uniform(-.18, .18), R.uniform(-.10, .10), .12 + n * .085), .05) for n in range(64)]
    C += [(*cilindro(*FL[n % 4]), storta(R, R.uniform(-.1, .1), R.uniform(-.1, .1), .5 + n * .55), .08) for n in range(9)]; simula('scatole', C, [(300, [PAVIMENTO] + pareti(.27, .20)), (150, [PAVIMENTO])], .45)


SCATOLONI = [(.46, .34, .32), (.40, .30, .26), (.34, .26, .22), (.46, .34, .32), (.30, .24, .18)]   # le stesse di oggetti/carta.py


def scatoloni():
    """Tre impilati a mano, uno caduto di fianco, uno di traverso."""
    g = math.radians; M = lambda x, y, z, a=0, asse='Z': Matrix.Translation((x, y, z)) @ Matrix.Rotation(g(a), 4, asse)
    C = [(*scatola(*SCATOLONI[0]), M(-.30, .05, .001, 4), 6), (*scatola(*SCATOLONI[1]), M(-.27, .04, .325, -9), 5), (*scatola(*SCATOLONI[2]), M(-.31, .06, .59, 13), 3), (*scatola(*SCATOLONI[3]), M(.26, .10, .001, -14), 5), (*scatola(*SCATOLONI[4]), M(.14, -.34, .30, 58, 'X') @ Matrix.Rotation(g(35), 4, 'Z'), 2)]
    simula('scatoloni', C, [(160, [PAVIMENTO])], .7)


def riviste():
    """Pile sfogliate e giornali scivolati per terra."""
    R = random.Random(8); C = []
    for n in range(14): w, h, d = (.21, .28, .007) if n % 3 else (.29, .38, .006); C.append((*scatola(w, h, d), Matrix.Translation((R.uniform(-.12, .12), R.uniform(-.08, .08), .03 + n * .045)) @ Euler((R.uniform(-.2, .2) + math.pi * (n in (4, 9)), R.uniform(-.2, .2), R.uniform(0, 6.28))).to_matrix().to_4x4(), .2))
    simula('riviste', C, [(200, [PAVIMENTO] + pareti(.36, .30)), (60, [PAVIMENTO])], .55)


if __name__ == '__main__':
    for n in sys.argv[1:]: globals()[n]()
