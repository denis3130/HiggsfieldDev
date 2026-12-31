"""Arreda l'ospedale: mette i mobili nelle stanze e controlla che non si tocchino, che porte, finestre e macchine restino libere e che si passi dappertutto.
Uso: python3 strumenti/arreda.py          scrive `arredi` in dati/mappa.json e il catalogo dati/arredi.json; poi stampa i problemi (nessuno = va bene)
Coordinate di gioco (metri): x est, z sud, giro in senso antiorario visto dall'alto; il davanti dei modelli guarda +z."""
import base64, glob, json, math, os, sys
import numpy as np

G = os.path.dirname(os.path.dirname(os.path.abspath(__file__))); mappa = json.load(open(f'{G}/dati/mappa.json')); STANZE = {s['id']: s for s in mappa['stanze']}; AP = mappa['aperture']; catalogo = {}
for f in sorted(glob.glob(f'{G}/dati/arredi/*.json')):
    for a in json.load(open(f)): catalogo[a['id']] = a
punti_ = {}
def punti(n):
    """vertici del modello (via i pochi sballati)"""
    if n not in punti_:
        j = json.load(open(f'{G}/assets/arredi/{n}.json')); P = []
        for p in j['pezzi']: q = np.frombuffer(base64.b64decode(p['pos']['b']), np.uint16).reshape(-1, 4)[:, :3]; P.append(np.array(p['pos']['o']) + np.array(p['pos']['s']) * q)
        P = np.concatenate(P); m = np.median(P, 0); punti_[n] = P[(np.abs(P - m) < 3.4).all(1)]
    return punti_[n]
def scatola(n): P = punti(n); return P.min(0), P.max(0)
MISURE = {'letto_degenza': [[-.49, 0, -1.08, .49, .62, 1.08], [-.49, .62, -1.08, .49, 1.02, -.98]], 'letto_disfatto': [[-.49, 0, -1.08, .49, .62, 1.08], [-.49, .62, -1.08, .49, 1.02, -.98]]}  # dove il catalogo manca
def solidi(n):
    if n not in catalogo and n in MISURE: return MISURE[n]
    if n in catalogo: return catalogo[n]['solidi']
    a, b = scatola(n); return [[*map(float, a), *map(float, b)]]
def dentro(st):  # facce interne dei muri: 10 cm verso le altre stanze, 15 verso fuori
    s = STANZE[st]; vic = lambda v, k: any(o is not s and abs(o[k] - v) < 1e-6 for o in STANZE.values()); return [s['x0'] + (.10 if vic(s['x0'], 'x1') else .15), s['z0'] + (.10 if vic(s['z0'], 'z1') else .15), s['x1'] - (.10 if vic(s['x1'], 'x0') else .15), s['z1'] - (.10 if vic(s['z1'], 'z0') else .15)]

arredi, conta = [], {}
def libero(st, modello, x, z, giro=0, y=0, alza=0, piega=0, scala=1, passa=False):
    k = conta[modello] = conta.get(modello, 0) + 1; a = dict(id=f'{modello}_{k}', modello=modello, stanza=st, x=round(x, 3), z=round(z, 3), giro=giro)
    if alza or piega:  # rovesciato: si appoggia a terra e i suoi solidi si rifanno sulla posa
        A, B = math.radians(alza), math.radians(piega); R = np.array([[1, 0, 0], [0, math.cos(A), -math.sin(A)], [0, math.sin(A), math.cos(A)]]) @ np.array([[math.cos(B), -math.sin(B), 0], [math.sin(B), math.cos(B), 0], [0, 0, 1]]); P = punti(modello) @ R.T; lo, hi = np.percentile(P, .3, 0), np.percentile(P, 99.7, 0); y += -float(P[:, 1].min()) - .004
        a.update(alza=alza, piega=piega, solidi=[] if passa or hi[1] - lo[1] < .22 else [[round(float(v), 3) for v in (lo[0], lo[1] + y, lo[2], hi[0], hi[1] + y, hi[2])]])
    elif passa: a['solidi'] = []
    if y: a['y'] = round(y, 3)
    if scala != 1: a['scala'] = scala
    arredi.append(a); return a
