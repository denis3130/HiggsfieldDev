# Personaggi umani fotorealistici (24/12)

Richiesta: «crea un nuovo pg con me nuove skill fallo sembrare davvero un umano». Non è lo stile del Bivio (cartone piatto, three.js):
qui si usa **Blender in versione Python (Cycles, solo processore)**, gratis, dentro la macchina della sessione.

- `forma.py`: la forma. Corpo MakeHuman più una ricetta (`MARCO`) di ritocchi: ossa, naso, mento, rughe, lati non uguali, espressione, braccia giù.
  Un personaggio nuovo = una ricetta nuova.
- `persona.py`: pelle, occhi, peli, maglione, luci, camera. Viste: `tre fronte lato retro occhi bocca`.

## Preparare e lanciare
```
uv venv --python 3.13 v && uv pip install --python v/bin/python bpy numpy scipy pillow
npm pack ara3d-data@1.4.0        # texture della pelle a 2048 px: package/assets/textures
# dati della forma: cartella makehuman/data del programma MakeHuman
v/bin/python scripts/umani/persona.py <data MakeHuman> <textures> <cartella uscita> tre,occhi 24 560
```
Tempi con 4 processori: 25 s per costruire, poi 25-45 s a vista di prova (560 px, 24 campioni). Lo scatto grande si lancia in sottofondo.

## Licenze
Forma, scheletro e texture della pelle: MakeHuman, **CC0** (anche la copia in `ara3d-data`, `assets/LICENSE.txt`). Non stanno nel repository, si riscaricano.
Occhi, capelli, barba, maglione e luci: codice nostro.

## Che cosa lo fa sembrare vero
- Pelle: texture di mezza età più i segni di quella anziana, luce che entra sotto la pelle, pori piccoli, rossore su naso, guance e orecchie, lucido solo dove serve, peluria.
- Occhi: cornea trasparente che sporge, iride a fibre dietro, bianco MAI bianco (`#B5A79C`), venuzze, ciglia vere sopra e sotto.
- Peli uno per uno: capelli 68.000, barba 21.000, sopracciglia 760 per lato, qualcuno grigio. L'attaccatura è quella dipinta nella pelle.
- Viso non simmetrico; luce grande di lato, controluce, fondo scuro sfocato.

## Errori già fatti
- Pori con le celle marcate = squame. Sfocatura forte (f/4) = capelli impastati. Iride chiara e satura = occhi finti. Palpebre basse = assonnato.
- Riga dei capelli con versi opposti = scalino: i versi sfumano in 2,5 cm. Sopra lunghi e lati corti sfumano in 8 cm.
- Maglione scelto solo per distanza dal collo = copre il viso: la regola vale solo sulle spalle.
- Prima di guardare un'immagine controllare che sia quella nuova (ora del file).

## Da migliorare
Punti del maglione più grandi sulle spalle che sul petto; maglione con poche pieghe; solo mezzo busto (mani e gambe non fatte); non ancora animato.

# «La copia», episodio 1 (24/12): il personaggio animato

In `copia/`: `scena.py` (bagno, mani, animazione, render), `regia.py` (tempi, camera, pose: tutto funzione del tempo), `mix.py` (audio), `monta.py` (interpolazione, sottotitoli, carte, grana). Storia: `data/horror/storie/15_la_copia.md`.
- **Espressioni**: spostamenti MakeHuman sommati per vertice; ogni pelo segue il punto di pelle da cui nasce. Le palpebre si chiudono davvero.
- **Mani**: dalla posa a T di MakeHuman, dita piegate attorno al loro asse (perpendicolare al dito, non alla mano: se no si chiudono di lato). La mano sul vetro è un pezzo a parte: l'avambraccio del maglione va alzato fino alla sua manica (`braccio_su`), se no lui ha tre braccia.
- **Il braccio che scrive**: alzando solo l'avambraccio si vedevano tre ossa (gomito in basso, avambraccio di traverso, altra manica in su). Ora si muove tutto il braccio dalla spalla e il gomito arriva dove comincia la manica della mano (`braccio_dito`).
- **Stacchi**: in `monta.py` il primo fotogramma di una scena si arrotonda in su, come fa `regia.scena(t)`; con `round` l'interpolazione mescolava le due scene per un fotogramma. Dopo il montaggio si cercano gli scatti sull'MP4 e si guardano i fotogrammi attorno a ogni stacco.
- **Occhi mai strabici** (l'utente, 24/12: «aggiusta solo gli occhi del tipo che sembra strabico»): puntati dritti sul bersaglio finivano verso il naso, col bianco solo all'esterno e la pupilla sotto la palpebra. Ora i due occhi guardano paralleli, ogni iride girata di 6 gradi in fuori e 3 in giù (`APRI`, `ABBASSA` in `scena.py`). Prima di ogni render si ingrandiscono gli occhi e si controlla che il bianco sia uguale ai due lati.
- **Vetro appannato**: con `use_persistent_data` Cycles non rilegge un'immagine cambiata: serve un'immagine nuova a ogni fotogramma.
- **Tempi**: luce sotto pelle BURLEY, 1 rimbalzo diffuso, niente light tree, niente peluria: da 15 a 9 s a fotogramma senza differenza visibile. 600x1066, 6 campioni, 2 processi da 2 fili: circa 10 s l'uno. Si rende un fotogramma sì e uno no; tutti solo dove il movimento è veloce (palpebre, mani, porta).
- **Prove**: `SENZA_FIATO=1`, `RITAGLIO=x0,x1,y0,y1` (mani ingrandite), `PROVA_TEMPI=1`.
- Voce: Luc, 1,95 crediti, tutto in una richiesta.
- Consegnato il 24/12 (1 min 3 s, 1080x1920, -14,4 LUFS). Difetti piccoli rimasti: sotto il maglione si intravede il petto, il bordo della manica che scrive si vede per un attimo in basso.
