// Le parole e le cose del gioco: statistiche, abilita', armi, materiali, mostri, missioni e la voce del Sistema.

export const STAT = {
  forza:      { nome: 'Forza',      dice: 'I colpi fanno più male.' },
  agilita:    { nome: 'Agilità',    dice: 'Attacchi più veloci, più fiato per schivare.' },
  vitalita:   { nome: 'Vitalità',   dice: 'Più vita.' },
  percezione: { nome: 'Percezione', dice: 'Più critici. Schivate e parate perfette più facili.' },
  spirito:    { nome: 'Spirito',    dice: 'Più energia, abilità più forti, richiami più sicuri.' },
};

// Le abilita' non si comprano: nascono da come lotti. "nasce" e' quello che il Sistema conta di nascosto.
export const ABILITA = {
  affondo:  { nome: 'Affondo di Luce', dice: 'Attraversi il nemico in un lampo.', energia: 14, attesa: 4,  danno: 1.9, tenuta: 18, icona: 'affondo', nasce: null },
  onda:     { nome: 'Lama Lunga', dice: 'Il fendente si stacca dalla spada e vola via.', energia: 22, attesa: 6, danno: 2.1, tenuta: 16, icona: 'onda', nasce: { cosa: 'catena', quante: 12 }, indizio: 'Nasce in chi finisce quello che comincia.' },
  passo:    { nome: 'Passo Spezzato', dice: 'Sparisci e ricompari alle sue spalle.', energia: 18, attesa: 7, danno: 2.3, tenuta: 20, icona: 'passo', nasce: { cosa: 'schivataPerfetta', quante: 10 }, indizio: 'Nasce in chi aspetta l’ultimo istante.' },
  riflesso: { nome: 'Riflesso', dice: 'Per due secondi ogni colpo ricevuto torna indietro.', energia: 26, attesa: 14, danno: 2.4, tenuta: 40, icona: 'riflesso', nasce: { cosa: 'parataPerfetta', quante: 10 }, indizio: 'Nasce in chi non indietreggia.' },
  giudizio: { nome: 'Giudizio', dice: 'Salti e fai crollare il cielo su tutti.', energia: 38, attesa: 15, danno: 3.6, tenuta: 45, icona: 'giudizio', nasce: { cosa: 'esecuzione', quante: 6 }, indizio: 'Nasce in chi mette la parola fine.' },
  furia:    { nome: 'Cuore in Fiamme', dice: 'Dieci secondi più veloce. Ogni colpo ti ridà vita.', energia: 45, attesa: 45, danno: 0, tenuta: 0, icona: 'furia', nasce: { cosa: 'vittoriaAlLimite', quante: 2 }, indizio: 'Nasce in chi vince quando dovrebbe essere morto.' },
};

export const ARMI = {
  filo:      { nome: 'Filo del Sistema', dice: 'La lama che è uscita dal tuo occhio la prima notte.', danno: 11, critico: 0, tenuta: 1, velocita: 1, colore: '#3a8dff', costo: null },
  vetro:     { nome: 'Vetro Nero', dice: 'Leggera e cattiva. I critici fanno molto più male.', danno: 13, critico: 0.12, tenuta: 0.8, velocita: 1.10, colore: '#ff8a3c', costo: { vetro: 6, maschera: 2 } },
  catena:    { nome: 'Spezzacatene', dice: 'Lenta. Quello che tocca perde l’equilibrio.', danno: 19, critico: 0, tenuta: 1.6, velocita: 0.88, colore: '#ff4a34', costo: { basalto: 5, anello: 3 } },
  alba:      { nome: 'Alba Incrinata', dice: 'Porcellana e oro. Ogni colpo ti ridà energia.', danno: 21, critico: 0.05, tenuta: 1.1, velocita: 1.03, colore: '#ffd27a', costo: { oro: 4, porcellana: 6 } },
};
export const POTENZIA = { massimo: 5, danno: 0.16, cristalli: [2, 4, 7, 11, 16] };

export const MATERIALI = {
  cristallo:  { nome: 'Cristallo di varco', colore: '#7fd0ff' },
  vetro:      { nome: 'Vetro nero', colore: '#ff8a3c' },
  maschera:   { nome: 'Maschera rotta', colore: '#f2ead8' },
  basalto:    { nome: 'Cuore di basalto', colore: '#ff4a34' },
  anello:     { nome: 'Anello di catena', colore: '#a08a76' },
  porcellana: { nome: 'Porcellana viva', colore: '#ffffff' },
  oro:        { nome: 'Filo d’oro', colore: '#ffd27a' },
  cenere:     { nome: 'Cenere viola', colore: '#b07aff' },
  pozione:    { nome: 'Fiala rossa', colore: '#ff5a6a', usa: 'Ti ridà metà della vita.' },
};

