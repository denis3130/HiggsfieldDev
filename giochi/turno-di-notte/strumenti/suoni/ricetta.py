# Ricetta dei suoni del gioco. Per ogni nome le varianti ('file'); per ogni variante i tratti di registrazione che la compongono:
# (numero di Freesound, da, a, {trattamenti di taglio.pezzo}). I tratti di una variante si sovrappongono, ognuno agganciato al suo attacco.
# Un ciclo è {'ciclo': [(numero, da, durata del giro, {trattamenti di taglio.ciclo, 'db': livello}), …]}: più registrazioni si sommano.

# Per ogni famiglia: forza = quanto deve suonare forte a un metro (LUFS sui 200 ms più forti; per i cicli la media), raggio = oltre questi metri
# non si sente (0 = suono senza posto), file = in quale mp3 finisce (così il gioco ne scarica cinque e non centinaia), peso = precedenza quando le voci sono troppe (0 sacrificabile … 3 mai), modifiche = testo per i crediti.
TAGLIO = 'tagliato sull\'attacco, filtrato, sfumato, punte smussate, volume pareggiato, a un canale'
TIPI = {
    'sparo':      dict(file='armi', forza=-9, raggio=60, kbps=112, peso=3, modifiche=TAGLIO + '; sovrapposto ad altre registrazioni'),
    'meccanica':  dict(file='armi', forza=-23, raggio=14, kbps=96, peso=3, modifiche=TAGLIO),
    'impatto':    dict(file='mondo', forza=-20, raggio=30, kbps=96, peso=1, modifiche=TAGLIO + '; sovrapposto ad altre registrazioni'),
    'passo':      dict(file='mondo', forza=-28, raggio=18, kbps=80, peso=1, modifiche=TAGLIO),
    'zombie':     dict(file='zombie', forza=-20, raggio=34, kbps=96, peso=2, modifiche=TAGLIO),
    'giocatore':  dict(file='corpo', forza=-24, raggio=12, kbps=96, peso=3, modifiche=TAGLIO),
    'testa':      dict(file='corpo', forza=-27, raggio=0, kbps=96, peso=3, modifiche=TAGLIO),
    'mondo':      dict(file='mondo', forza=-20, raggio=34, kbps=96, peso=2, modifiche=TAGLIO),
    'ambiente':   dict(file='fondi', forza=-38, raggio=16, kbps=80, peso=0, modifiche='chiuso ad anello con un incrocio, filtrato, volume pareggiato, a un canale'),
    'interfaccia': dict(file='corpo', forza=-28, raggio=0, kbps=96, peso=3, modifiche=TAGLIO),
    'eco':        dict(file='corpo', forza=0, raggio=0, kbps=128, peso=0, modifiche='tagliato, sfumato e usato come risposta all\'impulso della stanza'),
}

MECC = {'hp': 170}      # sotto, in quelle registrazioni, c'è solo il rombo della stanza
DOLCE = {**MECC, 'eq': [('alti', 7000, -4, .7)]}

def v(*pezzi, **altro): return {'pezzi': list(pezzi), **altro}

SUONI = {}

# ---- armi: spari ---------------------------------------------------------------------------------------------------------------------
# Corpo da registrazioni in un interno vero (ermfilm, 96 kHz), schiocco e coda da altri colpi veri, tonfo dai bassi di un'arma più grossa.
# Sotto i 40 Hz le registrazioni hanno solo la spinta dell'aria sul microfono: non si sente e mangia il volume, quindi si toglie; il peso sta fra 60 e 200.
CORPO = {'hp': 42, 'eq': [('bassi', 160, 5, .7), ('alti', 2500, 2, .7)]}; SCHIOCCO = (427592, 0, .05, {'db': -4, 'hp': 1500, 'esce': 35})
SUONI['pistola_sparo'] = dict(tipo='sparo', forza=-10, file=[
    v((162434, .37, .85, CORPO), SCHIOCCO, (427592, 0, 1.5, {'db': -8, 'hp': 500, 'esce': 400}), (162432, .88, 1.25, {'hp': 42, 'db': -3, 'lp': 170, 'esce': 120}), satura=4),
    v((162434, 1.55, 2.0, CORPO), SCHIOCCO, (427592, 0, 1.5, {'db': -9, 'hp': 500, 'tono': .97, 'esce': 400}), (162432, .88, 1.25, {'hp': 42, 'db': -3, 'lp': 160, 'tono': 1.04, 'esce': 120}), satura=4),
    v((162434, 2.53, 3.0, CORPO), SCHIOCCO, (427592, 0, 1.5, {'db': -8, 'hp': 500, 'tono': 1.03, 'esce': 400}), (162432, .88, 1.25, {'hp': 42, 'db': -4, 'lp': 170, 'tono': .97, 'esce': 120}), satura=4),
    v((162434, .37, .85, {**CORPO, 'tono': .96}), SCHIOCCO, (402789, 1.2, 2.0, {'db': -6, 'hp': 300, 'esce': 300}), (162432, .88, 1.25, {'hp': 42, 'db': -3, 'lp': 165, 'esce': 120}), satura=4),
])
SUONI['pompa_sparo'] = dict(tipo='sparo', forza=-7.5, file=[
    v((162431, .04, .7, CORPO), (159705, 0, .6, {'db': -2, 'lp': 110, 'hp': 36, 'esce': 250}), (231245, .5, 2.0, {'db': -10, 'hp': 180, 'esce': 700}), satura=5),
    v((162431, 1.8, 2.5, CORPO), (159707, 0, .6, {'db': -2, 'lp': 110, 'hp': 36, 'esce': 250}), (231245, 5.9, 7.5, {'db': -10, 'hp': 180, 'esce': 700}), satura=5),
    v((162431, 4.48, 5.05, CORPO), (159705, 0, .6, {'db': -2, 'lp': 105, 'hp': 36, 'tono': .95, 'esce': 250}), (231245, 7.9, 9.5, {'db': -10, 'hp': 180, 'esce': 700}), satura=5),
    v((162431, 5.5, 6.3, CORPO), (159707, 0, .6, {'db': -2, 'lp': 110, 'hp': 36, 'tono': 1.05, 'esce': 250}), (231245, .5, 2.0, {'db': -10, 'hp': 180, 'tono': .95, 'esce': 700}), satura=5),
])
SUONI['mitra_sparo'] = dict(tipo='sparo', forza=-12, file=[
    v((162435, 0, .32, {'hp': 50}), (427598, 0, .4, {'db': -5, 'hp': 700, 'esce': 200}), (162434, .37, .6, {'db': -9, 'hp': 200, 'tono': 1.12, 'esce': 120}), satura=3.5),
    v((162435, .78, 1.1, {'hp': 50}), (427598, 0, .4, {'db': -5, 'hp': 700, 'tono': 1.04, 'esce': 200}), (162434, 1.55, 1.8, {'db': -9, 'hp': 200, 'tono': 1.15, 'esce': 120}), satura=3.5),
    v((162435, 1.7, 2.02, {'hp': 50}), (427598, 0, .4, {'db': -5, 'hp': 700, 'tono': .97, 'esce': 200}), (162434, 2.53, 2.8, {'db': -9, 'hp': 200, 'tono': 1.13, 'esce': 120}), satura=3.5),
    v((162435, .78, 1.1, {'hp': 50, 'tono': 1.05}), (427598, 0, .4, {'db': -6, 'hp': 700, 'tono': 1.08, 'esce': 200}), (162434, .37, .6, {'db': -9, 'hp': 200, 'tono': 1.08, 'esce': 120}), satura=3.5),
])
SUONI['fucile_sparo'] = dict(tipo='sparo', forza=-9, file=[
    v((460851, a, b, {'hp': 42, 'eq': [('bassi', 150, 5, .7)]}), (427596, 0, 1.6, {'db': -8, 'hp': 150, 'tono': t, 'esce': 700}), (162431, .04, .4, {'db': -2, 'hp': 42, 'lp': 150, 'tono': t2, 'esce': 150}), satura=5)
    for a, b, t, t2 in ((0, .6, 1, 1.1), (.85, 1.45, .97, 1.15), (1.5, 2.05, 1.03, 1.08), (2.1, 2.75, .99, 1.12))
])

