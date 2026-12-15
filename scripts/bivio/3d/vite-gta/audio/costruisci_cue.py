#!/usr/bin/env python3
# costruisci_cue.py  ->  audio/cue.json
# I suoni e la musica del film «Il lato oscuro di GTA», legati alle PAROLE della voce (assets/parole.json), non alle inquadrature:
# ogni cue è «a quale parola, quale suono, quanti dB sotto la voce». I gesti importanti (timbro, martelletto, lucchetto, flash, chiave, accendino)
# stanno sulla parola che li racconta. Regole della regia: effetti di norma 14–22 dB sotto la voce, i colpi forti al massimo 10 dB sotto,
# i letti d'ambiente 22–30 dB sotto (ref «medio»). Livelli: vedi l'intestazione di mix_gta.py.
import os, re, json
B = os.path.dirname(os.path.abspath(__file__)); V = os.path.join(B, '..')
P = json.load(open(os.path.join(V, 'assets', 'parole.json')))                       # [inizio, fine, parola, riga]
def norm(w): return re.sub(r"[«»“”\"'’.,:;!?()\-–]", '', w.lower())
def w(riga, parola, k=1):                                                              # inizio della k-esima occorrenza di «parola» nella riga
    n = 0
    for s, e, p, r in P:
        if r == riga and norm(p) == norm(parola):
            n += 1
            if n == k: return s
    raise KeyError((riga, parola, k))
def we(riga, parola, k=1):                                                             # fine della parola
    n = 0
    for s, e, p, r in P:
        if r == riga and norm(p) == norm(parola):
            n += 1
            if n == k: return e
    raise KeyError((riga, parola, k))

C = []; sez = ['']
def sezione(nome): sez[0] = nome
def ev(t, nome, db, **kw):                                                             # un suono in un istante (ref picco)
    c = dict(t=round(t, 3), file=f'sfx/{nome}.mp3', gain_db=db, nota=f'{sez[0]}: {kw.pop("nota", nome)}'); c.update(kw); C.append(c)
def letto(t0, t1, nome, db, fin=1.2, fout=2.0, **kw):                                  # un ambiente continuo da t0 a t1 (ref medio, si ripete se serve)
    c = dict(t=round(t0, 3), file=f'sfx/{nome}.mp3', gain_db=db, dur=round(t1 - t0, 3), ref='medio', loop=True, fade_in=fin, fade_out=fout, nota=f'{sez[0]}: letto {kw.pop("nota", nome)}'); c.update(kw); C.append(c)
def serie(nome, tempi, dbs, **kw):                                                     # lo stesso suono più volte (dbs: un numero o una lista)
    for i, t in enumerate(tempi): ev(t, nome, dbs[i] if isinstance(dbs, (list, tuple)) else dbs, **kw)

# =============================================================== HOOK (0–11) — la camera d'albergo di notte
sezione('hook')
letto(0.0, 11.6, 'stanza_notte', -27, fin=0.5, fout=1.5, nota='camera di notte')
letto(0.0, 7.9, 'tv_statica', -29, fin=0.3, fout=0.8, nota='televisore senza segnale')
ev(1.0, 'tastiera_a', -22, ss=0.0, dur=5.3, fade_in=0.05, fade_out=0.5, nota='il ragazzo scrive (diciassette anni... rubato i filmati)')
ev(w(0, 'chiavetta') + 0.05, 'usb', -15, nota='chiavetta inserita')
ev(w(0, 'televisione'), 'tv_statica', -21, dur=1.3, fade_in=0.05, fade_out=0.5, nota='il televisore sfarfalla')
ev(w(0, 'polizia') - 0.5, 'sirena_lontana2', -23, ss=4.0, dur=6.0, fade_in=2.2, fade_out=2.0, pan=-0.4, nota='sirena che si avvicina (e la polizia)')
ev(w(0, 'sapeva') - 0.1, 'passi_moquette', -20, ss=0.0, dur=2.6, fade_in=0.15, fade_out=0.3, nota='passi nel corridoio')
ev(we(0, "dov'era") - 0.35, 'sub_drop', -15, nota='«dov\'era»')
ev(11.0, 'whoosh_profondo', -20, nota='stacco verso l\'introduzione')

# =============================================================== INTRODUZIONE (11–27)
sezione('intro')
ev(w(1, 'grand'), 'sub_drop', -17, nota='titolo «Grand Theft Auto»')
ev(w(1, 'quattrocento') - 0.05, 'split_flap', -22, ss=0.0, dur=1.5, fade_in=0.05, fade_out=0.3, nota='contatore: quattrocento milioni')
ev(w(1, 'copie'), 'tasto', -19, nota='il contatore si ferma')
ev(w(1, 'giudice'), 'martelletto2', -15, nota='giudice')
ev(w(1, 'prime') - 0.2, 'paparazzi', -24, ss=1.5, dur=2.0, fade_in=0.05, fade_out=0.4, nota='prime pagine, flash')
ev(w(1, 'pagine') + 0.05, 'foglio_sbatte', -19, nota='il giornale sbattuto')
ev(w(1, 'scandali'), 'tonfo', -18, nota='scandali')
ev(w(1, 'violenza'), 'tonfo', -18, nota='violenza')
ev(w(1, 'licenziamenti'), 'tonfo', -17, nota='licenziamenti')
ev(w(1, 'oscuro') - 1.6, 'reverse_boom', -14, nota='«lato oscuro di GTA»: sale e colpisce su «oscuro»')
ev(w(1, 'oscuro'), 'impatto_profondo', -13, nota='«oscuro»')

