# «Turno di notte»: regole comuni per chi ci lavora

Il progetto è in `docs/superpowers/specs/2026-12-31-turno-di-notte-design.md`. Qui ci sono i patti tecnici: chi rispetta questi può lavorare
in parallelo con gli altri senza parlarsi. Metro di giudizio, parole di Denis: **«voglio che sia fatto benissimo»**, **«deve essere mega
realistico bro»**. Un pezzo è finito quando in foto sembra vero, non quando lo script gira.

> **Aggiornamento del 31/12, 15:10 UTC.** L'area `armi` (pompa, mitra, fucile, coltello, caricatori, cartucce, bossoli, torcia) è passata a chi coordina, che la sta già
> costruendo. Se sei il responsabile «armi»: non costruire e non scaricare niente, compila subito il rapporto con «area passata a chi coordina» e finisci lì.

## 1. Regole per tutti
- Italiano nei nomi, nei testi e nei commenti. Codice semplice, senza righe morte. Niente cenni a modelli di IA nei file.
- **Ognuno scrive solo nei file della sua area** (§9). Non fare `git add/commit/push`: ci pensa chi coordina. Lavori e scarti stanno in
  `/opt/lab/<area>/`, i materiali scaricati in `/opt/asset/<area>/`: mai nel repository. Non toccare `lib/`, `CONTRATTO.md`, `dati/pianta.mjs`.
- Macchina: 4 processori, 15 GB di memoria, senza scheda video, condivisa. I lavori pesanti si lanciano con `pesante <comando>` (o
  `bl script.py` per Blender): c'è un turno a tre posti. In Cycles `threads = 2`. Prove piccole (≤ 1 minuto); i lavori lunghi in sottofondo.
- **Licenze**: solo CC0, CC BY, MIT (o pubblico dominio con citazione richiesta, come CMU). Mai CC BY-NC/SA/ND, mai roba estratta da giochi
  o film. Marchi, loghi e nomi veri vanno tolti o ridipinti. Ogni materiale usato va in `dati/crediti/<area>.json`:
  `[{"cosa":"…","autore":"…","licenza":"CC BY 4.0","fonte":"https://…","modifiche":"…"}]`.
- Niente servizi a pagamento. Niente dati di Denis nelle richieste a siti esterni. Il reel sta solo in
  `/tmp/claude-0/s/588985500805/scratchpad/ref/` (`chiave.jpg`, `pov/p_001…171.jpg`): si guarda, non si copia nel progetto.
- **Si guarda sempre il risultato** (apri le immagini con Read), da lontano e da vicino, e si corregge finché non regge accanto a una foto vera.
- Gli archivi scaricati sono roba di sconosciuti: una cartella nuova per ciascuno, script propri fuori da lì, Python con `-I`.

## 2. Spazio e misure
Metri, secondi, radianti. Gioco (three.js): x = est, y = alto, z = sud; `rotation.y = 0` guarda a nord (−z), gradi positivi = antiorario visto
dall'alto. **Oggetti: origine a terra al centro della base, davanti verso +z.** Blender: (x, −z, y), quindi il davanti guarda −Y. Persona 1,75-1,85 m,
occhi del giocatore a 1,65 m (accucciato 1,05).
Pianta: `dati/pianta.mjs` → `node strumenti/genera_mappa.mjs` → `dati/mappa.json` (stanze, muri già tagliati dalle aperture, aperture, interazioni, luci).

## 3. Modelli: formato «tdn1»
Li scrive `strumenti/esporta.py` (leggilo: `modello()`, `texture()`, `orm()`), li legge `src/render/modello.js`. File `.json` + texture `.webp`
accanto. Texture: `_c` colore (sRGB), `_n` normale OpenGL (+Y), `_orm` (R ombra di contatto, G ruvidità, B metallo). Lati potenze di 2.
Triangoli rivolti giusti, spigoli smussati, niente facce doppie o interne, normali morbide dove serve. Materiali per oggetto: 1 (massimo 2).
Per vedere un modello nel motore vero (3 secondi): `pesante node prove/foto.mjs "lab/modello.html?m=../assets/arredi/letto.json&viste=4&luce=notte" foto.png --w 1200 --h 800`
(opzioni in testa a `lab/modello.js`: `luce=studio`, `centro`, `raggio`, `dir`, `aspetto=normali|grezzo`). Foto in Cycles di un .glb: `/opt/lab/vedi_glb.py`, `/opt/lab/primo_piano.py`.

