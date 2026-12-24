---
name: giochi-claude-code
description: Cinque strumenti gratuiti per creare videogiochi con Claude Code (Claude Code Game Studios, plugin Unreal Engine, MCP for Blender, Audio2Face-3D, ACE-Step) e il flusso per fare un gioco giocabile nel browser. Usala quando l'utente chiede di creare un gioco, un prototipo o la sua colonna sonora, o nomina uno di questi strumenti.
---

# Videogiochi con Claude Code

Dal reel di carlofebbraio_ https://www.instagram.com/reel/DhQO2ypCQ4b/ (fonti lette il 24/12/2026).
Per i giochi dell'utente vale prima la skill `sviluppo-giochi-web`, se c'è. Niente di questo elenco
è ancora stato installato o provato.

## I cinque strumenti

| Strumento | A cosa serve | Cosa ci vuole |
|---|---|---|
| [Claude Code Game Studios](https://github.com/Donchitos/Claude-Code-Game-Studios) (MIT) | 49 agenti e il comando `/prototype`: dall'idea a un gioco nel browser | Node, Python, Chromium: adatto alla sessione cloud |
| [Plugin Unreal Engine](https://github.com/EpicGames/unreal-engine-skills-for-claude-code-plugin) | Claude lavora dentro l'editor di Unreal | Unreal aperto sul computer, plugin ModelContextProtocol e AllToolsets |
| [MCP for Blender](https://github.com/ahujasid/mcp-for-blender) (GPL-3.0, progetto della comunità) | Scene, modelli e animazioni in Blender | Blender aperto sul computer; `uvx mcp-for-blender setup` |
| [Audio2Face-3D](https://github.com/NVIDIA/Audio2Face-3D) | Labiale ed espressioni del viso dalla voce | L'SDK è C++/CUDA: scheda NVIDIA. Licenze diverse per ogni modello |
| [ACE-Step 1.5](https://github.com/ACE-Music/ACE-Step-1.5) (MIT) | Musica originale generata in locale | Meno di 4 GB di memoria video secondo gli autori; i modelli XL almeno 12 |

La sessione cloud non ha scheda video, Unreal o Blender: gli ultimi quattro vanno pensati per il
computer dell'utente. Per la musica de «Il Bivio» resta la regola di `CLAUDE.md`: la sceglie lui.

## Usare Game Studios

Va in una **cartella o repository a parte**, mai dentro HiggsfieldDev: porta con sé il suo
`CLAUDE.md`, le sue impostazioni, gli hook e 75 skill. Lì: `/prototype <idea del gioco>`.

## Il flusso, valido anche senza installarlo

1. Un solo giro di domande: cosa si fa, che sensazione dà, aspetto, difficoltà, obiettivo.
2. Una pagina di brief con le **parole dell'utente** come le ha scritte, il primo minuto di gioco, la
   sfida, cosa c'è adesso e cosa resta per dopo.
3. Prima versione nel browser: un solo gioco che si apre e si gioca fino a vittoria o sconfitta.
   Valori regolabili in `config.js`.
4. Regole: niente emoji come grafica; ogni nemico ha una sagoma sua, non lo stesso ricolorato; non
   copiare la meccanica o la scena simbolo di un gioco esistente; non banalmente facile.
5. Controllo in Chromium: nessun errore, i tasti fanno qualcosa, schermata guardata davvero, testi
   da almeno 14 px a 1080p e non sovrapposti, nessuna schermata bloccata.
6. Alla consegna dire cosa funziona, cosa no, cosa non è stato controllato. Il giudizio vero è di chi
   gioca. Poi una modifica per volta, con un commit per ognuna.