# ---- armi: meccanica -----------------------------------------------------------------------------------------------------------------
def scatti(tipo, i, tratti, forza=None, **o): return dict(tipo=tipo, file=[v((i, a, b, o)) for a, b in tratti], **({'forza': forza} if forza is not None else {}))

SUONI['pistola_vuota'] = dict(tipo='meccanica', forza=-28, file=[v((467183, 0, .2)), v((486226, .60, .78, MECC)), v((486226, 2.42, 2.6, MECC)), v((543928, .06, .36, MECC))])
# Negli innesti il clic cade a 0,02-0,07 s dall'inizio: così si aggancia al momento giusto dell'animazione.
SUONI['pistola_caricatore_via'] = scatti('meccanica', 162534, ((2.80, 3.05), (4.93, 5.25), (12.83, 13.03), (24.18, 24.36)), **DOLCE)
SUONI['pistola_caricatore_dentro'] = dict(tipo='meccanica', forza=-21, file=[v((427593, .4, .95, MECC)), v((607057, 1.5, 1.9, {**MECC, 'can': 's'})), v((607057, 5.45, 5.8, {**MECC, 'can': 's'})), v((607057, 7.65, 7.98, {**MECC, 'can': 's'}))])
SUONI['pistola_carrello'] = dict(tipo='meccanica', forza=-20, file=[v((162534, 1.26, 1.6, DOLCE)), v((162534, 11.5, 12.02, DOLCE)), v((162534, 21.5, 21.78, DOLCE)), v((427593, 1.45, 1.85, MECC))])
SUONI['mitra_vuota'] = dict(tipo='meccanica', forza=-28, file=[v((427603, .03, .2, {**MECC, 'tono': 1.12})), v((486226, 7.68, 7.82, MECC)), v((393732, 3.03, 3.2, {**MECC, 'tono': 1.12}))])
SUONI['mitra_caricatore_via'] = scatti('meccanica', 628694, ((1.63, 1.8), (7.56, 7.75)), **MECC)
SUONI['mitra_caricatore_dentro'] = dict(tipo='meccanica', forza=-21, file=[v((628694, 8.795, 9.05, MECC)), v((628694, 3.09, 3.25, MECC)), v((162430, 2.98, 3.12, {**MECC, 'esce': 70}))])
SUONI['mitra_carrello'] = dict(tipo='meccanica', forza=-20, file=[v((162430, .25, .55, MECC)), v((162430, 3.1, 3.4, MECC)), v((162430, 5.42, 5.7, MECC)), v((628694, 6.47, 7.05, MECC))])
SUONI['fucile_vuota'] = dict(tipo='meccanica', forza=-28, file=[v((427603, .03, .2, MECC)), v((393732, 3.03, 3.2, MECC)), v((427603, .03, .2, {**MECC, 'tono': .94}))])
SUONI['fucile_caricatore_via'] = scatti('meccanica', 393732, ((16.05, 16.3), (5.43, 5.65), (11.0, 11.3)), **MECC)
SUONI['fucile_caricatore_dentro'] = dict(tipo='meccanica', forza=-20, file=[v((427599, 1.95, 2.2, MECC)), v((393732, 6.84, 7.25, MECC)), v((393732, 16.6, 16.85, MECC))])
SUONI['fucile_carrello'] = dict(tipo='meccanica', forza=-19, file=[v((393732, .97, 1.55, MECC)), v((162535, 7.48, 7.95, MECC)), v((162535, 14.08, 14.4, MECC)), v((162535, 19.2, 19.65, MECC))])
SUONI['pompa_vuota'] = dict(tipo='meccanica', forza=-27, file=[v((508746, 4.55, 4.66, {**MECC, 'esce': 60})), v((508746, 4.55, 4.66, {**MECC, 'esce': 60, 'tono': .93})), v((486226, 7.68, 7.82, {**MECC, 'tono': .8}))])
SUONI['pompa_caricatore_via'] = dict(tipo='meccanica', file=[v((508746, 1.43, 1.75, MECC)), v((370344, 2.45, 2.72, {**MECC, 'esce': 70}))])
SUONI['pompa_caricatore_dentro'] = dict(tipo='meccanica', file=[v((508746, 2.605, 2.8, MECC)), v((508746, 2.605, 2.8, {**MECC, 'tono': .95}))])
SUONI['pompa_carrello'] = dict(tipo='meccanica', forza=-17, file=[v((508746, 15.7, 16.5, MECC)), v((370344, .03, .78, MECC))])
SUONI['pompa_pompa'] = dict(tipo='meccanica', forza=-17, file=[v((162533, .3, .75, MECC)), v((162533, 2.1, 2.6, {'hp': 400, 'esce': 90})), v((162533, 3.75, 4.2, MECC)), v((370344, 8.23, 8.77, MECC))])
SUONI['pompa_cartuccia'] = scatti('meccanica', 508746, ((9.93, 10.42), (12.03, 12.6), (13.86, 14.3)), forza=-22, esce=90, **MECC)

