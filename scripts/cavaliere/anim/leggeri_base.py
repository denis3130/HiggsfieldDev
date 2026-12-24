# leggeri_base.py: attrezzi del gruppo «leggeri» sopra chiavi.py (peso del bacino nel mondo, piede che striscia, ritmo del colpo con un solo picco, misure)
from chiavi import *
import chiavi as _CH, inspect as _IN
_VIN = []                                                                    # vincoli attivi: (fotogramma, gomito nel petto, filo nel petto)
def _extra(co, i, El, Z, RP, O):
    for t, e, z in _VIN: q = np.linalg.norm(ap(RP[t].T[None], El[t] - O[t]) - e, axis=-1); co[t, i] += (q / .008) ** 2 + ((1 - Z[t] @ (RP[t] @ z)) / .02) ** 2 if z is not None else (q / .005) ** 2
_s = _IN.getsource(_CH._risolvi); _a = '+ (np.maximum(0, fx - 55) / 6) ** 2\n'; assert _a in _s; exec(compile(_s.replace(_a, _a[:-1] + "; _extra(co, i, El, Z, RP, P['Spine']) if l == 'D' else None\n"), '_risolvi+vincoli', 'exec'), {**_CH.__dict__, '_extra': _extra}, _NS := {}); _CH._risolvi = _NS['_risolvi']
def presa_di(M, t):
    """gomito destro e filo della lama, visti dal petto: da passare in vincoli=[(secondo, presa_di(M, t))]"""
    q = M.istante(t); R, P = q.mondo(); RP = R['Spine'][0] @ RB['Spine'].T; return RP.T @ (P['RightForeArm'][0] - P['Spine'][0]), RP.T @ R['PresaD'][0][:, 2]
def via_gomito(a, b, t0, t1, n=4):
    """gomito che va dalla presa a (al secondo t0) alla presa b (t1) per la strada corta attorno alla spalla destra: vincoli di sola posizione"""
    S = PB['RightArm'] - PB['Spine']; u, v = a[0] - S, b[0] - S; o = []
    for k in range(1, n + 1):
        x = k / (n + 1); w = u * (1 - x) + v * x; w *= (np.linalg.norm(u) * (1 - x) + np.linalg.norm(v) * x) / np.linalg.norm(w); o.append((t0 + (t1 - t0) * x, (S + w, None)))
    return o
POLO = dict(g=(-.60, -.72, -.45), v=(-.30, -.20, -.93))                  # gomito sinistro: g = come in guardia, v = braccio che vola indietro (con g il gomito si ribalterebbe)
def _gw():
    """direzione della lama in guardia NEL MONDO: (azimut verso destra, altezza)"""
    v = (Rang(np.array(G['P'], float)) @ (nz(np.array(G['L'], float)) * FL)) * FL; return round(math.degrees(math.atan2(v[0], v[2])), 1), round(math.degrees(math.asin(v[1])), 1)
GW = _gw()
def azel(a, e): a, e = math.radians(a), math.radians(e); return (math.sin(a) * math.cos(e), math.sin(e), math.cos(a) * math.cos(e))
class K2(Chiavi):
    """come Chiavi, più: bac = strada del bacino NEL MONDO [(t,(x,z))]; W = direzione della lama NEL MONDO [(t,(azimut verso destra, altezza))]; striscia[lato] = (t0,t1,[(t,(x,z,ang)),...]) piede che scivola a terra"""
    def __init__(s, dur, fps=60): super().__init__(dur, fps); s.bac = None; s.striscia = {}; s.W = None; s.gS = None; s.vincoli = []
    def costruisci(s, base=None):
        if s.bac is not None: q = num(s.bac, s.x) - num(s.radice, s.x); s.anca = [(t, tuple(v)) for t, v in zip(s.x, q)]
        if s.gS is not None: s.polo['S'] = sfera([(t, POLO[k]) for t, k in s.gS], s.x)
        if s.W is not None: s.L = nz(ap(np.swapaxes(Rang(num(s.P, s.x)), -1, -2) * FL[:, None] * FL, sfera([(t, azel(*d), *r) for t, d, *r in s.W], s.x)))
        _VIN[:] = [(min(len(s.x) - 1, max(0, int(round(t * s.fps)))), *v) for t, v in s.vincoli]
        try: return super().costruisci(base)
        finally: _VIN.clear()
    def _piede(s, l, x):
        q, an, on, ta = super()._piede(l, x)
        for t0, t1, ch in s.striscia.get(l, []):
            m = (x >= t0 - 1e-6) & (x <= t1 + 1e-6); v = num(ch, x)[m]; q[m] = np.stack([-v[:, 0], 0 * v[:, 0], v[:, 1]], 1); an[m] = v[:, 2]; on[m] = 1; ta[m] = v[:, 3] if v.shape[1] > 3 else 0
        return q, an, on, ta
