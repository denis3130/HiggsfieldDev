# Graph Report - HiggsfieldDev  (2026-12-16)

## Corpus Check
- 277 files · ~433,063 words
- Verdict: corpus is large enough that graph structure adds value.
- Unclassified: 24 file(s) not represented in the graph (top: .ttf 17, .bin 3, (none) 2)

## Summary
- 2164 nodes · 4633 edges · 104 communities (98 shown, 6 thin omitted)
- Extraction: 97% EXTRACTED · 3% INFERRED · 0% AMBIGUOUS · INFERRED: 125 edges (avg confidence: 0.92)
- Token cost: 0 input · 0 output

## Graph Freshness
- Built from commit: `80e88e4a`
- Run `git rev-parse HEAD` and compare to check if the graph is stale.
- Run `graphify update .` after code changes (no API cost).

## Community Hubs (Navigation)
- ep5/film.js
- ep1/film.js
- ep4/film.js
- numpy
- converti_corpo.py
- subprocess
- tex
- mano_mesh.js
- config.yaml
- ep3/film.js
- nonna-porta/lib/motion.js
- personaggi/lib/motion.js
- cena-prova/lib/motion.js
- env
- cast/lib/motion.js
- ep1-prova/lib/motion.js
- mat
- cena3/film.js
- adulti.js
- ref_lib_gl_js
- process_source
- gabbia/film.js
- test_core.py
- voce.py
- ep2/film.js
- corpo_mesh.js
- auto_mesh.js
- json
- V
- ltx_video.py
- guida_short.py
- esterno_set.js
- cena-prova/film.js
- prova_carta/film.js
- personaggi/lib/gl.js
- prova_ep3/film.js
- pittura.py
- cantina.js
- nonna-porta/film.js
- nonna-porta/sets/personaggi.js
- cena-prova/sets/personaggi.js
- ep1-prova/film.js
- personaggi/sets/personaggi.js
- pipeline.py
- three
- ep1-prova/lib/gl.js
- prova_ep4/film.js
- __main__.py
- run
- prova_balcone/film.js
- prova_mesh/film.js
- cena-prova/lib/gl.js
- nonna-porta/lib/gl.js
- Il testimone
- avvolgiPollice
- sequenza
- La voce nel bosco
- Baby Monitor
- clamp
- stack_short.py
- creators
- IL BIVIO — bibbia della serie (formato obbligatorio per ogni storia)
- Nono piano
- L'ultima corsa
- REPARTO 7
- USCITA 13
- Il paese che dorme
- Il Bunker
- SEGNALE
- La casa della nonna
- Il Traghetto
- scheda_moglie/film.js
- bosco.js
- Il Bivio — come si produce un episodio (tutto gratis, in locale, senza Higgsfield)
- ep2/mix.py
- ep3/mix.py
- gabbia/mix.py
- prova_corpo/film.js
- llm.py
- dedupe.py
- voce_chatterbox.py
- prova_ada/film.js
- prova_set2/film.js
- manoMesh
- casa.js
- nonna.js
- discover
- cast4/film.js
- youtube_discovery.py
- GTA 6 Auto-Clipper
- cena-prova/sets/cucina.js
- r
- draw
- personaggi/sets/cucina.js
- Il Bivio — Storia 1: "La voce nel bosco" (bozza da concordare con l'utente)
- La nonna
- cuci_voce.py
- La gabbia
- _lines_for
- corsaScala
- tempi.cjs
- init
- mix.sh

## God Nodes (most connected - your core abstractions)
1. `V()` - 88 edges
2. `add()` - 58 edges
3. `mat()` - 54 edges
4. `tex()` - 53 edges
5. `rnd()` - 47 edges
6. `sfera()` - 38 edges
7. `tra()` - 35 edges
8. `process_source()` - 33 edges
9. `ombre()` - 32 edges
10. `testimone()` - 30 edges

## Surprising Connections (you probably didn't know these)
- `2. Voce: Chatterbox multilingue (MIT), ONNX, senza torch` --references--> `prepara()`  [INFERRED]
  data/horror/PRODUZIONE.md → scripts/bivio/voce.py
- `Preferenze di lavoro` --references--> `collo_snello()`  [INFERRED]
  CLAUDE.md → scripts/bivio/3d/cast/sets/corpi/converti_corpo.py
- `Episodio 3 de «Il testimone» (28/11): «Senza sirene», il ramo B (porti il video ai carabinieri)` --references--> `maresciallo()`  [INFERRED]
  scripts/bivio/3d/LEGGIMI.md → scripts/bivio/3d/cast/sets/adulti.js
- `Preferenze di lavoro` --references--> `tuGabbia()`  [INFERRED]
  CLAUDE.md → scripts/bivio/3d/cast/sets/adulti.js
- `Preferenze di lavoro` --references--> `ferito()`  [INFERRED]
  CLAUDE.md → scripts/bivio/3d/cast/sets/adulti.js

## Import Cycles
- None detected.

## Communities (104 total, 6 thin omitted)

### Community 0 - "ep5/film.js"
Cohesion: 0.05
Nodes (61): altezzaScala(), alzaFoto(), ANSIA, BOCCA, cammina(), carta(), carte(), CHUNKS (+53 more)

### Community 1 - "ep1/film.js"
Cohesion: 0.06
Nodes (62): aTerra(), BAULE, BOCCA, BORSA_FIANCO, BORSA_SUPINA, borsaK(), cartaA(), carte() (+54 more)

### Community 2 - "ep4/film.js"
Cohesion: 0.06
Nodes (55): altezzaScala(), ANSIA, BOCCA, cammina(), carta(), carte(), CHUNKS, chunks() (+47 more)

### Community 3 - "numpy"
Cohesion: 0.08
Nodes (34): carica(), f0(), regioni(), anima(), atmosfera(), carica(), corpo(), disegna_alone() (+26 more)

### Community 4 - "converti_corpo.py"
Cohesion: 0.06
Nodes (27): ammorbidisci(), cappotto(), catena_spalla(), collo_snello(), costruisci(), dipingi(), liscia(), quattro() (+19 more)

### Community 5 - "subprocess"
Cohesion: 0.07
Nodes (18): duck(), inviluppo(), lunghezza(), musica(), suono(), volume_di(), duck(), inviluppo() (+10 more)

### Community 6 - "tex"
Cohesion: 0.14
Nodes (42): init(), SHOTS, studio(), canvasTexture(), cucito(), fiori(), GIUNTE, maglia() (+34 more)

### Community 7 - "mano_mesh.js"
Cohesion: 0.04
Nodes (42): asse, c1, c2, d1, d2, e1, e2, FDITA (+34 more)

### Community 8 - "config.yaml"
Cohesion: 0.04
Nodes (46): discovery, twitch_clips_lookback_hours, twitch_clips_per_streamer, youtube_creative_commons_search, youtube_lookback_days, youtube_max_results, game, name (+38 more)

### Community 9 - "ep3/film.js"
Cohesion: 0.07
Nodes (46): ADA, ADA_MORTA, ANSIA, BOCCA, cammina(), carta(), carte(), chiamataArrivo() (+38 more)

### Community 10 - "nonna-porta/lib/motion.js"
Cohesion: 0.06
Nodes (37): CFG, clamp(), cover(), E, film(), fitSize(), font(), FORMAT (+29 more)

### Community 11 - "personaggi/lib/motion.js"
Cohesion: 0.06
Nodes (36): CFG, clamp(), cover(), E, film(), fitSize(), font(), FORMAT (+28 more)

### Community 12 - "cena-prova/lib/motion.js"
Cohesion: 0.06
Nodes (36): CFG, clamp(), cover(), E, film(), fitSize(), font(), FORMAT (+28 more)

### Community 13 - "env"
Cohesion: 0.05
Nodes (43): concurrency, cancel-in-progress, group, default, description, type, ANTHROPIC_API_KEY, TWITCH_CLIENT_ID (+35 more)

### Community 14 - "cast/lib/motion.js"
Cohesion: 0.06
Nodes (33): CFG, cover(), E, film(), fitSize(), font(), FORMAT, GRID (+25 more)

### Community 15 - "ep1-prova/lib/motion.js"
Cohesion: 0.06
Nodes (34): CFG, clamp(), cover(), E, film(), fitSize(), font(), FORMAT (+26 more)

### Community 16 - "mat"
Cohesion: 0.22
Nodes (35): camera(), adaSet(), ispettore(), stoffaInPugno(), telefono(), testimone(), targa(), CASERMA (+27 more)

### Community 17 - "cena3/film.js"
Cohesion: 0.08
Nodes (35): at(), BOCCA, CHUNKS, chunks(), draw(), init(), mixSpec(), norm() (+27 more)

### Community 18 - "adulti.js"
Cohesion: 0.14
Nodes (35): Preferenze di lavoro, ada(), berretto(), braccia(), crocchia(), DITA5, _e, elena() (+27 more)

### Community 19 - "ref_lib_gl_js"
Cohesion: 0.07
Nodes (15): BADGE, init(), SHOTS, studio(), init(), labSet(), VISTE, SEDUTO (+7 more)

### Community 20 - "process_source"
Cohesion: 0.12
Nodes (19): video_hashes(), download(), download_audio(), extract_frames(), loud_peaks(), loudness_curve(), probe_duration(), run() (+11 more)

### Community 21 - "gabbia/film.js"
Cohesion: 0.09
Nodes (33): ANSIA, BOCCA, carta(), carte(), CHUNKS, chunks(), COLT, draw() (+25 more)

### Community 22 - "test_core.py"
Cohesion: 0.10
Nodes (15): Moment, ShortPackage, Source, check(), _creator_entry(), credentials_present(), next_slots(), _service() (+7 more)

### Community 23 - "voce.py"
Cohesion: 0.11
Nodes (11): norm(), align(), norm(), align(), dici(), forte(), lowpass(), norm() (+3 more)

### Community 24 - "ep2/film.js"
Cohesion: 0.06
Nodes (30): ADA_GREMBO, ADA_TEL, BOCCA, BUIO, CHUNKS, DETTI, DITO, FB (+22 more)

### Community 25 - "corpo_mesh.js"
Cohesion: 0.12
Nodes (28): angoliCoscia(), appoggiaSulleDita(), base3(), CORPI, corpoMesh(), normali(), posa(), FILE_TEX (+20 more)

### Community 26 - "auto_mesh.js"
Cohesion: 0.16
Nodes (25): add2(), APRE, auto(), CARB, cima(), dati(), dentro(), L (+17 more)

### Community 27 - "json"
Cohesion: 0.10
Nodes (9): carica_gruppi(), pesi(), acc(), mat(), lunghezza(), musica(), suono(), volume_di() (+1 more)

### Community 28 - "V"
Cohesion: 0.23
Nodes (21): balconi(), anta(), doppio(), vano(), barra(), foglia(), geranio(), ringhiera() (+13 more)

### Community 29 - "ltx_video.py"
Cohesion: 0.14
Nodes (12): encode(), ids(), main(), decodifica(), immagine(), log(), main(), pack() (+4 more)

### Community 30 - "guida_short.py"
Cohesion: 0.13
Nodes (13): f0_frame(), align(), ensure_model(), esc(), main(), music(), suono(), ts() (+5 more)

### Community 31 - "esterno_set.js"
Cohesion: 0.09
Nodes (15): draw(), ENV, FONT, glyphs3D(), R, renderSet(), text3D(), textCache (+7 more)

### Community 32 - "cena-prova/film.js"
Cohesion: 0.13
Nodes (20): at(), blinkAt(), BOCCA, CHUNKS, chunks(), draw(), init(), mouth() (+12 more)

### Community 33 - "prova_carta/film.js"
Cohesion: 0.10
Nodes (18): C, conf(), draw(), F0, K0, LA, LB, LUCE (+10 more)

### Community 34 - "personaggi/lib/gl.js"
Cohesion: 0.12
Nodes (13): draw(), init(), studio(), camera(), canvasTexture(), ENV, FONT, glyphs3D() (+5 more)

### Community 35 - "prova_ep3/film.js"
Cohesion: 0.10
Nodes (12): ACC, ADA_MORTA, MAR_ADA, ORECCHIO, RIVA_TEL, S, VISTE, B (+4 more)

### Community 36 - "pittura.py"
Cohesion: 0.12
Nodes (10): carica(), dettaglio(), isole(), isole_uv(), orli(), riempi(), salva(), sfoca() (+2 more)

### Community 37 - "cantina.js"
Cohesion: 0.13
Nodes (15): CANT, presaNocche(), presaSu(), sbarra(), STRETTE, Episodio 1 de «Il testimone» (25/11): il primo episodio intero fatto così, Episodio 3 de «Il testimone» (28/11): «Senza sirene», il ramo B (porti il video ai carabinieri), Episodio 4 de «Il testimone» (29/11): «Ospite», il ramo A (vai da solo al ponte) (+7 more)

### Community 38 - "nonna-porta/film.js"
Cohesion: 0.16
Nodes (17): at(), blinkAt(), CHUNKS, chunks(), draw(), init(), mouthAt(), norm() (+9 more)

### Community 39 - "nonna-porta/sets/personaggi.js"
Cohesion: 0.35
Nodes (15): add(), braccio(), faceTexture(), limb(), mano(), nonna2(), ragazzo(), rnd() (+7 more)

### Community 40 - "cena-prova/sets/personaggi.js"
Cohesion: 0.37
Nodes (14): add(), braccio(), faceTexture(), limb(), mano(), nonna2(), ragazzo(), rnd() (+6 more)

### Community 41 - "ep1-prova/film.js"
Cohesion: 0.18
Nodes (15): at(), CHUNKS, chunks(), draw(), eyelids(), init(), norm(), pose() (+7 more)

### Community 42 - "personaggi/sets/personaggi.js"
Cohesion: 0.37
Nodes (14): add(), braccio(), faceTexture(), limb(), mano(), nonna2(), ragazzo(), rnd() (+6 more)

### Community 43 - "pipeline.py"
Cohesion: 0.17
Nodes (5): _clamp_moment(), _description(), _model(), transcribe(), transcript_text()

### Community 44 - "three"
Cohesion: 0.14
Nodes (15): opentype.js, three, initGL(), author, dependencies, opentype.js@^2.0.0, three@^0.187.0, description (+7 more)

### Community 45 - "ep1-prova/lib/gl.js"
Cohesion: 0.13
Nodes (7): camera(), ENV, FONT, glyphs3D(), R, text3D(), textCache

### Community 46 - "prova_ep4/film.js"
Cohesion: 0.12
Nodes (12): BASE, cV, EL, fw, MO, P0, RV, sx (+4 more)

### Community 47 - "__main__.py"
Cohesion: 0.20
Nodes (4): load_settings(), Settings, doctor(), main()

### Community 48 - "run"
Cohesion: 0.23
Nodes (5): _queue_room(), run(), _write_blocked_report(), _now(), State

### Community 49 - "prova_balcone/film.js"
Cohesion: 0.16
Nodes (12): B, CR(), draw(), FUORI(), MANO_TESA, POSE, RIVA, SHOTS (+4 more)

### Community 50 - "prova_mesh/film.js"
Cohesion: 0.14
Nodes (11): APERTA, C0, CL, CM, DL, init(), labSet(), LEVA (+3 more)

### Community 51 - "cena-prova/lib/gl.js"
Cohesion: 0.14
Nodes (8): camera(), canvasTexture(), ENV, FONT, glyphs3D(), R, text3D(), textCache

### Community 52 - "nonna-porta/lib/gl.js"
Cohesion: 0.14
Nodes (8): camera(), canvasTexture(), ENV, FONT, glyphs3D(), R, text3D(), textCache

### Community 53 - "Il testimone"
Cohesion: 0.14
Nodes (13): Episodio 1 — La finestra accesa (approvato dall'utente il 25/11; video in `scripts/bivio/3d/ep1/`), Episodio 2 — La mano tesa (testo approvato dall'utente il 26/11 sera con «vai»; ha vinto la B dell'episodio 1), Episodio 3 — Senza sirene (seconda proposta, 28/11 notte; ha vinto la B dell'episodio 2: porti il video ai carabinieri), Episodio 4 — Ospite (versione con le correzioni dell'utente, 29/11; ha vinto la A dell'episodio 3: vai da solo), Episodio 4, prima proposta, non approvata («mh non ancora»): Un minuto, Episodio 4, terza proposta (superata dalle correzioni dell'utente qui sotto): Ospite, prima stesura, Episodio 5 — Sotto il pane (prima stesura del 30/11, superata dalla seconda qui sotto; ha vinto la B dell'episodio 4: chiedi aiuto a sua moglie), Episodio 5 — Sotto il pane, seconda stesura con lo schema in 8 parti (30/11) (+5 more)

### Community 54 - "avvolgiPollice"
Cohesion: 0.22
Nodes (14): afferra(), avvolgiPollice(), cinematica(), cuciAvambraccio(), distSegmenti(), margine(), nelModello(), rx() (+6 more)

### Community 55 - "sequenza"
Cohesion: 0.20
Nodes (14): adaSeduta(), cammina(), CR(), fuori(), manoTesa(), mixA(), passi(), rf() (+6 more)

### Community 56 - "La voce nel bosco"
Cohesion: 0.15
Nodes (12): Episodio 1 — Il risveglio, Episodio 2 — L'eco, Episodio 3 — Il capanno, Episodio 4 — Il numero sconosciuto, Episodio 5 — L'albero cavo, Episodio 6 — Tre e diciassette, Episodio 7 — L'ultima chiamata, Episodio 8 — Finale (+4 more)

### Community 57 - "Baby Monitor"
Cohesion: 0.15
Nodes (12): Baby Monitor, Episodio 1 — La mamma è qui, Episodio 2 — Trecento metri, Episodio 3 — Quaranta minuti, Episodio 4 — Il chiavistello, Episodio 5 — La macchina alla curva, Episodio 6 — Il quadro della barchetta, Episodio 7 — Dietro la porta (+4 more)

### Community 58 - "clamp"
Cohesion: 0.19
Nodes (13): clamp(), muoviTenda(), braccia(), pose(), pose(), pose(), discesa(), bocca() (+5 more)

### Community 59 - "stack_short.py"
Cohesion: 0.23
Nodes (8): ass(), esc(), face_track(), candidates(), in_focus(), main(), src_time(), ts()

### Community 60 - "creators"
Cohesion: 0.17
Nodes (11): creators, expires, name, platforms, proof, scope, status, own_channels (+3 more)

### Community 61 - "IL BIVIO — bibbia della serie (formato obbligatorio per ogni storia)"
Cohesion: 0.17
Nodes (11): 1. Voce, 2. Immagini: si deve vedere ogni cosa, 3. Suono, 4. Struttura, 5. Regia e racconto alla maniera dei grandi registi (richiesta dell'utente del 27/11: «broski impara dai migliori registi dei film da oscar ecc e prendi la loro arte»), 5. Struttura del file (markdown), Episodio N — <titolo>, IL BIVIO — bibbia della serie (formato obbligatorio per ogni storia) (+3 more)

### Community 62 - "Nono piano"
Cohesion: 0.17
Nodes (11): Episodio 1 — Tre e nove, Episodio 2 — Più in basso, Episodio 3 — La suoneria, Episodio 4 — Tocca ancora a te, Episodio 5 — Più alto di te, Episodio 6 — Tutti e due, Episodio 7 — Fai finta di dormire, Episodio 8 — Tana (+3 more)

### Community 63 - "L'ultima corsa"
Cohesion: 0.17
Nodes (11): Episodio 1 — La fermata che non c'è, Episodio 2 — Polvere, Episodio 3 — Mezzanotte e quarantasette, Episodio 4 — Ci provano tutti, Episodio 5 — La regola, Episodio 6 — Tocca a me, Episodio 7 — Dieci passi, Episodio 8 — Capolinea (+3 more)

### Community 64 - "REPARTO 7"
Cohesion: 0.17
Nodes (11): Episodio 1 — Il nome sbagliato, Episodio 2 — Letto dodici, Episodio 3 — Il codice, Episodio 4 — Sette chiamate, Episodio 5 — Nessuna ferita, Episodio 6 — Il dottore, Episodio 7 — La riga, Episodio 8 — Le tre e quaranta (+3 more)

### Community 65 - "USCITA 13"
Cohesion: 0.17
Nodes (11): Episodio 1 — Il cartello, Episodio 2 — La passeggera, Episodio 3 — Il cassetto, Episodio 4 — La galleria, Episodio 5 — Gli abbaglianti, Episodio 6 — Il telo nero, Episodio 7 — Qualcuno al volante, Episodio 8 — L'uscita (+3 more)

### Community 66 - "Il paese che dorme"
Cohesion: 0.17
Nodes (11): Episodio 1 — Le nove in punto, Episodio 2 — Tre colpi, Episodio 3 — «Esci», Episodio 4 — Il volto vuoto, Episodio 5 — Che anno è, Episodio 6 — Mani calde, Episodio 7 — Da dentro, Episodio 8 — L'alba (+3 more)

### Community 67 - "Il Bunker"
Cohesion: 0.17
Nodes (11): Episodio 1 — Sessanta minuti, Episodio 2 — Il campanello, Episodio 3 — La ruggine, Episodio 4 — Il condotto, Episodio 5 — Lato B, Episodio 6 — La stessa mano, Episodio 7 — Lo specchietto, Episodio 8 — Zero (+3 more)

### Community 68 - "SEGNALE"
Cohesion: 0.17
Nodes (11): Episodio 1 — La chiamata, Episodio 2 — Tre file di impronte, Episodio 3 — La giacca, Episodio 4 — Il traliccio, Episodio 5 — La cengia, Episodio 6 — Il terzo, Episodio 7 — Una chiamata sola, Episodio 8 — Le quattro (+3 more)

### Community 69 - "La casa della nonna"
Cohesion: 0.17
Nodes (11): Episodio 1 — Le fotografie, Episodio 2 — «Elio ha mangiato tutto», Episodio 3 — La croce sotto la quercia, Episodio 4 — Le candeline, Episodio 5 — La voce, Episodio 6 — Gli specchi coperti, Episodio 7 — Dalla tua parte, Episodio 8 — L'ultima fotografia (+3 more)

### Community 70 - "Il Traghetto"
Cohesion: 0.17
Nodes (11): Episodio 1 — Un'altra nave, Episodio 2 — Non è la tua nave, Episodio 3 — Ultima chiamata, Episodio 4 — Come ti chiami?, Episodio 5 — Passa uno solo, Episodio 6 — Il clandestino, Episodio 7 — Sono papà, Episodio 8 — Un nome che nessuno conosce (+3 more)

### Community 71 - "scheda_moglie/film.js"
Cohesion: 0.17
Nodes (7): BASE, cV, fw, LUCE, P, sx, VISTE

### Community 72 - "bosco.js"
Cohesion: 0.44
Nodes (11): barkTex(), boscoSet(), C, cloudTex(), grass(), groundTex(), hero(), posterTex() (+3 more)

### Community 73 - "Il Bivio — come si produce un episodio (tutto gratis, in locale, senza Higgsfield)"
Cohesion: 0.18
Nodes (10): 1. Immagini: FLUX.1-schnell in locale (OpenVINO int4, solo CPU), 2. Voce: Chatterbox multilingue (MIT), ONNX, senza torch, 3. Suoni, 4. Montaggio: `python scripts/bivio/monta.py cartella_episodio`, 5. Tempi di un episodio, 6. Controlli prima di consegnare, 7. Video veri (dal 24/11: per l'utente è la parte più importante), 8. Prova delle voci di Higgsfield (25/11, chiesta dall'utente) (+2 more)

### Community 74 - "ep2/mix.py"
Cohesion: 0.24
Nodes (6): duck(), inviluppo(), lunghezza(), musica(), suono(), volume_di()

### Community 75 - "ep3/mix.py"
Cohesion: 0.24
Nodes (6): duck(), inviluppo(), lunghezza(), musica(), suono(), volume_di()

### Community 76 - "gabbia/mix.py"
Cohesion: 0.24
Nodes (6): duck(), inviluppo(), lunghezza(), musica(), suono(), volume_di()

### Community 77 - "prova_corpo/film.js"
Cohesion: 0.22
Nodes (9): BOCCA, C0, draw(), giro(), init(), labSet(), POSE, Q (+1 more)

### Community 78 - "llm.py"
Cohesion: 0.38
Nodes (5): _ask_json(), client(), _image_blocks(), package(), select_moments()

### Community 79 - "dedupe.py"
Cohesion: 0.27
Nodes (6): dhash(), hamming(), is_duplicate(), overlaps(), similar_hashes(), test_dedupe_overlap_and_hash()

### Community 81 - "prova_ada/film.js"
Cohesion: 0.20
Nodes (6): DITO, DITO2, GREMBO, SEDUTA, TELE, VISTE

### Community 82 - "prova_set2/film.js"
Cohesion: 0.20
Nodes (3): APPOGGIATO, ORECCHIO, VISTE

### Community 83 - "manoMesh"
Cohesion: 0.27
Nodes (10): appartenenza(), attacca(), liscia(), manoMesh(), pelle(), pittura(), posizioni(), sm() (+2 more)

### Community 84 - "casa.js"
Cohesion: 0.56
Nodes (9): casaSet(), floorTex(), rnd(), soft(), stoneTex(), tex(), V(), wallpaperTex() (+1 more)

### Community 85 - "nonna.js"
Cohesion: 0.44
Nodes (9): apronTex(), dressTex(), hairTex(), nonna(), rnd(), tex(), UPV, V() (+1 more)

### Community 87 - "cast4/film.js"
Cohesion: 0.25
Nodes (7): BADGE, init(), INTERA, INTERA_E, INTERA_I, SHOTS, studio()

### Community 88 - "youtube_discovery.py"
Cohesion: 0.52
Nodes (4): _details(), discover(), _get(), _iso_duration()

### Community 89 - "GTA 6 Auto-Clipper"
Cohesion: 0.29
Nodes (6): Configurazione, GTA 6 Auto-Clipper, Limiti noti, Regola sui diritti (importante), Setup (una volta), Uso locale

### Community 90 - "cena-prova/sets/cucina.js"
Cohesion: 0.67
Nodes (6): cucinaSet(), planks(), rnd(), soft(), V(), tex()

### Community 91 - "r"
Cohesion: 0.33
Nodes (7): carta(), carte(), norm(), parla(), r(), scelta(), w()

### Community 92 - "draw"
Cohesion: 0.29
Nodes (7): chiamataArrivo(), draw(), pioggia(), post(), shot(), spioncino(), subtitles()

### Community 93 - "personaggi/sets/cucina.js"
Cohesion: 0.67
Nodes (6): cucinaSet(), planks(), rnd(), soft(), V(), tex()

### Community 94 - "Il Bivio — Storia 1: "La voce nel bosco" (bozza da concordare con l'utente)"
Cohesion: 0.33
Nodes (5): Arco (episodi 3–8, i bivi cambiano le scene ma la storia converge), Episodio 1 — Il risveglio, Episodio 2, Il Bivio — Storia 1: "La voce nel bosco" (bozza da concordare con l'utente), Premessa

### Community 95 - "La nonna"
Cohesion: 0.33
Nodes (5): Episodio 1 — Il terzo piatto, Episodio 1 — Le tre regole (bozza approvata il 24/11), La nonna, Scheda visiva (3D cartone fatto col codice, `scripts/bivio/3d/`), Versione 2 (25/11, da approvare): thriller alla Saw / Misery, niente soprannaturale

### Community 96 - "cuci_voce.py"
Cohesion: 0.40
Nodes (4): debole(), estremi(), sfuma(), silenzio()

### Community 97 - "La gabbia"
Cohesion: 0.40
Nodes (4): Episodio 1 — La gabbia (schema in 8 parti), La gabbia, Mappa dei bivi, Scheda visiva

### Community 99 - "corsaScala"
Cohesion: 0.50
Nodes (4): braccia(), corsa(), corsaScala(), Episodio 2, terza versione (27/11): «Interno 11», approvata con «ok»

### Community 101 - "init"
Cohesion: 0.67
Nodes (3): chunks(), init(), scatto()

## Knowledge Gaps
- **6 thin communities (<3 nodes) omitted from report** — run `graphify query` to explore isolated nodes.

## Suggested Questions
_Questions this graph is uniquely positioned to answer:_

- **Why does `three` connect `three` to `cena-prova/film.js`, `personaggi/lib/gl.js`, `nonna-porta/film.js`, `ep1-prova/film.js`, `ep1-prova/lib/gl.js`, `cena-prova/lib/gl.js`, `nonna-porta/lib/gl.js`, `V`, `esterno_set.js`?**
  _High betweenness centrality (0.210) - this node is a cross-community bridge._
- **Should `ep5/film.js` be split into smaller, more focused modules?**
  _Cohesion score 0.05048076923076923 - nodes in this community are weakly interconnected._
- **Why does `Episodio 1 de «Il testimone» (25/11): il primo episodio intero fatto così` connect `cantina.js` to `mat`, `ep1/film.js`, `adulti.js`, `subprocess`?**
  _High betweenness centrality (0.155) - this node is a cross-community bridge._
- **Should `ep1/film.js` be split into smaller, more focused modules?**
  _Cohesion score 0.055811571940604196 - nodes in this community are weakly interconnected._
- **Why does `Episodio 2 de «Il testimone» (26/11): «La mano tesa», il ramo B (scappi dal balcone)` connect `adulti.js` to `mat`, `subprocess`, `cantina.js`, `sequenza`?**
  _High betweenness centrality (0.150) - this node is a cross-community bridge._
- **Should `ep4/film.js` be split into smaller, more focused modules?**
  _Cohesion score 0.06015037593984962 - nodes in this community are weakly interconnected._
- **Should `numpy` be split into smaller, more focused modules?**
  _Cohesion score 0.07542087542087542 - nodes in this community are weakly interconnected._