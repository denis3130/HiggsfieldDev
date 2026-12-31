# Turno di notte

Sparatutto in prima persona a ondate, nel browser (computer e telefono). Sei l'ultimo rimasto in un ospedale di notte: pazienti, medici e infermieri morti si rialzano, strappano le assi dalle finestre ed entrano.

## Come si gioca

- **Computer:** WASD per camminare, mouse per guardare, clic per sparare, clic destro per mirare, R ricarica, F usa (porte, armi, macchine, assi), V coltello, C accucciato, Maiusc corre, Spazio salta, **I ispeziona** (la pistola gira sul dito come nel reel), 1-2 o rotella cambiano arma, Esc pausa.
- **Telefono:** levetta a sinistra per muoversi, dito a destra per guardare, tasti per sparare, mirare, ricaricare e usare.
- Colpi e uccisioni danno punti; coi punti si aprono porte, si comprano armi e flebo (potenziamenti). Il generatore nel locale tecnico riaccende la corrente e tutto il reparto cambia luce.

## Com'è fatto

| Cartella | Cosa c'è |
|---|---|
| `index.html`, `src/principale.js` | pagina e regia del gioco |
| `src/logica/` | regole pure, senza grafica: ondate, punti, porte, armi, percorsi. Tutti i valori di bilanciamento in `config.js` |
| `src/render/` | motore, materiali, luce calcolata, riflessi, resa finale |
| `src/arma/`, `src/zombie/`, `src/effetti/`, `src/audio/`, `src/ui/`, `src/mondo/` | mani e armi, orda, sangue e fumo, suoni, schermate, ospedale |
| `dati/` | mappa, arredi, pose, crediti |
| `assets/` | modelli (formato «tdn1», `CONTRATTO.md`), texture, suoni, movimenti, luce |
| `strumenti/` | tutto quello che costruisce modelli, ospedale, luce e pacchetto |
| `lab/` | pagine di prova dei singoli pezzi (non si pubblicano) |
| `prove/` | prove automatiche delle regole e fotografo |

## Lavorarci

- Provarlo: `node prove/server.mjs` e aprire la pagina; con `?prova=1` il gioco non parte da solo e si comanda da fuori (`window.gioco`).
- Prove delle regole: `node prove/logica_regole.mjs`, `logica_spazio.mjs`, `logica_partite.mjs`.
- Arredi: posizioni in `strumenti/arreda.py` (deve dire «nessun problema»).
- Ospedale: `strumenti/guscio/costruisci.py <scena.blend>`, poi la luce con `strumenti/luce/tutto.sh <scena.blend> <lavoro> <uscita>` (circa 20 minuti con 4 processori liberi) e l'uscita va in `assets/mondo/`. Se cambia un modello o una texture di un arredo la luce va rifatta, altrimenti i colori non combaciano.
- Pubblicarlo: `node strumenti/crediti.mjs`, poi `node strumenti/impacchetta.mjs <cartella>`: prende solo i file usati, prepara le texture leggere per il telefono e i gruppi per la pubblicazione.

Regole tecniche comuni in `CONTRATTO.md`, autori e licenze in `CREDITI.md`.