def punta(M):
    st = getattr(M, 'strada', None); b, a, _ = M.lama(); return a + (st if st is not None and len(st) == M.T else 0)
def ritma(M, t0, tc, t1, p=1.05):
    """ridistribuisce il tempo tra t0 e t1 (tutto il corpo insieme, piedi compresi) perché la punta acceleri una volta sola fino a tc e poi freni. p = quanto è ripida la salita"""
    f = 240.; n = int(round(M.dur * f)) + 1; tt = np.arange(n) / f; P = punta(M); P = np.stack([np.interp(tt, M.t, P[:, k]) for k in range(3)], 1); P = gaussian_filter1d(P, f * .012, axis=0, mode='nearest'); v = np.linalg.norm(np.gradient(P, 1 / f, axis=0), axis=1); s = np.r_[0, np.cumsum((v[1:] + v[:-1]) / 2) / f]; S = lambda t: np.interp(t, tt, s); V = lambda t: np.interp(t, tt, v)
    v0, v1 = V(t0), V(t1); A1, A2 = S(tc) - S(t0), S(t1) - S(tc); d1, d2 = tc - t0, t1 - tc; vm = max(v0 + (A1 - v0 * d1) / d1 * (1 + p), 1.15 * A2 / d2); u = np.linspace(0, 1, 400); e1 = v0 + (vm - v0) * u ** p; e1 *= A1 / (np.trapezoid(e1, u) * d1); lo, hi = .2, 20.
    for _ in range(50): k = (lo + hi) / 2; g = v1 + (vm - v1) * (1 - u) ** k * (1 + 0 * u); lo, hi = (k, hi) if np.trapezoid(g, u) * d2 > A2 else (lo, k)
    e2 = v1 + (vm - v1) * (1 - u) ** k; e2 *= A2 / (np.trapezoid(e2, u) * d2); c = lambda e, d: np.r_[0, np.cumsum((e[1:] + e[:-1]) / 2) * (u[1] - u[0]) * d]; T1, S1 = np.r_[t0 + u * d1, tc + u[1:] * d2], np.r_[S(t0) + c(e1, d1), S(tc) + c(e2, d2)[1:]]; T0 = np.interp(S1, s + np.arange(n) * 1e-9, tt); t = M.t; o = t.copy(); m = (t > t0) & (t < t1); o[m] = np.interp(t[m], T1, T0); print(f'   ritmo: archi {A1:.1f}+{A2:.1f} m, vm {vm:.1f} m/s, salita ^{p:.1f}, discesa ^{k:.1f}, spostamento max {np.abs(o - t).max():.3f} s')
    M = M.copia(); st = getattr(M, 'strada', None); T = M.T; M.L, M.p = M._campiona(o)
    if st is not None: M.strada = np.stack([np.interp(o, t, st[:, k]) for k in range(3)], 1); k = np.arange(0, T, 2); M.ev['avanza'] = [round(float(x), 3) for x in M.strada[k, 2]]
    return M