def muro(st, lato, modello, c, y=0, stacco=.012, storto=0, **k):
    x0, z0, x1, z1 = dentro(st); d = -float(scatola(modello)[0][2]) + stacco; x, z, g = {'n': (c, z0 + d, 0), 's': (c, z1 - d, 180), 'o': (x0 + d, c, 90), 'e': (x1 - d, c, -90)}[lato]; return libero(st, modello, x, z, g + storto, y, **k)
def fila(st, lato, modello, da, n, passo=1.0, **k): return [muro(st, lato, modello, da + i * passo, **k) for i in range(n)]

# ---------------------------------------------------------------- pronto soccorso: l'accettazione, l'attesa, l'arrivo dell'ambulanza finito male
s = 'atrio'
libero(s, 'banco_accettazione', 3.38, 2.02); libero(s, 'computer', 2.35, 2.12, 172, .755, passa=True); libero(s, 'radio', 3.75, 2.14, 200, .755, passa=True); libero(s, 'valigetta_soccorso', 4.62, 2.44, 14, 1.105, passa=True); libero(s, 'stampante', 4.05, .42, 4, 1.33, passa=True)
muro(s, 'n', 'schedario', 4.05); muro(s, 'n', 'schedario', 3.55); libero(s, 'sedia_ufficio', 2.75, 1.05, 205); libero(s, 'telefono', 2.95, 2.16, 170, .755, passa=True); libero(s, 'pianta', -9.35, 10.35, 40); libero(s, 'pianta', 9.3, 4.55, 200, scala=.92); libero(s, 'giornali_riviste', -4.15, 5.55, 65); muro(s, 'n', 'divano', -3.3, stacco=.05); libero(s, 'giornali_riviste', -2.55, 1.45, 210); muro(s, 'e', 'stampelle', 4.0); libero(s, 'cestino', 1.75, .42); libero(s, 'fogli_3', 2.95, 1.35, 70); libero(s, 'fogli_1', 2.5, 3.55, 25); libero(s, 'fogli_4', 5.0, 3.25, -30)
libero(s, 'distributore', -9.45, 2.6, 90); muro(s, 'o', 'distributore_acqua', 3.75); muro(s, 'o', 'scatoloni', .82); muro(s, 'e', 'quadretto_arma', 3.0, 1.45)
libero(s, 'sedie_attesa', -5.5, 4.62, 0); libero(s, 'sedie_attesa', -5.5, 3.92, 180); libero(s, 'sedie_attesa', 6.62, 5.75, 90); libero(s, 'sedie_attesa', 5.92, 5.75, -90); libero(s, 'sedie_attesa', -7.35, 8.15, 72, alza=-88); libero(s, 'cestino', -4.0, 4.3); libero(s, 'fogli_4', -3.3, 5.2, 110)
libero(s, 'barella', -2.75, 8.0, 22); libero(s, 'asta_flebo', -4.7, 6.2, 80, alza=84); libero(s, 'sedia_rotelle', 2.55, 8.55, 208); libero(s, 'barella', 7.95, 8.0, 66, piega=86); libero(s, 'transenna', -3.95, 9.85, 14)['solidi'] = [[-1.0, .1, -.05, .76, 1.08, .05]];  # il capo verso la barella si sfiora: il varco e' largo 60 cm, quanto il giocatore, e ci si restava fermi
libero(s, 'transenna', 4.55, 8.75, -34, alza=86); libero(s, 'fogli_2', .8, 7.1, 100)
muro(s, 'e', 'carrello_pulizie', .95); libero(s, 'cartello_bagnato', 7.95, 1.75, 30); muro(s, 'o', 'televisore', 9.15, 2.3); muro(s, 'n', 'orologio', 2.35, 2.42); muro(s, 'e', 'estintore', 9.2, .95); muro(s, 's', 'idrante', 3.05, 1.10); muro(s, 'n', 'cassetta', -3.35, 1.3); libero(s, 'scatoloni', 8.95, 9.95, 215)
# ---------------------------------------------------------------- corridoio dei reparti
s = 'corridoio'
libero(s, 'barella', 1.17, -3.1, 4); libero(s, 'asta_flebo', 1.3, -4.75, 60); libero(s, 'sedia_rotelle', -1.12, -2.75, 62); muro(s, 'o', 'sedie_attesa', -12.9); muro(s, 'e', 'carrello_medico', -7.55); libero(s, 'sgabello', -.95, -5.35, 40, alza=82); muro(s, 'e', 'carrello_pulizie', -11.35); libero(s, 'cartello_bagnato', .55, -12.35, 75); muro(s, 'e', 'estintore', -13.2, .95); muro(s, 'o', 'idrante', -5.0, 1.10)
muro(s, 'o', 'quadretto_arma', -9.0, 1.45); libero(s, 'fogli_2', -.35, -8.2, 95); libero(s, 'fogli_4', .35, -14.4, 20); libero(s, 'fogli_3', -.55, -10.9, 160); libero(s, 'scatole_medicinali', .55, -8.55, 200); libero(s, 'cestino', -1.35, -14.55); muro(s, 'e', 'orologio', -1.6 - 7.6, 2.35)
libero(s, 'cestino_rifiuti', 1.38, -6.45, -90); libero(s, 'defibrillatore', 1.42, -7.55, -90, 1.13, passa=True)
# ---------------------------------------------------------------- ambulatorio
s = 'ambulatorio'
libero(s, 'lettino_visita', 2.6, -4.35, 0); muro(s, 's', 'lavandino', 4.3); muro(s, 's', 'negativoscopio', 8.55); libero(s, 'cestino_rifiuti', 5.1, -.42, 180); muro(s, 'o', 'stampelle', -1.7); libero(s, 'separe', 3.85, -4.6, 78); libero(s, 'asta_flebo', 2.45, -5.85, 40); muro(s, 'o', 'monitor_parametri', -2.75); libero(s, 'sgabello', 3.55, -3.05, 10); muro(s, 's', 'scrivania', 8.55); libero(s, 'computer', 8.85, -.47, 184, .745, passa=True); libero(s, 'valigetta_soccorso', 8.05, -.5, 160, .745, passa=True); libero(s, 'sedia', 8.35, -1.75, 24)
libero(s, 'sedia', 4.75, -2.75, -50, alza=88); fila(s, 's', 'schedario', 2.25, 3, .5); libero(s, 'stampante', 2.75, -.42, 180, 1.33, passa=True); muro(s, 'n', 'armadietto_medicinali', 2.7); muro(s, 'n', 'carrello_medico', 4.25); muro(s, 'n', 'bombola_ossigeno', 7.55); muro(s, 'n', 'scaffale_farmacia', 8.75); libero(s, 'cestino', 9.55, -.4); libero(s, 'fogli_3', 7.35, -2.15, 40); libero(s, 'fogli_1', 5.55, -3.7, -20); libero(s, 'scatole_medicinali', 3.35, -6.15, 15); libero(s, 'scatole_medicinali', 8.35, -6.35, 110)
# ---------------------------------------------------------------- radiologia
s = 'radiologia'
libero(s, 'tac', 3.72, -11.75, 90); libero(s, 'barella', 4.2, -14.15, 97); libero(s, 'separe', 4.75, -9.85, 12); muro(s, 's', 'negativoscopio', 8.75); muro(s, 's', 'scrivania', 8.75); libero(s, 'computer', 8.45, -7.98, 176, .745, passa=True); libero(s, 'computer', 9.1, -8.0, 194, .745, passa=True); libero(s, 'sedia', 8.6, -9.3, -160); libero(s, 'sgabello', 6.15, -10.75, 0); muro(s, 'o', 'monitor_parametri', -9.75); muro(s, 'n', 'scaffale_vuoto', 8.75); muro(s, 'n', 'schedario', 2.2); muro(s, 'n', 'schedario', 2.7); muro(s, 'n', 'schedario', 3.2)
libero(s, 'carrello_medico', 7.35, -13.35, 155); libero(s, 'sedia_rotelle', 7.85, -11.4, 130); libero(s, 'fogli_2', 5.6, -9.0, 30); libero(s, 'fogli_3', 7.7, -9.05, 200); libero(s, 'fogli_4', 3.9, -14.9, 0); libero(s, 'cestino', 7.75, -7.95); muro(s, 'e', 'orologio', -9.4, 2.3); libero(s, 'asta_flebo', 5.2, -12.55, 10); libero(s, 'cestino_rifiuti', 7.5, -15.65, 0); libero(s, 'sedia', 7.45, -14.85, 70, piega=86)
# ---------------------------------------------------------------- locale tecnico
s = 'caldaia'
libero(s, 'generatore', -8.6, -5.4, 90); muro(s, 'e', 'caldaia', -3.7, stacco=.33); muro(s, 's', 'quadro_elettrico', -4.05, 1.40); muro(s, 's', 'armadietto_spogliatoio', -3.05); muro(s, 'n', 'scaffale_vuoto', -4.35); muro(s, 'n', 'scaffale_vuoto', -3.35); libero(s, 'scatoloni', -9.05, -.85, 65); libero(s, 'condotto_aria', -4.75, -2.35, 34); muro(s, 'e', 'tubi_valvole', -5.75, 1.45); muro(s, 'o', 'tubi_dritti', -4.95 - 1.0, 1.9); muro(s, 'e', 'tubi_curva', -4.95 - .0, 1.6); libero(s, 'cestino', -7.45, -.5); libero(s, 'fogli_4', -6.6, -3.9, 70); libero(s, 'carrello_pulizie', -2.75, -5.95, 100); libero(s, 'sgabello', -6.75, -4.75, 0)
# ---------------------------------------------------------------- farmacia: scaffali svaligiati in fretta
s = 'farmacia'
for k, z in enumerate((-9.35, -10.35, -11.35, -12.35, -13.35)): muro(s, 'e', 'scaffale_vuoto' if k in (1, 4) else 'scaffale_farmacia', z)
for k, z in enumerate((-10.1, -11.1, -12.1)): libero(s, 'scaffale_farmacia' if k != 1 else 'scaffale_vuoto', -4.72, z, 90); libero(s, 'scaffale_vuoto' if k == 2 else 'scaffale_farmacia', -5.17, z, -90)
for k, z in enumerate((-8.35, -9.35, -10.35)): muro(s, 'o', 'scaffale_farmacia' if k else 'scaffale_vuoto', z)
muro(s, 'o', 'scaffale_farmacia', -14.75); libero(s, 'scaffale_vuoto', -7.65, -13.75, 24, alza=86); muro(s, 'n', 'scrivania', -3.55); libero(s, 'computer', -3.75, -15.5, 8, .745, passa=True); libero(s, 'sedia', -3.35, -14.55, 172); muro(s, 's', 'bombola_ossigeno', -8.95); muro(s, 's', 'bombola_ossigeno', -8.4); muro(s, 's', 'schedario', -3.75); libero(s, 'cestino', -4.6, -15.55)
libero(s, 'scatole_medicinali', -3.35, -10.7, 80); libero(s, 'scatole_medicinali', -6.35, -12.9, 10); libero(s, 'scatole_medicinali', -7.2, -10.3, 190); libero(s, 'scatole_medicinali', -3.5, -13.1, 250); libero(s, 'scatoloni', -7.35, -7.75, 170); libero(s, 'fogli_3', -5.0, -14.2, 30); libero(s, 'fogli_1', -7.4, -9.0, 60)
# ---------------------------------------------------------------- corridoio nord
s = 'trasversale'
libero(s, 'letto_disfatto', -2.75, -18.95, 86); libero(s, 'asta_flebo', -4.6 + .45, -17.75, 0); libero(s, 'barella', 2.95, -16.62, 93); muro(s, 's', 'sedie_attesa', -3.15); muro(s, 'n', 'carrello_medico', 3.55); libero(s, 'sedia_rotelle', 7.75, -17.0, 146); muro(s, 's', 'carrello_pulizie', -7.75); muro(s, 'n', 'distributore_acqua', -7.6); muro(s, 'n', 'estintore', 2.45, .95); muro(s, 'n', 'scatoloni', 8.15); libero(s, 'fogli_1', -4.1, -17.7, 15); libero(s, 'fogli_4', 5.0, -17.9, 200); libero(s, 'fogli_2', 1.6, -17.7, 0); libero(s, 'cestino', 4.45, -19.25); muro(s, 's', 'orologio', 4.45, 2.35); libero(s, 'cartello_bagnato', -8.6, -17.9, 100, alza=-80, passa=True); muro(s, 'n', 'monitor_parametri', -.55)
# ---------------------------------------------------------------- degenza: sei letti, uno spinto contro la porta
s = 'degenza'
for x, m, g in ((-8.75, 'letto_degenza', 0), (-6.1, 'letto_disfatto', 3), (-3.35, 'letto_degenza', 0)): libero(s, m, x, -28.7, g)
muro(s, 'n', 'monitor_parametri', -7.9); muro(s, 'n', 'monitor_parametri', -5.2); libero(s, 'asta_flebo', -7.82, -28.75, 20); libero(s, 'asta_flebo', -7.12, -28.75, 0); libero(s, 'asta_flebo', -4.42, -28.7, 0); libero(s, 'tenda_aperta', -7.42, -28.72, 90); libero(s, 'tenda_raccolta', -4.72, -28.72, -90); libero(s, 'comodino', -6.9, -29.6, 0); libero(s, 'comodino', -4.12, -29.6, 0); libero(s, 'comodino', -11.9, -28.1, 62, alza=-88)
libero(s, 'letto_degenza', -9.6, -20.9, 180); libero(s, 'letto_disfatto', -1.75, -20.95, 176); muro(s, 's', 'monitor_parametri', -8.7); libero(s, 'asta_flebo', -10.85, -20.35, 0); libero(s, 'comodino', -10.38, -19.98, 180); libero(s, 'comodino', -2.57, -20.0, 180); libero(s, 'comodino', -7.55, -19.99, 176); libero(s, 'tenda_raccolta', -11.6, -20.88, 90); libero(s, 'separe', -8.2, -21.6, 80); muro(s, 's', 'sgabello', -.55); libero(s, 'letto_disfatto', -6.7, -23.6, 128); libero(s, 'separe', -10.2, -24.35, 30, alza=86)
libero(s, 'sedia_rotelle', -2.15, -24.1, -52); libero(s, 'carrello_medico', -3.55, -25.45, 24); muro(s, 'e', 'armadietto_medicinali', -28.35); muro(s, 'e', 'bombola_ossigeno', -29.35); muro(s, 'e', 'lavandino', -26.98); libero(s, 'cestino_rifiuti', .5, -23.35, -90); libero(s, 'sedia', -9.95, -27.0, 190); libero(s, 'sedia', -5.05, -26.75, 70, alza=-88); libero(s, 'sedia', -8.05, -23.75, 200); libero(s, 'sgabello', -7.2, -26.4, 0); muro(s, 'e', 'quadretto_arma', -21.6, 1.45)
libero(s, 'fogli_1', -5.2, -21.9, 0); libero(s, 'fogli_3', -8.6, -25.2, 45); libero(s, 'fogli_4', -1.2, -22.6, 120); libero(s, 'scatole_medicinali', -.75, -27.3, 160); libero(s, 'cestino', -5.0, -28.95); libero(s, 'cestino', -3.0, -20.05); muro(s, 's', 'orologio', -6.9, 2.45); muro(s, 'o', 'televisore', -22.2 - 1.0, 2.35)
# ---------------------------------------------------------------- sala operatoria
s = 'operatoria'
libero(s, 'tavolo_operatorio', 5.5, -25.6, 0); libero(s, 'scialitica', 5.95, -25.35, 0, 3.2, passa=True); libero(s, 'monitor_parametri', 4.15, -27.05, 24); libero(s, 'carrello_medico', 7.55, -26.35, -72); libero(s, 'asta_flebo', 6.55, -27.2, 0); libero(s, 'sgabello', 4.05, -24.45, 0); libero(s, 'apparecchio_anestesia', 5.3, -28.6, 6); libero(s, 'carrello_strumenti', 4.35, -25.6, 84); muro(s, 's', 'lavandino', 2.35); muro(s, 's', 'lavandino', 3.4); muro(s, 'o', 'negativoscopio', -22.75); libero(s, 'defibrillatore', 8.62, -20.15, 180, 1.13, passa=True); libero(s, 'cestino_rifiuti', 4.45, -20.1, 180); libero(s, 'sgabello', 7.05, -23.35, 70, alza=84); muro(s, 'o', 'bombola_ossigeno', -28.35); muro(s, 'o', 'bombola_ossigeno', -27.85); muro(s, 'n', 'armadietto_medicinali', 2.75); muro(s, 'n', 'scaffale_farmacia', 8.6); muro(s, 'n', 'scaffale_vuoto', 7.6)
libero(s, 'barella', 3.05, -21.55, 74); libero(s, 'separe', 8.75, -22.6, 105); muro(s, 's', 'carrello_medico', 8.65); libero(s, 'cestino', 1.55, -29.35); libero(s, 'cestino', 8.7, -24.35); libero(s, 'scatole_medicinali', 7.1, -28.75, 0); libero(s, 'fogli_4', 4.3, -22.9, 60); muro(s, 'n', 'orologio', 5.0, 2.62); libero(s, 'asta_flebo', 6.9, -28.3, 80, alza=84)