# =============================================================== CAP. 1 — Dundee 1997 (28–60)
sezione('cap1 Dundee 1997')
letto(27.9, 61.2, 'server_hum', -27, nota='stanza dello studio / uffici')
ev(w(2, 'scozzese') - 0.8, 'tastiera_b', -23, ss=0.0, dur=2.4, fade_in=0.05, fade_out=0.4, nota='gli sviluppatori scrivono')
ev(w(2, 'inseguimenti') - 1.5, 'auto_passa', -21, ss=1.5, dur=3.3, pan=0.3, nota='inseguimento: l\'auto passa')
ev(w(2, 'inseguimenti') - 0.2, 'sirena_lontana', -27, ss=2.0, dur=3.0, fade_in=0.6, fade_out=1.0, pan=-0.5, nota='sirena dell\'inseguimento')
letto(w(2, 'camera') - 0.6, w(2, 'vendita') + 1.8, 'aula_attesa', -26, fin=1.0, fout=1.5, nota='Camera dei Lord: mormorio')
ev(w(2, 'vietarne') - 0.1, 'fogli', -23, ss=0.0, dur=1.6, fade_in=0.05, fade_out=0.3, nota='si discute di vietarlo')
ev(w(2, 'clifford') + 0.1, 'telefono_ufficio', -20, ss=0.0, dur=2.6, fade_in=0.03, fade_out=0.3, nota='Max Clifford: squilla il telefono')
ev(w(2, 'pubblicità') - 0.1, 'paparazzi', -24, ss=0.3, dur=2.0, fade_in=0.05, fade_out=0.4, nota='flash dei giornalisti')
ev(w(2, 'ingaggiato'), 'busta_scivola', -20, nota='l\'editore lo ingaggia (contratto)')
letto(w(2, 'per'), w(2, 'gratuita') + 0.6, 'folla_ondate', -28, fin=0.8, fout=1.0, ss=3.0, nota='rumore del clamore')
ev(w(2, 'gratuita') - 0.9, 'paparazzi', -24, ss=5.0, dur=2.0, fade_in=0.05, fade_out=0.4, nota='pubblicità gratuita: flash')
ev(w(2, 'scandalo'), 'sub_drop', -16, nota='il primo scandalo')
ev(w(2, "l'ultimo") - 0.1, 'riser3', -22, ss=1.0, dur=2.6, fade_in=0.8, fade_out=0.1, nota='«non sarebbe stato l\'ultimo»: sale')

# =============================================================== CAP. 2 — Vice City 2003 (62–78)
sezione('cap2 Vice City 2003')
ev(w(3, 'nel') - 0.25, 'whoosh_swirl', -21, nota='stacco: 2003')
letto(w(3, 'le') - 0.2, w(3, 'manifestazioni') + 0.9, 'megafono_haiti', -27, fin=1.2, fout=1.5, nota='comunità haitiane che protestano')
letto(w(3, 'protestarono') + 0.3, w(3, 'causa') + 0.6, 'protesta', -26, fin=1.5, fout=2.0, nota='manifestazioni in strada')
ev(w(3, 'causa'), 'martelletto2', -15, nota='la causa')
ev(w(3, 'cambiare') - 0.9, 'tastiera_b', -23, ss=2.0, dur=2.0, fade_in=0.05, fade_out=0.4, nota='cambiano il testo')
ev(w(3, 'frase') + 0.05, 'strappo', -21, ss=0.0, dur=1.6, fade_in=0.02, fade_out=0.3, nota='la frase viene tolta')

# =============================================================== LOOP 1 — il disco, la chiave, l'accendino (79–87)
sezione('loop1')
letto(78.7, 86.6, 'amb_slow', -27, fin=1.8, fout=1.8, ss=20.0, nota='sottofondo scuro')
ev(79.3, 'pendolo_tic', -26, ss=0.0, dur=5.9, fade_in=0.4, fade_out=0.15, nota='il tic-tac (resta nascosto: aspettiamo)')
ev(w(4, 'disco') + 0.1, 'cd_custodia', -20, ss=0.0, dur=1.6, nota='il disco')
ev(w(4, 'bastò') - 0.25, 'chiavi', -19, ss=0.0, dur=1.9, fade_in=0.05, fade_out=0.3, nota='la chiave')
ev(w(4, 'accenderlo') - 0.17, 'accendino', -13, nota='«accenderlo»: l\'accendino')

