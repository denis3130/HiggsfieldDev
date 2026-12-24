# colori.py: i materiali del cavaliere spenti (ferro morto, polvere, ruggine bruna) e quelli nuovi: cera_morta, sudario, benda. spegni() li mette in dipingi.MATERIALI solo in questo processo.
from base import *
from dipingi import rumore, celle, mix, esa, liscio as sm
_b = lambda h, n: np.broadcast_to(esa(h), (n, 3))
def _polvere(p, c, r, m, forza=1., tinta='#67645D'):
    """polvere sulle facce che guardano in su, a chiazze, più negli angoli"""
    n = len(c); g = rumore(p.P, 26, 3, 201); f = rumore(p.P, 210, 2, 202); k = sm(p.N[:, 2] + .55 * (g - .5) + .25 * (1 - p.AO), .25, .95) * forza * (.55 + .5 * f); k = np.clip(k, 0, .8); return mix(c, _b(tinta, n) * (.80 + .4 * f)[:, None], k), r * (1 - k) + .95 * k, m * (1 - k)
def _fango(p, c, r, m):
    """terra scura seccata su scarpe e stinchi"""
    n = len(c); g = rumore(p.P, 30, 4, 204); k = sm(.17 - p.P[:, 2] + .22 * (g - .5), -.03, .12) * (.55 + .45 * rumore(p.P, 140, 2, 205)); return mix(c, mix(_b('#221E1A', n), _b('#3A352E', n), g), k * .92), r * (1 - k) + .97 * k, m * (1 - k)
def morto(base, scuro=.50, sat=.30, rug=.55, freddo=(.93, .98, 1.05), ruv=(.56, .90)):
    def f(p):
        c, r, m, h = base(p); n = len(c); l = (c * [.3, .59, .11]).sum(1, keepdims=True); c = (l + (c - l) * sat) * scuro * np.array(freddo); g = rumore(p.P, 15, 4, 210); q = rumore(p.P, 75, 4, 211); fi = rumore(p.P, 420, 2, 212); col = rumore(p.P * [1, 1, .16], 60, 3, 213); cav = np.clip(1 - p.AO, 0, 1)
        # ossido scuro a macchie, poi ruggine bruna che nasce negli incavi e cola in basso
        k = sm(g + .5 * (q - .5), .44, .66); c = c * (1 - .45 * k)[:, None]; r = ruv[0] + (ruv[1] - ruv[0]) * np.clip(.25 + .6 * k + .5 * (q - .5) + .6 * (r - .4), 0, 1); m = m * (1 - .30 * k)
        a = sm(.55 * q + .45 * g + .30 * (col - .5) + .42 * cav + .18 * p.BO + .30 * np.clip(-p.H / .0008, 0, 1), 1.02 - rug, 1.24 - rug); rc = mix(mix(_b('#1E130D', n), _b('#3D2B20', n), fi), _b('#43352B', n), sm(q, .55, .8)); c = mix(c, rc, a * .90); r = r * (1 - a) + .93 * a; m = m * (1 - .92 * a); h = h + a * .00022 * (fi - .35) - .00030 * a * sm(celle(p.P, 330, 5)[:, 0], .35, .05)
        # filo consumato: poco, solo dove il metallo sporge
        o = sm(p.CU + .5 * p.BO + .5 * (q - .5), .75, 1.15) * (1 - a); c = mix(c, _b('#7C7B78', n) * .85, o * .45); c, r, m = _polvere(p, c, r, m, .75); c, r, m = _fango(p, c, r, m); return c, np.clip(r, .5, 1), np.clip(m, 0, 1), h
    return f
def spento(base, scuro=.6, sat=.5, tinta=(1, 1, 1)):
    def f(p): c, r, m, h = base(p); l = (c * [.3, .59, .11]).sum(1, keepdims=True); c = (l + (c - l) * sat) * scuro * np.array(tinta); c, r, m = _polvere(p, c, r, m, .5); c, r, m = _fango(p, c, r, m); return c, np.clip(r + .12, 0, 1), m, h
    return f
