"""Lavora un movimento gia' portato sullo scheletro del gioco: raddrizza, chiude il ciclo, pianta i piedi, aggiunge gli strati (posa, dita, mandibola).

Un `Moto` tiene: r (F, 43, 4) rotazioni locali, rad (F, 3) bacino, cav {L, R} caviglie volute, W/P nel mondo quando servono. Si lavora a 60 fotogrammi al secondo,
si scrive a 30. Il personaggio guarda e cammina verso +z; la sua sinistra e' +x.
"""
import json, os
import numpy as np
from base import *
from trasporto import trasporta

FPS = 60.
TESO = .985  # quota della lunghezza dell'arto oltre cui la distensione si ammorbidisce
SPECCHIO = np.array([-1., -1, 1, 1])


class Moto:
    def __init__(s, sk, r, rad, cav=None, nome=''):
        s.sk = sk; s.r = norm(r); s.rad = np.array(rad, float); s.nome = nome; s.vel = 0.; s.ciclo = False; s.eventi = []; s.avanza = None; s.fps = FPS
        W, P = s.mondo(); s.cav = cav if cav is not None else {l: P[:, sk.i[f'{l} Foot']].copy() for l in 'LR'}
    @property
    def F(s): return len(s.r)
    @property
    def dur(s): return (s.F if s.ciclo else s.F - 1) / s.fps
    @property
    def t(s): return np.arange(s.F) / s.fps
    def copia(s): n = Moto.__new__(Moto); n.__dict__.update(s.__dict__); n.r = s.r.copy(); n.rad = s.rad.copy(); n.cav = {k: v.copy() for k, v in s.cav.items()}; n.eventi = list(s.eventi); return n
    def mondo(s): return s.sk.fk(s.r, s.rad)

    # ---- presa e preparazione -----------------------------------------------------------------------------------------------------
    @staticmethod
    def prendi(sk, nome, da=0., a=None, specchio=False, tempo=1., spalla=6.):
        """Pezzo [da, a] secondi di una registrazione. `tempo` > 1 = piu' veloce."""
        reg = Registrazione(nome); f0 = int(round(da * reg.fps)); f1 = reg.F if a is None else min(reg.F, int(round(a * reg.fps)) + 1); W, bac, cav, _ = trasporta(sk, reg, f0, f1, 1, spalla=spalla); r = sk.locali(W)
        for k in range(sk.n): r[:, k] = continuo(r[:, k])
        q = np.arange(0, (len(r) - 1) / reg.fps * FPS / tempo + 1e-6) * reg.fps * tempo / FPS; m = Moto(sk, campiona(r, q, True), campiona(bac, q), {l: campiona(c, q) for l, c in cav.items()}, nome); return m.specchia() if specchio else m
    def specchia(s):
        n = s.copia(); ix = np.arange(s.sk.n)
        for k, nm in enumerate(s.sk.nomi):
            if ' L ' in nm: ix[k] = s.sk.i[nm.replace('Bip01 L ', 'R ')]
            elif ' R ' in nm: ix[k] = s.sk.i[nm.replace('Bip01 R ', 'L ')]
        n.r = s.r[:, ix] * SPECCHIO; n.r[:, 0] = qmul(np.array([0, 1., 0, 0]), n.r[:, 0]); n.rad = s.rad * [-1, 1, 1]; n.cav = {'L': s.cav['R'] * [-1, 1, 1], 'R': s.cav['L'] * [-1, 1, 1]}; return n
    def taglia(s, a, b):
        a, b = int(round(a * s.fps)), int(round(b * s.fps)) + 1; n = s.copia(); n.r, n.rad = s.r[a:b], s.rad[a:b]; n.cav = {l: c[a:b] for l, c in s.cav.items()}; return n
    def gira(s, ang, centro=None):
        """Ruota tutto attorno all'asse verticale."""
        q = qasse([0, 1., 0], ang); c = np.zeros(3) if centro is None else np.array([centro[0], 0, centro[2]]); s.r[:, 0] = qmul(q, s.r[:, 0]); s.rad = qrot(q, s.rad - c); s.cav = {l: qrot(q, v - c) for l, v in s.cav.items()}; return s
    def sguardo(s, a=0, b=None):
        """Direzione media (angolo) verso cui guarda il petto."""
        W, _ = s.mondo(); k = s.sk.i['Spine1']; d = qrot(qmul(W[a:b, k], qinv(s.sk.W0[k])), np.array([0, 0, 1.])).mean(0); return np.arctan2(d[0], d[2])
    def fronte(s, a=0, b=None, extra=0.):
        """Mette il petto rivolto a +z e il bacino iniziale sull'origine (per i movimenti sul posto)."""
        s.gira(-s.sguardo(a, b) + extra, s.rad[0]); return s
    def suolo(s):
        """Porta a terra: il punto piu' basso delle suole nel tempo sta a zero."""
        h = s._suole()[1].min(-1); y = np.percentile(np.concatenate([h[l] for l in range(2)]) if h.ndim > 1 else h, 5); s.rad[:, 1] -= y; s.cav = {l: c - [0, y, 0] for l, c in s.cav.items()}; return s

    def raddrizza(s, sig=.5):
        """Toglie le curve: il percorso diventa una retta verso +z, la posa resta quella."""
        v = np.gradient(liscia(s.rad[:, [0, 2]], sig * .5 * s.fps), axis=0); h = liscia(np.unwrap(np.arctan2(v[:, 0], v[:, 1])), sig * s.fps); q = qasse([0, 1., 0], -h); d = np.diff(s.rad, axis=0, prepend=s.rad[:1]) * [1, 0, 1]; p = np.cumsum(qrot(q, d), 0); p[:, 1] = s.rad[:, 1]
        s.cav = {l: p * [1, 0, 1] + qrot(q, c - s.rad * [1, 0, 1]) for l, c in s.cav.items()}; s.rad = p; s.r[:, 0] = qmul(q, s.r[:, 0]); return s
    def raddrizza_a(s, quando=-1):
        """Gira tutto in modo che, al fotogramma `quando`, la testa stia davanti al bacino lungo +z (per i movimenti a terra)."""
        P = s.mondo()[1][quando]; d = P[s.sk.i['Head']] - P[0]; return s.gira(-np.arctan2(d[0], d[2]), s.rad[quando])
    def in_asse(s, resta=.3):
        """Toglie la pendenza di chi correva in curva: bacino sopra i piedi e busto dritto in media. `resta`: quota di pendenza che si tiene."""
        x = (s.cav['L'][:, 0].mean() + s.cav['R'][:, 0].mean()) / 2 - s.rad[:, 0].mean(); s.cav = {l: c - [x * (1 - resta), 0, 0] for l, c in s.cav.items()}; W, P = s.mondo(); d = P[:, s.sk.i['Neck']] - P[:, 0]; ang = np.arctan2(d[:, 0].mean(), d[:, 1].mean()); s.r[:, 0] = qmul(qasse([0, 0, 1.], ang * (1 - resta)), s.r[:, 0]); return s
    def davanti(s, sig=.12, resta=.3):
        """Per i movimenti sul posto: toglie i giri del corpo, che resta rivolto a +z (`resta`: quota di giro che si tiene)."""
        W, _ = s.mondo(); k, c = s.sk.i['Spine1'], s.sk.i['Pelvis']; g = sum(qrot(qmul(W[:, j], qinv(s.sk.W0[j])), np.array([0, 0, 1.])) for j in (k, c)); h = liscia(np.unwrap(np.arctan2(g[:, 0], g[:, 2])), sig * s.fps) * (1 - resta); q = qasse([0, 1., 0], -h); d = np.diff(s.rad, axis=0, prepend=s.rad[:1]) * [1, 0, 1]; p = np.cumsum(qrot(q, d), 0); p[:, 1] = s.rad[:, 1]
        s.cav = {l: p * [1, 0, 1] + qrot(q, x - s.rad * [1, 0, 1]) for l, x in s.cav.items()}; s.rad = p; s.r[:, 0] = qmul(q, s.r[:, 0]); return s
    def passo(s, k):
        """Allunga (k > 1) o accorcia il passo: la velocita' cambia con lui, il ritmo no."""
        for l in 'LR': s.cav[l] = np.stack([s.cav[l][:, 0], s.cav[l][:, 1], s.rad[:, 2] + (s.cav[l][:, 2] - s.rad[:, 2]) * k], 1)
        s.vel *= k; return s

    # ---- ciclo --------------------------------------------------------------------------------------------------------------------
    def chiudi(s, minimo, massimo, sfuma=.3, da=None, a=None, peso_vel=.12, dritto=True, petto=None, mostra=False):
        """Cerca il pezzo che torna su se stesso (posa e velocita'), lo raddrizza e sfuma la giuntura. `petto`: gradi massimi di cui il petto puo' girarsi dalla marcia."""
        W, P = s.mondo(); X = (P - s.rad[:, None] * [1, 0, 1])[:, [s.sk.i[n] for n in ('Head', 'Spine1', 'L Hand', 'R Hand', 'L Forearm', 'R Forearm', 'L Foot', 'R Foot', 'L Toe0', 'R Toe0', 'L Calf', 'R Calf', 'Pelvis')]]
        w = np.array([1, 1, .7, .7, .6, .6, 1.6, 1.6, 1.6, 1.6, 1.1, 1.1, 1.5]); V = np.gradient(X, axis=0) * s.fps * peso_vel; Z = np.concatenate([(X * w[None, :, None]).reshape(s.F, -1), (V * w[None, :, None]).reshape(s.F, -1)], 1)[::2]
        n = int(sfuma * s.fps); i0 = max(n, int((da or 0) * s.fps)); i1 = min(s.F - 1, int((a if a is not None else 1e9) * s.fps)); m0, m1 = int(minimo * s.fps), int(massimo * s.fps); D = ((Z[:, None] - Z[None]) ** 2).sum(-1) if len(Z) < 2600 else None; mig = (1e9, 0, 0)
        vv = np.diff(liscia(s.rad[:, [0, 2]], 12), axis=0) * s.fps
        if petto: k = s.sk.i['Spine1']; g = qrot(qmul(W[::2, k], qinv(s.sk.W0[k])), np.array([0, 0, 1.])); fuori = np.maximum(np.degrees(np.abs(np.arctan2(g[:, 0], g[:, 2]))) - petto, 0)
        for i in range(i0 // 2, i1 // 2):
            js = np.arange(i + m0 // 2, min(i1 // 2, i + m1 // 2) + 1)
            if not len(js): break
            c = D[i, js] if D is not None else ((Z[js] - Z[i]) ** 2).sum(1); c = c.copy()
            if dritto:
                v0 = np.linalg.norm(vv[min(2 * i, len(vv) - 1)] - vv[np.minimum(2 * js, len(vv) - 1)], axis=1); c += .02 * v0 ** 2
            if petto: c += (np.maximum.accumulate(fuori[i:js[-1] + 1])[js - i] / 25) ** 2
            k = c.argmin()
            if c[k] < mig[0]: mig = (c[k], 2 * i, 2 * js[k])
        c, i, j = mig
        if mostra: print(f'ciclo {i / s.fps:.2f}-{j / s.fps:.2f} s, scarto {c ** .5:.3f}')
        return s.anello(i, j, n)
    def anello(s, i, j, n):
        """Ciclo dai fotogrammi i..j (j escluso), con sfumatura di n fotogrammi prima della giuntura."""
        d = s.rad[j] - s.rad[i]; d[1] = 0; T = (j - i) / s.fps; o = s.copia()
        if np.linalg.norm(d) / T > .15: o.gira(-np.arctan2(d[0], d[2]), s.rad[i]); vel = np.linalg.norm(d) / T
        else: o.gira(0, s.rad[i]); vel = 0.
        tt = (np.arange(s.F) - i)[:, None] / s.fps; dr = (o.rad[j] - o.rad[i]) / T * [1, 0, 1]; av = tt * dr; o.rad = o.rad - av; o.cav = {l: c - av for l, c in o.cav.items()}; n = min(n, i)
        def unisci(x, q=False):
            y = x[i:j].copy(); w = scivolo(np.arange(1, n + 1) / (n + 1.), 0, 1); A, B = y[len(y) - n:], x[i - n:i]
            if q: y[len(y) - n:] = slerp(A, B, w[:, None] * np.ones(x.shape[1]))
            else: y[len(y) - n:] = A + (B - A) * w.reshape((-1,) + (1,) * (x.ndim - 1))
            return y
        o.r = unisci(o.r, True); o.rad = unisci(o.rad); o.cav = {l: unisci(c) for l, c in o.cav.items()}; o.vel = vel; o.ciclo = True
        m = o.rad[:, [0, 2]].mean(0); o.rad -= [m[0], 0, m[1]]; o.cav = {l: c - [m[0], 0, m[1]] for l, c in o.cav.items()}; return o
    def ruota_inizio(s, k):
        """Sposta il punto d'inizio di un ciclo."""
        k = int(k) % s.F; s.r = np.roll(s.r, -k, 0); s.rad = np.roll(s.rad, -k, 0); s.cav = {l: np.roll(c, -k, 0) for l, c in s.cav.items()}; return s

    # ---- strati: rotazioni aggiunte -------------------------------------------------------------------------------------------------
    def _peso(s, w): return np.broadcast_to(np.asarray(1. if w is None else w, float), (s.F,))
    def piega(s, osso, asse, gradi, peso=None, compensa=()):
        """Ruota un osso attorno a un asse del CORPO (x = sinistra, y = alto, z = avanti rispetto al bacino, senza la sua inclinazione).
        `gradi`: numero o andamento nel tempo. Le ossa in `compensa` restano orientate com'erano."""
        W, _ = s.mondo(); k = s.sk.i[osso]; q = s._corpo(W); ang = np.radians(np.broadcast_to(np.asarray(gradi, float), (s.F,))) * s._peso(peso); D = qmul(qmul(q, qasse(np.asarray(asse, float), ang)), qinv(q)); W2 = W.copy(); W2[:, k] = qmul(D, W[:, k]); p = s.sk.p[k]
        s.r[:, k] = norm(qmul(qinv(W[:, p]), W2[:, k]) if p >= 0 else W2[:, k])
        if compensa:
            Wn, _ = s.mondo()
            for c in compensa: h = s.sk.i[c]; s.r[:, h] = norm(qmul(qinv(Wn[:, s.sk.p[h]]), W[:, h]))
        return s
    def _corpo(s, W):
        d = qrot(qmul(W[:, 0], qinv(s.sk.W0[0])), np.array([0, 0, 1.])); a = np.unwrap(np.arctan2(d[:, 0], d[:, 2])); a = liscia(a, 9, s.ciclo) if s.F > 60 else a; return qasse(np.array([0, 1., 0]), a)
    def busto(s, avanti=0., lato=0., torci=0., peso=None, parti=(.3, .35, .35), testa=True, collo=True):
        """Inclina il busto in gradi, diviso sulle tre vertebre; le cosce non si muovono (sono figlie di Spine) e la testa, se `testa`, resta dritta."""
        for o, k in zip(('Spine', 'Spine1', 'Spine2'), parti):
            tieni = ('L Thigh', 'R Thigh') if o == 'Spine' else (); ult = o == 'Spine2' and testa
            for asse, g in (([1, 0, 0], avanti), ([0, 0, 1], lato), ([0, 1, 0], torci)):
                if np.any(np.asarray(g) != 0): s.piega(o, asse, np.asarray(g) * k, peso, tieni)
        if testa:
            for asse, g in (([1, 0, 0], avanti), ([0, 0, 1], lato), ([0, 1, 0], torci)):
                if np.any(np.asarray(g) != 0): s.testa(asse, -np.asarray(g) * (.85 if collo else 1), peso)
        return s
    def testa(s, asse, gradi, peso=None, collo=.4):
        """Gira la testa: una parte sul collo, il resto sulla testa. Le clavicole (figlie del collo) non seguono."""
        s.piega('Neck', asse, np.asarray(gradi) * collo, peso, ('L Clavicle', 'R Clavicle')); return s.piega('Head', asse, np.asarray(gradi) * (1 - collo), peso)
    def verso(s, altro, ossa, peso):
        """Sfuma le rotazioni locali di alcune ossa verso quelle di un altro Moto (stessa durata) o di una posa (43, 4)."""
        w = s._peso(peso); R = altro.r if isinstance(altro, Moto) else np.broadcast_to(altro, s.r.shape)
        for o in ossa: k = s.sk.i[o]; s.r[:, k] = slerp(s.r[:, k], R[:, k], w)
        return s
    def braccia(s, altro, lati='LR', peso=None, dita=False):
        """Prende le braccia di un altro Moto: l'orientamento delle clavicole si conserva rispetto al petto (nello scheletro sono figlie del collo)."""
        w = s._peso(peso); W, _ = s.mondo(); V, _ = altro.mondo(); p = s.sk.i['Spine2']; k = s.sk.i['Neck']
        for l in lati:
            c = s.sk.i[f'{l} Clavicle']; q = qmul(qinv(W[:, k]), qmul(W[:, p], qmul(qinv(V[:, p]), V[:, c]))); s.r[:, c] = slerp(s.r[:, c], q, w)
            s.verso(altro, [f'{l} UpperArm', f'{l} Forearm', f'{l} Hand'] + ([f'{l} Finger{x}' for x in ('0', '01', '1', '11', '2', '21', '3', '31', '4', '41')] if dita else []), w)
        return s
    def ripeti(s, n):
        """Lo stesso ciclo n volte di fila (per vestirlo poi con movimenti piu' lunghi)."""
        s.r = np.tile(s.r, (n, 1, 1)); s.rad = np.tile(s.rad, (n, 1)); s.cav = {l: np.tile(c, (n, 1)) for l, c in s.cav.items()}; return s
    def tempi(s, mappa):
        """Nuovo tempo: `mappa` = [(tempo nuovo, tempo vecchio), …]; tra i punti scorre senza strappi."""
        n = 2 * int(round(mappa[-1][0] * s.fps / 2)); x = np.clip(chiavi(np.arange(n + 1) / s.fps, mappa), 0, s.dur) * s.fps; s.r, s.rad, s.cav = campiona(s.r, x, True), campiona(s.rad, x), {l: campiona(c, x) for l, c in s.cav.items()}; return s
    def campana(s, t, prima, dopo, tieni=0.):
        """Peso che sale prima di t, resta `tieni` secondi e scende dopo."""
        return scivolo(s.t, t - prima, t) * (1 - scivolo(s.t, t + tieni, t + tieni + dopo))
    def arriva(s, l, t, punto, prima=.25, dopo=.3, tieni=0., polo=None):
        """All'istante t il polso `l` sta in `punto` (x, y, z rispetto alla verticale del bacino in quell'istante); prima e dopo segue la registrazione spostata sempre meno."""
        W, P = s.mondo(); h = P[:, s.sk.i[f'{l} Hand']]; q = int(round(t * s.fps)); d = np.asarray(punto, float) + s.rad[q] * [1, 0, 1] - h[q]; w = s.campana(t, prima, dopo, tieni); return s.arto(l, 'braccio', h + d * w[:, None], polo=polo, peso=None if polo is None else w, tieni=False)
    def cammino(s, sig=6.):
        """Separa l'avanzamento (z) dalla posa: resta in `avanza`, e il bacino oscilla attorno a esso."""
        z = liscia(s.rad[:, 2], sig); z = z - z[0]; s.avanza = z; s.rad = s.rad - np.stack([0 * z, 0 * z, z], 1); s.cav = {l: c - np.stack([0 * z, 0 * z, z], 1) for l, c in s.cav.items()}; return s
    def percorso(s, lato=1., avanti=1., sig=6.):
        """Accorcia la strada fatta di lato e in avanti (1 = com'era); i piedi li ripianta poi `piedi`."""
        p = liscia(s.rad[:, [0, 2]], sig); d = (p - p[0]) * [1 - lato, 1 - avanti]; d = np.stack([d[:, 0], 0 * d[:, 0], d[:, 1]], 1); s.rad = s.rad - d; s.cav = {l: c - d for l, c in s.cav.items()}; return s
    def pari(s):
        """Numero pari di fotogrammi, per poter scrivere a 30 al secondo."""
        return s if (s.F if s.ciclo else s.F - 1) % 2 == 0 else s.ricampiona((round(s.dur * s.fps / 2) * 2) / s.fps)
    def liscio(s, ossa, sig):
        for o in ossa: k = s.sk.i[o]; s.r[:, k] = liscia_q(s.r[:, k], sig, s.ciclo)
        return s

    # ---- cinematica inversa -----------------------------------------------------------------------------------------------------------
    def arto(s, l, quale, punto, peso=None, polo=None, tieni=True):
        """Porta caviglia ('gamba') o polso ('braccio') in `punto` (F, 3) ruotando il meno possibile: la torsione delle ossa resta quella registrata.
        `polo`: direzione voluta di ginocchio o gomito (nel mondo). `tieni`: mano e piede non cambiano orientamento."""
        ia, ib, ic = (s.sk.i[f'{l} {x}'] for x in (('Thigh', 'Calf', 'Foot') if quale == 'gamba' else ('UpperArm', 'Forearm', 'Hand'))); W, P = s.mondo(); w = s._peso(peso)[:, None]; A, B, C = P[:, ia], P[:, ib], P[:, ic]
        T = C * (1 - w) + np.asarray(punto, float) * w; l1, l2 = np.linalg.norm(s.sk.t[ib]), np.linalg.norm(s.sk.t[ic]); L = np.maximum(np.linalg.norm(T - A, axis=1), abs(l1 - l2) + .06) / (l1 + l2)
        L = np.where(L > TESO, TESO + (.9988 - TESO) * (1 - np.exp(-(L - TESO) / (.9988 - TESO))), L) * (l1 + l2); T = A + norm(T - A) * L[:, None]  # vicino alla distensione rallenta: niente ginocchia che scattano
        # asse di piega: normale al piano dell'arto; con l'arto quasi dritto si usa l'asse dell'osso (ginocchio e gomito flettono in negativo su Z)
        u, v = norm(B - A), norm(C - B); z = -qrot(W[:, ib], np.array([0, 0, 1.])); n = np.cross(u, v); n = norm(n * np.sign(np.sum(n * z, 1, keepdims=True) + 1e-9) + z * .04); n = norm(n - np.sum(n * u, 1, keepdims=True) * u)
        ora = np.arctan2(np.sum(np.cross(u, v) * n, 1), np.sum(u * v, 1)); vuole = np.pi - np.arccos(np.clip((l1 * l1 + l2 * l2 - L * L) / (2 * l1 * l2), -1, 1)); q2 = qasse(n, vuole - ora); C1 = B + qrot(q2, C - B); q1 = qtra(norm(C1 - A), norm(T - A))
        if polo is not None:
            g = B + 0 - A; g = qrot(q1, g); a = norm(T - A); g = g - np.sum(g * a, 1, keepdims=True) * a; q = np.broadcast_to(np.asarray(polo, float), a.shape); q = q - np.sum(q * a, 1, keepdims=True) * a
            ang = np.arctan2(np.sum(np.cross(norm(g), norm(q)) * a, 1), np.sum(norm(g) * norm(q), 1)); q1 = qmul(qasse(a, ang * w[:, 0]), q1)
        W1, W2 = qmul(q1, W[:, ia]), qmul(q1, qmul(q2, W[:, ib])); s.r[:, ia] = norm(qmul(qinv(W[:, s.sk.p[ia]]), W1)); s.r[:, ib] = norm(qmul(qinv(W1), W2))
        if tieni: s.r[:, ic] = norm(qmul(qinv(W2), W[:, ic]))
        return s

    # ---- pose composte -----------------------------------------------------------------------------------------------------------------
    @staticmethod
    def riposo(sk, dur, ciclo=False):
        """Un movimento da comporre a pose chiave: tutto fermo nella posa di riposo, con le braccia lungo i fianchi."""
        F = int(round(dur * FPS)) + (not ciclo); m = Moto(sk, np.tile(sk.r, (F, 1, 1)), np.tile(sk.P0[0] * [0, 1, 0], (F, 1))); m.ciclo = ciclo; return m
    def corpo(s, avanti=0., lato=0., giro=0.):
        """Orientamento del bacino (gradi, numeri o andamenti): prima si inclina, poi gira."""
        g = lambda x: np.radians(np.broadcast_to(np.asarray(x, float), (s.F,))); q = qmul(qasse([0, 1., 0], g(giro)), qmul(qasse([1., 0, 0], g(avanti)), qasse([0, 0, 1.], g(lato)))); s.r[:, 0] = norm(qmul(q, s.sk.W0[0])); return s
    def mano(s, l, dita, palmo, peso=None):
        """Orienta la mano nel mondo: `dita` = dove puntano, `palmo` = dove guarda il palmo."""
        X = norm(np.broadcast_to(np.asarray(dita, float), (s.F, 3))); Y = np.broadcast_to(np.asarray(palmo, float), (s.F, 3)); Y = norm(Y - np.sum(X * Y, 1, keepdims=True) * X); W, _ = s.mondo(); k = s.sk.i[f'{l} Hand']; s._metti(k, slerp(W[:, k], matq(np.stack([X, Y, np.cross(X, Y)], -1)), s._peso(peso)), W); return s
    def piede(s, l, punta=0., giro=0., peso=None):
        """Orienta il piede nel mondo: `punta` gradi verso il basso, `giro` verso la sinistra del corpo."""
        g = lambda x: np.radians(np.broadcast_to(np.asarray(x, float), (s.F,))); W, _ = s.mondo(); k = s.sk.i[f'{l} Foot']; q = qmul(qasse([0, 1., 0], g(giro)), qasse([1., 0, 0], g(punta))); s._metti(k, slerp(W[:, k], qmul(q, s.sk.W0[k]), s._peso(peso)), W); return s
    def polsi(s, massimo=62):
        """Il polso non piega piu' di `massimo` gradi: il resto lo prende l'avambraccio girando su se stesso."""
        for l in 'LR':
            h, f = s.sk.i[f'{l} Hand'], s.sk.i[f'{l} Forearm']; W, _ = s.mondo(); q = qmul(qinv(s.sk.r[h]), s.r[:, h]); q = q * np.sign(q[:, 3:] + 1e-12); a = 2 * np.arctan2(q[:, 0], q[:, 3]); a = liscia((a + np.pi) % (2 * np.pi) - np.pi, 2, s.ciclo)
            s.r[:, f] = norm(qmul(s.r[:, f], qasse(np.array([1., 0, 0]), a * .55))); s._metti(h, W[:, h])
            q = qmul(qinv(s.sk.r[h]), s.r[:, h]); q = q * np.sign(q[:, 3:] + 1e-12); a = np.degrees(2 * np.arccos(np.clip(q[:, 3], -1, 1))); s.r[:, h] = slerp(np.broadcast_to(s.sk.r[h], q.shape), s.r[:, h], np.minimum(1, massimo / np.maximum(a, 1e-6)))
        return s

    def sopra_terra(s, raggi=(('Pelvis', .10), ('Spine2', .12), ('Head', .10), ('{} Calf', .062), ('{} Foot', .05), ('{} Toe0', .022))):
        """Per i movimenti a terra: alza le punte dei piedi e i polsi che bucano il pavimento, poi, se serve, tutto il corpo."""
        from scipy.ndimage import maximum_filter1d
        for l in 'LR':
            f, t = s.sk.i[f'{l} Foot'], s.sk.i[f'{l} Toe0']
            for _ in range(3): # la punta oltre il pavimento: il piede ruota attorno alla caviglia
                W, P = s.mondo(); d = P[:, t] - P[:, f]; giu = np.maximum(.030 - P[:, t, 1], 0); a = np.arcsin(np.clip(giu / np.maximum(np.linalg.norm(d, axis=1), 1e-6), 0, .95)); asse = norm(np.cross(d, np.array([0, 1., 0])) + 1e-9); s._metti(f, qmul(qasse(asse, a), W[:, f]), W)
        P = s.mondo()[1]; su = np.zeros(s.F)
        for n, r in raggi:
            for k in ({n.format('L'), n.format('R')}): su = np.maximum(su, r - P[:, s.sk.i[k], 1])
        if su.max() > .001: s.rad[:, 1] += liscia(maximum_filter1d(su, 7, mode='wrap' if s.ciclo else 'nearest'), 2.5, s.ciclo)
        for l in 'LR':
            h = s.mondo()[1][:, s.sk.i[f'{l} Hand']]
            if h[:, 1].min() < .068: s.arto(l, 'braccio', np.stack([h[:, 0], .068 + np.maximum(h[:, 1] - .068, 0), h[:, 2]], 1))
        return s
    def mani_a_terra(s, alto=.011):
        """Le dita non bucano il pavimento: la mano si apre sul polso quanto serve."""
        for l in 'LR':
            h = s.sk.i[f'{l} Hand']; dita = [s.sk.i[f'{l} Finger{k}1'] for k in range(5)]
            for _ in range(3):
                W, P = s.mondo(); T = np.stack([P[:, k] + qrot(W[:, k], np.array([1., 0, 0])) * (.028 if k == dita[0] else .022) for k in dita], 1) - P[:, h, None]; L = np.linalg.norm(T, axis=-1)
                a = (np.arcsin(np.clip((alto - P[:, h, 1:2]) / L, -1, 1)) - np.arcsin(np.clip(T[..., 1] / L, -1, 1))).max(1); a = liscia(np.clip(a, 0, 1.2), 2, s.ciclo)
                if a.max() < .01: break
                d = qrot(W[:, h], np.array([1., 0, 0])); asse = np.cross(d, np.array([0, 1., 0])); s._metti(h, qmul(qasse(norm(asse + 1e-9), a), W[:, h]), W)
        return s

    def torsioni(s, sig=3.):
        """Braccia e gambe quasi dritte: il piano di piega e' incerto e l'osso puo' girare di scatto su se stesso. Si liscia solo quella torsione: le giunture non si spostano."""
        for l in 'LR':
            for a, b in (('Thigh', 'Calf'), ('Calf', 'Foot'), ('UpperArm', 'Forearm'), ('Forearm', 'Hand')):
                i, j = s.sk.i[f'{l} {a}'], s.sk.i[f'{l} {b}']; q = continuo(qmul(qinv(s.sk.r[i]), s.r[:, i])); g = np.unwrap(2 * np.arctan2(q[:, 0], q[:, 3])); n = 12
                giro = 2 * np.pi * np.round((g[-1] - g[0]) / (2 * np.pi)) if s.ciclo else 0; e = np.concatenate([g[-n:] - giro, g, g[:n] + giro]) if s.ciclo else g
                d = liscia(e, sig)[n:-n] - g if s.ciclo else liscia(e, sig) - g; X = np.array([1., 0, 0]); s.r[:, i] = qmul(s.r[:, i], qasse(X, d)); s.r[:, j] = qmul(qasse(X, -d), s.r[:, j])
        return s

    def rifinisci(s, sig=1.2):
        """Prima di passare a 30 fotogrammi: via gli scatti da un fotogramma."""
        s.torsioni(); s.r = liscia_q(s.r, sig, s.ciclo); s.rad = liscia(s.rad, sig, s.ciclo); return s

    def scosta(s, lati='LR', giri=2):
        """Tiene mani e avambracci fuori dal busto (sezioni ellittiche attorno a bacino e vertebre, misurate sul corpo col camice)."""
        from scipy.ndimage import maximum_filter1d
        for _ in range(giri):
            W, P = s.mondo()
            for l in lati:
                h, f = s.sk.i[f'{l} Hand'], s.sk.i[f'{l} Forearm']; X = qrot(W[:, h], np.array([1., 0, 0])); C = P[:, h]; prove = [C, C + X * .07, C + X * .14, P[:, f] * .35 + C * .65]; M = np.zeros((s.F, 3)); G = np.zeros(s.F)
                for o, x0, x1 in (('Pelvis', -.17, .08), ('Spine', -.02, .15), ('Spine1', 0, .14), ('Spine2', 0, .19)):
                    k = s.sk.i[o]; qi = qinv(W[:, k])
                    for p in prove:
                        q = qrot(qi, p - P[:, k]); y, z = q[:, 1] - .005, q[:, 2]; r = np.sqrt((y / .185) ** 2 + (z / .205) ** 2); dentro = (r < 1) & (q[:, 0] > x0) & (q[:, 0] < x1); e = np.zeros((s.F, 3)); fr = 1 / np.maximum(r, .25) - 1; e[:, 1] = np.where(y > -.05, np.abs(y) + .02, y) * fr; e[:, 2] = z * fr; e = qrot(W[:, k], e) * dentro[:, None]; n = np.linalg.norm(e, axis=1); M = np.where((n > G)[:, None], e, M); G = np.maximum(G, n)
                if G.max() < .003: continue
                m = 'wrap' if s.ciclo else 'nearest'; g = maximum_filter1d(G, 9, mode=m); d = liscia(M, 4, s.ciclo); d = norm(d + 1e-9) * liscia(g, 4, s.ciclo)[:, None]; s.arto(l, 'braccio', C + d); W, P = s.mondo()
        return s

    def larghi(s, giri=4):
        """Il piede che passa gira al largo della gamba che regge: polpacci e scarpe (coi pantaloni) non si attraversano."""
        parti = [('Calf', .12, 0., .066), ('Calf', .34, .01, .05), ('Foot', .056, -.04, .045), ('Foot', .08, .13, .045)]
        for _ in range(giri):
            for l in 'LR': s.arto(l, 'gamba', s.cav[l])
            W, P = s.mondo(); X = {l: [P[:, k] + qrot(W[:, k], np.array([x, y, 0])) for o, x, y, _ in parti for k in [s.sk.i[f'{l} {o}']]] for l in 'LR'}
            D = np.max([a[3] + b[3] - np.linalg.norm(p - q, axis=1) for a, p in zip(parti, X['L']) for b, q in zip(parti, X['R'])], 0)
            if D.max() < .004: break
            v = {l: np.abs(np.gradient(s.cav[l][:, 2]) * s.fps + s.vel) for l in 'LR'}; w = scivolo(liscia(v['L'] - v['R'], 2, s.ciclo), -.4, .4); g = liscia(_massimo(np.maximum(D, 0), 5, s.ciclo), 3, s.ciclo); s.cav['L'][:, 0] += g * w; s.cav['R'][:, 0] -= g * (1 - w)
        return s

    # ---- piedi ---------------------------------------------------------------------------------------------------------------------------
    PIANTA = {l: [np.array(x) for x in v] for l, v in json.load(open(os.path.join(os.path.dirname(os.path.abspath(__file__)), 'suole.json'))).items()}  # punti della suola nei riferimenti di piede (tallone, avampiede interno ed esterno) e dita (punta), presi dalle scarpe di medico1
    def _suole(s, W=None, P=None):
        """Posizioni (2, F, 4, 3) e altezze (2, F, 4) dei punti delle suole."""
        if W is None: W, P = s.mondo()
        S = []
        for l in 'LR':
            f, t = s.sk.i[f'{l} Foot'], s.sk.i[f'{l} Toe0']; a, b = s.PIANTA[l]; S.append(np.concatenate([P[:, f, None] + qrot(W[:, f, None], a), P[:, t, None] + qrot(W[:, t, None], b)], 1))
        S = np.array(S); return S, S[..., 1]
    def piedi(s, soglia=.42, alto=.075, trascina=(), minimo=.09, appoggia=12., dita=True, blocca=True, eventi=True, forza=None):
        """Pianta i piedi: quando toccano terra non scivolano e non affondano. `trascina`: piedi che strisciano (toccano terra ma possono scorrere)."""
        sk = s.sk; av = np.array([0, 0, s.vel]) / s.fps; F = s.F; via = s._strada()
        for l in 'LR': s.arto(l, 'gamba', s.cav[l])
        W, P = s.mondo(); S, H = s._suole(W, P); base = np.percentile(H.min(-1), 8); s.cont = {}; bersaglio, orient = {}, {}
        for li, l in enumerate('LR'):
            f, t = sk.i[f'{l} Foot'], sk.i[f'{l} Toe0']; X = S[li] + via[:, None]; tal, avp = X[:, 0], X[:, 1:3].mean(1)
            def vel(x):
                e = np.concatenate([x[-1:] - av * F, x, x[:1] + av * F]) if s.ciclo else np.concatenate([2 * x[:1] - x[1:2], x, 2 * x[-1:] - x[-2:-1]]); return liscia((e[2:] - e[:-2]) * s.fps / 2, 1.5, s.ciclo)
            vt, va = vel(tal), vel(avp); st, sa = np.linalg.norm(vt[:, [0, 2]], axis=1), np.linalg.norm(va[:, [0, 2]], axis=1); bt, ba = H[li][:, 0] - base, H[li][:, 1:3].min(1) - base
            ct, ca = (st < soglia) & (bt < alto), (sa < soglia) & (ba < alto); c = ct | ca
            if l in trascina: c = (np.minimum(bt, ba) < alto)
            if forza and l in forza: c = np.zeros(F, bool); [c.__setitem__(slice(int(a * s.fps), int(b * s.fps) + 1), True) for a, b in forza[l]]
            c = _pulisci(c, int(minimo * s.fps), s.ciclo); s.cont[l] = c
            # orientamento: quasi piatto e fermo -> piatto davvero
            g = qrot(W[:, f], np.array([0, 1., 0])); giu = qrot(W[:, f], np.array([1., 0, 0])); inc = np.degrees(np.arccos(np.clip(-giu[:, 1], -1, 1))); yaw = np.arctan2(g[:, 0], g[:, 2]); y0 = np.arctan2(*(qrot(sk.W0[f], np.array([0, 1., 0]))[[0, 2]]))
            w = c * (1 - scivolo(inc, appoggia * .6, appoggia * 1.6)); fermo = _tieni(yaw, w, c, s.ciclo); w = liscia(w.astype(float), 2.5, s.ciclo); orient[l] = slerp(W[:, f], qmul(qasse([0, 1., 0], fermo - y0), sk.W0[f]), w)
            # in volo la punta non guarda troppo in giu' vicino a terra
            s._metti(f, orient[l], W);
        W, P = s.mondo(); S, H = s._suole(W, P)
        for li, l in enumerate('LR'):
            f, t = sk.i[f'{l} Foot'], sk.i[f'{l} Toe0']; c = s.cont[l]; T = s.cav[l].copy(); X = S[li] - P[:, f, None] + T[:, None]; Xm = X + via[:, None]
            # perno: il punto della suola che si muove meno, tra tallone e avampiede
            h = X[..., 1]; pt = Xm[:, 0]; pa = Xm[:, 1:3].mean(1); wa = scivolo(h[:, 0] - h[:, 1:3].min(1), -.012, .012)[:, None]; dv = np.zeros((F, 3))
            dt, da = _passo(pt, av, s.ciclo), _passo(pa, av, s.ciclo); dv = dt * (1 - wa) + da * wa  # spostamento del perno da un fotogramma al successivo
            off = np.zeros((F, 3)); m = h.min(1); off[:, 1] = -m
            for a, b in _tratti(c, s.ciclo):
                k = np.arange(a, b); e = np.zeros((len(k), 3)); e[1:] = -np.cumsum(dv[k[:-1] % F], 0); e -= e.mean(0)
                if l not in trascina and blocca: off[k % F, 0] = e[:, 0]; off[k % F, 2] = e[:, 2]
            y = off[:, 1].copy(); off = _riempi(off, c, s.ciclo); volo = ~c; off[volo, 1] = np.maximum(off[volo, 1], y[volo] + 0.0); T = T + off; bersaglio[l] = T
        # il bacino scende se una gamba non ci arriva
        W, P = s.mondo(); giu = np.zeros(F); Lm = sk.gamba * .990
        for l in 'LR':
            an = P[:, sk.i[f'{l} Thigh']]; d = an - bersaglio[l]; oz = d[:, 0] ** 2 + d[:, 2] ** 2; mx = np.sqrt(np.maximum(Lm ** 2 - oz, 1e-4)); giu = np.maximum(giu, d[:, 1] - mx)
        if giu.max() > 0: s.giu = float(giu.max()); g = _massimo(giu, 5, s.ciclo); s.rad[:, 1] -= liscia(g, 4, s.ciclo)
        for l in 'LR': s.arto(l, 'gamba', bersaglio[l]); s.cav[l] = bersaglio[l]
        if dita: s._dita_piedi()
        s.rad = s.rad;
        if eventi:
            s.eventi = [e for e in s.eventi if not e['n'].startswith('piede')]
            for l, n in (('L', 'piede_sx'), ('R', 'piede_dx')):
                for a, b in _tratti(s.cont[l], s.ciclo):
                    if s.ciclo or a > 0: s.eventi.append(dict(t=round((a % F) / s.fps, 3), n=n))
        return s
    def a_terra(s):
        """Chi non corre ha sempre almeno un piede a terra: dove sono sospesi tutti e due, il corpo scende."""
        su = np.maximum(s._suole()[1].min((0, 2)), 0); g = np.minimum(liscia(su, 2, s.ciclo), su + .002); s.rad[:, 1] -= g
        for l in 'LR': s.cav[l][:, 1] -= g
        return s
    def _metti(s, k, Wk, W=None):
        W = s.mondo()[0] if W is None else W; s.r[:, k] = norm(qmul(qinv(W[:, s.sk.p[k]]), Wk))
    def _dita_piedi(s):
        """Le dita restano piatte a terra quando il tallone si alza, e non bucano il pavimento."""
        for l in 'LR':
            f, t = s.sk.i[f'{l} Foot'], s.sk.i[f'{l} Toe0']; s.r[:, t] = s.sk.r[t]; W, P = s.mondo(); d = qrot(W[:, t], np.array([1., 0, 0])); lung = .075; h = P[:, t, 1]; pun = h + d[:, 1] * lung
            # quanto deve alzarsi la punta per stare a terra (6 mm sopra: spessore della suola)
            su = np.clip(np.maximum(.004 - pun, 0) / lung, 0, .95); vic = 1 - scivolo(h, .03, .10); alza = np.arcsin(np.clip(su, 0, 1)) * vic; asse = qrot(W[:, t], np.array([0, 0, 1.])); D = qasse(asse, alza)
            prova = qrot(qmul(D, W[:, t]), np.array([1., 0, 0]))[:, 1]; seg = np.where(prova >= d[:, 1], 1., -1.); D = qasse(asse, alza * seg); s._metti(t, qmul(D, W[:, t]), W); s.r[:, t] = liscia_q(s.r[:, t], 1.2, s.ciclo)
    def _strada(s):
        """Di quanto e' andato avanti il corpo a ogni fotogramma rispetto alla posa (F, 3)."""
        z = np.arange(s.F) * s.vel / s.fps + (0 if s.avanza is None else s.avanza); return np.stack([0 * z, 0 * z, z], 1)
    def scivolata(s):
        """Controllo: velocita' residua (m/s) dei piedi piantati e affondamento (m)."""
        S, H = s._suole(); via = s._strada(); r = {}
        for li, l in enumerate('LR'):
            X = S[li] + via[:, None]; c = s.cont[l]; d = np.linalg.norm((X[1:] - X[:-1])[..., [0, 2]], axis=-1).min(1) * s.fps; ok = c[1:] & c[:-1]; r[l] = (float(d[ok].mean()) if ok.any() else 0., float(d[ok].max()) if ok.any() else 0., float(H[li].min()), float(c.mean()))
        return r

    # ---- mani, dita, mandibola ---------------------------------------------------------------------------------------------------------------
    def dita(s, seme=1, artiglio=1., L=None, R=None, tremito=1.):
        """Dita semirigide ad artiglio, ognuna un po' diversa e con un lento tremito. Chiusura: 0 aperte, 1 artiglio, 2 pugno (numero o andamento)."""
        g = np.random.default_rng(seme); T = s.dur if s.ciclo else max(s.dur, 2.); POSE = [((0, 0), (10, 24), (30, 48))] + [((-9 - k, 4), (12 + 3 * k, 44 + 2 * k), (72, 88)) for k in range(4)]; apri = (16, 7, 2, -4, -11)
        for l, q in (('L', L), ('R', R)):
            q = np.clip(np.broadcast_to(np.asarray(artiglio if q is None else q, float), (s.F,)), 0, 2); v = 1 if l == 'L' else -1
            for k in range(5):
                p = np.array(POSE[k], float); x, y = (np.interp(q, [0, 1, 2], p[:, j]) for j in (0, 1)); on = sum(g.uniform(.4, 1) * np.sin(2 * np.pi * (n * s.t / T + g.uniform())) / n for n in (1, 2, 3)) * 4 * tremito
                x = x + g.uniform(-7, 7) + on; y = y + g.uniform(-9, 9) + on * .7; z = apri[k] * (1 - .35 * q) + g.uniform(-3, 3)
                i, j = s.sk.i[f'{l} Finger{k}'], s.sk.i[f'{l} Finger{k}1']; s.r[:, i] = qmul(qmul(s.sk.r[i], qasse(np.array([0, 1., 0]), np.radians(z * v))), qasse(np.array([0, 0, 1.]), np.radians(x))); s.r[:, j] = qmul(s.sk.r[j], qasse(np.array([0, 0, 1.]), np.radians(y)))
        return s
    def mandibola(s, gradi):
        k = s.sk.i['MJaw']; a = np.radians(np.broadcast_to(np.asarray(gradi, float), (s.F,))); s.r[:, k] = qmul(s.sk.r[k], qasse(np.array([0, 0, 1.]), a)); return s

    # ---- uscita --------------------------------------------------------------------------------------------------------------------------------
    def ricampiona(s, durata=None):
        """Cambia la durata (stessa posa, tempo diverso)."""
        T = durata or s.dur; n = int(round(T * s.fps)); x = np.arange(n if s.ciclo else n + 1) / n * (s.F if s.ciclo else s.F - 1)
        def c(v, q=False): v = np.concatenate([v, v[:1] if not q else np.where(np.sum(v[:1] * v[-1:], -1, keepdims=True) < 0, -v[:1], v[:1])]) if s.ciclo else v; return campiona(v, x, q)
        if hasattr(s, 'cont'): s.cont = {l: v[np.minimum(np.round(x).astype(int), s.F - 1)] for l, v in s.cont.items()}
        k = s.dur / (n / s.fps); s.r, s.rad, s.cav = c(s.r, True), c(s.rad), {l: c(v) for l, v in s.cav.items()}; s.avanza = None if s.avanza is None else c(s.avanza); s.vel *= k; s.eventi = [{**e, 't': round(e['t'] / k, 3)} for e in s.eventi]; return s


def _tratti(c, ciclo):
    """Tratti (inizio, fine esclusa) dove c e' vero; nei cicli la fine puo' superare F."""
    F = len(c); c = np.asarray(c, bool)
    if c.all(): return [(0, F)]
    if not c.any(): return []
    if ciclo:
        i = [k for k in range(F) if c[k] and not c[k - 1]]; r = []
        for a in i:
            b = a
            while c[b % F]: b += 1
            r.append((a, b))
        return r
    d = np.diff(np.concatenate([[0], c.astype(int), [0]])); return list(zip(np.where(d == 1)[0], np.where(d == -1)[0]))


def _tieni(yaw, w, c, ciclo):
    """Per ogni contatto la direzione media del piede, tenuta ferma fino a meta' strada dal contatto dopo."""
    F = len(c); r = yaw.copy(); T = _tratti(c, ciclo); M = [np.arctan2(np.sum(np.sin(yaw[k]) * p), np.sum(np.cos(yaw[k]) * p)) for a, b in T for k in [np.arange(a, b) % F] for p in [w[k] + 1e-3]]
    for f in range(F):
        d = [0 if a <= g < b else min(abs(g - a), abs(g - b + 1)) for a, b in T for g in [f + F * k for k in ((-1, 0, 1) if ciclo else (0,))]]
        if d: r[f] = M[int(np.argmin(d)) // (3 if ciclo else 1)]
    return r


def _pulisci(c, n, ciclo):
    c = np.asarray(c, bool).copy(); F = len(c)
    for v in (False, True):  # prima chiude i buchi corti, poi toglie i contatti corti
        for a, b in _tratti(c == v, ciclo):
            if b - a < n and b - a < F: c[np.arange(a, b) % F] = not v
    return c


def _passo(x, av, ciclo): return np.concatenate([x[1:], (x[:1] + av * len(x)) if ciclo else x[-1:]]) - x


def _riempi(o, c, ciclo):
    """Fuori dai contatti lo scostamento passa dolcemente da un contatto al successivo."""
    F = len(c); o = o.copy(); T = _tratti(c, ciclo)
    if not T: return o * 0
    for k, (a, b) in enumerate(T):
        if ciclo: a2 = T[(k + 1) % len(T)][0]; a2 += F if a2 < b else 0
        elif k + 1 < len(T): a2 = T[k + 1][0]
        else: o[b:] = o[b - 1]; continue
        if a2 > b: q = np.arange(b, a2); w = scivolo((q - b + 1) / (a2 - b + 1.), 0, 1)[:, None]; o[q % F] = o[(b - 1) % F] * (1 - w) + o[a2 % F] * w
    if not ciclo and T[0][0] > 0: o[:T[0][0]] = o[T[0][0]]
    return o


def _massimo(x, n, ciclo):
    from scipy.ndimage import maximum_filter1d
    return maximum_filter1d(x, 2 * n + 1, mode='wrap' if ciclo else 'nearest')


def rumore(F, fps, dur, seme, bande=(1, 2, 3, 5), ciclo=True):
    """Andamento morbido e irregolare in circa [-1, 1]; se `ciclo` torna su se stesso."""
    g = np.random.default_rng(seme); t = np.arange(F) / fps; y = sum(g.uniform(.5, 1) / b ** .7 * np.sin(2 * np.pi * (b * t / dur * (1 if ciclo else g.uniform(.8, 1.2)) + g.uniform())) for b in bande); return y / 1.6


def chiavi(t, punti):
    """Andamento tra pose chiave [(tempo, valore), …] con partenze e arrivi dolci (monotono tra le chiavi)."""
    from scipy.interpolate import PchipInterpolator
    x = np.array([p[0] for p in punti], float); y = np.array([p[1] for p in punti], float); f = PchipInterpolator(x, y, axis=0); return f(np.clip(t, x[0], x[-1]))