# ---------------------------------------------------------------- cortile: l'ambulanza col vano verso l'ingresso, il lampione dove il guscio mette la luce
s = 'fuori'
libero(s, 'ambulanza', -2.6, 18.9, 10, -.1); libero(s, 'lampione', 4.63, 20.65, -159, -.1, scala=1.15)
for k in range(4): libero(s, 'siepe', -12.2 + 2 * k, 23.7, 180 * (k % 2), -.1)
for k in range(4): libero(s, 'siepe', 7.6 + 2 * k, 23.7, 180 * (k % 2), -.1)
for k in range(3): libero(s, 'muretto', 5.6 + 2 * k, 21.9, 180, -.1)

for i in mappa['interazioni']:
    if i['tipo'] == 'flebo': libero(i['stanza'] if 'stanza' in i else next(k for k, v in STANZE.items() if v['x0'] < i['x'] < v['x1'] and v['z0'] < i['z'] < v['z1']), 'flebo', i['x'], i['z'] + (.15 if i['id'] == 'fl_morfina' else 0), i['giro'])

# ---------------------------------------------------------------- controlli
def rett(x, z, giro, x0, z0, x1, z1):
    g = math.radians(giro); c, s_ = math.cos(g), math.sin(g); return np.array([(x + lx * c + lz * s_, z - lx * s_ + lz * c) for lx, lz in ((x0, z0), (x1, z0), (x1, z1), (x0, z1))])