# Gli stessi movimenti divisi in andata e ritorno, per chi li vuole agganciare a due momenti diversi dell'animazione.
for arma, indietro, avanti in (
    ('pistola_carrello', ((162534, 1.27, 1.42), (162534, 11.5, 11.65), (162534, 21.52, 21.65), (427593, 1.51, 1.62)), ((162534, 1.475, 1.6), (162534, 11.945, 12.06), (162534, 21.66, 21.78), (427593, 1.685, 1.85))),
    ('mitra_carrello', ((628694, 6.56, 6.82), (628694, 6.56, 6.82, {'tono': 1.07})), ((162430, .335, .55), (162430, 3.17, 3.4), (162430, 5.5, 5.7), (628694, 6.93, 7.05))),
    ('fucile_carrello', ((393732, 1.0, 1.2), (162535, 19.25, 19.41)), ((393732, 1.38, 1.55), (162535, 7.72, 7.95), (162535, 14.1, 14.4), (162535, 19.42, 19.65))),
    ('pompa_pompa', ((162533, .32, .51), (162533, 2.185, 2.34), (162533, 3.76, 3.93), (370344, 8.23, 8.5)), ((162533, .5, .75), (162533, 2.34, 2.52), (162533, 3.93, 4.2), (370344, 8.5, 8.77))),
):
    for verso, tratti, forza in ((arma + '_indietro', indietro, -21), (arma + '_avanti', avanti, -19)):
        SUONI[verso] = dict(tipo='meccanica', forza=forza, file=[v((i, a, b, {'hp': 170, 'esce': 80, **(o[0] if o else {})})) for i, a, b, *o in tratti])

# ---- armi: quello che cade, che si estrae, che taglia ----------------------------------------------------------------------------------
SUONI['bossolo'] = scatti('meccanica', 507049, ((2.3, 3.2), (6.49, 7.4), (10.94, 11.7), (15.58, 16.4), (19.21, 20.0)), forza=-33, hp=400, esce=150)
SUONI['bossolo_pompa'] = scatti('meccanica', 147261, ((2.7, 3.45), (6.52, 7.3), (10.34, 11.1), (12.1, 12.9)), forza=-31, hp=200, esce=150)
# Un giro della pistola sul dito: il fruscio dell'aria, la pelle che striscia, il gioco dei pezzi. Chi chiama lo ripete a ogni giro e chiude con la presa.
SUONI['rotazione'] = dict(tipo='meccanica', forza=-33, file=[
    v((584394, a, b, {'entra': 15, 'esce': 45, 'attacco': False}), (559079, p, p + .3, {'db': -9, 'hp': 400, 'entra': 50, 'esce': 150, 'attacco': False}), (i, c, d, {'db': -8, 'hp': 700, 'dopo': r, 'esce': 60}))
    for a, b, p, i, c, d, r in ((5.23, 5.37, 1.2, 458873, .93, 1.25, .03), (5.85, 5.98, 3.6, 272394, 10.2, 10.34, .06), (6.46, 6.6, 13.5, 272394, 8.61, 8.88, .02), (4.64, 4.77, 16.8, 458873, 5.54, 5.75, .05))
])
SUONI['presa_guanto'] = dict(tipo='meccanica', forza=-28, file=[
    v((164499, .2, .42, {'hp': 120, 'esce': 80}), (272394, a, b, {'db': -10, 'hp': 500, 'esce': 60}), (559079, c, c + .3, {'db': -14, 'dopo': .02, 'entra': 20, 'esce': 150, 'attacco': False}), ) for a, b, c in ((8.61, 8.88, 1.2), (13.53, 13.71, 3.6), (7.42, 7.58, 13.5))
])
SUONI['stoffa'] = dict(tipo='meccanica', forza=-38, raggio=8, file=[v((555307, a, b, {'hp': 90, 'entra': 40, 'esce': 140, 'attacco': False})) for a, b in ((.2, .7), (1.84, 2.4), (3.44, 3.8), (12.9, 13.6))])
FERRO = {'hp': 150, 'esce': 120}
SUONI['caricatore_cade'] = dict(tipo='meccanica', forza=-25, raggio=18, file=[
    v((171620, .02, .58, FERRO), (377549, 1.19, 1.36, {'db': -7, 'hp': 300, 'esce': 60})), v((171620, .11, .58, {**FERRO, 'tono': .95}), (377549, 1.045, 1.18, {'db': -9, 'hp': 300, 'esce': 60})),
    v((171620, .355, .58, {**FERRO, 'tono': 1.05}), (171620, .11, .3, {**FERRO, 'db': -9, 'dopo': .14, 'tono': 1.1}), (377549, 1.19, 1.36, {'db': -9, 'hp': 300, 'esce': 60})),
])
SUONI['arma_cambia'] = dict(tipo='meccanica', forza=-27, file=[v((182270, 3.53, 4.4, {'hp': 260, 'esce': 120})), v((182270, 10.47, 11.4, {'hp': 260, 'esce': 120})), v((415304, .3, .95, {'hp': 120, 'esce': 120})), v((157087, .7, 1.34, {'hp': 160, 'entra': 40, 'esce': 80}))])
LAMA = {'entra': 12, 'esce': 110, 'attacco': False, 'tono': 1.35}
SUONI['coltello_fendente'] = dict(tipo='meccanica', forza=-26, file=[v((60004, 0, .3, {**LAMA, 'eq': [('alti', 1800, 5, .7)]})), v((74690, 0, .34, {**LAMA, 'eq': [('alti', 1800, 5, .7)]})), v((74689, 0, .32, {**LAMA, 'eq': [('alti', 1800, 5, .7)]}), (76417, 0, .3, {**LAMA, 'db': -9}))])
SUONI['coltello_colpo'] = dict(tipo='impatto', forza=-20, file=[
    v((365572, 32.5, 32.7), (157112, 1.62, 1.95, {'db': -8, 'dopo': .015, 'esce': 120}), (157020, .1, .35, {'db': -7, 'tono': 1.15})),
    v((365572, 16.52, 16.8, {'hp': 55, 'esce': 120}), (157020, 2, 2.3, {'db': -6, 'tono': 1.2, 'hp': 55, 'esce': 140}), (35213, .03, .2, {'db': -14, 'hp': 1500, 'esce': 80})),
    v((365572, 30.3, 30.5), (157112, 2.9, 3.25, {'db': -8, 'dopo': .015, 'esce': 120}), (157020, .95, 1.25, {'db': -7, 'tono': 1.12})),
    v((365572, 28, 28.2, {'hp': 60}), (198795, 0, .4, {'db': -8, 'dopo': .02, 'esce': 150})),
])

