from comune import *

def rumore_periodico(N, celle, rng):
    g = rng.random((celle, celle)).astype(np.float32)
    big = np.tile(g, (3, 3))
    up = cv2.resize(big, (N * 3, N * 3), interpolation=cv2.INTER_CUBIC)
    return up[N:2 * N, N:2 * N]

def tessera_dettaglio(nome, N=512, seme=3, crepe=7, chiazze=2600):
    """Grana dipinta ripetibile (N x N, grigio, 0,5 = nessun cambio): tocchi di pennello, puntini, crepe sottili."""
    rng = np.random.default_rng(seme)
    t = np.zeros((N, N), np.float32)
    for celle, peso in [(16, 0.12), (40, 0.22), (100, 0.2), (200, 0.1)]:
        t += (rumore_periodico(N, celle, rng) - 0.5) * peso
    # tocchi di pennello: ellissi chiare e scure, disegnate su 3x3 per farle ripetere senza cuciture
    tela = np.zeros((N * 3, N * 3), np.float32)
    for _ in range(chiazze):
        x, y = rng.random(2) * N + N
        a = int(rng.integers(2, 9)); b = int(max(1, a * rng.uniform(0.35, 0.8)))
        ang = float(rng.uniform(0, 180))
        v = float(rng.normal(0, 0.11))
        for dx in (-N, 0, N):
            for dy in (-N, 0, N):
                cv2.ellipse(tela, (int(x + dx), int(y + dy)), (a, b), ang, 0, 360, v, -1, cv2.LINE_AA)
    t += cv2.GaussianBlur(tela[N:2 * N, N:2 * N], (0, 0), 0.8)
    # puntini e scaglie
    pun = np.zeros((N, N), np.float32)
    for _ in range(260):
        x, y = rng.random(2) * N
        v = -0.16 if rng.random() < 0.6 else 0.1
        pun[int(y) % N, int(x) % N] += v
    t += cv2.GaussianBlur(np.tile(pun, (3, 3)), (0, 0), 0.9)[N:2 * N, N:2 * N] * 6
    # crepe sottili (passeggiate a caso)
    cr = np.zeros((N * 3, N * 3), np.float32)
    for _ in range(crepe):
        x, y = rng.random(2) * N + N
        a = rng.uniform(0, 2 * np.pi)
        pts = []
        for k in range(int(rng.integers(12, 30))):
            pts.append((x, y))
            a += rng.normal(0, 0.45)
            passo = rng.uniform(4, 9)
            x += np.cos(a) * passo; y += np.sin(a) * passo
        pts = np.array(pts)
        for dx in (-N, 0, N):
            for dy in (-N, 0, N):
                q = (pts + [dx, dy]) * 8
                cv2.polylines(cr, [q.astype(np.int32)], False, 1.0, 1, cv2.LINE_AA, shift=3)
    cr = cr[N:2 * N, N:2 * N]
    t -= cv2.GaussianBlur(cr, (0, 0), 0.5) * 0.35
    t = t - t.mean()
    t = t / max(np.percentile(np.abs(t), 99.5), 1e-4) * 0.42
    g = np.clip(0.5 + t, 0, 1)
    sz = salva_webp(np.repeat(g[..., None], 3, -1), nome, q=90)
    salva_png(g, 'vis_' + nome.replace('.webp', '.png'))
    return sz

if __name__ == '__main__':
    import sys
    print(tessera_dettaglio(sys.argv[1] if len(sys.argv) > 1 else 'cascata_pav_dettaglio.webp'))