def misure(M, nome=''):
    """i numeri che contano: contatto vero (lama in avanti), picchi, lama contro ceri, elmo e corpo, piedi"""
    b, a, _ = M.lama(); y = nz(a - b); az = np.degrees(np.arctan2(-y[:, 0], y[:, 2])); R, P = M.mondo(); st = M.strada; pr = profilo(M); D = difetti(M); pt = b[:, None] + (a - b)[:, None] * np.linspace(-.1, 1, 40)[None, :, None]; ce = [min((np.linalg.norm(pt - (stoppino(M, n)[:, None] + np.array([0, h, 0])), axis=-1).min(1)).min() for h in (0, .035)) for n in (1, 2, 3)]; te = P['Head'] + ap(R['Head'], [0, .10, .02]); dh = np.linalg.norm(pt - te[:, None], axis=-1).min(1) - .155
    A, B = P['LeftForeArm'], P['LeftHand']; d = B - A; h = np.clip(((pt - A[:, None]) * d[:, None]).sum(-1) / (d * d).sum(-1)[:, None], 0, 1); av = np.linalg.norm(pt - A[:, None] - d[:, None] * h[..., None], axis=-1).min(1) - .055
    s = M.ev.get('strike', [0, M.dur]); i = [k for k in range(1, M.T) if s[0] - .08 <= k / 60 <= s[1] + .08 and az[k - 1] * az[k] <= 0 and abs(az[k]) < 60]; print(f'{nome:8s} picchi {pr["picchi"]} | lama avanti a {[round(k / 60, 3) for k in i]} | cm: ceri {[round(float(100 * c), 1) for c in ce]} elmo {100 * dh.min():.1f} @{dh.argmin() / 60:.2f}, avambraccio S {100 * av.min():.1f} @{av.argmin() / 60:.2f}, corpo {D["lama_corpo_cm"]}, suolo {D["lama_suolo_cm"]} | polso {D["polso_D_max"]}/{D["polso_S_max"]} gomito {D["gomito_D"]} | pattina {D["pattina_S_cm"]}/{D["pattina_D_cm"]} sotto {D["sottoterra_S_cm"]}/{D["sottoterra_D_cm"]} | giro {D["giro_max_per_fotogramma"]} | passi {passi(M)} | punta a terra {round(float(punta(M)[:, 1].min()), 2)}'); return D
def salto(A, ta, B, tb=0.):
    """quanto è diversa la posa di A(ta) da B(tb): gradi per osso (i 4 peggiori) e cm del bacino"""
    a, b = A.istante(ta), B.istante(tb); d = {n: float(np.degrees(np.arccos(np.clip((np.trace(a.L[n][0].T @ b.L[n][0]) - 1) / 2, -1, 1)))) for n in NOMI if n not in DV_NOMI and not any(x in n for x in ('Hand', 'Presa', 'Spada')) or n in ('LeftHand', 'RightHand')}; q = sorted(d.items(), key=lambda x: -x[1])[:4]; return [(n, round(v, 1)) for n, v in q], np.round(100 * (b.p[0] - a.p[0]), 1).tolist()
def chiavi_di(M, t):
    """una posa qualunque scritta nelle nostre chiavi (B P M W S), per partire da lì"""
    from mosse import DV; q = M.istante(t); R, P = q.mondo(); a = lambda n: _CH._yxz(R[n][0] @ RB[n].T); RP = R['Spine'][0] @ RB['Spine'].T; O = P['Spine'][0] + RP @ (OP - PB['Spine']); y = R['PresaD'][0][:, 1]; k = lambda v: np.round((RP.T @ (v - O)) * FL, 3).tolist()
    ma = P['LeftHand'][0] + R['LeftHand'][0][:, 1] * .075; r = lambda n: np.round(a(n), 1).tolist(); return dict(B=r('Hips'), giu=round(100 * (q.p[0, 1] - PB['Hips'][1]), 1), P=r('Spine'), M=k(P['PresaD'][0]), S=k(ma), W=(round(math.degrees(math.atan2(-y[0], y[2]))), round(math.degrees(math.asin(y[1])))), piedi={x: np.round((P[x + 'ToeBase'][0] - q.p[0]) * FL, 2).tolist() for x in ('Left', 'Right')})