def tocca(A, B, m=0.):
    fondo = 9
    for P in (A, B):
        for i in range(2):
            e = P[i + 1] - P[i]; n = np.array([-e[1], e[0]]) / (np.hypot(*e) or 1); a, b = A @ n, B @ n; d = min(a.max(), b.max()) - max(a.min(), b.min()); fondo = min(fondo, d)
            if d <= m: return 0
    return fondo
S = []
for a in arredi:
    for b in a.get('solidi', solidi(a['modello'])): y = 0 if 'solidi' in a else a.get('y', 0); S.append((a, rett(a['x'], a['z'], a['giro'], b[0], b[2], b[3], b[5]), b[1] + y, b[4] + y))
guai = []
for i, (a, A, y0, y1) in enumerate(S):
    x0, z0, x1, z1 = dentro(a['stanza']) if a['stanza'] != 'fuori' else (-24, -42, 22, 24.8); f = max(x0 - A[:, 0].min(), A[:, 0].max() - x1, z0 - A[:, 1].min(), A[:, 1].max() - z1)
    if f > .02: guai.append(f'{a["id"]} entra nel muro di {f:.2f} ({a["stanza"]})')
    for b, B, w0, w1 in S[i + 1:]:
        if b is not a and min(y1, w1) - max(y0, w0) > .02 and (d := tocca(A, B, .015)): guai.append(f'{a["id"]} e {b["id"]} si toccano di {d:.2f} ({a["stanza"]})')