# ---- impatti dei colpi ----------------------------------------------------------------------------------------------------------------
SUONI['impatto_intonaco'] = dict(tipo='impatto', file=[
    v((145695, .05, .35, {'tono': .9}), (436463, 2.22, 2.42, {'db': -3}), (148140, 0, .45, {'db': -9, 'dopo': .03, 'hp': 200, 'esce': 200})),
    v((436463, 5.29, 5.62), (145693, 0, .3, {'db': -5}), (148140, 0, .45, {'db': -10, 'dopo': .05, 'hp': 200, 'tono': 1.1, 'esce': 200})),
    v((145693, 0, .3), (436463, 3.1, 3.35, {'db': -3, 'tono': .92}), (148140, 0, .45, {'db': -9, 'dopo': .02, 'hp': 200, 'tono': .92, 'esce': 200})),
    v((436463, 2.22, 2.42, {'tono': .94}), (145695, .05, .35, {'db': -4, 'tono': .8}), (148140, 0, .45, {'db': -8, 'dopo': .04, 'hp': 200, 'tono': 1.05, 'esce': 200})),
])
SUONI['impatto_piastrella'] = dict(tipo='impatto', file=[
    v((383720, .9, 1.6, {'esce': 200})), v((383720, 11.07, 11.38, {'esce': 120})), v((554367, 1.59, 2.03, {'esce': 120})), v((554367, 4.55, 5.08, {'esce': 120})),
    v((436463, 24.44, 24.9, {'hp': 60, 'esce': 150}), (378923, 5.41, 5.75, {'db': -5, 'dopo': .03})),
    v((436463, 41.6, 42.0, {'hp': 60, 'esce': 150}), (378923, 7.58, 7.88, {'db': -5, 'dopo': .02})),
])
SUONI['impatto_metallo'] = dict(tipo='impatto', file=[
    v((182240, .1, .43, {'esce': 160}), (237444, 0, .4, {'db': -9, 'esce': 250})), v((182240, 2.63, 3.0, {'esce': 180}), (237438, 0, .3, {'db': -8, 'esce': 150})),
    v((182240, 6.08, 6.75, {'esce': 300}), (237444, 0, .3, {'db': -10, 'tono': .9, 'esce': 150})), v((182240, 14.5, 14.92, {'esce': 200}), (237438, 0, .3, {'db': -10, 'tono': 1.1, 'esce': 150})),
])
SUONI['impatto_legno'] = dict(tipo='impatto', file=[
    v((400654, .03, .2), (237448, 0, .13, {'db': -4})), v((400654, 2.97, 3.14), (237447, 0, .08, {'db': -4})),
    v((400654, 7.03, 7.3), (319223, 0, .13, {'db': -3})), v((319227, .04, .3), (237448, 0, .13, {'db': -5, 'tono': .88}), (400654, 1.11, 1.3, {'db': -3})),
])
SUONI['impatto_vetro'] = dict(tipo='impatto', forza=-18, file=[
    v((977, 0, .9, {'esce': 400})), v((978, 0, 1.0, {'esce': 400})), v((979, 0, 1.0, {'esce': 400})), v((521340, .03, .7, {'esce': 350})),
])
SUONI['impatto_stoffa'] = dict(tipo='impatto', forza=-23, file=[
    v((388021, .41, .7, {'esce': 120})), v((388035, .26, .55, {'esce': 120, 'hp': 50}), (185543, .2, .5, {'db': -8})), v((185543, .2, .5, {'esce': 120}), (388035, .26, .5, {'db': -4, 'tono': 1.15})),
])
SUONI['impatto_plastica'] = dict(tipo='impatto', file=[
    v((151466, 1.13, 1.38, {'esce': 80})), v((151466, 0, .2, {'esce': 60}), (160106, 0, .25, {'db': -8, 'esce': 150})), v((151466, 1.13, 1.38, {'tono': 1.14, 'esce': 80}), (160106, 0, .2, {'db': -10, 'tono': .85, 'esce': 120})),
])
SUONI['impatto_carta'] = dict(tipo='impatto', forza=-23, file=[v((369746, 1.12, 1.4, {'esce': 90})), v((369746, 15.08, 15.4, {'esce': 90})), v((369746, 20.55, 20.85, {'esce': 90})), v((487829, .04, .45, {'esce': 120}))])
SUONI['impatto_linoleum'] = dict(tipo='impatto', forza=-22, file=[
    v((145693, 0, .2, {'lp': 5000}), (388035, .26, .5, {'db': -3}), (369746, 15.08, 15.3, {'db': -6})),
    v((436463, 2.22, 2.42, {'lp': 4500}), (388021, .41, .65, {'db': -3}), (148140, 0, .3, {'db': -14, 'dopo': .03, 'hp': 300, 'esce': 150})),
    v((145693, 0, .2, {'lp': 5000, 'tono': .85}), (388035, .26, .5, {'db': -3, 'tono': .9}), (369746, 1.12, 1.35, {'db': -6})),
])
SUONI['impatto_carne'] = dict(tipo='impatto', forza=-19, file=[
    v((157020, .1, .35, {'hp': 45}), (157112, 18.92, 19.24, {'db': -4, 'esce': 90}), (237445, 0, .07, {'db': -6, 'tono': 1.3})),
    v((157020, .95, 1.25, {'hp': 45}), (198795, 0, .45, {'db': -4, 'esce': 150}), (159661, .22, .4, {'db': -8})),
    v((157020, 2, 2.3, {'hp': 45}), (157112, 1.66, 1.98, {'db': -4, 'esce': 90}), (159655, .08, .25, {'db': -8})),
    v((388035, .26, .5, {'hp': 45, 'tono': 1.1}), (157112, 9.86, 10.2, {'db': -4, 'esce': 90}), (237445, 0, .07, {'db': -5, 'tono': 1.15})),
])
SUONI['colpo_testa'] = dict(tipo='impatto', forza=-15, raggio=40, peso=2, file=[
    v((159650, 1.6, 1.88), (176549, 0, .42, {'db': -5, 'dopo': .008, 'esce': 200}), (157020, .1, .35, {'db': -5})),
    v((181133, 11.12, 11.3), (198795, 0, .5, {'db': -3, 'dopo': .012, 'esce': 200}), (157020, .95, 1.25, {'db': -4})),
    v((159648, .65, .9), (159655, .08, .3, {'db': -4, 'dopo': .01}), (176549, 0, .42, {'db': -8, 'dopo': .02, 'tono': 1.12, 'esce': 200}), (157020, 2, 2.3, {'db': -5})),
    v((181133, 12.62, 13.0), (176549, 0, .42, {'db': -6, 'dopo': .015, 'tono': .92, 'esce': 200}), (237439, 0, .15, {'db': -5})),
])

