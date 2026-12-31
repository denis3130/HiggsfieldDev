"""Porta di Python verso cottura.cpp (Embree). Vedi li' cosa calcola; `attrezzi.sh` lo compila."""
import ctypes as C, os
import numpy as np

LIB = os.environ.get('COTTURA_LIB', '/opt/asset/luce/libcottura.so'); STRATI = 4


class Luce(C.Structure): _fields_ = [('tipo', C.c_int), ('stanza', C.c_int), ('gruppo', C.c_int), ('p', C.c_float * 3), ('u', C.c_float * 3), ('v', C.c_float * 3), ('d', C.c_float * 3), ('L', C.c_float * 3), ('r', C.c_float), ('tanS', C.c_float), ('cosE', C.c_float), ('cosI', C.c_float)]


def _p(a, t): return None if a is None else a.ctypes.data_as(C.POINTER(t))


class Mondo:
    """tri: dict di array per triangolo (P, N, uv, stanza, alb, em, op, doppio, classe, grap). lati: (larghezza, altezza) della carta di ogni stanza."""
    def __init__(s, tri, lati, luci, canale, passa, cielo, fili):
        s.L = L = C.CDLL(LIB); L.crea.restype = C.c_void_p; s.tri = t = {k: np.ascontiguousarray(v, dict(stanza=np.int32, grap=np.int32, doppio=np.uint8, classe=np.uint8).get(k, np.float32)) for k, v in tri.items()}; s.lati = np.ascontiguousarray(lati, np.int32); s.S = len(s.lati); s.fuori = s.S - 1; f = C.c_float
        s.luci = (Luce * max(len(luci), 1))(*[Luce(**{k: (tuple(v) if isinstance(v, (list, tuple)) else v) for k, v in l.items() if k in {n for n, _ in Luce._fields_}}) for l in luci]); s.canale = np.ascontiguousarray(canale, np.int8); s.passa = np.ascontiguousarray(passa, np.int8); s.cielo = np.ascontiguousarray(cielo, np.float32); s.nl = len(luci)
        s.M = C.c_void_p(L.crea(len(t['P']), _p(t['P'], f), _p(t['N'], f), _p(t['uv'], f), _p(t['stanza'], C.c_int), _p(t['alb'], f), _p(t['em'], f), _p(t['op'], f), _p(t['doppio'], C.c_uint8), _p(t['classe'], C.c_uint8), s.S, _p(s.lati, C.c_int), len(luci), s.luci, _p(s.canale, C.c_int8), _p(s.passa, C.c_int8), _p(s.cielo, f), s.cielo.shape[1], s.cielo.shape[0], fili, _p(t['grap'], C.c_int), int(t['grap'].max(initial=-1)) + 1))
    def chiudi(s): s.L.butta(s.M); s.M = None
    def verifica(s, raggi=32, file=None):
        """Con `file` il risultato si tiene da parte e la volta dopo si rilegge."""
        n, b = int(s.lati.astype(np.int64).prod(1).sum()), int((s.lati[:, 0] // 4 * (s.lati[:, 1] // 4)).sum()); c = lambda metti, d: s.L.verificato(s.M, metti, _p(d['val'], C.c_uint8), _p(d['lib'], C.c_float), _p(d['rap'], C.c_int64), _p(d['vede'], C.c_float))
        if file and os.path.exists(file): c(1, dict(np.load(file))); return
        s.L.verifica(s.M, raggi)
        if file: d = dict(val=np.empty(n, np.uint8), lib=np.empty(n, np.float32), rap=np.empty(b, np.int64), vede=np.empty((s.S, s.nl), np.float32)); c(0, d); np.savez(file, **d)
    def forma(s, r): return int(s.lati[r][1]), int(s.lati[r][0])
    def punti(s, r):
        H, W = s.forma(r); v, p, n = np.empty((H, W), np.uint8), np.empty((H, W, 3), np.float32), np.empty((H, W, 3), np.float32); s.L.leggi_punti(s.M, r, _p(v, C.c_uint8), _p(p, C.c_float), _p(n, C.c_float)); return v, p, n
    def vede(s): v = np.empty((s.S, s.nl), np.float32); s.L.leggi_vede(s.M, _p(v, C.c_float)); return v
    def diretta(s, r, campioni): H, W = s.forma(r); o = np.empty((H, W, STRATI, 3), np.float32); s.L.luce_diretta(s.M, r, campioni, _p(o, C.c_float)); return o
    def rimbalzi(s, giri, raggi): q = np.empty(giri, np.float32); s.L.rimbalzi(s.M, giri, raggi, s.fuori, _p(q, C.c_float)); return q
    def blocchi(s): n = int((s.lati[:, 0] // 4 * (s.lati[:, 1] // 4)).sum()) + int(s.tri['grap'].max(initial=-1)) + 1; o = np.empty((n, STRATI, 3), np.float32); s.L.leggi_blocchi(s.M, _p(o, C.c_float)); return o
    def metti_blocchi(s, b): s.L.metti_blocchi(s.M, _p(np.ascontiguousarray(b, np.float32), C.c_float))
    def rimbalzata(s, r, raggi, raggi_fini=0, fini=None): H, W = s.forma(r); o = np.empty((H, W, STRATI, 3), np.float32); f = None if fini is None else np.ascontiguousarray(fini, np.uint8); s.L.luce_rimbalzata(s.M, r, raggi, raggi_fini or raggi, _p(f, C.c_uint8), s.fuori, _p(o, C.c_float)); return o
    def vertici(s, r, X, N, raggi, campioni):
        X, N = np.ascontiguousarray(X, np.float32), np.ascontiguousarray(N, np.float32); o, v = np.empty((len(X), STRATI, 3), np.float32), np.empty(len(X), np.uint8); s.L.luce_vertici(s.M, r, len(X), X.shape[1], _p(X, C.c_float), _p(N, C.c_float), raggi, campioni, s.fuori, _p(v, C.c_uint8), _p(o, C.c_float)); return o, v
    def sonde(s, r, X, raggi): X = np.ascontiguousarray(X, np.float32); o = np.empty((len(X), STRATI, 9, 3), np.float32); s.L.sonde(s.M, r, len(X), _p(X, C.c_float), raggi, s.fuori, _p(o, C.c_float)); return o
    def dentro(s, X, raggi=96): X = np.ascontiguousarray(X, np.float32); a, b = np.empty(len(X), np.float32), np.empty(len(X), np.float32); s.L.dentro(s.M, len(X), _p(X, C.c_float), raggi, _p(a, C.c_float), _p(b, C.c_float)); return a, b
    def vista(s, r, x, lato, ruvido, raggi): o = np.empty((lato, lato, STRATI, 3), np.float32); x = np.ascontiguousarray(x, np.float32); s.L.vista(s.M, r, _p(x, C.c_float), lato, C.c_float(ruvido), raggi, _p(o, C.c_float)); return o


def riempi(im, val, giri=16):
    """Allarga le carte: i punti senza valore prendono la media dei vicini, un anello per giro. Ritorna una copia."""
    H, W = val.shape; f = np.ascontiguousarray(im, np.float32).reshape(H, W, -1).copy(); v = np.ascontiguousarray(val == 1, np.uint8).copy(); C.CDLL(LIB).riempi(W, H, f.shape[2], giri, _p(v, C.c_uint8), _p(f, C.c_float)); return f.reshape(im.shape)


def semplifica(P, N, U, quota, errore, largo, bordo=False):
    """Meno triangoli per la stessa forma (semplifica.cpp): scende fino a `quota` dei triangoli senza spostarsi piu' di `errore` metri ne' allungare i lati oltre `largo`. U: (T, 3, 4), coordinate della texture e della carta della luce (negative: luce nei vertici).
    Ritorna tre tabelle (T, 3) di angoli (3 * triangolo + angolo): da chi prendere posto e normale, la texture, la luce."""
    P, N, U = (np.ascontiguousarray(x, np.float32) for x in (P, N, U)); a, l = np.empty((len(P), 3), np.int32), np.empty((len(P), 3), np.int32); n = C.CDLL(LIB).semplifica(len(P), *(_p(x, C.c_float) for x in (P, N, U)), C.c_float(quota), C.c_float(errore), C.c_float(largo), int(bordo), _p(a, C.c_int), _p(l, C.c_int))
    a = a[:n]; t = np.where(a < 0, a[:, :1], a); return np.where(a < 0, -1 - a, a), t, l[:n]
