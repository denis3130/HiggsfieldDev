# Suoni e musiche di Niumon Origini

Tutto gratis e senza servizi a pagamento.

- `banda.py`: notazione corta per scrivere musica, file MIDI, resa con `fluidsynth` e il banco **Fluid R3 GM** (`/usr/share/sounds/sf2/FluidR3_GM.sf2`, pacchetto `fluid-soundfont-gm`), missaggio a volume misurato.
- `musica.py uscita/ [nomi]`: i diciotto brani, scritti nota per nota (titolo, campo, prato, bosco, lago, balze, altopiano, notte, lotta, grande, guardiano, finale, volo, titano, ninna; per il gioco del Sistema: occhio, cripta, caccia). Il tema del titolo torna nei segnali e nel finale. Ogni brano gira senza cucitura: `giri.json` dice da dove a dove.
- `effetti.py registrazioni/ uscita/`: rumori, versi, segnali e ambienti. I numeri nel codice sono gli identificativi Freesound delle registrazioni CC0, prese dall'archivio FSD50K (`https://huggingface.co/datasets/Fhrozen/FSD50k`, `clips/dev|eval/<numero>.wav`).
- `consegna.py musiche/ effetti/ registrazioni.json ../../gioco/suoni/`: copia i file finiti nel gioco e scrive indice e licenze.

Servono `numpy scipy soundfile pyloudnorm`, `ffmpeg` e `fluidsynth`.
Prove: `node prove/p11.mjs nome giro|lotta|titolo|boss secondi` (da `strumenti/`) registra quello che si sente nel gioco.