# =============================================================== CAP. 3 — Hot Coffee 2005 (87–137)
sezione('cap3 Hot Coffee 2005')
letto(87.4, 96.0, 'server_hum', -28, nota='il computer dell\'appassionato')
ev(w(5, 'appassionato') + 0.1, 'tastiera_a', -22, ss=0.0, dur=2.6, fade_in=0.05, fade_out=0.3, nota='scrive la modifica')
ev(w(5, 'online') + 0.15, 'mouse_click', -15, nota='«online»: pubblica')
ev(w(5, 'coffee') - 0.05, 'pop_messaggio', -17, nota='«Hot Coffee» compare')
ev(w(5, 'sblocca') - 1.0, 'lucchetto', -15, nota='«sblocca»: il lucchetto si apre')
ev(w(5, 'hacker') + 0.1, 'tastiera_b', -23, ss=0.0, dur=1.6, fade_in=0.05, fade_out=0.3, nota='gli «hacker» manomettono il codice')
ev(w(5, 'scrive') - 0.05, 'penna_scrive', -21, ss=0.0, dur=2.0, fade_in=0.03, fade_out=0.3, nota='l\'ente scrive un\'altra cosa')
ev(w(5, 'disco') + 0.05, 'cd_custodia', -21, ss=0.0, dur=1.6, nota='«già sul disco»')
serie('tasto', [w(5, 'tutte') + 0.15, w(5, 'tre') + 0.05, w(5, 'versioni') + 0.1], [-20, -19, -18], nota='le tre versioni')
ev(w(5, 'nascoste') + 0.05, 'lucchetto_corto', -14, nota='«nascoste»: il lucchetto si chiude')
ev(w(5, 'cancellate') - 0.1, 'impatto_profondo', -12, nota='«non cancellate»: il colpo')
ev(w(5, '20') + 0.05, 'carta_gira', -19, nota='20 luglio: pagina del calendario')
ev(w(5, 'solo') + 0.05, 'timbro2', -14, nota='«solo per adulti»: il bollino timbrato')
letto(w(5, 'grandi') - 0.2, w(5, 'venderlo') + 1.4, 'negozio', -27, fin=0.8, fout=1.5, nota='le catene tolgono il gioco')
ev(w(5, 'smettono') + 0.05, 'scatoloni', -18, nota='le scatole tolte dagli scaffali')
ev(w(5, 'smettono') + 0.5, 'transpallet', -23, ss=0.0, dur=2.2, fade_in=0.2, fade_out=0.5, nota='il carrello porta via le scatole')
ev(w(5, 'hillary') - 0.5, 'microfono_fischio', -24, dur=1.3, fade_out=0.3, nota='il microfono del senato')
ev(w(5, 'clinton') + 0.1, 'paparazzi', -23, ss=2.0, dur=2.6, fade_in=0.05, fade_out=0.5, nota='flash su Clinton')
ev(w(5, "un'indagine") + 0.05, 'fogli', -22, ss=2.0, dur=1.6, fade_in=0.05, fade_out=0.3, nota='indagine federale: carte')
ev(w(5, 'sospende') + 0.05, 'interruttore_grande', -16, nota='la produzione si ferma')
ev(w(5, 'settembre') + 0.05, 'carta_gira', -20, nota='settembre')
ev(w(5, 'rimette') + 0.5, 'scatoloni', -20, nota='il gioco torna in vendita')
ev(w(5, 'quel') - 0.3, 'tastiera_a', -23, ss=3.0, dur=1.6, fade_in=0.05, fade_out=0.3, nota='senza quel codice')
ev(w(5, 'finisce') + 0.05, 'busta_scivola', -21, nota='l\'indagine finisce')
ev(w(5, 'multa') - 0.05, 'timbro2', -13, nota='«senza multa»: ARCHIVIATO')