# ---- passi (sturmankin: le stesse scarpe su pavimenti veri) -----------------------------------------------------------------------------
def passi(i, inizi, durata=.26, **o): return [v((i, t, t + durata, {'hp': 45, 'esce': 90, **o})) for t in inizi]

SUONI['passo_linoleum'] = dict(tipo='passo', file=passi(272505, (1.35, 2.83, 3.58, 4.32)) + passi(272515, (3.93, 5.39)))
SUONI['passo_piastrella'] = dict(tipo='passo', forza=-27, file=passi(555868, (.03, 5.39, 7.4, 11.4, 13.61, 14.71), .24))
SUONI['passo_cemento'] = dict(tipo='passo', forza=-27, file=passi(272249, (1.8, 4.27, 4.97, 5.78)) + passi(272253, (2.48, 3.25)))

# ---- zombie: attori veri, uomini e donne. Ogni zombie del gioco li suona poi un po' più in basso o più in alto -------------------------------
def versi(forza, *tratti, **o): return dict(tipo='zombie', forza=forza, file=[v((t[0], t[1], t[2], {'hp': 75, 'entra': 12, 'esce': 180, **o, **(t[3] if len(t) > 3 else {})})) for t in tratti])

SUONI['z_fermo_m'] = versi(-26, (196718, .1, 2.6), (169843, .9, 2.4, {'esce': 300}), (196721, .2, 3.6, {'hp': 90}), (341526, 3.96, 6.48), (341526, 86.6, 89.5), (169842, 0, 1.55))
SUONI['z_cammina_m'] = versi(-23, (157027, .1, 2.6, {'esce': 350}), (157124, 50.29, 52.6, {'esce': 300}), (157124, 67.3, 69.9, {'esce': 300}), (157124, 28.0, 30.6, {'esce': 300}), (181375, .1, 2.7), (213835, 18.95, 21.55, {'esce': 300}))
SUONI['z_insegue_m'] = versi(-17, (181369, .05, 3.3), (341528, 15.7, 18.0), (341528, 20.9, 24.5), (341528, 32.4, 35.3, {'esce': 300}), (181374, .5, 2.0), (449562, .26, 3.15))
SUONI['z_attacca_m'] = versi(-14, (341523, 5, 6.9), (341523, 11.35, 13), (341523, 24.7, 26.2), (341523, 17.45, 19.4, {'esce': 350}), (213509, 3.4, 4.3), (277472, 5.54, 7.6, {'esce': 300}))
SUONI['z_colpito_m'] = versi(-19, (181068, .54, .95), (181068, 3.2, 3.73), (181068, 7.46, 7.97), (181068, 15.61, 16.24), (157131, 63.34, 63.9), (157131, 66.68, 67.28), esce=90)
SUONI['z_muore_m'] = versi(-17, (213835, 38.62, 43.93, {'esce': 500}), (181373, .05, 4.46, {'esce': 500}), (341526, 139.79, 144.46, {'esce': 500}), (277472, .42, 4.52, {'esce': 500}))

DONNA = {'hp': 110, 'tono': .92}
SUONI['z_fermo_f'] = versi(-26, (213848, .05, 2.55), (213848, 8.95, 11.5), (213848, 16.2, 18.2), (238644, 1.95, 3.0), (319341, 1.64, 3.4), **DONNA)
SUONI['z_cammina_f'] = versi(-23, (213848, 4.12, 5.88), (213848, 13.76, 15.53), (213848, 6.42, 8.47), (213848, 20.38, 21.59), (238644, 4.0, 5.05), (347349, 10.77, 11.71), **DONNA)
SUONI['z_insegue_f'] = versi(-17, (179345, .09, 1.7), (179345, 1.8, 2.45), (432762, .1, 1.6), (238644, 21.7, 22.7), (238644, 24.8, 25.5), (213848, 2.81, 3.8), **DONNA)
SUONI['z_attacca_f'] = versi(-14, (432763, .23, 1.7, {'esce': 250}), (347349, 2.06, 3.01), (347349, 3.65, 4.53), (347349, 5.46, 6.38), (238644, 9.25, 9.95), (238644, 11.3, 12.2), **DONNA)
SUONI['z_colpito_f'] = versi(-19, (213848, 19.5, 20.06), (347349, 8.46, 8.75), (347349, 9.29, 10.09), (238644, 7.5, 8.1), (238644, 17.8, 18.3), (338267, 1.5, 1.8), **{**DONNA, 'esce': 90})
SUONI['z_muore_f'] = versi(-17, (277473, .23, 2.6, {'esce': 400}), (319341, 5.24, 8.6, {'esce': 400}), (347349, 6.9, 7.83), (432763, .23, 3.04, {'esce': 500}), **DONNA)

SUONI['atterra'] = dict(tipo='giocatore', forza=-23, file=[v((555868, a, a + .3, {'esce': 120}), (346695, .12, .42, {'db': -7, 'tono': t})) for a, t in ((17.25, 1.1), (19.1, 1.2), (20.79, 1.05), (22.55, 1.15))])
SUONI['z_passo'] = dict(tipo='zombie', forza=-31, raggio=18, peso=1, file=[       # strascicati: la suola striscia, poi il tallone
    v((555868, a, b, {'db': -3, 'tono': t, 'esce': 170}), (i, c, d, {'dopo': r, 'hp': 45, 'esce': 60})) for a, b, t, i, c, d, r in (
        (26.08, 26.45, .85, 272505, 2.83, 3.05, .2), (27.03, 27.45, .88, 272505, 4.32, 4.55, .24), (28.04, 28.4, .82, 272515, 5.39, 5.62, .22), (29.03, 29.36, .85, 272505, 1.35, 1.58, .19), (30.82, 31.15, .8, 272515, 3.93, 4.16, .21))
])

