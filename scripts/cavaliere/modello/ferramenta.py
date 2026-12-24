# ferramenta.py: minuteria uguale per tutta l'armatura. Coordinate Blender (z su, guarda -y, sinistra +x), metri.
import numpy as np, math, lamiera as L, tela
from lamiera import nz, liscio, campana, spigolo, rad
def _terna(N, T): N = nz(N); T = nz(np.asarray(T, float) - N * (np.asarray(T, float) @ N)); return np.cross(T, N), T, N          # largo, lungo la cinghia, fuori
def fibbia(C, N, T, larg=.022, mat='ottone', nome='fibbia', r=.0017, forma='D'):
    """telaio della fibbia + ardiglione, appoggiata in C con normale N; T = verso in cui corre la cinghia; larg = larghezza della cinghia"""
    B, T, N = _terna(N, T); w, h = larg / 2 + .0042, larg * .42; a = np.linspace(0, 2 * np.pi, 18, endpoint=False); e = 3.2 if forma == 'D' else 5
    x = np.sign(np.cos(a)) * np.abs(np.cos(a)) ** (2 / e) * w; y = np.sign(np.sin(a)) * np.abs(np.sin(a)) ** (2 / e) * h; y = np.where(y < 0, y * .82, y * 1.05); C = np.asarray(C, float); tel = L.tubo(C + B * x[:, None] + T * y[:, None] + N * (r + .0016 * (1 - (x / w) ** 2))[:, None], r, 6, chiuso=True, mat=mat, su=N)
    u = np.linspace(0, 1, 6); ard = L.tubo(C + T * (-h * .80 + u * (h * 1.90))[:, None] + N * (r * 1.7 + .0018 * np.sin(u * np.pi) + .0006 * u)[:, None], np.interp(u, [0, .8, 1], [r * .78, r * .70, r * .45]), 5, mat=mat, su=N); return L.unisci([tel, ard], nome)
def cinghia(C, N, larg=.022, sp=.0030, chiusa=False, fibbia_a=None, avanzo=.07, mat='cuoio', nome='cinghia', punti=True, fori=3, metallo='ottone'):
    """cinghia lungo la curva C (n,3) con normali N (in fuori). fibbia_a: frazione 0..1 della lunghezza in cui sta la fibbia: sopra passa la coda (`avanzo` m) con la punta. Ritorna un Pezzo solo"""
    C, N = np.asarray(C, float), nz(N); P = np.concatenate([C, C[:1]]) if chiusa else C; Q = np.concatenate([N, N[:1]]) if chiusa else N; l = np.r_[0, np.cumsum(np.linalg.norm(np.diff(P, axis=0), axis=1))]; at = lambda s_: (np.stack([np.interp(s_, l, P[:, k]) for k in range(3)], -1), nz(np.stack([np.interp(s_, l, Q[:, k]) for k in range(3)], -1)))
    n = max(6, int(l[-1] / .018)); s_ = np.linspace(0, l[-1], n + 1); s_ = s_[:-1] if chiusa else s_; c, m = at(s_); st = L.nastro(c, m, larg, sp, mat, nome, chiuso=chiusa); out = [st]
    if punti: t = tela.Tela(st, passo=.0005); y1 = st.UV[:, 1].max(); [t.cucitura([(x, .004), (x, y1 - .004)], .0055, .0036, .00055, mat='corda', solco=True) for x in (-larg / 2 + .0032, larg / 2 - .0032)]; st.tele = t and st.tele
    if fibbia_a is not None:
        f = fibbia_a * l[-1]; p0, n0 = at(np.array([f])); p1, _ = at(np.array([f + .004])); T = nz(p1[0] - p0[0]); b = fibbia(p0[0] + n0[0] * sp * .9, n0[0], T, larg, metallo); u = np.linspace(0, 1, max(5, int(avanzo / .012))); c2, m2 = at(np.clip(f - .004 + u * avanzo, 0, l[-1])); w = larg * .97 * np.clip((1.02 - u) / .16, .10, 1) ** .55; cd = L.nastro(c2 + m2 * (sp * 1.12 + .0008 + .0012 * np.sin(u * 5))[:, None], m2, w, sp * .85, mat, nome + '_coda'); t2 = tela.Tela(cd, passo=.0004)
        for i in range(fori): t2.ribattino(0, .024 + i * .014, .0021, -.0016, mat='nero', sede=False)
        i = int(np.argmin(np.abs(u * avanzo - .020))); pa = L.nastro(*[np.asarray(z) for z in _passante(c2[i], m2[i], T, larg, sp)], .0075, sp * .7, mat, nome + '_passante', chiuso=True); out += [cd, pa, b]
    return out if len(out) == 1 else out