# =============================================================== CAP. 4 — Alabama, Bangkok, Corte Suprema (138–193)
sezione('cap4 accuse più gravi')
letto(137.6, 164.0, 'amb_slow', -27, fin=1.5, fout=2.5, ss=28.0, nota='sottofondo scuro')
ev(w(6, 'gravi') - 0.1, 'sub_drop', -14, nota='«accuse più gravi»')
letto(w(6, 'alabama') - 1.0, w(6, 'morte') - 0.2, 'polizia_stazione', -26, fin=1.2, fout=1.2, nota='commissariato di notte (Alabama)')
ev(w(6, 'arrestata') + 0.05, 'manette', -15, nota='la persona arrestata')
ev(w(6, 'poliziotti') - 0.3, 'polizia_radio', -24, nota='la radio della polizia')
ev(w(6, 'centralino') + 0.0, 'telefono_ufficio', -19, ss=0.0, dur=2.6, fade_in=0.03, fade_out=0.3, nota='al centralino: un telefono squilla')
ev(w(6, 'morte') - 0.05, 'sub_drop', -14, nota='«pena di morte»')
letto(w(6, 'avvocati') - 0.2, w(6, 'permise') + 0.3, 'aula_mormorio', -26, fin=0.9, fout=0.8, nota='tribunale: gli avvocati')
ev(w(6, 'permise'), 'martelletto2', -12, nota='il giudice non lo permise')
ev(w(6, 'causa') + 0.0, 'foglio_sbatte', -19, nota='le famiglie fanno causa')
letto(w(6, 'bangkok') - 1.4, w(6, 'tassista') + 1.0, 'bangkok_notte', -26, fin=1.2, fout=1.2, nota='Bangkok di notte')
ev(w(6, 'confessò') - 0.05, 'registratore_play', -17, ss=0.0, dur=0.6, fade_out=0.15, nota='il registratore (la confessione)')
ev(w(6, 'gioco', 3) - 0.2, 'registratore_play', -19, ss=0.0, dur=0.6, fade_out=0.15, nota='il registratore si ferma')
letto(w(6, 'distributore') + 0.3, w(6, 'thailandesi') + 1.0, 'negozio', -28, fin=0.8, fout=1.0, nota='i negozi thailandesi')
ev(w(6, 'ritirò') + 0.05, 'scatoloni', -17, nota='«GTA 4» ritirato dai negozi')
ev(w(6, 'negozi') + 0.1, 'scatoloni', -19, nota='negozi')
ev(w(6, 'commentò') - 0.5, 'telefono_ufficio', -21, ss=0.0, dur=2.6, fade_in=0.03, fade_out=0.3, nota='Rockstar non commenta: nessuno risponde')
ev(w(6, 'corte') + 0.0, 'scatti_aula', -26, ss=0.0, dur=5.0, fade_in=0.2, fade_out=0.8, nota='Corte Suprema: i fotografi')
letto(w(6, 'corte') - 0.2, w(6, 'minori') + 0.4, 'aula_attesa', -27, fin=0.8, fout=1.5, nota='Corte Suprema')
ev(w(6, 'annullò'), 'martelletto2', -13, nota='la legge è annullata')
ev(w(6, 'sette'), 'tonfo', -20, nota='sette giudici su nove')

# =============================================================== CAP. 5 — Australia 2014 (194–218)
sezione('cap5 Australia 2014')
ev(w(7, 'nel') - 0.3, 'whoosh_swirl', -21, nota='stacco: 2014')
letto(w(7, 'nel') - 0.1, w(7, 'violenza') + 0.5, 'australia_mattina', -26, fin=1.2, fout=2.0, nota='mattina in un quartiere australiano')
ev(w(7, 'lanciarono') + 0.5, 'tastiera_a', -23, ss=0.0, dur=2.0, fade_in=0.05, fade_out=0.3, nota='scrivono la petizione')
ev(w(7, 'contro') + 0.0, 'mouse_click', -15, nota='la petizione parte')
ev(w(7, 'raccolse') - 0.1, 'penna_scrive', -22, ss=0.0, dur=1.5, fade_in=0.03, fade_out=0.3, nota='le firme')
ev(w(7, 'quarantamila') - 0.3, 'split_flap', -22, ss=5.0, dur=1.6, fade_in=0.05, fade_out=0.3, nota='il contatore sale a 40.000')
ev(w(7, 'firme') + 0.0, 'tasto', -19, nota='40.000')
ev(w(7, '3') + 0.0, 'carta_gira', -19, nota='3 dicembre')
letto(w(7, 'catena') - 0.3, w(7, 'kmart') + 0.8, 'negozio', -27, fin=0.8, fout=1.5, nota='i negozi tolgono il gioco')
ev(w(7, 'smise') + 0.1, 'scatoloni', -18, nota='Target smette di venderlo')
ev(w(7, 'giorno') + 0.0, 'carta_gira', -19, nota='il giorno dopo')
ev(w(7, 'kmart') + 0.0, 'scatoloni', -19, nota='Kmart')
ev(w(7, 'petizione', 2) - 0.1, 'mouse_click', -16, nota='i fan firmano')
ev(w(7, 'sedicimila') - 0.3, 'split_flap', -23, ss=14.0, dur=1.5, fade_in=0.05, fade_out=0.3, nota='il contatore sale a 16.000')

# =============================================================== INVITO (218–224)
sezione('invito')
ev(217.9, 'tv_accende', -16, ss=0.3, nota='la TV si accende')
letto(218.8, 224.3, 'tv_statica', -29, fin=0.3, fout=0.6, nota='televisore')
ev(w(8, 'iscriviti') + 0.15, 'mouse_click', -14, nota='«iscriviti»')
ev(w(8, 'canale') + 0.15, 'pop_messaggio', -17, nota='iscrizione')
ev(w(8, 'arrivano') + 0.0, 'notifica', -18, nota='ne arrivano altri: la campanella')