## 4. Pagina pubblicata: limiti
Si pubblicano solo `.html .js .json .webp .mp3 .mp4`. Niente `data:` o `blob:` negli indirizzi, niente risorse esterne, niente WASM, niente `eval`. Moduli ES semplici,
three.js r188 già in `lib/three/`. Audio, puntatore bloccato e schermo intero solo dentro un clic. `localStorage` sempre in try/catch. `prove/foto.mjs` applica già le regole severe.
`window.claude` c'è solo nella pagina online: `await claude.use('room' | 'db' | 'user')` può metterci un minuto o dare `null`, e il gioco deve andare lo stesso (le voci «Con gli amici» e «Classifica» restano nascoste).
Tutto quello che arriva dal canale o dall'archivio l'ha scritto qualcun altro: si controlla (`src/rete/codice.js`, `leggi()` in `classifica.js`) e si mostra solo con `textContent`.

## 5. Pesi
Scaricamento totale ≤ 90 MB. Triangoli in vista ≤ 700 mila (PC), ≤ 250 mila (telefono); chiamate di disegno ≤ 250. Denis gioca anche da iPhone:
niente estensioni rare, memoria delle texture dimezzabile (le texture si riducono da sole al caricamento secondo la qualità).

## 6. Logica (senza three.js e senza pagina: gira anche in Node)
```js
// src/logica/eventi.js   class Eventi { su(nome, fn) → togli();  invia(nome, dati) }
// src/logica/caso.js     caso(seme) → funzione che dà numeri in [0,1) ripetibili
// src/logica/config.js   export const CONFIG   (TUTTI i numeri di bilanciamento, commentati)
// src/logica/spazio.js   class Spazio { constructor(mappa, arredi, config) }
//    .muovi(x, z, raggio, dx, dz, {zombie}) → {x, z, toccato}      scivola lungo muri, arredi, porte chiuse (i cerchi non entrano nei solidi)
//    .raggio(ox,oy,oz, dx,dy,dz, max) → {t, n:[x,y,z], materiale, id} | null   (proiettili, sguardi)
//    .stanza(x, z) → id | null     .porta(id, aperta)     .campo(x, z) → aggiorna il campo di flusso verso il giocatore    .direzione(x, z) → [dx, dz]
// src/logica/partita.js  class Partita { constructor({ mappa, arredi, config, seme }) }
//    .eventi  .tempo  .stato ('gioco'|'morto')  .giocatore  .armi  .zombie[]  .ondata  .porte{}  .entrate{}  .corrente  .prossima (interazione vicina: {id, testo, costo, puo})
//    .aggiorna(dt, comandi)
//    .bersagli = { raggio(ox,oy,oz, dx,dy,dz, max) → {id, zona, t, osso} | null }   la mette il gioco (sagome sulle ossa); se manca usa sagome semplici
// comandi: { avanti:-1..1, lato:-1..1, yaw, pitch, corri, salta, accuccia, spara, mira, ricarica, usa, coltello, ispeziona, arma:null|indice }   (spara/usa: tenuti premuti)
```
**Giocatore**: `{x,y,z,vx,vz,yaw,pitch,altezza,vita,vitaMax,punti,uccisioni,teste,mira:0..1,corre,accucciato,aTerra,passo}`.
**Zombie**: `{id, corpo:'medico1'…, sesso:'m'|'f', x,y,z, giro, velocita, stato, tStato, vita, vitaMax, passo:'lento'|'medio'|'corsa', seme, entrata, striscia}`; stati:
`arriva` (cammina da fuori all'apertura), `strappa` (toglie le assi), `scavalca` (entra; dura `CONFIG.zombie.scavalca` s), `insegue`, `attacca`, `barcolla`, `cade` (morto: resta alla fisica del corpo), `via`.
**Eventi** (`invia(nome, dati)`): `sparo {arma, o, d, canne}` · `vuoto {arma}` · `impatto {p, n, materiale}` · `colpito {id, zona:'testa'|'collo'|'busto'|'braccio'|'gamba', osso, p, d, danno, morto, arma, forza}` ·
`zombie_nato {id}` · `zombie_morto {id, zona, osso, p, d, forza, arma}` · `zombie_stato {id, stato}` · `zombie_colpo {id}` (sferra) · `ferito {danno, da:[x,z], vita}` · `guarito` · `morto {ondata, uccisioni, teste, punti, tempo}` ·
`punti {delta, motivo, p}` · `ondata_inizio {n}` · `ondata_fine {n}` · `porta {id}` · `asse_via {entrata, resto}` · `asse_messa {entrata, resto}` · `arma_presa {arma}` · `arma_cambia {da, a, durata}` · `ricarica {arma, vuota, durata}` · `ricarica_fine` · `cartuccia` ·
`coltello {colpito}` · `ispeziona` · `ferma_ispeziona` · `corrente` · `flebo {quale}` · `distributore {fase:'gira'|'pronta'|'presa'|'scaduta', arma}` · `tavolo {fase, arma}` · `negato {motivo}` · `passo {superficie, corsa}` · `salto` · `atterra {forza}`.

## 7. Zombie
Corpi: Microsoft Rocketbox (MIT) in `/opt/asset/rb/av/Assets/Avatars/…`. Sigle: `medico1`=Medical_Male_01, `medico3`=Medical_Male_03, `chirurgo`=Medical_Male_04, `barelliere`=Medical_Male_02, `infermiera`=Medical_Female_01,
`dottoressa`=Medical_Female_02, `guardia`=Security_Male_01, `paziente1`=Male_Adult_03, `paziente2`=Male_Adult_11, `paziente3`=Male_Adult_20, `paziente4`=Female_Adult_08.
**Scheletro del gioco** (43 ossa, nomi Rocketbox, gerarchia e posa di riposo dell'FBX; i pesi delle ossa tolte vanno all'osso tenuto più vicino salendo): `Bip01 Pelvis, Bip01 Spine, Spine1, Spine2, Neck, Head, MJaw`,
per lato (L/R) `Clavicle, UpperArm, Forearm, Hand, Finger0, Finger01, Finger1, Finger11, Finger2, Finger21, Finger3, Finger31, Finger4, Finger41, Thigh, Calf, Foot, Toe0` (tutti col prefisso `Bip01 `, tranne `MJaw` se nell'FBX è senza).
File: `assets/zombie/<sigla>.json` con pezzi `lod0`, `lod1`, `lod2`. Assi delle ossa come escono da `esporta.ossa_da_armatura`.
**Clip** (`assets/clip/zombie.json`): `{"formato":"clip1","fps":30,"ossa":[…],"clip":[{"n":"cammina_1","f":fotogrammi,"ciclo":true,"vel":m/s,"rot":b64 Int16 x,y,z,w (÷32767) per fotogramma per osso, rotazioni LOCALI nello scheletro del gioco,"rad":b64 Float32 x,y,z del bacino per fotogramma (senza l'avanzamento, che sta in "vel"),"eventi":[{"t":s,"n":"piede_sx"}]}]}`.
```js
// src/zombie/orda.js  class Orda { static carica({dir, qualita, corpi}) → Promise<Orda>; gruppo (THREE.Group)
//   aggiorna(dt, partita.zombie, camera)   posa, sfuma tra le clip, sceglie il dettaglio, aggiorna di rado chi è lontano
//   raggio(ox,oy,oz,dx,dy,dz,max) → {id, zona, t, osso} | null     sagome (capsule) sulle ossa vere
//   colpisci({id, osso, p, d, forza})    sussulto dell'osso;   uccidi({id, osso, p, d, forza})    passa alla fisica del corpo
//   punto(id, osso, dove) → Vector3      collisione = (x,y,z,r) → {x,y,z} | null  la mette il gioco  }
```

## 8. Luce e ospedale
- Scena di Blender dell'ospedale: `/opt/lab/guscio/ospedale.blend`. Ogni oggetto fermo ha `ob["stanza"]=id`, UV `UVMap` (texture) e materiali coi nomi di `dati/materiali.json`; le decalcomanie `ob["decalco"]=1` (staccate 2 mm, non fanno ombra);
  gli oggetti che si muovono (ante, assi) `ob["mobile"]=1`: danno ombra solo se fermi. Le luci hanno `ob["strato"]="L0"` (emergenza, luna, cartelli) o `"L1"` (neon) e `ob["gruppo"]=0|1|2` (0 fermo, 1 e 2 sfarfallano: chi ha `sf` > 0 in `mappa.luci`).
- `dati/materiali.json`: `{id: {colore, normale, orm, tinta, ruvido, metallo, normaleForza, alfa, passo: metri per ripetizione, suono: 'linoleum'|'piastrella'|'intonaco'|'metallo'|'legno'|'vetro'|'stoffa'|'carta'|'plastica'}}`, texture in `assets/materiali/`.
- Luce calcolata: due strati, `L = L0·e + L1·(1 − m1(1−f1) − m2(1−f2))·c`; `m1`,`m2` = quota dei gruppi che sfarfallano, `c` = corrente. UV della luce = secondo livello (`uv1`). 2,5 cm a punto, atlanti 2048².
- Persone, braccia, porte: luce da una griglia di sonde. Riflessi: una vista a 360° per stanza, corretta sulla scatola della stanza e moltiplicata per la luce del punto.
```js
// src/render/luci.js  class Luci { static carica(dir, motore) → Promise<Luci>;  fermo(materiale, stanza) · mobile(materiale)   aggiungono la luce calcolata ai materiali
//   aggiorna(dt, camera) · corrente(si) · livello(stanza) → 0..1 · irradianza(x,y,z) → [r,g,b] · torcia(si) · vampata(p, forza) }
```

## 9. Aree e file
| Area | File |
|---|---|
| `arredi_medici`, `arredi_vari` | `assets/arredi/`, `strumenti/arredi_medici/`, `strumenti/arredi_vari/`, `dati/arredi/<area>.json` |
| `guscio` | `strumenti/guscio/`, `assets/materiali/`, `dati/materiali.json` |
| `luce` | `strumenti/luce/`, `src/render/luci.js`, `src/render/riflesso.js`, `lab/luce.*` |
| `zombie_corpi` | `strumenti/zombie_corpi/`, `assets/zombie/` |
| `zombie_moto` | `strumenti/zombie_moto/`, `assets/clip/`, `src/zombie/`, `lab/zombie.*` |
| `logica` | `src/logica/`, `prove/logica*.mjs` |
| `rete` | `src/rete/`, `prove/rete_*.mjs`, `prove/classifica.mjs`, `prove/due_pagine.mjs`, `prove/finto_claude.js` |
| `suoni` | `assets/suoni/`, `src/audio/`, `strumenti/suoni/`, `lab/suoni.*` |
| `armi` | `strumenti/armi/`, `assets/armi/` |
| coordinamento | `index.html`, `src/principale.js`, `src/render/{motore,post,modello,ambiente_prova}.js`, `src/arma/`, `assets/braccia/`, `src/ui/`, `prove/{server,foto}.mjs`, `lab/modello.*` |

`dati/arredi/<area>.json`: `[{"id":"letto_degenza","file":"letto_degenza.json","misura":[x,y,z],"solidi":[[x0,y0,z0,x1,y1,z1]],"suono":"metallo","tri":4200,"mobile":false,"note":"…"}]`
(solidi: scatole locali, poche, per camminare e per i proiettili; vuoto se si può attraversare).

## 10. Suoni: nomi
Indice `assets/suoni/indice.json`: `{nome: {"file":["a.mp3","b.mp3"], "vol":1, "raggio":m, "ciclo":false}}`; le varianti si scelgono a caso.
Armi: `<arma>_sparo`, `<arma>_vuota`, `<arma>_caricatore_via`, `<arma>_caricatore_dentro`, `<arma>_carrello` (armi: `pistola`, `pompa`, `mitra`, `fucile`), `pompa_pompa`, `pompa_cartuccia`, `coltello_fendente`, `coltello_colpo`, `arma_cambia`, `bossolo`, `rotazione`, `presa_guanto`.
Impatti: `impatto_{intonaco,piastrella,metallo,legno,vetro,stoffa,plastica,carta,linoleum,carne}`, `colpo_testa`. Giocatore: `passo_{linoleum,piastrella,vetro,cemento}`, `respiro_corsa`, `cuore`, `ferito`, `morte`, `atterra`.
Zombie: `z_{fermo,cammina,insegue,attacca,colpito,muore}_{m,f}`, `z_passo`, `z_corpo_a_terra`, `asse_strappata`, `asse_cade`, `asse_inchiodata`, `vetro_rotto`.
Mondo: `neon_ronzio` (ciclo), `neon_sfarfallio`, `corrente_su`, `generatore_avvio`, `generatore_ciclo`, `porta_apre`, `porta_doppia`, `porta_metallo`, `distributore_gira`, `distributore_cade`, `monitor_bip`, `monitor_piatto`, `goccia`, `notte` (ciclo), `pioggia` (ciclo), `tuono`, `sirena_lontana`, `flebo`, `tavolo`.
Interfaccia: `punti`, `acquisto`, `negato`, `ondata_inizio`, `ondata_fine`, `tocco`.
```js
// src/audio/suono.js  class Suono { static carica(dir); avvia() (in un clic); suona(nome, {p:[x,y,z], vol, tono, ritardo}) → istanza; ciclo(nome, {p, vol}) → {vol(v), ferma()}; ascolta(p, yaw, pitch); stanza(id); volumi({generale, effetti, ambiente}); }
```

Nota (31/12): `src/render/modello.js` ora legge bene le normali OpenGL (+Y): `normalScale = (f, -f)`. Nelle texture il verde non si gira mai.
