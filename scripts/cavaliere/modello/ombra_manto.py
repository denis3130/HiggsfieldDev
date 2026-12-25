# ombra_manto.py: sotto il cinturone il mantello sporge sul sedere e guarda in su: con la luce dall'alto diventava una fascia chiara con una riga netta.
# Qui la tinta si scurisce dove la stoffa guarda in alto (la polvere e l'ombra della cintura), così la luce la riporta uguale al resto. fattore(nome) -> immagine HxW da moltiplicare alla tinta (lineare) del foglio B
import os, sys, numpy as np, cv2
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__))); import glb
CAV = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
def liscio(x, a, b): t = np.clip((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t)
def fattore(nome, lato=2048, forza=.42):
    j, acc = glb.leggi(os.path.join(CAV, 'ws', nome + '.glb')); om = [j['nodes'][i].get('name', '') for i in j['skins'][0]['joints']]; suoi = np.array([n.startswith('Manto') or n in ('Falda', 'Hips', 'Spine') for n in om]); solo = np.array([n.startswith('Manto') for n in om])
    im = np.zeros((lato, lato), np.float32); tot = 0
    for m in j['meshes']:
        for p in m['primitives']:
            if not j['materials'][p['material']]['name'].endswith('B'): continue
            a = p['attributes']; V, N, U, J, W = (np.asarray(acc(a[k])).astype(np.float64) for k in ('POSITION', 'NORMAL', 'TEXCOORD_0', 'JOINTS_0', 'WEIGHTS_0')); F = np.asarray(acc(p['indices'])).reshape(-1, 3).astype(int); J = J.astype(int); W = W / np.maximum(W.sum(1, keepdims=True), 1e-9)
            w = (W * suoi[J]).sum(1); y, z = V[:, 1], V[:, 2]; ok = (w > .6) & (y > .80) & (y < 1.075) & (z < -.05)      # la parte sotto la cintura, dietro
            vicino = (W * solo[J]).sum(1) > .02; ok &= vicino | (y > .97); ny = N[:, 1] / np.maximum(np.linalg.norm(N, axis=1), 1e-9); k = liscio(ny, -.06, .30) * liscio(y, .84, .93) * (1 - liscio(y, 1.055, 1.075)) * ok
            q = np.round(U * lato * 16).astype(np.int32)
            for t in F[(k[F].max(1) > .02)]: cv2.fillConvexPoly(im, q[t].reshape(-1, 1, 2), float(k[t].mean()), cv2.LINE_8, 4); tot += 1
    pieno = (im > 0).astype(np.float32); s = cv2.GaussianBlur(im, (0, 0), 5) / np.maximum(cv2.GaussianBlur(pieno, (0, 0), 5), 1e-3) * cv2.dilate(pieno, np.ones((9, 9))); print('ombra sotto la cintura:', tot, 'triangoli, %.1f%% del foglio' % (pieno.mean() * 100)); return 1 - forza * np.clip(s, 0, 1)
if __name__ == '__main__': f = fattore(sys.argv[1]); cv2.imwrite(sys.argv[2], (f * 255).astype(np.uint8))