def zona(nome, x, z, ux, uz, l, prof, da=0.):  # rettangolo libero davanti a un vano: (ux, uz) verso l'interno
    R = np.array([(x + ux * p + uz * t, z + uz * p - ux * t) for p, t in ((da, -l / 2), (da, l / 2), (prof, l / 2), (prof, -l / 2))])
    for a, A, y0, y1 in S:
        if y0 < 1.9 and (d := tocca(A, R, .03)): guai.append(f'{a["id"]} davanti a {nome} di {d:.2f}')
for o in AP:
    n = (0, 1) if o['asse'] == 'x' else (1, 0)
    if o['tipo'] in ('porta', 'varco'): zona(o['id'], o['x'], o['z'], *n, o['l'] + .1, 1.15, .1); zona(o['id'], o['x'], o['z'], -n[0], -n[1], o['l'] + .1, 1.15, .1)
    elif o['tipo'] == 'entrata': zona(o['id'], o['x'], o['z'], *o['dentro'], o['l'] + .2, 1.55, .15)
for i in mappa['interazioni']:
    g = math.radians(i['giro']); u = (math.sin(g), math.cos(g))
    if i['tipo'] != 'tavolo_operatorio': zona(i['id'], i['x'], i['z'], *u, .8, 1.25, {'distributore': .5, 'generatore': .6}.get(i['tipo'], .5))