# =============================================================== LOOP 2 + CAP. 6 — le mogli 2010 (224–264)
sezione('loop2 / cap6 le mogli 2010')
letto(223.8, 232.3, 'grilli_notte', -29, fin=1.5, fout=1.5, nota='sera in casa')
ev(w(9, 'giornalista') - 1.0, 'tastiera_b', -24, ss=1.0, dur=1.6, fade_in=0.05, fade_out=0.3, nota='(non) un giornalista')
ev(w(9, 'scritta', 2) + 0.0, 'penna_scrive', -21, ss=0.0, dur=2.2, fade_in=0.03, fade_out=0.3, nota='le mogli scrivono la lettera')
ev(w(10, 'gennaio') + 0.0, 'carta_gira', -18, nota='gennaio 2010')
letto(236.4, 258.8, 'server_hum', -28, fin=1.5, fout=2.5, nota='il blog / l\'ufficio di notte')
ev(w(10, 'blog') - 0.6, 'tastiera_a', -23, ss=2.0, dur=1.7, fade_in=0.05, fade_out=0.3, nota='il blog')
ev(w(10, 'compare') + 0.0, 'mouse_click', -15, nota='compare la lettera')
ev(w(10, 'lettera') + 0.05, 'pop_messaggio', -18, nota='la lettera appare')
ev(w(10, 'dodici') + 0.0, 'pendolo_tic', -23, ss=0.0, dur=3.5, fade_in=0.1, fade_out=0.4, nota='dodici ore di turno')
ev(w(10, 'giorni') + 0.0, 'carta_gira', -20, nota='sei giorni su sette')
ev(w(10, 'avvocato') - 0.6, 'telefono_ufficio', -22, ss=0.0, dur=2.6, fade_in=0.03, fade_out=0.3, nota='si rivolgono a un avvocato')
ev(w(10, 'mail') + 0.0, 'notifica', -17, nota='la mail interna')
ev(w(10, 'contesta') + 0.0, 'tastiera_a', -24, ss=5.0, dur=1.8, fade_in=0.05, fade_out=0.3, nota='Rockstar risponde')
ev(w(10, 'lettera', 2) + 0.0, 'busta_scivola', -20, nota='la lettera aperta')
ev(w(10, 'aiuto') + 0.0, 'pop', -22, nota='l\'aiuto')

# =============================================================== CAP. 7 — le «cento ore» (265–296)
sezione('cap7 cento ore 2018')
ev(w(11, 'ottobre') + 0.0, 'carta_gira', -18, nota='ottobre 2018')
ev(w(11, "un'intervista") + 0.0, 'registratore_play', -20, ss=0.0, dur=0.6, fade_out=0.15, nota='l\'intervista')
ev(w(11, 'cento') + 0.0, 'pendolo_tic', -22, ss=0.0, dur=3.0, fade_in=0.1, fade_out=0.4, nota='cento ore a settimana')
_pop = [w(11, 'web') - 0.05, w(11, 'web') + 0.12, w(11, 'web') + 0.27, w(11, 'si') + 0.0, w(11, 'si') + 0.15, w(11, 'infuria') - 0.05, w(11, 'infuria') + 0.1, w(11, 'infuria') + 0.25, w(11, 'infuria') + 0.4]
serie('pop_messaggio', _pop, [-21, -20, -20, -19, -19, -18, -18, -17, -16], nota='il web si infuria: i messaggi')
ev(w(11, 'chiarisce') - 0.4, 'sedia_scricchiola', -25, nota='Houser chiarisce')
ev(w(11, 'lavorare') + 0.0, 'tastiera_a', -24, ss=2.0, dur=1.5, fade_in=0.05, fade_out=0.3, nota='Rockstar assicura')
ev(w(11, 'affatto') - 0.05, 'sub_drop', -18, nota='«non erano affatto facoltativi»')
ev(w(11, 'facoltativi') + 0.0, 'timbro', -17, nota='facoltativi: timbro')

# =============================================================== CAP. 8 — Benzies 2016 (297–322)
sezione('cap8 Benzies 2016')
letto(296.8, 306.9, 'new_york_strada', -27, fin=1.2, fout=2.0, nota='New York dall\'alto')
ev(w(12, 'alti') + 0.0, 'ascensore_ding', -17, nota='i piani alti')
ev(w(12, 'cita') + 0.0, 'foglio_sbatte', -17, nota='cita in giudizio')
ev(w(12, 'giudizio') + 0.0, 'martelletto2', -14, nota='in giudizio')
ev(w(12, 'chiede') + 0.0, 'banconote', -22, ss=0.5, dur=3.4, fade_in=0.15, fade_out=1.4, nota='centocinquanta milioni di dollari')
ev(w(12, 'dollari') + 0.0, 'moneta', -19, nota='dollari')
ev(w(12, 'controcausa') + 0.0, 'foglio_sbatte', -16, nota='la controcausa')
letto(w(12, 'tribunale') - 0.4, w(12, 'altre') + 0.6, 'aula_attesa', -27, fin=1.0, fout=1.5, nota='il tribunale di New York')
ev(w(12, 'respinge') + 0.0, 'martelletto2', -12, nota='il tribunale respinge')

