// I numeri di «Codice rosso». Metri, secondi, quote da 0 a 1. `n` è il numero della chiamata (1, 2, 3…), `q` quante persone ci sono in squadra.
const tetto = (a, v, b) => Math.max(a, Math.min(b, v));

export const ROSSO = {
  // Chi c'è in squadra: il primo è chi gioca, gli altri posti li prendono i colleghi guidati dal computer. `corpo`: il loro aspetto.
  squadra: [
    { tipo: 'umano', nome: 'Tu', corpo: null },
    { tipo: 'collega', nome: 'Marta', corpo: 'dottoressa', profilo: 'svelta', armi: ['mitra'] },
    { tipo: 'collega', nome: 'Bruno', corpo: 'barelliere', profilo: 'forte', armi: ['pompa'] },
    { tipo: 'collega', nome: 'Elio', corpo: 'medico1', profilo: 'calmo', armi: ['mitra'] },
  ],
  // aspetto degli zombie normali: gli altri corpi (guardia, infermiera, chirurgo, primario) sono solo dei tipi speciali, così si riconoscono
  corpi: ['paziente1', 'paziente2', 'paziente3', 'paziente4', 'medico1', 'barelliere', 'dottoressa'],
  rigeneraDopo: 3.4,                                           // qui si sta sempre addosso: la vita risale prima
  armiMassime: 3,                                              // pistola più due

  tempi: { attesa: 3.5, carica: 2.6, respiro: 6.0, perso: 4.0, rinasce: 1.5, carte: 14 }, // rinasce: dopo quanto si alza il paziente perso

  // Il cuore del paziente: secondi che ha prima di fermarsi, dalla strada da fare (corsa per arrivare, spinta per tornare)
  cuore: {
    corsa: 4.6, spinta: 1.6, fisso: 18, largo: n => Math.max(1.3, 2.2 - 0.08 * n),
    colpo: q => [0.026, 0.034, 0.042, 0.048][q - 1],           // quanto perde a ogni colpo di zombie
    addosso: q => 1 + q,                                       // quanti zombie al massimo ce l'hanno col paziente nello stesso momento
    critico: 0.3,                                              // sotto questa quota suona l'allarme
  },
  persiMassimi: 2,                                             // al secondo paziente perso è finita
  golosi: 0.35,                                                // quota di zombie che preferisce il paziente alle persone

  terra: { dura: 30, colpo: 4, vita: 0.5, occhi: 0.78, vel: 0.62 }, // a terra: secondi prima di morire; quanti ne toglie un colpo; con quanta vita ci si rialza
  azioni: { rialza: 2.5, siringa: 1.5, sblocca: 2.0, distanza: { rialza: 1.35, barella: 1.15, sblocca: 1.5, arma: 1.7 }, cono: 1.25 },
  siringhe: q => (q === 1 ? 1 : 0),                            // chi è da solo ne ha una, per rialzarsi
  muro: { pompa: 0, mitra: 2, fucile: 4 },                     // armi appese: dopo quanti pazienti salvati si possono staccare

  barella: {
    largo: 0.72, lungo: 1.98, mezzo: 0.7,                      // mezzo: dal centro agli assi delle ruote
    dietro: -1.42, davanti: 1.40,                              // dove sta chi la tiene
    vel: 1.75, indietro: 0.6, indue: 1.35,                     // velocità a mano; all'indietro; in due
    spinta: 2.3, freno: 2.6,                                   // accelerazione; quando nessuno spinge si ferma da sola
    curva: 1.05,                                               // quanto può girare in fretta: radianti al secondo
    lascia: 0.75,                                              // spostandosi di lato così forte la si lascia
    colpito: 0.45,                                             // chi prende un colpo non spinge per questo tempo
    urto: { da: 1.15, ogni: 0.8, resta: 0.62, forza: 2.7, danno: 18, piano: 0.42 }, // investire: da che velocità, ogni quanto lo stesso, quanta velocità resta; piano: velocità con qualcuno davanti che non si sposta
  },

  // Zombie: vita, forza, velocità e da dove arrivano
  orda: {
    vita: n => (n <= 8 ? 58 + 46 * n : 426 * 1.14 ** (n - 8)),
    tempra: [1, 1.15, 1.25, 1.45],                               // quanto sono più duri se siete in tanti
    forza: n => [0.5, 0.6, 0.7, 0.8, 0.9][n - 1] ?? 1 + 0.05 * (n - 6),
    corsa: n => tetto(0, 0.04 + 0.07 * (n - 1), 0.85),
    medio: n => tetto(0.15, 0.62 - 0.03 * n, 0.62),
    vicino: 8, oltre: 24,
    quanti: n => 3.2 + 1.0 * n,                                // vivi insieme, per uno; gli altri moltiplicano
    gente: [1, 1.5, 1.88, 2.35],
    stretti: 0.9,                                              // se il telefono non ne regge abbastanza, quelli che ci sono hanno più vita (1 = tutta quella che manca)
    ogni: n => Math.max(0.42, 1.7 * 0.93 ** (n - 1)),          // tra una nascita e l'altra, per uno
    ritmo: { attesa: 0, corri: 0.65, spingi: 1, carica: 0.5, respiro: 0.4, perso: 0.5 },
    assalto: { dura: 11, per: 1.3 },                           // appena si sblocca la barella arrivano tutti
    onda: { periodo: 23, alta: 0.24 },                         // poi a ondate: si spara e si respira
    // La regia: se va troppo bene ne arrivano di più, se è andata male un po' meno. Si corregge dopo ogni paziente.
    regia: { inizio: 0.9, bene: 1.12, male: 0.87, perso: 0.78, da: 0.6, a: 1.7, cuoreBene: 0.5, cuoreMale: 0.25 },
    assi: [1, 3],                                              // assi che restano alle finestre all'inizio
  },

  // Tipi speciali: `dal` = da che chiamata; `peso` = quanti ne nascono ogni cento; `insieme` = quanti al massimo vivi
  speciali: {
    guardia: { nome: 'La guardia', consiglio: 'ha il giubbotto: mira alla testa', dal: 2, peso: n => 8 + n, insieme: n => 1 + Math.floor(n / 4), corpo: 'guardia', passo: 'medio', vel: [1.6, 2.0], vita: 1.7, danno: 1.2, difesa: { busto: 0.25, braccio: 0.6 } },
    infermiera: { nome: "L'infermiera", consiglio: 'se urla, tutti corrono: falla tacere', dal: 3, peso: n => 7 + n * 0.6, insieme: n => 1 + Math.floor(n / 6), corpo: 'infermiera', passo: 'medio', vel: [2.0, 2.4], vita: 0.9, danno: 0.8, urlo: { primo: 0.5, vede: 13, ogni: 10, parte: 0.75, dura: 2.2, raggio: 18, furia: 7 } },
    chirurgo: { nome: 'Il chirurgo', consiglio: 'si muove solo quando non lo guardi', dal: 4, peso: n => 5 + n * 0.5, insieme: n => 1 + Math.floor(n / 7), corpo: 'chirurgo', passo: 'corsa', vel: [4.3, 4.7], vita: 2.6, danno: 1.3, cono: 0.74 },
    primario: { nome: 'Il primario', consiglio: 'sbarra la strada alla barella', ogni: 5, corpo: 'medico3', passo: 'medio', vel: [1.45, 1.6], vita: 8, danno: 1.6, scala: 1.09 },
  },

  // Blackout: dalla quarta chiamata ogni tanto va via la corrente per un po'
  buio: { dal: 4, quota: 0.3, dopo: [6, 16], dura: [16, 26] },

  // Ambulanza: dopo il carico parte e ne arriva un'altra
  ambulanza: { ferma: 2.0, parte: 4.2, via: 3.2, torna: 5.0, lontano: 17 }, // ferma: portelli che si chiudono
};
