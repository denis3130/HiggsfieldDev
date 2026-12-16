# Opzione 3: clip loop per i siti stock

## Cosa è pronto
Motore: `scripts/stock/loop-pioggia/` (film in canvas 2D, funzione pura del tempo, 20 secondi, loop perfetto: ogni cosa che si muove fa un numero
intero di giri). Render: `scripts/stock/render_loop.sh loop-pioggia <variante> 4k 2` dalla cartella di lavoro. Controllo del giro:
`scripts/stock/verifica_loop.py video.mp4`. Tre varianti: `calda` (strada di notte), `alba` (ora blu), `neon` (città al neon blu e viola).
Nessun file esterno, nessuna foto, nessun suono: tutto disegnato col codice, quindi nessun diritto di terzi.

Stato al 16/12 alle 23:03: i tre file 4K sono pronti e consegnati all'utente (stanno solo nella cartella di lavoro `out/stock/`, non nel
repository perché pesano 38–40 MB l'uno; si rifanno in 14–20 minuti a clip con `render_loop.sh`).
| File | Dimensione | Giro (1,25 è la soglia) |
|---|---|---|
| `loop-pioggia_calda_4k.mp4` | 40,4 MB (16,2 Mbit/s) | 1,18 |
| `loop-pioggia_alba_4k.mp4` | 39,3 MB (15,7 Mbit/s) | 1,05 |
| `loop-pioggia_neon_4k.mp4` | 37,6 MB (15,0 Mbit/s) | 1,03 |
Tutti: H.264 High, yuv420p, 3840×2160, 30 fps, 600 fotogrammi, 20,000 secondi, senza audio, bt709.

## Regole che contano (ricerca del 16/12)
- Adobe Stock accetta video da 5 a 60 secondi, almeno 1920×1080, fino al 4K; MOV, MPG o MP4.
- Dichiarazione IA: Adobe ammette i video fatti con IA se si mette la spunta «Created with generative AI tools». Un esperto della community Adobe
  scrive che «qualsiasi contenuto con IA va inviato come GenAI» (è un parere nel forum, non la regola ufficiale). Le nostre clip non vengono da
  un modello che genera immagini: sono disegnate da codice, ma il codice l'ha scritto un'IA. Per onestà consiglio di mettere la spunta; la
  decisione è sua, perché l'account e la dichiarazione sono suoi.
- Shutterstock e Pond5 non ammettono contenuti fatti con IA: per queste clip non si usano.
- Niente loghi, marchi o persone riconoscibili (le clip non ne hanno).
- Guadagno: Adobe paga il 35% del prezzo sul video; si incassa dopo 25 $ e 45 giorni dalla prima vendita; senza modulo fiscale (per chi non è
  negli USA) trattengono il 30%: il modulo si compila una volta sola nell'account.

## Aspettative oneste
Le stime sui blog dicono 0,25–5 $ a scaricamento da abbonamento, e per arrivare a 1.000 $ al mese servono 500–1.000 clip e 2–5 anni. Un
contributore racconta 500 clip e 8 vendite in sette mesi (un solo caso, non una media). Le clip a tema pioggia/bokeh sono tra le più numerose:
non ho nessun dato che dica che le nostre si venderanno. Si carica un primo lotto, si guarda se qualcosa si vende in 2–3 mesi, poi si decide.

## Titoli e parole chiave (inglese, per Adobe)
Il titolo va in inglese; massimo 49 parole chiave, le più importanti per prime.

### calda
Titolo: Raindrops on window glass at night with blurred warm city lights and car headlights, cozy rainy evening bokeh background, seamless loop
Parole chiave: rain, raindrops, window, glass, night, city, bokeh, blurred, defocused, lights, background, abstract, loop, seamless, looped,
rainy, wet, weather, evening, urban, street, traffic, cars, headlights, taillights, warm, orange, amber, cozy, moody, dark, calm, relaxing,
cinematic, atmosphere, glow, reflection, water, droplets, condensation, backdrop, copy space, no people, 4k, autumn, storm, depth of field,
night life, lights

### alba
Titolo: Rain on window at dusk with blue hour city skyline and out of focus traffic lights, calm moody bokeh background, seamless loop
Parole chiave: rain, raindrops, window, glass, dusk, blue hour, twilight, sunrise, dawn, city, skyline, bokeh, blurred, defocused, lights,
background, abstract, loop, seamless, looped, rainy, wet, weather, morning, urban, traffic, cars, headlights, taillights, moody, calm,
relaxing, cinematic, atmosphere, glow, water, droplets, condensation, backdrop, copy space, no people, 4k, sky, cloudy, purple, pink, melancholy,
depth of field

### neon
Titolo: Rain drops on window with purple and blue neon city bokeh lights at night, cyberpunk urban background, seamless loop
Parole chiave: rain, raindrops, window, glass, night, city, neon, bokeh, blurred, defocused, lights, background, abstract, loop, seamless,
looped, purple, violet, blue, cyan, magenta, cyberpunk, futuristic, colorful, urban, traffic, cars, headlights, taillights, rainy, wet,
weather, moody, dark, cinematic, atmosphere, glow, reflection, water, droplets, condensation, backdrop, copy space, no people, 4k, synthwave,
retro, party

## Passi suoi, una volta sola
1. Creare l'account da contributore su Adobe Stock con la sua identità (gratis) e compilare il modulo fiscale per chi non è residente negli USA.
2. Scegliere come farsi pagare (PayPal è disponibile ovunque; ci sono anche Payoneer e Skrill).
3. Caricare i tre file dal portale dei contributori, incollare titolo e parole chiave da qui, mettere la spunta IA se è d'accordo, inviare.
4. Aspettare la revisione: se rifiutano un file, mi manda il motivo e lo correggo.

## Altri sbocchi per le stesse clip (da fare solo se vuole)
- Pacchetto «sfondi in loop per creator» su Etsy o Gumroad: un prezzo fisso per l'intero pacchetto (le clip, più le versioni lunghe da 10 minuti
  fatte ripetendo il loop, gratis), con licenza per uso commerciale. Qui l'incasso per vendita è più alto che sui siti stock, ma bisogna
  attirare i clienti. Etsy chiede di dichiarare l'IA.
- Le versioni lunghe servono anche per i video per dormire o per lo studio (nessuna spesa).
