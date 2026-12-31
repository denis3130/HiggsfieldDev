"""Scrive modelli nel formato del gioco («tdn1»): un .json con i numeri in base64, le texture a parte in .webp.

Misure in metri. Blender ha Z in alto, il gioco (three.js) ha Y in alto e -Z davanti:  gioco = (x, z, -y).
Si usa da uno script lanciato con /opt/blender/venv/bin/python:

    import sys; sys.path.insert(0, '<cartella>/strumenti'); import esporta
    esporta.modello('uscita.json', [oggetti mesh], armatura=None, materiali={...}, punti={...})

Materiali: dizionario nome-del-materiale-in-Blender -> definizione (vedi MATERIALE). Le texture si nominano e basta:
le salva `texture()` qui sotto. UV: il primo livello e' `uv` (texture), il secondo `uv1` (luce calcolata).
"""
import base64, json, math, os
import numpy as np

MATERIALE = dict(nome='', colore=None, normale=None, orm=None, emissiva=None, tinta=[1, 1, 1], emissivo=[0, 0, 0],
                 ruvido=1.0, metallo=0.0, normaleForza=1.0, alfa='no', soglia=0.5, doppio=False)  # alfa: no | taglio | sfuma


def b64(a):
    return base64.b64encode(np.ascontiguousarray(a).tobytes()).decode('ascii')


def in_gioco(p):
    p = np.asarray(p, dtype=np.float64)
    return np.stack([p[..., 0], p[..., 2], -p[..., 1]], axis=-1)


def _quant16(a, segno=False):
    """Quantizza in Uint16 su tutto l'intervallo: valore = o + s * n (n intero 0..65535)."""
    lo, hi = a.min(0), a.max(0)
    s = np.where(hi > lo, (hi - lo) / 65535.0, 1.0)
    n = np.clip(np.round((a - lo) / s), 0, 65535).astype(np.uint16)
    return n, lo, s


def dati_mesh(ob, matrice=None, uv_nomi=None):
    """Vertici spezzati dove cambiano normale o uv. Ritorna un dizionario di array, un indice per materiale."""
    import bpy
    me = ob.data
    me.calc_loop_triangles()
    nl, nt = len(me.loops), len(me.loop_triangles)
    co = np.empty(len(me.vertices) * 3, np.float32); me.vertices.foreach_get('co', co); co = co.reshape(-1, 3).astype(np.float64)
    lv = np.empty(nl, np.int32); me.loops.foreach_get('vertex_index', lv)
    no = np.empty(nl * 3, np.float32); me.corner_normals.foreach_get('vector', no); no = no.reshape(-1, 3).astype(np.float64)
    tl = np.empty(nt * 3, np.int32); me.loop_triangles.foreach_get('loops', tl); tl = tl.reshape(-1, 3)
    tm = np.empty(nt, np.int32); me.loop_triangles.foreach_get('material_index', tm)
    M = np.array(matrice if matrice is not None else ob.matrix_world, dtype=np.float64)
    co = co @ M[:3, :3].T + M[:3, 3]
    N = np.linalg.inv(M[:3, :3]).T
    no = no @ N.T; no /= np.maximum(np.linalg.norm(no, axis=1, keepdims=True), 1e-12)
    if np.linalg.det(M[:3, :3]) < 0: tl = tl[:, ::-1]
    uvs = []
    for u in (uv_nomi or [x.name for x in me.uv_layers][:2]):
        a = np.empty(nl * 2, np.float32); me.uv_layers[u].data.foreach_get('uv', a); uvs.append(a.reshape(-1, 2).astype(np.float64))
    return dict(co=co, lv=lv, no=no, tl=tl, tm=tm, uv=uvs)


def _pesi(ob, nomi):
    """Quattro ossa per vertice, somma 255."""
    idx = {n: i for i, n in enumerate(nomi)}
    gi = {g.index: idx[g.name] for g in ob.vertex_groups if g.name in idx}
    I = np.zeros((len(ob.data.vertices), 4), np.uint8); W = np.zeros((len(ob.data.vertices), 4), np.float64)
    for v in ob.data.vertices:
        g = sorted(((x.weight, gi[x.group]) for x in v.groups if x.group in gi and x.weight > 1e-4), reverse=True)[:4]
        for k, (w, i) in enumerate(g): I[v.index, k] = i; W[v.index, k] = w
    s = W.sum(1, keepdims=True); W = np.where(s > 0, W / np.maximum(s, 1e-9), 0); W[s[:, 0] <= 0, 0] = 1
    q = np.floor(W * 255 + .5).astype(int); q[np.arange(len(q)), q.argmax(1)] += 255 - q.sum(1)
    return I, q.astype(np.uint8)