# ---- giocatore -------------------------------------------------------------------------------------------------------------------------
FIATO = {'entra': 60, 'esce': 140, 'attacco': False, 'hp': 90}
SUONI['respiro_corsa'] = dict(tipo='giocatore', forza=-33, file=[v((554907, a, b, FIATO)) for a, b in ((.98, 1.98), (2.02, 3.0), (3.04, 4.02), (4.12, 5.15))])
SUONI['cuore'] = dict(tipo='testa', file=[v((524486, a, a + .5, {'attacco': False, 'entra': 25, 'esce': 60, 'eq': [('campana', 160, 7, .8)]})) for a in (.13, .87, 1.6)])
SUONI['ferito'] = dict(tipo='giocatore', forza=-20, file=[v((29617, .1, .62, {'esce': 120}), (157020, .1, .35, {'db': -5})), v((29618, .12, .95, {'esce': 120}), (157020, .95, 1.25, {'db': -5})), v((29619, .04, .62, {'esce': 120}), (157020, 2, 2.3, {'db': -5}))])
SUONI['morte'] = dict(tipo='giocatore', forza=-18, file=[v((166124, .42, 2.4, {'esce': 300}), (346692, .46, .95, {'db': -2, 'dopo': 1.55, 'esce': 150})), v((345456, .06, 1.0, {'esce': 200}), (346692, .46, .95, {'db': -2, 'dopo': .8, 'tono': .95, 'esce': 150}))])
SUONI['fischio'] = dict(tipo='testa', forza=-34, file=[v((349501, .06, 5.6, {'hp': 4500, 'eq': [('campana', 2680, -18, 1.5)], 'tono': .9, 'entra': 200, 'esce': 3000, 'attacco': False}))])

# ---- zombie che cadono e che entrano -----------------------------------------------------------------------------------------------------
SUONI['z_corpo_a_terra'] = dict(tipo='zombie', forza=-20, raggio=26, peso=1, file=[
    v((235701, 13.66, 14.12, {'esce': 120}), (346692, .46, .95, {'db': -1, 'esce': 150})), v((235701, 29.0, 29.36, {'esce': 120}), (346695, .12, .45, {'db': -1, 'esce': 120})),
    v((235701, 47.06, 47.46, {'esce': 120}), (346692, .46, .95, {'db': -1, 'tono': .9, 'esce': 150})), v((261294, .28, 1.2, {'esce': 200}), (346695, .12, .45, {'db': -4, 'dopo': .24, 'tono': .95, 'esce': 120})),
])
SUONI['asse_strappata'] = dict(tipo='mondo', forza=-18, file=[
    v((329496, 2.28, 2.78, {'hp': 150, 'db': -5, 'esce': 150}), (569459, .04, .45, {'dopo': .2, 'esce': 120})), v((329496, 16.86, 17.5, {'hp': 150, 'db': -5, 'esce': 150}), (569460, .02, .6, {'dopo': .3, 'esce': 150})),
    v((329496, 5.25, 5.75, {'hp': 150, 'db': -5, 'esce': 150}), (569463, .02, .6, {'dopo': .24, 'esce': 150})), v((569688, .14, 1.0, {'esce': 200}), (329496, 17.92, 18.3, {'hp': 150, 'db': -7, 'dopo': .1, 'esce': 120})),
])
SUONI['asse_cade'] = dict(tipo='mondo', forza=-19, file=[v((400643, a, b, {'esce': 200})) for a, b in ((.17, 1.05), (4.03, 4.65), (8.81, 9.5), (10.58, 11.3))])
SUONI['asse_inchiodata'] = dict(tipo='mondo', forza=-18, file=[      # l'asse che batte sul telaio, poi due martellate
    v((400643, 3.55, 3.85, {'db': -7, 'esce': 100}), (118341, a, b, {'dopo': .17, 'hp': 50, 'esce': 120})) for a, b in ((.89, 1.41), (1.85, 2.41), (2.93, 3.45), (3.62, 4.14))])
SUONI['vetro_rotto'] = dict(tipo='mondo', forza=-14, raggio=45, file=[
    v((371094, .22, 1.3, {'esce': 300}), (978, 0, 1.15, {'db': -7, 'dopo': .02, 'esce': 400})), v((979, 0, 1.6, {'esce': 500}), (521340, .03, .75, {'db': -5, 'dopo': .12, 'esce': 300})), v((977, 0, 1.2, {'esce': 400}), (371094, .22, 1.3, {'db': -6, 'tono': .9, 'dopo': .05, 'esce': 300})),
])
SUONI['passo_vetro'] = dict(tipo='passo', forza=-26, raggio=22, file=[v((594542, a, b, {'hp': 60, 'esce': 120})) for a, b in ((3.83, 4.2), (5.24, 5.62), (6.48, 6.85))] + [v((490083, a, b, {'esce': 120})) for a, b in ((6.27, 6.5), (11.34, 11.75), (13.88, 14.2))])

