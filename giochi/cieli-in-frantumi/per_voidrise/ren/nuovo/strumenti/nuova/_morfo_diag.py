# diagnostics of the morph fields: for each texel, the 3D distance between its skin point and the point it fetches
# from, against the screen shift that asked for it (m). Big ratios = jumps across a silhouette or onto another sheet
import sys, json, numpy as np
import morfo as M
fm, f17, f60 = sys.argv[1:4]
P, I, P0 = M.carica(fm)
back17, fwd17 = M.campi(f17); back60, fwd60 = M.campi(f60)
c17 = json.load(open(f17)); c60 = json.load(open(f60))
pts17 = np.array([p[k] for p in c17['coppie'] for k in (0, 1)], float); pts60 = np.array([p[k] for p in c60['coppie'] for k in (0, 1)], float)
q17, q60 = M.QUADRI[17], M.QUADRI[60]
att = np.hstack([P, P0])
gF = M.GBuffer(P0[:, 0], P0[:, 1], P0[:, 2], I, att)
vista = {th: M.GBuffer(*M.proietta(P, th), I, att) for th in (17, 35, 60, 90)}
uv = M.griglia()
PF = gF(uv[:, 0] * 0.132 - 0.066, uv[:, 1] * 0.12 + 1.535)[:, :3]
P34 = vista[35](uv[:, 0] * 0.14 - 0.135, uv[:, 1] * 0.14 + 1.535)[:, :3]
PP = vista[90](-(0.165 - uv[:, 0] * 0.14), uv[:, 1] * 0.14 + 1.535)[:, :3]
def diag(nome, P_tex, q, campo, gb, punti):
    ok = np.isfinite(P_tex).all(1)
    X, Y, _ = M.proietta(P_tex[ok], q['th']); s = M.a_schermo(X, Y, q)
    d = campo(s) * M.finestra(s, punti)[:, None]
    Xs, Ys = M.da_schermo(s + d, q); at = gb(Xs, Ys)
    dm = np.hypot(*d.T) * q['px']; d3 = np.linalg.norm(at[:, :3] - P_tex[ok], axis=1)
    fin = np.isfinite(d3)
    r = d3[fin] / (dm[fin] + 1e-4)
    print('%-6s texels %d, moved>1mm %d, NaN target %d, d3>2.5dm+1.5mm %d, d3>4dm+3mm %d, max d3 %.1f mm' % (
        nome, ok.sum(), (dm > 0.001).sum(), (~fin).sum(), (d3[fin] > 2.5 * dm[fin] + 0.0015).sum(),
        (d3[fin] > 4 * dm[fin] + 0.003).sum(), d3[fin].max() * 1000))
    out = np.full(len(P_tex), np.nan); tmp = np.full(ok.sum(), np.nan); tmp[fin] = d3[fin] - 2.5 * dm[fin] - 0.0015; out[ok] = tmp
    return out
D = {}
D['G_F'] = diag('G_F', PF, q17, back17, vista[17], pts17)
D['G_34'] = diag('G_34', P34, q17, fwd17, vista[17], pts17)
D['G_34P'] = diag('G_34P', P34, q60, back60, vista[60], pts60)
D['G_P'] = diag('G_P', PP, q60, fwd60, vista[60], pts60)
np.savez('_morfo_diag.npz', **D)