zona('partenza', mappa['giocatore']['x'], mappa['giocatore']['z'] + .8, 0, -1, 1.6, 2.4)
# si passa dappertutto? griglia da 8 cm, ostacoli allargati di 36 cm (gli zombie)
L, R = .08, .36; X0, Z0, X1, Z1 = -13.5, -30.5, 10.5, 11.5; nx, nz = int((X1 - X0) / L), int((Z1 - Z0) / L); gx, gz = np.meshgrid(X0 + (np.arange(nx) + .5) * L, Z0 + (np.arange(nz) + .5) * L); pieno = np.ones((nz, nx), bool)
for s_ in STANZE.values(): x0, z0, x1, z1 = dentro(s_['id']); pieno[(gx > x0 + R) & (gx < x1 - R) & (gz > z0 + R) & (gz < z1 - R)] = False
for o in AP:
    if o['tipo'] in ('porta', 'varco'): w, p = o['l'] / 2 - R, .6; dx, dz = (w, p) if o['asse'] == 'x' else (p, w); pieno[(np.abs(gx - o['x']) < dx) & (np.abs(gz - o['z']) < dz)] = False
for a, A, y0, y1 in S:
    if y0 > 1.5 or y1 < .2: continue
    c, e, f = A.mean(0), A[1] - A[0], A[3] - A[0]; le, lf = np.hypot(*e), np.hypot(*f); u, v = np.abs(((gx - c[0]) * e[0] + (gz - c[1]) * e[1]) / le) - le / 2, np.abs(((gx - c[0]) * f[0] + (gz - c[1]) * f[1]) / lf) - lf / 2; pieno |= np.hypot(np.maximum(u, 0), np.maximum(v, 0)) < R