def _passante(c, n, T, larg, sp):
    B, T, N = _terna(n, T); w, h = larg / 2 + .0016, sp * 1.35; a = np.linspace(0, 2 * np.pi, 12, endpoint=False); x, y = np.sign(np.cos(a)) * np.abs(np.cos(a)) ** .45, np.sign(np.sin(a)) * np.abs(np.sin(a)) ** .45; return c + B * (x * w)[:, None] + N * (sp * .4 + y * h)[:, None], nz(B * x[:, None] / w * h + N * y[:, None])
def cerniera(C, N, T, larg=.026, alta=.015, mat='ottone', nome='cerniera'):
    """perno di cerniera lungo T (con nocche) tra due piastre; le bandelle e i ribattini si disegnano con la Tela sulle piastre"""
    B, T, N = _terna(N, T); u = np.linspace(-.5, .5, 13); r = .0021 + .0004 * (np.floor((u + .5) * 5) % 2); return L.tubo(np.asarray(C, float) + T * (u * larg)[:, None] + N * .0012, r, 6, mat=mat, nome=nome, su=N)
def borchia(C, N, r=.0045, h=.0022, mat='ottone', nome='borchia', lati=10):
    """testa di perno vera (per snodi di gomito, ginocchio, visiera e fibule); i ribattini piccoli si fanno con Tela.ribattino"""
    a = np.linspace(0, np.pi / 2, 4); return L.tornio([(r * 1.28, 0), (r * 1.28, h * .22), (r, h * .30)] + [(r * math.cos(x), h * (.30 + .70 * math.sin(x))) for x in a[1:]], lati, (np.asarray(C, float), nz(N)), mat, nome)
def giro(c, t, th0, th1, gioco, n=28, raggio=None):
    """punti e normali per una cinghia attorno a un Arto/Condotto alla quota t, dall'angolo th0 a th1 (gradi; giro intero se differiscono di 360). gioco: metri oltre la pelle, numero o funzione(th in radianti)"""
    chiusa = abs(th1 - th0) >= 359.9; h = rad(np.linspace(th0, th1, n, endpoint=not chiusa)); tt = t(h) if callable(t) else np.full(n, float(t)); r = (raggio(h, tt) if raggio else c.raggio(h, tt)) + (gioco(h) if callable(gioco) else gioco); P = c.punto(h, tt, r); A = c.asse(P) if hasattr(c, 'asse') else c.A + c.a * tt[:, None]; return P, nz(P - A)
def lama(c, t0, t1, th0, th1, r0, r1, punta=.012, larga=22, verso=1, nu=17, nv=5, bombo=.0, sp=.0018, orlo=0, mat='acciaio', nome='lama', **k):
    """una lama di spallaccio, falda o ginocchiello attorno a un Arto/Condotto: da t0 a t1 (metri lungo l'asse), angoli in gradi, r0/r1 = distanza dalla pelle ai due bordi (numero o funzione(th)).
    punta: fiamma al centro del bordo esposto (verso=1: bordo t1, -1: bordo t0), alta `punta` m e larga ±`larga` gradi"""
    u = np.linspace(0, 1, nu); v = np.linspace(0, 1, nv); U, V = np.meshgrid(u, v); th = rad(th0 + (th1 - th0) * U); q = punta * np.exp(-np.abs((th - rad((th0 + th1) / 2)) / rad(larga)) ** 1.5) * verso; t = t0 + (t1 - t0) * V + q * (V if verso > 0 else 1 - V); g = lambda x: x(th) if callable(x) else x; r = c.raggio(th, t0 + (t1 - t0) * V) + g(r0) * (1 - V) + g(r1) * V + bombo * np.sin(np.pi * V); P = c.punto(th, t, r); o = orlo if isinstance(orlo, dict) else dict(su=orlo, giu=0, sx=0, dx=0) if verso > 0 else dict(su=0, giu=orlo, sx=0, dx=0)
    return L.piastra(P, sp=sp, orlo=o, fuori=(c.asse if hasattr(c, 'asse') else (lambda P: c.A + c.a * ((P - c.A) @ c.a)[..., None])), mat=mat, nome=nome, **k)
