#!/usr/bin/env python3
# canale_descrizioni.py "Nome del canale" [uscita.md]
# Le dieci descrizioni del canale («Informazioni» in YouTube Studio → Personalizzazione) tra cui l'utente sceglie, col nome dentro.
# Regole: solo cose vere per i nostri video (fatti da fonti pubbliche, animazioni 3D al computer, voce sintetica dichiarata, niente immagini
# violente, niente immagini/musiche/loghi dei giochi e dei film di cui si parla), nessuna promessa di frequenza, nessuna frase del tipo
# «quello che nessuno ti racconta» (i fatti sono pubblici), e senza la parola «retroscena» (sta già nel nome di uno dei candidati). Il limite di YouTube è 1.000 caratteri: qui restano tutte sotto i 500.
# Le prime frasi contano di più: sono quelle che YouTube mostra nei risultati di ricerca.
import sys

NOME = sys.argv[1] if len(sys.argv) > 1 else 'Nome del canale'
USCITA = sys.argv[2] if len(sys.argv) > 2 else None

DESCRIZIONI = [
    ('Sobria (consigliata)',
     "{N} racconta il lato oscuro di videogiochi, film e cultura pop: scandali, cause legali e vicende dietro le quinte che hanno segnato le storie che amiamo. "
     "Solo fatti documentati da fonti pubbliche, senza immagini violente. Animazioni 3D create al computer e voce sintetica (AI). "
     "Iscriviti e scrivi nei commenti di cosa vuoi che parli nel prossimo video."),
    ('Misteriosa',
     "Dietro ogni grande storia c'è un fascicolo che nessuno apre. {N} lo apre: scandali, processi, licenziamenti e vicende dietro le quinte di videogiochi, film e cultura pop, "
     "raccontati con fatti documentati. Animazioni 3D e voce sintetica (AI). Iscriviti per non perdere il prossimo caso."),
    ('Diretta',
     "Scandali. Cause. Polemiche. {N} racconta il lato oscuro di ciò che ami: videogiochi, film e cultura pop. "
     "Fatti documentati, niente immagini violente. Animazioni 3D e voce sintetica (AI). Iscriviti e dimmi cosa raccontare nel prossimo video."),
    ('Con una domanda',
     "Cosa è successo davvero dietro le quinte dei videogiochi e dei film che conosci a memoria? {N} mette in fila date, documenti e fatti pubblici: "
     "scandali, processi, polemiche e licenziamenti. Animazioni 3D create al computer, voce sintetica (AI), fonti nella descrizione di ogni video. "
     "Iscriviti e scrivi nei commenti il prossimo caso."),
    ('Una storia alla volta',
     "Una storia alla volta, in pochi minuti: cosa è successo, quando e cosa dicono le fonti. {N} racconta il lato oscuro di videogiochi, film e cultura pop. "
     "Dove le versioni non coincidono lo diciamo. Animazioni 3D e voce sintetica (AI). Iscriviti."),
    ('Per chi gioca',
     "Per chi ama i videogiochi e vuole sapere cosa c'è dietro: scandali, polemiche, cause legali e vicende dello sviluppo. "
     "{N} comincia da GTA e continua con altri titoli e altri film cult. Fatti controllati su fonti pubbliche. "
     "Animazioni 3D e voce sintetica (AI). Iscriviti e vota il prossimo."),
    ('Cultura pop',
     "Videogiochi, film e cultura pop visti dal lato in ombra: le polemiche, i processi e le vicende che di solito restano nelle note a margine. "
     "{N} racconta solo fatti documentati, con tono sobrio e senza violenza esplicita. Animazioni 3D e voce sintetica (AI)."),
    ('Come lavoriamo',
     "Come lavoriamo: scegliamo una storia, controlliamo i fatti su fonti pubbliche (testate, atti, comunicati), scriviamo il racconto e lo mettiamo in scena "
     "con animazioni 3D create al computer e voce sintetica (AI). Non usiamo immagini, musiche o loghi dei giochi e dei film di cui parliamo. "
     "{N}: il lato oscuro di videogiochi, film e cultura pop."),
    ('Con l\'invito ai commenti',
     "Ogni video di {N} finisce con una domanda per te: quale storia vuoi nel prossimo? Scandali, cause e polemiche di videogiochi, film e cultura pop, "
     "raccontati con fatti documentati. Animazioni 3D e voce sintetica (AI). Iscriviti e scrivi il tuo caso nei commenti."),
    ('Breve',
     "Il lato oscuro di ciò che ami: scandali, cause e polemiche di videogiochi, film e cultura pop. Fatti documentati, animazioni 3D, voce sintetica (AI)."),
]

righe = [f'# Le dieci descrizioni del canale «{NOME}»', '',
         'Da incollare in YouTube Studio → Personalizzazione → Profilo → Descrizione (il limite è 1.000 caratteri: sono tutte più corte). '
         'Si può cambiare quando vuoi. Non scrivere in descrizione l\'email di lavoro: va nel campo apposito «Informazioni di contatto».', '']
for i, (titolo, testo) in enumerate(DESCRIZIONI, 1):
    t = testo.replace('{N}', NOME)
    assert len(t) <= 1000, (i, len(t))
    righe += [f'## {i} · {titolo} ({len(t)} caratteri)', '', t, '']
out = '\n'.join(righe)
if USCITA:
    open(USCITA, 'w', encoding='utf-8').write(out)
    print('scritto', USCITA, f'({len(DESCRIZIONI)} descrizioni)')
else:
    print(out)