# ---- mondo -------------------------------------------------------------------------------------------------------------------------------
SUONI['porta_apre'] = dict(tipo='mondo', forza=-20, file=[v((555815, .1, 1.3, {'hp': 45, 'esce': 150})), v((555815, 1.85, 3.3, {'hp': 45, 'esce': 150})), v((555815, 4.1, 4.95, {'hp': 45, 'esce': 150}))])
SUONI['porta_doppia'] = dict(tipo='mondo', forza=-18, raggio=40, file=[       # il maniglione, poi l'altra anta
    v((557348, 1.05, 1.9, {'hp': 40, 'esce': 300}), (557348, 6.85, 7.6, {'hp': 40, 'db': -3, 'dopo': .13, 'esce': 300})), v((341176, .12, 1.6, {'hp': 45, 'esce': 700}), (557348, 1.05, 1.9, {'hp': 40, 'db': -3, 'dopo': .16, 'esce': 300})),
    v((473797, .42, 1.4, {'hp': 45, 'esce': 300}), (473797, 1.75, 2.5, {'hp': 45, 'db': -2, 'dopo': .15, 'esce': 300})),
])
SUONI['porta_metallo'] = dict(tipo='mondo', forza=-17, raggio=45, file=[      # la maniglia che stride, la porta che batte sul fermo
    v((238891, 0, .81, {'hp': 60, 'esce': 200}), (341176, 15.85, 17.6, {'hp': 38, 'db': -1, 'dopo': .42, 'esce': 900})), v((341176, 4.5, 6.1, {'hp': 45, 'esce': 700}), (569555, 3.15, 3.75, {'hp': 35, 'db': -2, 'dopo': .4, 'esce': 200})),
])
SUONI['corrente_su'] = dict(tipo='mondo', forza=-16, raggio=60, file=[      # la leva del quadro, poi i tubi che si accendono uno dopo l'altro
    v((451933, .18, .7, {'hp': 40, 'esce': 200}), (125064, .22, 1.75, {'hp': 90, 'db': -9, 'dopo': .35, 'esce': 120}), (104960, .4, 1.9, {'hp': 150, 'db': -11, 'dopo': .75, 'esce': 500}), (383486, 1.98, 5.2, {'hp': 70, 'db': -9, 'dopo': 1.05, 'esce': 1500})),
])
SUONI['generatore_avvio'] = dict(tipo='mondo', forza=-14, raggio=60, file=[v((169940, .05, 7.0, {'hp': 40, 'entra': 40, 'esce': 1800, 'attacco': False}))])
SUONI['neon_sfarfallio'] = dict(tipo='mondo', forza=-32, raggio=14, peso=1, file=[
    v((125064, .22, 1.75, {'hp': 90, 'esce': 150})), v((104960, .4, 1.8, {'hp': 150, 'esce': 400})), v((131156, 16.0, 17.6, {'hp': 150, 'esce': 200})), v((49590, 6.0, 7.1, {'hp': 90, 'esce': 250})),
])
SUONI['flebo'] = dict(tipo='mondo', forza=-24, raggio=16, file=[v((67285, 4.05, 5.6, {'hp': 150, 'esce': 400}), (554907, 4.12, 5.15, {'hp': 90, 'db': -3, 'dopo': .9, 'entra': 60, 'esce': 150, 'attacco': False}))])
SUONI['monitor_bip'] = dict(tipo='mondo', forza=-28, raggio=22, file=[v((61792, .9, 1.25, {'entra': 2, 'esce': 15}))])
SUONI['monitor_piatto'] = dict(tipo='mondo', forza=-30, raggio=22, file=[v((61792, 110, 114, {'entra': 5, 'esce': 250, 'attacco': False}))])
SUONI['goccia'] = dict(tipo='mondo', forza=-34, raggio=14, kbps=80, peso=0, file=[v((121546, a - .06, a + .5, {'esce': 200, 'hp': 200})) for a in (2.75, 7.87, 13.4, 18.9, 24.4)])
SUONI['tuono'] = dict(tipo='mondo', forza=-24, raggio=400, kbps=80, peso=1, file=[
    v((101934, 2.9, 10.6, {'lp': 1600, 'entra': 120, 'esce': 2500, 'attacco': False})), v((195529, 6.2, 14.4, {'lp': 1600, 'entra': 500, 'esce': 2500, 'attacco': False})), v((465314, 1.5, 9.3, {'lp': 1800, 'entra': 60, 'esce': 2500, 'attacco': False})),
])
SUONI['sirena_lontana'] = dict(tipo='mondo', forza=-40, raggio=400, kbps=80, peso=0, file=[v((23750, 8.2, 24.6, {'lp': 2200, 'hp': 200, 'entra': 3000, 'esce': 4000, 'attacco': False})), v((337099, 1, 16.8, {'lp': 2200, 'hp': 250, 'entra': 3000, 'esce': 4000, 'attacco': False}))])
SUONI['distributore_gira'] = dict(tipo='mondo', forza=-22, raggio=26, file=[v((153422, .75, 2.5, {'hp': 60, 'esce': 200}), (153419, 1.05, 4.6, {'db': -3, 'dopo': .5, 'entra': 250, 'esce': 500, 'attacco': False}))])
SUONI['distributore_cade'] = dict(tipo='mondo', forza=-18, raggio=26, file=[v((84710, 5.7, 7.3, {'esce': 300})), v((153422, 16.4, 17.2, {'esce': 200}))])
SUONI['tavolo'] = dict(tipo='mondo', forza=-20, raggio=26, file=[v((345090, .2, 4.3, {'esce': 150}), (209003, 0, .5, {'dopo': 3.3, 'db': 0, 'esce': 150}))])

SUONI['neon_ronzio'] = dict(tipo='ambiente', forza=-31, raggio=9, file=[{'ciclo': [(637727, 9.8, 4.0, {'hp': 85, 'lp': 9000})]}])
SUONI['generatore_ciclo'] = dict(tipo='ambiente', forza=-24, raggio=30, file=[{'ciclo': [(169940, 20.4, 6.0, {'hp': 40, 'incrocio': 1})]}])
SUONI['notte'] = dict(tipo='ambiente', forza=-33, raggio=0, file=[{'ciclo': [(537767, 55, 20.0, {'hp': 35, 'incrocio': 2}), (459146, 8, 20.0, {'hp': 60, 'incrocio': 2, 'db': -9, 'tono': .8})]}])
SUONI['pioggia'] = dict(tipo='ambiente', forza=-34, raggio=0, file=[{'ciclo': [(81818, 10, 20.0, {'hp': 60, 'incrocio': 2})]}])

# ---- codice rosso: barella, ambulanza, radio, cuore, voci ------------------------------------------------------------------------------------
# Barella: il carrello di un corridoio d'ospedale vero (67287). Ambulanza: un furgone diesel fermo che poi se ne va (102858), portellone e sportello veri, sirena di Roma.
SUONI['barella_ruote'] = dict(tipo='ambiente', forza=-25, raggio=18, file=[{'ciclo': [(67287, 13.2, 3.6, {'hp': 70, 'incrocio': .5})]}])
SUONI['barella_presa'] = dict(tipo='mondo', forza=-27, raggio=14, file=[v((67287, 1.4, 1.8, {'hp': 140, 'esce': 120})), v((67287, 31.2, 31.5, {'hp': 140, 'esce': 120}))])
SUONI['barella_sblocca'] = dict(tipo='mondo', forza=-20, raggio=22, file=[v((451933, .14, .5, {'hp': 90, 'esce': 120}), (67287, 1.28, 1.9, {'hp': 120, 'db': -5, 'dopo': .16, 'esce': 200}))])
SUONI['barella_urto'] = dict(tipo='mondo', forza=-16, raggio=30, file=[
    v((67287, 33.33, 33.95, {'hp': 60, 'esce': 220}), (346695, .1, .45, {'db': -5, 'esce': 120})), v((67287, 12.3, 12.95, {'hp': 60, 'esce': 250}), (346695, .1, .45, {'db': -4, 'tono': 1.08, 'esce': 120})),
    v((67287, 28.07, 28.65, {'hp': 60, 'esce': 250}), (346695, .1, .45, {'db': -4, 'tono': .94, 'esce': 120}))])