# =============================================================== LOOP 3 (323–329) — l'hacker, l'alba
sezione('loop3')
letto(322.7, 331.0, 'alba_uccelli', -26, fin=1.5, fout=2.5, nota='alba')
letto(w(13, "all'hacker") - 0.3, w(13, "dell'inizio") + 0.8, 'tv_statica', -31, fin=0.3, fout=0.8, nota='la TV dell\'inizio')
ev(w(13, "all'hacker") + 0.1, 'tastiera_a', -25, ss=0.0, dur=1.4, fade_in=0.05, fade_out=0.3, nota='richiamo: la tastiera')
ev(w(13, "dell'inizio") + 0.0, 'sirena_lontana', -29, ss=0.0, dur=3.0, fade_in=0.6, fade_out=1.2, pan=-0.5, nota='richiamo: la sirena')

# =============================================================== CAP. 9 — l'hotel 2022 (330–381)
sezione('cap9 hotel 2022')
ev(w(14, 'settembre') + 0.0, 'carta_gira', -18, nota='settembre 2022')
ev(w(14, 'lapsus') - 0.9, 'tastiera_b', -23, ss=3.0, dur=2.0, fade_in=0.05, fade_out=0.3, nota='il gruppo di hacker')
ev(w(14, 'arresto') + 0.0, 'manette', -14, nota='l\'arresto')
letto(w(14, 'alloggiava') - 0.3, w(14, 'chiavetta') + 1.0, 'albergo_amb', -27, fin=1.0, fout=2.0, nota='l\'hotel assegnato dalla polizia')
ev(w(14, 'hotel') - 0.6, 'passi_moquette', -21, ss=5.0, dur=2.0, fade_in=0.15, fade_out=0.3, nota='passi nel corridoio')
ev(w(14, 'polizia') + 0.2, 'serratura', -17, nota='la camera')
ev(w(14, 'polizia') - 0.1, 'polizia_radio', -26, nota='la polizia')
ev(w(14, 'telefono') + 0.0, 'phone_table', -22, ss=0.4, dur=1.1, fade_in=0.03, fade_out=0.2, nota='il telefono vibra')
ev(w(14, 'televisione') - 0.8, 'tv_accende', -15, ss=0.3, nota='la TV della camera si accende')
letto(w(14, 'televisione') + 0.1, w(14, 'chiavetta'), 'tv_statica', -27, fin=0.1, fout=0.4, nota='televisore')
ev(w(14, 'chiavetta') + 0.05, 'usb', -14, nota='la chiavetta nella TV')
letto(w(14, 'chiavetta') + 0.5, w(14, 'filmati') + 2.0, 'server_hum', -27, fin=0.8, fout=2.0, nota='sistemi di Rockstar')
ev(w(14, 'entrò') + 0.0, 'tastiera_b', -22, ss=5.0, dur=2.0, fade_in=0.05, fade_out=0.3, nota='entra nei sistemi')
ev(w(14, 'circa') - 0.1, 'split_flap', -23, ss=10.0, dur=1.6, fade_in=0.05, fade_out=0.3, nota='circa novanta')
serie('whoosh_aria', [w(14, 'novanta') + 0.5, w(14, 'filmati') + 0.2, w(14, 'gta') + 0.0], [-22, -21, -21], nota='i filmati escono')
letto(w(14, 'tribunale') - 0.3, w(14, 'dollari') + 0.6, 'aula_attesa', -28, fin=0.8, fout=1.2, nota='Rockstar in tribunale')
ev(w(14, 'dollari') + 0.0, 'moneta', -19, nota='cinque milioni di dollari')
ev(w(14, 'opera') + 0.0, 'martelletto2', -14, nota='la giuria stabilisce')
ev(w(14, 'ospedale') - 0.2, 'monitor_cuore', -26, ss=2.0, dur=4.2, fade_in=0.2, fade_out=0.8, nota='l\'ospedale sicuro')
ev(w(14, 'sicuro') + 0.2, 'porta_blindata', -13, nota='«ospedale sicuro»: la porta si chiude')
ev(w(14, '23') + 0.0, 'carta_gira', -19, nota='23 novembre')
ev(w(14, 'sentenza') + 0.0, 'martelletto2', -14, nota='nuova sentenza')
ev(w(14, 'sette') - 0.05, 'sub_drop', -13, nota='«sette anni»')
ev(w(14, 'conteggiato') - 0.7, 'pendolo_tic', -24, ss=0.0, dur=2.6, fade_in=0.1, fade_out=0.4, nota='il tempo già trascorso')
ev(w(14, 'rilascio') + 0.1, 'serratura', -15, nota='il rilascio: la serratura')
ev(w(14, 'arrivò') + 0.0, 'porta_cigola', -18, nota='la porta si apre')
letto(w(14, 'stesso') - 0.2, 384.2, 'alba_uccelli', -28, fin=1.5, fout=2.0, ss=3.0, nota='fuori: l\'aria aperta')
ev(w(14, 'stesso') + 0.0, 'passi_moquette', -22, ss=9.0, dur=2.0, fade_in=0.2, fade_out=0.8, nota='esce')

