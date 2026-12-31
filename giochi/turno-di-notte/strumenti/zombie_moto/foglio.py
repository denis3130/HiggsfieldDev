"""Fogli di controllo di un movimento: una fila di pose per ogni punto di vista, con l'impronta di quello che tocca terra."""
from base import *
from disegna import *

CORPI = {}


def corpo(sk, sigla='medico1', tinta=True):
    """Il corpo da disegnare; con `tinta` la meta' sinistra e' azzurra e la destra arancio, cosi' si vede subito uno scambio."""
    k = (sigla, tinta)
    if k not in CORPI:
        c = CORPI[k] = Corpo(sigla, sk)
        if tinta:
            lato = np.array(['L' if ' L ' in n else 'R' if ' R ' in n else '' for n in sk.nomi]); t = lato[c.i[np.arange(len(c.v)), c.w.argmax(1)][c.t[:, 0]]]
            c.c[t == 'L'] *= [.62, .78, 1]; c.c[t == 'R'] *= [1, .82, .62]
    return CORPI[k]


def foglio(m, file, N=12, viste=((1, .12, .25), (.15, .12, 1)), w=170, h=250, testo='', raggio=2.05, da=0, a=None, mondo=True, centro_y=.88, scatole=(), tinta=True, sigla='medico1', segui=True):
    """`viste`: direzioni da cui si guarda; `mondo`: il corpo avanza davvero; `scatole`: muri e assi, (minimo, massimo, colore)."""
    c = corpo(m.sk, sigla, tinta); W, P = m.mondo(); fine = a * m.fps if a else m.F if m.ciclo else m.F - 1; Q = np.linspace(da * m.fps, fine, N, endpoint=not m.ciclo).astype(int) % m.F; righe = []
    for d in viste:
        d = np.array(d, float) / np.linalg.norm(d); I = []
        for q in Q:
            p = P[q] + ([0, 0, m.vel * q / m.fps] if mondo else 0); mira = np.array([p[0, 0] if segui else 0, centro_y, p[0, 2] if segui else 0]); v = Vista(w, h, mira + d * 7, mira, 2 * np.degrees(np.arctan(raggio / 14)))
            v.pavimento(mira[0] - 2.5, mira[2] - 2.5, mira[0] + 2.5, mira[2] + 2.5); [v.scatola(*s) for s in scatole]; v.ombra(v.corpo(c, W[q], p)); v.testo(f'{q / m.fps:.2f}', 4, h - 6, k=.34)
            if not I and testo: v.testo(testo, 4, 13, k=.38)
            I.append(v.img())
        righe.append(np.hstack(I))
    salva(file, np.vstack(righe), 88)