SUONI['ambulanza_motore'] = dict(tipo='ambiente', forza=-24, raggio=34, file=[{'ciclo': [(102858, 2.5, 2.8, {'hp': 40, 'incrocio': .5})]}])
SUONI['ambulanza_apre'] = dict(tipo='mondo', forza=-19, raggio=34, file=[v((398460, .5, 3.0, {'hp': 50, 'esce': 900}))])
SUONI['ambulanza_chiude'] = dict(tipo='mondo', forza=-14, raggio=40, file=[v((138398, .45, 2.0, {'hp': 45, 'esce': 300}), (322923, .18, 1.2, {'hp': 40, 'db': -1, 'dopo': 1.22, 'esce': 350}))])
SUONI['ambulanza_parte'] = dict(tipo='mondo', forza=-15, raggio=60, file=[v((102858, 5.5, 13.5, {'hp': 40, 'entra': 250, 'esce': 2500, 'attacco': False}))])
SUONI['ambulanza_sirena'] = dict(tipo='mondo', forza=-20, raggio=120, kbps=80, file=[v((123085, .6, 9.5, {'hp': 260, 'entra': 700, 'esce': 3500, 'attacco': False}))])
SUONI['radio_apre'] = dict(tipo='testa', forza=-29, file=[v((321906, 0, .158, {'hp': 300, 'esce': 12}))])
# Allarme del monitor: il tono continuo di un cardiografo vero, a tre colpi e due colpi come fanno gli apparecchi quando c'è pericolo.
SUONI['monitor_allarme'] = dict(tipo='mondo', forza=-25, raggio=26, file=[v(*[(61792, 131, 131.13, {'entra': 5, 'esce': 14, 'attacco': False, 'dopo': t}) for t in (0, .2, .4, .78, .98)])])
# Defibrillatore: la ricarica vera di un flash (stesso condensatore, stesso fischio che sale) dopo lo scatto, e il corpo che sobbalza.
SUONI['defibrillatore'] = dict(tipo='mondo', forza=-15, raggio=34, file=[v((125326, .98, 1.16, {'hp': 120, 'esce': 60}), (346695, .1, .5, {'db': 0, 'lp': 1800, 'esce': 150}), (125326, 1.5, 4.3, {'hp': 2600, 'db': -17, 'dopo': .16, 'entra': 120, 'esce': 500, 'attacco': False}))])
SUONI['urlo'] = dict(tipo='zombie', forza=-10, raggio=70, peso=3, file=[v((222537, 0, 2.3, {'hp': 200, 'esce': 650}), (432762, .1, 1.6, {'db': -7, 'tono': 1.1, 'esce': 400}))])
# Salta la corrente: lo scatto del quadro e una ventola che si ferma.
SUONI['corrente_giu'] = dict(tipo='mondo', forza=-15, raggio=400, peso=3, file=[v((451933, 1.55, 2.6, {'hp': 40, 'esce': 300}), (395881, 7.2, 12.6, {'hp': 45, 'db': -6, 'entra': 20, 'esce': 3200, 'attacco': False}))])
SUONI['compagno_ferito_m'] = dict(tipo='zombie', forza=-20, raggio=30, file=[v((404327, a, b, {'hp': 80, 'esce': 90})) for a, b in ((.14, .5), (.64, 1.12), (1.48, 2.12), (2.7, 3.3))])
SUONI['compagno_ferito_f'] = dict(tipo='zombie', forza=-20, raggio=30, file=[v((277562, .33, .78, {'hp': 120, 'esce': 110})), v((333267, .02, .5, {'hp': 120, 'esce': 100})), v((345045, 4.62, 5.02, {'hp': 120, 'esce': 80}))])
SUONI['paziente_m'] = dict(tipo='zombie', forza=-19, raggio=34, file=[v((319341, .12, 1.0, {'hp': 80, 'esce': 150})), v((319341, 3.98, 4.62, {'hp': 80, 'esce': 120})), v((404327, 3.74, 4.3, {'hp': 80, 'esce': 110}))])
SUONI['paziente_f'] = dict(tipo='zombie', forza=-19, raggio=34, file=[v((345045, 12.1, 12.95, {'hp': 120, 'esce': 220})), v((345045, 6.9, 7.5, {'hp': 120, 'esce': 120})), v((345045, 5.15, 5.6, {'hp': 120, 'esce': 110}))])

# ---- interfaccia ---------------------------------------------------------------------------------------------------------------------------
SUONI['punti'] = dict(tipo='interfaccia', forza=-31, file=[v((457207, .2, .35, {'hp': 500, 'esce': 60})), v((457207, .48, .63, {'hp': 500, 'esce': 60}))])
SUONI['tocco'] = dict(tipo='interfaccia', forza=-31, file=[v((278204, .01, .13, {'hp': 150, 'esce': 50}))])
SUONI['acquisto'] = dict(tipo='interfaccia', forza=-24, file=[v((201159, .05, 1.3, {'hp': 120, 'esce': 500}))])
SUONI['negato'] = dict(tipo='interfaccia', forza=-27, file=[v((104530, .05, .8, {'hp': 90, 'esce': 150})), v((104531, .05, .9, {'hp': 90, 'esce': 150}))])
SUONI['carte'] = dict(tipo='interfaccia', forza=-27, file=[v((426815, .86, 1.3, {'hp': 200, 'esce': 160})), v((426815, 2.84, 3.3, {'hp': 200, 'esce': 160}))])
SUONI['ondata_inizio'] = dict(tipo='interfaccia', forza=-20, file=[v((349379, 25.7, 32.2, {'tono': .8, 'esce': 4000}), (73678, 0, 4.5, {'tono': .74, 'db': -7, 'esce': 3000}))])
SUONI['ondata_fine'] = dict(tipo='interfaccia', forza=-24, file=[v((73678, 0, 4.6, {'tono': .94, 'lp': 1500, 'entra': 8, 'esce': 2500}))])

# ---- risposte all'impulso: come rispondono stanze vere a un colpo secco ---------------------------------------------------------------------
SUONI['eco_corridoio'] = dict(tipo='eco', file=[v((579116, .03, 1.7, {'hp': 60, 'eq': [('alti', 2500, 4, .7)], 'esce': 400}))])
SUONI['eco_stanza'] = dict(tipo='eco', file=[v((585738, 0, 1.0, {'hp': 60, 'eq': [('alti', 2500, 3, .7)], 'esce': 250}))])
SUONI['eco_sala'] = dict(tipo='eco', file=[v((43109, 0, .95, {'hp': 60, 'eq': [('alti', 2500, 5, .7), ('bassi', 220, 5, .7)], 'esce': 250}))])