// "umano: true" vuol dire che si muove con i movimenti registrati del protagonista
export const MOSTRI = {
  eco:        { nome: 'Eco', dice: 'Ha la tua faccia. Impara mentre ti guarda.', rango: 'E', umano: true, modello: 'eroe_vero', spettro: true, spada: true, scala: 1, vita: 340, tenuta: 78, danno: 15, esp: 90, raggio: 0.34, alto: 1.78, passo: 3.6, premio: { cristallo: 2 } },
  // i Caduti: Portatori rimasti dentro un varco. Hanno il corpo di chi erano, ombra e una maschera bianca
  vuoto:      { nome: 'Volto Vuoto', dice: 'Era un Portatore. Ha lasciato qui la faccia.', rango: 'E', umano: true, modello: 'eroe_vero', spettro: true, maschera: true, colore: '#7a5cff', scala: 1, vita: 88, tenuta: 30, danno: 10, esp: 26, premio: { maschera: 0.5, vetro: 0.45, cristallo: 0.35 } },
  guizzo:     { nome: 'Guizzo', dice: 'Lo vedi dopo che ti ha tagliato.', rango: 'E', umano: true, modello: 'eroe_vero', spettro: true, maschera: true, colore: '#2fe0b4', scala: 0.93, vita: 66, tenuta: 24, danno: 8, esp: 30, premio: { vetro: 0.7, cristallo: 0.4 } },
  boia:       { nome: 'Boia Muto', dice: 'Conta fino a tre. Poi cade la lama.', rango: 'E', umano: true, modello: 'eroe_vero', spettro: true, maschera: true, colore: '#ff4326', scala: 1.27, vita: 205, tenuta: 78, danno: 19, esp: 62, peso: 2.2, premio: { basalto: 0.8, anello: 0.6, cristallo: 0.6 } },
  primo:      { nome: 'Il Primo Portatore', dice: 'È entrato prima di tutti. Nessuno gli ha detto come si esce.', rango: 'E', boss: true, umano: true, modello: 'eroe_vero', spettro: true, maschera: true, colore: '#ffb53a', scala: 1.52, vita: 920, tenuta: 170, danno: 20, esp: 330, peso: 5, premio: { porcellana: 3, oro: 2, cristallo: 4 } },
  scheggia:   { nome: 'Scheggia', dice: 'Sola scappa. In quattro no.', rango: 'E', vita: 58, tenuta: 22, danno: 9, esp: 16, premio: { vetro: 0.6, maschera: 0.3, cristallo: 0.25 } },
  mietitrice: { nome: 'Mietitrice', dice: 'Non si muove. Poi sei già tagliato.', rango: 'D', vita: 150, tenuta: 46, danno: 17, esp: 44, premio: { vetro: 0.7, cristallo: 0.5 } },
  frana:      { nome: 'Frana', dice: 'Le catene non servivano a fermarla. Servivano ad avvisare.', rango: 'E', vita: 260, tenuta: 95, danno: 22, esp: 60, premio: { basalto: 1, anello: 0.8, cristallo: 0.6 } },
  lanternaio: { nome: 'Lanternaio', dice: 'Se la fiamma ti guarda, corri.', rango: 'D', vita: 105, tenuta: 34, danno: 15, esp: 40, premio: { cenere: 0.8, cristallo: 0.5 } },
  custode:    { nome: 'Custode Incrinato', dice: 'Dentro l’armatura non c’è nessuno. Combatte lo stesso.', rango: 'E', boss: true, vita: 900, tenuta: 160, danno: 21, esp: 320, premio: { porcellana: 3, oro: 2, cristallo: 4 } },
  corvi:      { nome: 'Re dei Corvi', dice: 'Ogni spada nella corona era di un Portatore.', rango: 'C', boss: true, vita: 2300, tenuta: 240, danno: 34, esp: 900, premio: { oro: 4, cristallo: 8 } },
  tigre:      { nome: 'Spezzacatene', dice: 'Il Sistema aveva messo il collare. Il collare è rotto.', rango: '???', fuori: true, boss: true, vita: 6000, tenuta: 400, danno: 58, esp: 4000, premio: { cristallo: 20 } },
  drago:      { nome: 'Notte Intera', dice: 'Dorme da prima dei numeri.', rango: '???', fuori: true, boss: true, vita: 9000, tenuta: 500, danno: 70, esp: 7000, premio: { cristallo: 30 } },
};