visto = np.zeros_like(pieno); coda = [(int((mappa['giocatore']['z'] - Z0) / L), int((mappa['giocatore']['x'] - X0) / L))]; visto[coda[0]] = True
while coda:
    j, i = coda.pop()
    for q in ((j + 1, i), (j - 1, i), (j, i + 1), (j, i - 1)):
        if 0 <= q[0] < nz and 0 <= q[1] < nx and not pieno[q] and not visto[q]: visto[q] = True; coda.append(q)
def arriva(nome, x, z, r):
    if not visto[np.hypot(gx - x, gz - z) < r].any(): guai.append('non si arriva a ' + nome)
for o in AP:
    if o['tipo'] == 'entrata': arriva(o['id'], o['x'] + o['dentro'][0] * .8, o['z'] + o['dentro'][1] * .8, .3)
for i in mappa['interazioni']: arriva(i['id'], i['x'], i['z'], 1.3)
chiuse = (~pieno & ~visto).sum() * L * L; vuoto = {k: visto[(gx > s_['x0']) & (gx < s_['x1']) & (gz > s_['z0']) & (gz < s_['z1'])].sum() * L * L for k, s_ in STANZE.items()}

mappa['arredi'] = arredi; json.dump(mappa, open(f'{G}/dati/mappa.json', 'w'), ensure_ascii=False, indent=1)
usati = sorted({a['modello'] for a in arredi}); json.dump({n: dict(solidi=[[round(v, 3) for v in b] for b in solidi(n)], suono=catalogo.get(n, {}).get('suono', 'metallo')) for n in usati}, open(f'{G}/dati/arredi.json', 'w'), separators=(',', ':'))
print(len(arredi), 'arredi,', len(usati), 'modelli; spazio dove si cammina (mq):', {k: round(float(v)) for k, v in vuoto.items()}, '; angoli chiusi %.1f mq' % chiuse); print('\n'.join(guai) or 'nessun problema')