def pezzo(nome, mat, co, no, uvs, tri, pesi=None, osso=None, extra=None):
    """Un pezzo di maglia gia' in coordinate di Blender (metri): salda gli angoli uguali e quantizza."""
    ang = tri.reshape(-1)
    chiave = [np.round(co[ang] * 1e5).astype(np.int64), np.round(no[ang] * 200).astype(np.int64)] + [np.round(u[ang] * 65536).astype(np.int64) for u in uvs]
    if pesi is not None: chiave += [pesi[0][ang].astype(np.int64), pesi[1][ang].astype(np.int64)]
    K = np.concatenate(chiave, axis=1)
    _, primo, inv = np.unique(K, axis=0, return_index=True, return_inverse=True); inv = inv.reshape(-1)
    ordine = np.full(len(primo), -1, np.int64); conta = 0; nuovo = np.empty(len(inv), np.int64)
    # vertici nell'ordine in cui servono ai triangoli: aiuta la memoria della scheda video
    visti = {}
    for k, x in enumerate(inv):
        if ordine[x] < 0: ordine[x] = conta; conta += 1
        nuovo[k] = ordine[x]
    sel = np.empty(conta, np.int64); sel[ordine] = ang[primo]
    P, o, s = _quant16(in_gioco(co[sel])); n = np.clip(np.round(in_gioco(no[sel]) * 127), -127, 127).astype(np.int8)
    r = dict(n=nome, m=mat, v=int(conta), t=int(len(tri)), pos=dict(b=b64(np.concatenate([P, np.zeros((conta, 1), np.uint16)], 1)), o=[round(float(x), 6) for x in o], s=[float(f'{x:.9g}') for x in s]),
             nor=b64(np.concatenate([n, np.zeros((conta, 1), np.int8)], 1)))
    for k, u in enumerate(uvs[:2]):
        q, o, s = _quant16(np.stack([u[sel][:, 0], 1 - u[sel][:, 1]], 1)); r['uv' if k == 0 else 'uv1'] = dict(b=b64(q), o=[float(f'{x:.7g}') for x in o], s=[float(f'{x:.9g}') for x in s])
    if pesi is not None: r['skin'] = dict(i=b64(pesi[0][sel]), w=b64(pesi[1][sel]))
    if osso: r['osso'] = osso
    r['i32'] = bool(conta > 65535); r['idx'] = b64(nuovo.astype(np.uint32 if r['i32'] else np.uint16))
    if extra: r.update(extra)
    return r


def ossa_da_armatura(arm, nomi=None):
    """Posa di riposo delle ossa: lista di (nome, indice del padre, matrice 4x4 nel mondo di Blender)."""
    M = np.array(arm.matrix_world, dtype=np.float64); B = [b for b in arm.data.bones if nomi is None or b.name in nomi]; ix = {b.name: i for i, b in enumerate(B)}; R = []
    for b in B:
        p = b.parent
        while p and p.name not in ix: p = p.parent
        m = M @ np.array(b.matrix_local, dtype=np.float64); m[:3, :3] /= np.linalg.norm(m[:3, :3], axis=0)
        R.append((b.name, ix[p.name] if p else -1, m))
    return R


def _quat(R):
    t = np.trace(R)
    if t > 0: s = math.sqrt(t + 1) * 2; q = [(R[2, 1] - R[1, 2]) / s, (R[0, 2] - R[2, 0]) / s, (R[1, 0] - R[0, 1]) / s, s / 4]
    else:
        i = int(np.argmax(np.diag(R))); j, k = (i + 1) % 3, (i + 2) % 3; s = math.sqrt(max(1e-12, 1 + R[i, i] - R[j, j] - R[k, k])) * 2
        q = [0, 0, 0, (R[k, j] - R[j, k]) / s]; q[i] = s / 4; q[j] = (R[j, i] + R[i, j]) / s; q[k] = (R[k, i] + R[i, k]) / s
    q = np.array(q); return q / np.linalg.norm(q)


C = np.array([[1, 0, 0, 0], [0, 0, 1, 0], [0, -1, 0, 0], [0, 0, 0, 1]], dtype=np.float64)