export const MISSIONI = {
  occhi:   { tipo: 'principale', titolo: 'Apri gli occhi', testo: 'Qualcosa è uscito dal varco dietro di te. Ha la tua faccia.', fai: [{ id: 'eco', testo: 'Batti la tua Eco', quante: 1 }], premio: { esp: 40, punti: 2 }, sbaglio: 'L’Eco prende il tuo posto.' },
  varco1:  { tipo: 'principale', titolo: 'Il primo varco', testo: 'Un varco di rango E si è aperto vicino al sentiero. Chiudilo.', fai: [{ id: 'varco', testo: 'Chiudi un varco', quante: 1 }], premio: { esp: 120, cristallo: 3 } },
  risposta:{ tipo: 'principale', titolo: 'Chi risponde?', testo: 'I mostri battuti lasciano una fiamma. Nessuno ha mai provato a chiamarla.', fai: [{ id: 'richiamo', testo: 'Richiama un mostro caduto', quante: 1 }], premio: { esp: 150, punti: 1 } },
  esameD:  { tipo: 'esame', titolo: 'Esame di rango D', testo: 'Chiudi un varco senza cadere. Il Sistema guarda.', fai: [{ id: 'varcoVivo', testo: 'Chiudi un varco senza morire', quante: 1 }], premio: { rango: 'D', punti: 3 } },
  lama:    { tipo: 'principale', titolo: 'Una lama tua', testo: 'Quello che lasciano i mostri taglia meglio di quello che ti ho dato io. Apri il menu, pagina Armi.', fai: [{ id: 'forgia', testo: 'Forgia un’arma', quante: 1 }], premio: { esp: 260, cristallo: 4 } },
  indue:   { tipo: 'principale', titolo: 'Non più da solo', testo: 'Adesso possono camminare con te in due. Trova il secondo.', fai: [{ id: 'schiera', testo: 'Tieni due Niumon con te', quante: 1 }], premio: { esp: 320, punti: 2 } },
  ancora:  { tipo: 'taglia', ripete: true, titolo: 'Ancora', testo: 'Il Sistema non ha finito con te. Chiudi un altro varco.', fai: [{ id: 'varco', testo: 'Chiudi un altro varco', quante: 1 }], premio: { esp: 180, cristallo: 3 } },   // quando non c'e' altro: torna ogni volta, senza finestre
  esameC:  { tipo: 'esame', titolo: 'Esame di rango C', testo: 'Un varco instabile. Dentro non funziona il ritorno.', fai: [{ id: 'instabile', testo: 'Chiudi un varco instabile', quante: 1 }], premio: { rango: 'C', punti: 4 } },
};
export const GIORNALIERA = {
  titolo: 'Corpo da Portatore', testo: 'Ogni giorno. Anche quando non hai voglia. Soprattutto allora.',
  fai: [{ id: 'corsa', testo: 'Corri', quante: 1200, unita: 'm' }, { id: 'colpi', testo: 'Colpi a segno', quante: 60 }, { id: 'schivate', testo: 'Schivate', quante: 15 }, { id: 'parate', testo: 'Parate perfette', quante: 4 }],
  premi: [{ id: 'cura', nome: 'Ripristino completo' }, { id: 'punti', nome: '3 punti' }, { id: 'scatola', nome: 'Scatola a sorpresa' }],
  sbaglio: 'Zona di Penalità.',
};
// le missioni segrete compaiono nel menu solo quando il loro mostro esiste: queste due aspettano i modelli nuovi
export const SEGRETE = {};
export const SEGRETE_PROSSIME = {
  collare: { titolo: '???', vero: 'Il collare rotto', indizio: 'Di notte qualcosa beve al lago. Non attaccare per primo.', mostro: 'tigre' },
  notte:   { titolo: '???', vero: 'Notte Intera', indizio: 'Porta alla montagna sette fiamme che ti rispondono.', mostro: 'drago' },
};

export const TITOLI = {
  nessuno:    { nome: 'Senza titolo', dice: '' },
  sestesso:   { nome: 'Chi ha battuto sé stesso', dice: '+4% danni', danno: 0.04, conta: { cosa: 'vinto:eco', quante: 1 } },
  maschere:   { nome: 'Rompimaschere', dice: '+8% danni ai Caduti', contro: { vuoto: 0.08, guizzo: 0.08, boia: 0.08, primo: 0.08 }, conta: { cosa: 'maschere', quante: 30 } },
  intoccato:  { nome: 'Intoccato', dice: '+5% critici', critico: 0.05, conta: { cosa: 'bossSenzaDanni', quante: 1 } },
  instancabile:{ nome: 'Instancabile', dice: '+20% fiato', fiato: 0.2, conta: { cosa: 'giornaliere', quante: 3 } },
  chiamato:   { nome: 'Quello a cui rispondono', dice: '+15% danni dei Niumon', niumon: 0.15, conta: { cosa: 'richiami', quante: 3 } },
};

