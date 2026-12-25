// Numeri del gioco in un posto solo. Metri, secondi, radianti.
// Durate, finestre dei colpi e velocità delle camminate NON stanno qui: arrivano dal json delle mosse.
export const CONFIG = {
  passo: 1 / 60,                 // passo fisso della logica
  massimoPassi: 5,               // dopo una pausa del browser non si rincorre il tempo perso

  giocatore: {
    vita: 100, resistenza: 90, rigenera: 45, attesaRigenera: 0.5, raggio: 0.36,
    accelera: 17, frena: 21, frenaScatto: 13,
    gira: 13, giraScatto: 5.5, spintaGiro: 95,          // velocità di rotazione (rad/s) e sua accelerazione (rad/s2)
    ritmoMassimo: 1.9,                                  // quanto si può accelerare una camminata prima che i piedi sembrino finti
    latoAgganciato: 2.35, indietroAgganciato: 2.2, avantiAgganciato: 3.7,
    tieniCorsa: 0.2, tieniFiala: 0.3, coda: 0.4, graziaCatena: 0.22, dopoCapriola: 0.28,
    costi: { L1: 14, L2: 14, L3: 18, H: 26, RunAtk: 20, RollAtk: 14, Riposte: 0, Roll: 22, Backstep: 14, Parry: 8, corsa: 12 },
    // danno, equilibrio tolto, spinta (m/s), fermo immagine (s), scossa della camera, tipo di suono
    colpi: {
      L1: { danno: 22, equilibrio: 20, spinta: 2.2, fermo: 0.060, scossa: 0.16, suono: 'fendente_leggero' },
      L2: { danno: 22, equilibrio: 20, spinta: 2.2, fermo: 0.060, scossa: 0.16, suono: 'fendente_leggero' },
      L3: { danno: 31, equilibrio: 32, spinta: 3.2, fermo: 0.080, scossa: 0.24, suono: 'fendente_pesante' },
      H: { danno: 42, equilibrio: 46, spinta: 4.2, fermo: 0.095, scossa: 0.34, suono: 'fendente_pesante' },
      RunAtk: { danno: 34, equilibrio: 34, spinta: 3.8, fermo: 0.080, scossa: 0.28, suono: 'fendente_pesante' },
      RollAtk: { danno: 22, equilibrio: 22, spinta: 2.2, fermo: 0.060, scossa: 0.18, suono: 'fendente_leggero' },
      Accendi: { danno: 16, equilibrio: 24, spinta: 2.4, fermo: 0.060, scossa: 0.18, suono: 'fendente_leggero' },      // il fendente con la lama appena accesa
      Riposte: { danno: 22, critico: 3, equilibrio: 100, spinta: 3.0, fermo: 0.110, scossa: 0.42, suono: 'fendente_pesante' },
    },
    carica: { tempo: 0.65, danno: 0.55, equilibrio: 0.7, lento: 0.05 },   // pesante tenuto: quanto dura e quanto aggiunge
    aggancioMagnete: { giro: 9, gittata: 1.25 },         // i colpi seguono il bersaglio prima della finestra e non lo attraversano
    cura: { quota: 0.5, versa: 0.7 },                     // parte della vita che torna, secondi in cui torna
    lama: { dura: 20, danno: 1.5, sfuma: 2.5 },
    recupero: { tieni: 0.6, fine: 3.0, quota: 0.45 },    // vita che si può riprendere colpendo subito
    parata: { arco: 1.9, fermo: 0.09, scossa: 0.22, resa: 18 },
    risposta: { distanza: 2.3, posto: 1.38, fermo: 0.07 },      // da quanto lontano parte, dove ci si mette (la clip è fatta per 1,25: un palmo di lama resta in vista), fermo immagine quando la lama entra
    danno: { invulnerabile: 0.45, forteDa: 24, cadutaDa: 34, fermo: 0.085, scossa: 0.4 },
    morte: { visiera: 0.55, occhi: 0.86, buio: -0.4, scritta: 0.1, ritorno: 3.6, fianco: 0.7, gira: 1.9 },   // visiera e occhi: parte della mossa; buio, scritta, ritorno: secondi dalla sua fine; la camera gira verso il suo davanti
    pocaVita: 0.28,
  },

  nemici: {
    // quanti e quali per ondata; i posti li dà l'arena
    ondate: [['spento'], ['spento', 'spento'], ['veglia']],
    attesaOndata: 3.2,
    spento: { nome: 'Lo Spento', vita: 88, equilibrio: 36, scala: 1, cammina: 1.2, vaga: 0.6, raggio: 0.38, danno: 1, pausa: [1.0, 1.6], pazienza: [0.7, 1.7], doppio: 0 },
    veglia: { nome: 'Lo Spento della Veglia', vita: 215, equilibrio: 62, scala: 1.1, cammina: 1.5, vaga: 0.6, raggio: 0.42, danno: 1.25, pausa: [0.8, 1.2], pazienza: [0.35, 1.0], doppio: 0.4 },
    vista: 11, arcoVista: 1.25, udito: 4.2, perso: 22,
    anello: 2.7,                                        // distanza a cui gira attorno
    girare: 3.4, seguire: 2.6,                          // rad/s da libero e mentre prepara il colpo
    lasciaSeguire: 0.14,                                // da quanti secondi prima del colpo non corregge più la mira
    colpi: {
      E_Atk1: { danno: 24, equilibrio: 20, spinta: 3.0, peso: 1.0, da: 0, a: 2.4 },
      E_Atk2: { danno: 20, equilibrio: 20, spinta: 2.6, peso: 1.2, da: 0, a: 2.1 },
      E_Atk3: { danno: 36, equilibrio: 40, spinta: 4.6, peso: 0.7, da: 1.2, a: 2.8 },
    },
    corazza: 8,                                         // equilibrio in più mentre prepara il colpo
    ritornoEquilibrio: 3.0,
    sbilanciato: 2.1,
    nascita: 1.5, cenereDopo: 0.6, cenereDura: 1.5,
    crolloDa: 1.2, tonfi: [[0.55, 0.4], [2.05, 0.7]],   // E_Dead: da dove parte se è già in ginocchio; ginocchia e corpo a terra (s, volume)
  },

  lama: { da: 0.12, a: 1.05, larga: 0.05, generosa: 0.07 },   // lungo Y di PresaD

  aggancio: { distanza: 18, perso: 24, scattoMouse: 0.32, scattoDito: 0.34, scattoLeva: 0.7 },

  camera: {
    fov: 52, fovVerticale: 60, distanza: 3.9, distanzaAgganciato: 4.25, altezza: 1.62, spalla: 0.34, spallaAgganciato: 0.5, fianco: [0.85, 0.3], inclina: 0.11, inclinaAgganciato: 0.13,   // fianco: il nemico agganciato sta di lato (metri, angolo massimo)
    minimo: -0.42, massimo: 1.05, raggio: 0.22, vicina: 0.12, stretto: 1.7, sopra: 0.85, lati: [0.1, 0.2, 0.32], scarto: 4,
    segue: 11, segueY: 7, gira: 4.6, rientra: 16, uscita: 2.4, fovCorsa: 3.5, scossa: 0.11,
  },

  fiale: { quante: 3, rese: 2, viaggio: 0.65 },         // nella fondina; quante ne ridanno al massimo i nemici per ogni lama accesa; secondi di volo della brace
  lume: { gioco: 1.6, guarda: 1.1, studio: 1.3 },       // luce che accompagna il protagonista: nella vetrina rischiara il volto sotto la visiera
  occhi: { arco: 1.05, alto: 0.42, collo: 0.4 },            // testa che guarda il bersaglio
  visiera: { su: -1.02, seduto: -1.5, giu: 0, attesa: 4 },

  resa: {
    alta: { pixel: 2, post: true, bagliore: 3, campioni: 4, ombre: 2048 },
    media: { pixel: 1.5, post: true, bagliore: 2, campioni: 2, ombre: 1024 },
    bassa: { pixel: 1, post: false, bagliore: 0, campioni: 0, ombre: 1024 },
  },
};