def scheletro(ossa):
    """ossa: [(nome, padre, matrice mondo Blender)] -> locali nel mondo del gioco. Gli assi di ogni osso restano i suoi (Y lungo l'osso)."""
    W = [C @ np.asarray(m, dtype=np.float64) for _, _, m in ossa]; r = []
    for (n, p, _), w in zip(ossa, W):
        l = w if p < 0 else np.linalg.inv(W[p]) @ w
        r.append(dict(n=n, p=int(p), t=[round(float(x), 6) for x in l[:3, 3]], r=[round(float(x), 7) for x in _quat(l[:3, :3])]))
    return r


def modello(uscita, oggetti, armatura=None, ossa=None, materiali=None, punti=None, nome=None, rinomina=None, uv_nomi=None, rigidi=None, extra=None):
    """Esporta una lista di mesh. Con un'armatura (o una lista `ossa`) i vertici tengono i pesi; `rigidi`: {oggetto: osso}."""
    materiali = materiali or {}; ossa = ossa or (ossa_da_armatura(armatura) if armatura else None); nomi = [o[0] for o in ossa] if ossa else []
    ML, MI, PZ = [], {}, []
    for ob in oggetti:
        d = dati_mesh(ob, uv_nomi=uv_nomi); legato = (rigidi or {}).get(ob.name); pesi = _pesi(ob, nomi) if ossa and not legato and ob.vertex_groups else None
        co = d['co'][d['lv']]; pe = (pesi[0][d['lv']], pesi[1][d['lv']]) if pesi else None
        for mi in np.unique(d['tm']):
            m = ob.data.materials[mi].name if len(ob.data.materials) > mi and ob.data.materials[mi] else 'senza'
            if m not in MI: MI[m] = len(ML); ML.append({**MATERIALE, 'nome': m, **materiali.get(m, {})})
            PZ.append(pezzo(ob.get('pezzo') or ob.name, MI[m], co, d['no'], d['uv'], d['tl'][d['tm'] == mi], pe, legato))
    j = dict(formato='tdn1', nome=nome or os.path.splitext(os.path.basename(uscita))[0], materiali=ML, pezzi=PZ)
    if ossa: j['ossa'] = scheletro(ossa)
    if punti: j['punti'] = punti
    if extra: j.update(extra)
    os.makedirs(os.path.dirname(os.path.abspath(uscita)), exist_ok=True)
    with open(uscita, 'w') as f: json.dump(j, f, separators=(',', ':'), ensure_ascii=False)
    print(f"{uscita}: {sum(p['t'] for p in PZ)} triangoli, {sum(p['v'] for p in PZ)} vertici, {os.path.getsize(uscita) / 1e3:.0f} KB")
    return j


def texture(immagine, uscita, lato=None, qualita=88, senza_perdita=False):
    """Salva un'immagine (percorso, PIL o array 0..1) in .webp, ridotta a `lato` se piu' grande."""
    from PIL import Image
    if isinstance(immagine, str): im = Image.open(immagine)
    elif isinstance(immagine, np.ndarray): im = Image.fromarray(np.clip(immagine * 255 + .5, 0, 255).astype(np.uint8) if immagine.dtype != np.uint8 else immagine)
    else: im = immagine
    if im.mode not in ('RGB', 'RGBA'): im = im.convert('RGBA' if 'A' in im.mode else 'RGB')
    if lato and max(im.size) > lato: k = lato / max(im.size); im = im.resize((max(1, round(im.width * k)), max(1, round(im.height * k))), Image.LANCZOS)
    os.makedirs(os.path.dirname(os.path.abspath(uscita)), exist_ok=True); im.save(uscita, 'WEBP', quality=qualita, method=6, lossless=senza_perdita, exact=True)
    return im.size


def orm(ao, ruvido, metallo, uscita, lato=1024, qualita=86):
    """Mette insieme ombra di contatto (R), ruvidita' (G) e metallo (B). Ogni voce: percorso, array in scala di grigi 0..1 o numero."""
    from PIL import Image
    A = []
    for x in (ao, ruvido, metallo):
        if isinstance(x, str): x = np.asarray(Image.open(x).convert('L'), dtype=np.float32) / 255
        A.append(x)
    mis = next((a.shape for a in A if isinstance(a, np.ndarray)), (4, 4))
    R = [np.full(mis, a, np.float32) if not isinstance(a, np.ndarray) else (a if a.shape == mis else np.asarray(Image.fromarray((a * 255).astype(np.uint8)).resize(mis[::-1], Image.LANCZOS), dtype=np.float32) / 255) for a in A]
    return texture(np.stack(R, -1), uscita, lato, qualita)