def cera_morta(p):
    """cera fredda da anni: grigio-gialla, opaca, sporca nelle gole, crepata, impolverata sopra, con fuliggine attorno alla spaccatura"""
    import testa as T
    P = p.P; n = len(P); ve = P * [1, 1, .14]; g = rumore(P, 22, 4, 221); riv = rumore(ve, 130, 3, 222); f = rumore(P, 170, 3, 223); fi = rumore(P, 700, 2, 224); cav = np.clip(1 - p.AO, 0, 1); gola = np.clip(1.25 * cav + .5 * (riv - .5), 0, 1)
    c = mix(_b('#7D7460', n), _b('#A89D82', n), sm(g + .35 * (riv - .5), .32, .68)); c = mix(c, _b('#C6BCA2', n), sm(p.CU + .35 * (f - .5) + .2 * p.AO, .45, 1.0) * .45); c = mix(c, _b('#8A7747', n), sm(rumore(P, 38, 3, 225), .58, .78) * .35)      # giallo vecchio a chiazze
    c = mix(c, _b('#241E17', n), sm(gola, .30, .95) * .88); s = sm(rumore(ve, 60, 4, 226) + .35 * cav, .58, .82); c = mix(c, _b('#3B3226', n), s * .72)                                     # sporco colato con l'acqua
    ce = celle(P * [1, 1, .72] + .006 * (rumore(P, 90, 2, 232) - .5)[:, None], 40, 227); cr = sm(ce[:, 1] - ce[:, 0], .040, .006) * sm(rumore(P, 24, 2, 228), .60, .70); c = c * (1 - .50 * cr)[:, None]; h = .00050 * (riv - .5) * 1.6 + .00025 * (f - .5) - .0007 * cr + .00008 * (fi - .5); por = celle(P, 260, 229); po = sm(por[:, 0], .28, .10) * (por[:, 2] > .90); h = h - .00035 * po; c = c * (1 - .4 * po)[:, None]
    r = np.clip(.58 + .22 * (f - .5) + .22 * s + .15 * cav - .10 * p.CU, .45, .95)
    # velo di polvere scura che resta nelle colate, più giù; orbite, narici e bocca affumicate: la faccia si legge da lontano
    c = c * (1 - .30 * sm(rumore(ve, 34, 3, 233), .42, .72))[:, None]
    x, y, z = P.T; av = sm(y, -.105, -.125) * sm(z, 1.60, 1.61); g2 = lambda x0, z0, a, b: np.exp(-(((np.abs(x) - x0) / a) ** 2 + ((z - z0) / b) ** 2)); so = av * np.clip(.35 + 1.1 * cav, 0, 1) * np.clip(1.05 * g2(.034, 1.728, .019, .012) + .55 * g2(.047, 1.672, .015, .020) + 1.0 * g2(0, 1.644, .021, .009) + .7 * g2(.009, 1.683, .007, .005) + .5 * g2(.018, 1.690, .006, .018), 0, 1); c = mix(c, _b('#1A150F', n), so * .88)
    testa = (P[:, 2] > 1.60) & (P[:, 1] < -.07)
    if testa.any():
        q = P[testa]; d, _ = T.dist_fessura(q[:, 0], q[:, 2]); k = np.exp(-(np.maximum(d, 0) / .011) ** 1.2) * (.45 + .9 * rumore(q, 90, 3, 230)); c[testa] = mix(c[testa], _b('#17120E', len(q)), np.clip(k, 0, .85)); z_ = sm(d, .0006, -.0006); c[testa] = mix(c[testa], _b('#050403', len(q)), z_ * .97)
        # crepe sottili che partono dal taglio
        for A in ([(-.050, 1.741), (-.061, 1.752), (-.069, 1.749), (-.078, 1.761)], [(-.019, 1.737), (-.008, 1.744), (.004, 1.741), (.013, 1.749), (.024, 1.747)], [(-.047, 1.668), (-.056, 1.659), (-.054, 1.648)], [(-.020, 1.771), (-.034, 1.780), (-.040, 1.793)], [(-.038, 1.690), (-.052, 1.692), (-.060, 1.684)]):
            A = np.array(A); e = np.full(len(q), 9.)
            for a, b in zip(A[:-1], A[1:]): u = b - a; t = np.clip(((q[:, 0] - a[0]) * u[0] + (q[:, 2] - a[1]) * u[1]) / (u @ u), 0, 1); e = np.minimum(e, np.hypot(q[:, 0] - a[0] - t * u[0], q[:, 2] - a[1] - t * u[1]))
            e = e + .0016 * (rumore(q, 260, 2, 231) - .5); w = sm(e, .0011, .0003); c[testa] = mix(c[testa], _b('#1B1510', len(q)), w * .85); h[testa] -= .0010 * w
    c, r, m = _polvere(p, c, r, np.zeros(n), .55, '#7B7466'); return c, r, m, h