# =============================================================== CAP. 10 — i licenziamenti 2025 (382–406)
sezione('cap10 licenziamenti 2025')
ev(w(15, 'ottobre') + 0.0, 'carta_gira', -18, nota='ottobre 2025')
letto(383.9, 391.6, 'neon_hum', -29, fin=1.2, fout=1.5, nota='ufficio')
ev(w(15, 'licenzia') + 0.0, 'scatoloni', -16, nota='licenzia: le scatole')
ev(w(15, 'trenta') + 0.0, 'scatoloni', -19, nota='più di trenta')
ev(w(15, 'dipendenti') + 0.0, 'timbro', -15, nota='licenziati: timbro')
ev(w(15, 'diffuso') + 0.0, 'fogli', -23, ss=4.0, dur=1.6, fade_in=0.05, fade_out=0.3, nota='informazioni diffuse')
ev(w(15, 'riservate') + 0.0, 'timbro2', -14, nota='«riservate»: timbro')
letto(w(15, 'sindacato') - 0.2, w(15, 'nega') - 0.1, 'protesta', -26, fin=1.0, fout=0.6, ss=5.0, nota='il sindacato protesta')
ev(w(15, 'videogiochi') + 0.0, 'megafono', -24, ss=8.0, dur=3.5, fade_in=0.3, fade_out=0.8, nota='megafono del sindacato')
ev(w(15, 'nega') + 0.1, 'tonfo', -17, nota='Rockstar lo nega')
letto(w(15, 'glasgow') - 0.4, w(15, 'arrivata') + 0.6, 'aula_attesa', -27, fin=0.8, fout=1.8, nota='tribunale di Glasgow')
ev(w(15, 'sentenza') + 0.3, 'pendolo_tic', -22, ss=0.0, dur=3.2, fade_in=0.2, fade_out=0.6, nota='la sentenza non è ancora arrivata')

# =============================================================== CAP. 11 — il debutto 2026 (407–435)
sezione('cap11 debutto 2026')
letto(406.9, 421.6, 'folla_coda', -25, fin=1.5, fout=2.5, nota='la coda di notte')
ev(w(16, '19') + 0.0, 'carta_gira', -19, nota='19 novembre')
ev(w(16, 'uscito') - 3.4, 'riser3', -21, ss=0.9, dur=3.6, fade_in=1.8, fade_out=0.1, nota='sale fino a «è uscito GTA 6»')
ev(w(16, 'uscito') + 0.05, 'folla_urla', -16, nota='la folla esulta')
ev(w(16, 'uscito') + 0.2, 'stadio_folla', -29, ss=4.3, dur=5.0, ref='medio', abbassa=True, fade_in=0.4, fade_out=2.0, nota='il boato')
ev(w(16, 'venduto') - 0.2, 'split_flap', -21, ss=0.0, dur=3.0, fade_in=0.1, fade_out=0.2, nota='il contatore sale a 3,79 miliardi')
ev(w(16, 'venduto') + 0.2, 'banconote', -25, ss=0.5, dur=2.8, fade_in=0.2, fade_out=0.5, nota='i soldi')
ev(w(16, 'dollari') + 0.15, 'cassa', -15, nota='3,79 miliardi: la cassa')
ev(w(16, 'storia') - 0.1, 'teatro_applausi', -25, ss=0.0, dur=4.5, fade_in=0.5, fade_out=1.5, nota='il più grande debutto')
ev(w(16, 'circa') - 0.2, 'split_flap', -23, ss=4.0, dur=1.9, fade_in=0.1, fade_out=0.3, nota='2,4 miliardi')
ev(w(16, 'enorme') + 0.0, 'impatto_profondo', -13, nota='«resta enorme»')
ev(w(16, 'scandali') + 0.0, 'auto_passa', -24, ss=1.5, dur=3.3, pan=-0.3, nota='la serie va avanti')
ev(w(16, 'serie') + 0.0, 'sub_drop', -14, nota='«ha fermato la serie»')

# =============================================================== CHIAMATA ALL'AZIONE (436–454)
sezione('cta')
ev(w(17, 'oscuro') - 1.6, 'reverse_boom', -17, nota='«il lato oscuro di GTA»')
ev(w(17, 'oscuro') + 0.0, 'impatto_profondo', -15, nota='«oscuro»')
ev(w(17, 'scrivilo') + 0.2, 'tastiera_a', -23, ss=0.0, dur=1.6, fade_in=0.05, fade_out=0.3, nota='nei commenti')
serie('pop_messaggio', [w(17, 'commenti') - 0.1, w(17, 'commenti') + 0.2, w(17, 'commenti') + 0.5, w(17, 'videogioco') + 0.0], [-20, -19, -18, -19], nota='i commenti')
ev(w(17, 'iscriviti') + 0.1, 'mouse_click', -14, nota='«iscriviti»')
ev(w(17, 'perderlo') + 0.0, 'notifica', -16, nota='la campanella')
ev(447.6, 'sub_drop', -19, nota='chiusura')