export const VOCE = {
  inizio: ['Soggetto trovato.', 'Respira.', 'Occhio sinistro: collegato.', 'Benvenuto, Portatore.'],
  eco: ['È uscito da dove sei uscito tu.', 'Ha la tua faccia.', 'Vuole anche il resto.'],
  dopoEco: ['Qui non c’è niente da richiamare.', 'Eri tu.'],
  livello: ['Il corpo ricorda.', 'Continua.', 'Più in alto.', 'Non fermarti adesso.'],
  morte: ['Sei caduto. Capita ai Portatori di rango {r}.', 'Riprova. Il mostro non si stancherà di aspettarti.', 'Dolore registrato. Utilità del dolore: alta.', 'Il corpo ha ceduto. La volontà, vediamo.'],
  varcoE: ['Nessuno esce finché il custode respira.', 'Conta le maschere. Poi conta quelle che si muovono.'],
  sala: ['Le maschere hanno sentito.', 'Una sala in meno.', 'Ne resta uno.'],
  boss: { primo: ['È entrato prima di tutti.', 'Nessuno gli ha detto come si esce.'] },
  fase: ['La maschera cede.', 'Adesso combatte davvero.'],
  richiamoSi: ['Ti ha risposto.', 'Da oggi non è più un Caduto. È un Niumon.'],
  richiamoNo: ['Non ti sente.', 'Ancora una volta.', 'La fiamma si è spenta.'],
  rifiuto: ['Rifiuto registrato.', 'Rifiuto ignorato.'],
  perfetta: ['Bene.', 'Visto.', 'Ancora.'],
  penalita: ['Missione giornaliera non completata.', 'Zona di Penalità. Sopravvivi per 60 secondi.'],
  richiamo: ['La fiamma ti sente.', 'Dillo.', 'Non è un ordine. È un invito.'],
};

// ---------- dove si aprono i varchi nella valle ----------
export const VARCHI = {
  sentiero:  { x: 11, z: 27, giro: -0.55, nome: 'Varco del sentiero' },
  bosco:     { x: -86, z: 40, giro: 1.2, nome: 'Varco del bosco' },
  lago:      { x: 62, z: 60, giro: -1.9, nome: 'Varco del lago' },
  balze:     { x: -46, z: -52, giro: 0.6, nome: 'Varco delle balze' },
  altopiano: { x: 80, z: -66, giro: -0.8, nome: 'Varco dell’altopiano' },
  cerchio:   { x: 0, z: -118, giro: 0, nome: 'Varco del cerchio' },
};
// chi esce in ogni sala, a ondate. Salendo di rango si aggiungono corpi, non solo vita
export const ONDATE = {
  maschere: [['vuoto'], ['vuoto', 'guizzo']],
  colonne: [['guizzo', 'vuoto'], ['boia', 'vuoto']],
  arena: ['primo'],
  extra: { D: { maschere: [[], ['vuoto']], colonne: [['vuoto'], ['guizzo']] }, C: { maschere: [['guizzo'], ['boia']], colonne: [['vuoto', 'guizzo'], ['boia']] } },
};
// Caduti usciti dalle crepe: stanno fermi, girati verso niente, finche' non ti sentono
export const BRANCHI = [
  { x: 26, z: 8, chi: ['vuoto'], dal: 1 }, { x: -34, z: 44, chi: ['vuoto', 'guizzo'], dal: 3 }, { x: 44, z: 40, chi: ['vuoto', 'vuoto'], dal: 3 }, { x: -92, z: 14, chi: ['guizzo', 'guizzo'], dal: 5 }, { x: 8, z: -30, chi: ['boia'], dal: 5 },
  { x: -48, z: -30, chi: ['vuoto', 'guizzo', 'vuoto'], dal: 7 }, { x: 60, z: -30, chi: ['boia', 'vuoto'], dal: 8 }, { x: 4, z: -76, chi: ['guizzo', 'boia', 'guizzo'], dal: 10 },
];

// chi c'e' dietro: si legge in fondo alle Opzioni
export const CREDITI = [
  'Storia, mondo, musiche e interfaccia sono originali, fatti per questo gioco. Il protagonista e i suoi movimenti sono stati generati con Higgsfield e poi rifiniti.',
  'Rumori: registrazioni di pubblico dominio (CC0) di Freesound, dall’archivio FSD50K di Fonseca e altri (CC BY 4.0).',
  'Strumenti delle musiche: Fluid R3 GM di Frank Wen (licenza MIT). Grafica 3D: three.js (licenza MIT). Caratteri: Faculty Glyphic e Commissioner (SIL Open Font License 1.1).',
];
