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