def sudario(p):
    p.CU = np.clip(p.CU, -1, 1) * .25; P = p.P; n = len(P); c, r, m, h = D._tessuto(p, 'sudario', 241, .0034, .55, .95); g = rumore(P, 5.5, 4, 242); a = rumore(P * [1, 1, .30], 14, 4, 243); f = rumore(P, 120, 3, 244); c = np.clip(c * 1.28, 0, 1) * (.78 + .5 * g)[:, None]
    c = mix(c, _b('#3A3022', n), sm(a, .46, .80) * .42); bo = sm(a, .535, .555) * sm(a, .60, .565); c = mix(c, _b('#2A2118', n), bo * .22)             # aloni d'acqua con l'orlo scuro
    c = mix(c, _b('#171411', n), sm(.62 - P[:, 2] + .35 * (g - .5) + .15 * (f - .5), .02, .40) * .60); c = mix(c, _b('#8A8578', n), sm(p.CU + .4 * (f - .5) + .15 * p.N[:, 2], .45, 1.1) * .10); c = c * (1 - .35 * p.BO)[:, None]
    c, r, m = _polvere(p, c, r, m, .55, '#8C877B'); return c, r, m, h
def benda(p):
    x, y = p.XY.T; g = rumore(p.P, 40, 3, 251); u = (y + .16 * x + .006 * (g - .5)) / .034; k = u - np.floor(u); c, r, m, h = D._tessuto(p, 'benda', 252, .0022, .5, .95); og = sm(k, .10, .0); c = c * (1 - .65 * og)[:, None] * (.85 + .3 * ((np.floor(u) * .37) % 1))[:, None]; c = mix(c, _b('#33271B', len(c)), sm(rumore(p.P, 12, 3, 253), .5, .7) * .5); return c, r, m, h + .0016 * sm(k, 0, .14) * (1 - .3 * k)
def spegni():
    if getattr(D, '_spenti', False): return
    D._spenti = True; B = dict(D.MATERIALI); N = D.MATERIALI
    N['acciaio'] = morto(B['acciaio'], .66, .20, .44); N['acciaio_scuro'] = morto(B['acciaio_scuro'], .80, .22, .50); N['ferro'] = morto(B['ferro'], .85, .25, .55); N['lama'] = morto(B['lama'], .46, .22, .55, ruv=(.50, .88)); N['ottone'] = morto(B['ottone'], .42, .42, .30, (1.0, 1.0, .92)); N['maglia'] = morto(B['maglia'], .75, .25, .47)
    for k, s, t in (('cuoio', .42, .32), ('cuoio_chiaro', .38, .3), ('lana', .45, .15), ('lana_scura', .60, .4), ('lino', .48, .45), ('corda', .5, .4), ('legno', .6, .5)): N[k] = spento(B[k], s, t)
    N['cera'] = N['cera_morta'] = cera_morta; N['sudario'] = sudario; N['benda'] = benda; N['ruggine'] = N['fuliggine'] = spento(B['ruggine'], .42, .45)
    # anteprima di vedi.py: tinte vicine a quelle vere
    D.TINTE.update(acciaio=('#1B1B1B', '#4A4945', '#77746D'), acciaio_scuro=('#151515', '#35342F', '#5E5A52'), ottone=('#1C1810', '#453B28', '#6E6046'), lama=('#2A2826', '#5B5750', '#85807A'), cuoio=('#15100D', '#2E231C', '#4A382B'), lino=('#1D1A16', '#38342D', '#5A5449'), cera=('#3E382C', '#8B8370', '#B5AE9C'), lana_scura=('#0F0E0D', '#24211F', '#3E3A35'))