# =============================================================== LA MUSICA (CC0: ../../musica/) — −16 LU sotto la voce (LUFS di ogni segmento), ma non più di «db_p» LU sotto la voce
# nella banda del parlato (−21 di norma, −19 per il piano e gli accordi, −18 per il culmine); +3 dB nelle pause; poi mix_gta.py la abbassa dove serve parola per parola
# archi_tensione: ostinato 18–37 e 57–95 s, culmine con tremoli 112–150 s, poi si spegne (193 s); accordi_scuri: «respira» ogni 16 s, ultimi 14 s = chiusura (si scartano);
# piano_inquietante: una nota al secondo, volume costante. I segmenti si sovrappongono con dissolvenze incrociate; la musica comincia dopo l'hook (7,4 s).
MUS = dict(db=-16, db_p=-21, pausa_db=3.0, segmenti=[
    dict(file='@musica/archi_tensione.mp3', t=7.4, ss=0.0, dur=150.0, fade_in=3.0, fade_out=3.0, liv=0.6, hp=85, nota='hook→Alabama: l\'ostinato sotto Vice City e Hot Coffee, il culmine sotto «accuse più gravi»'),
    dict(file='@musica/archi_tensione.mp3', t=154.4, ss=147.0, dur=45.0, fade_in=3.0, fade_out=4.0, liv=0.4, hp=85, nota='Bangkok, Corte Suprema, Australia: gli archi si spengono'),
    dict(file='@musica/piano_inquietante.mp3', t=195.0, ss=8.0, dur=70.0, fade_in=4.0, fade_out=4.0, liv=0.0, hp=80, db_p=-19, nota='Australia, invito, le mogli: il piano'),
    dict(file='@musica/accordi_scuri.mp3', t=261.5, ss=0.0, dur=70.0, fade_in=4.0, fade_out=4.0, liv=0.4, hp=70, db_p=-19, nota='cento ore e Benzies: l\'accordo che respira (il picco cade su «cento ore» e sui «centocinquanta milioni»)'),
    dict(file='@musica/archi_tensione.mp3', t=326.0, ss=57.0, dur=70.0, fade_in=4.0, fade_out=3.0, liv=0.6, hp=85, nota='l\'hacker, l\'hotel, la sentenza, i licenziamenti'),
    dict(file='@musica/archi_tensione.mp3', t=393.0, ss=128.0, dur=22.0, fade_in=3.0, fade_out=3.0, liv=0.6, hp=85, db=-15, db_p=-18, nota='il culmine sotto «è uscito GTA 6»'),
    dict(file='@musica/piano_inquietante.mp3', t=412.0, ss=40.0, dur=42.0, fade_in=3.0, fade_out=6.0, liv=0.0, hp=80, db_p=-19, nota='i numeri del debutto, la chiamata all\'azione, la chiusura'),
])

# =============================================================== RITOCCHI dopo la misura parola per parola (audio/controllo.py, 15/12)
# Dove un colpo cadeva su una parola debole di fine frase (voce a -28/-31 dB nella banda del parlato) restava a meno di 9 dB: si abbassa alla fonte,
# così la protezione automatica di mix_gta.py ha da fare il meno possibile. (t da, t a, pezzo del nome del file, dB da aggiungere)
RITOCCHI = [
    (300.4, 300.8, 'ascensore_ding', -4), (149.5, 149.9, 'telefono_ufficio', -3), (176.4, 176.9, 'telefono_ufficio', -2),
    (278.5, 280.5, 'pop_messaggio', -3), (441.5, 443.0, 'pop_messaggio', -2), (157.7, 158.1, 'martelletto2', -2), (136.2, 136.6, 'timbro2', -2),
    (111.6, 112.0, 'impatto_profondo', -1), (108.0, 109.3, 'tasto', -2), (412.1, 412.5, 'folla_urla', -2), (40.9, 41.4, 'fogli', -2),
    (14.5, 14.9, 'tasto', -2), (206.9, 207.3, 'tasto', -2),
]
for a, b, nome, d in RITOCCHI:
    k = [c for c in C if a <= c['t'] <= b and nome in c['file']]
    if not k: print('ritocco senza suono:', (a, b, nome, d))
    for c in k: c['gain_db'] = c['gain_db'] + d

json.dump(dict(durata=454.0, musica=MUS, suoni=sorted(C, key=lambda c: c['t']), protezione=dict(suoni=11.0, musica=15.0, max_suoni=12.0, max_musica=10.0)), open(os.path.join(B, 'cue.json'), 'w'), indent=1, ensure_ascii=False)
usati = sorted({c['file'].split('/')[-1][:-4] for c in C})
print(f'{len(C)} suoni, {len(usati)} file diversi; musica {len(MUS["segmenti"])} segmenti -> cue.json')
json.dump(usati, open(os.path.join(B, 'usati.json'), 'w'))
