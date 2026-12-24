// Tutti i numeri e i testi del gioco stanno qui: per bilanciarlo basta toccare questo file.

export const REGOLE = {
  versioneSalvataggio: 1,
  giorno: 20 * 60,                 // secondi veri per un giorno intero
  esploratore: { vita: 100, passo: 2.5, corsa: 4.8, scatto: 6.9, giu: 1.7, fiato: 100, fiatoScatto: 17, fiatoSchivata: 20, fiatoRipresa: 26, schivata: 0.62, invulnerabile: 0.48, velSchivata: 7.6, ripresaDopo: 6, ripresa: 11 },
  cavalcata: { trotto: 8.2, galoppo: 12.6, salto: 8.4 },
  lancio: { gravita: 15 },
  vista: { raggio: 15, angolo: 0.62, erba: 2.4, udito: { fermo: 0, giu: 1.4, passo: 4.6, corsa: 8.5, scatto: 11.5, cavalcata: 14 } },
  esperienza: (l) => Math.round(l * l * 1.7 + 14),       // punti per passare dal livello l al successivo
  livelloMax: 40,
  statistica: (b, l) => Math.floor((b * 2 * l) / 100) + 5,
  salute: (b, l) => Math.floor((b * 2 * l) / 100) + l + 12,
  stab: 1.25, forte: 1.5, debole: 0.5, critico: 0.07, critMolt: 1.5,
  sintonia: { perfetta: 0.055, buona: 0.125, multPerfetta: 1.5, multBuona: 1.25 },
  schivata: { perfetta: 0.15, parziale: 0.30, multParziale: 0.5 },
  stili: { rapido: { nome: 'Rapido', forza: 0.72, attesa: 0.58 }, normale: { nome: 'Normale', forza: 1, attesa: 1 }, potente: { nome: 'Potente', forza: 1.38, attesa: 1.5 } },
  punti: { prima: 20, passo: 6, completa: 15 },
  // il Legame si riempie lottando bene e resta da una lotta all'altra; quando e' pieno si usa la mossa suprema
  legame: { perfetta: 0.20, buona: 0.09, schivata: 0.20, parata: 0.09, danno: 0.45, vinta: 0.08 }, suprema: { p: 128, buona: 1.12, perfetta: 1.3, attesa: 1.25 },
};
// una mossa suprema per ogni tipo: la scena sta in supreme.js
export const SUPREME = {
  Stella: { nome: 'Stella cadente', d: 'Sei colpi da sei parti, poi giù dal cielo come una cometa.' }, Fuoco: { nome: 'Cuore del vulcano', d: 'La terra si apre e un vulcano gli cresce sotto i piedi.' }, Acqua: { nome: 'Grande marea', d: 'Un’onda alta come una casa, e in cima lui.' }, Erba: { nome: 'Primavera', d: 'Tutto fiorisce insieme, anche quello che gli sta sotto.' },
  Terra: { nome: 'Montagna', d: 'Due mani di roccia si alzano e si chiudono.' }, Vento: { nome: 'Occhio del ciclone', d: 'Lo porta su, e poi lo riporta giù.' }, Ombra: { nome: 'Eclissi', d: 'Il sole diventa nero e la terra si apre sulle stelle.' }, Luce: { nome: 'Primo mattino', d: 'Il tempo corre fino all’alba.' },
};

export const TIPI = {
  Neutro: { col: '#a8a090', col2: '#e8e0d0' }, Fuoco: { col: '#e8542c', col2: '#ffd048' }, Acqua: { col: '#2c7cd8', col2: '#8ce0f8' }, Erba: { col: '#3c9c44', col2: '#b8ec68' }, Terra: { col: '#a06838', col2: '#e8c488' },
  Vento: { col: '#4cb0c8', col2: '#e0fcff' }, Ombra: { col: '#6a4a9c', col2: '#c8a0f0' }, Luce: { col: '#e8b428', col2: '#fff8c8' },
};
// chi e' forte contro chi: ognuno batte due tipi e ne teme due
const FORTI = { Fuoco: ['Erba', 'Ombra'], Acqua: ['Fuoco', 'Terra'], Erba: ['Acqua', 'Terra'], Terra: ['Fuoco', 'Vento'], Vento: ['Erba', 'Luce'], Ombra: ['Luce', 'Vento'], Luce: ['Ombra', 'Acqua'] };
export const forti = (t) => FORTI[t] || [];
export const temuti = (t) => Object.keys(FORTI).filter((k) => FORTI[k].includes(t));
export function efficacia(mossa, bersaglio) { if (mossa === 'Neutro') return 1; if (FORTI[mossa].includes(bersaglio)) return REGOLE.forte; if (mossa === bersaglio || (FORTI[bersaglio] || []).includes(mossa)) return REGOLE.debole; return 1; }

// gesto: balzo (colpo da vicino), spara (da lontano), pesta (onda a terra), codata, area (zona attorno al bersaglio), canta (nessun danno)
export const MOSSE = {
  azione: { nome: 'Azione', tipo: 'Neutro', p: 36, gesto: 'balzo', d: 'Una spinta con tutto il corpo.' }, graffio: { nome: 'Graffio', tipo: 'Neutro', p: 40, gesto: 'balzo', segno: 'graffio', d: 'Unghiate veloci.' }, morso: { nome: 'Morso', tipo: 'Neutro', p: 52, gesto: 'balzo', segno: 'morso', d: 'Stringe forte e non molla.' }, testata: { nome: 'Testata', tipo: 'Neutro', p: 62, gesto: 'balzo', attesa: 1.15, d: 'Rincorsa e zuccata.' },
  ringhio: { nome: 'Ringhio', tipo: 'Neutro', p: 0, gesto: 'canta', eff: { att: -1 }, d: 'Fa paura: il nemico attacca meno forte.' },
  braci: { nome: 'Braci', tipo: 'Fuoco', p: 42, gesto: 'spara', stato: ['brucia', 0.2], d: 'Tizzoni che a volte scottano.' }, codaArdente: { nome: 'Coda ardente', tipo: 'Fuoco', p: 58, gesto: 'codata', stato: ['brucia', 0.25], d: 'Una frustata di fuoco tutt’attorno.' }, fiammata: { nome: 'Fiammata', tipo: 'Fuoco', p: 82, gesto: 'area', attesa: 1.3, stato: ['brucia', 0.35], d: 'Un muro di fuoco: tieniti lontano.' },
  spruzzo: { nome: 'Spruzzo', tipo: 'Acqua', p: 42, gesto: 'spara', d: 'Un getto d’acqua ben mirato.' }, ondina: { nome: 'Ondina', tipo: 'Acqua', p: 58, gesto: 'pesta', stato: ['lento', 0.3], d: 'Un’onda bassa che rallenta.' }, cascata: { nome: 'Cascata', tipo: 'Acqua', p: 80, gesto: 'area', attesa: 1.3, d: 'L’acqua cade tutta insieme.' },
  assorbi: { nome: 'Assorbi', tipo: 'Erba', p: 38, gesto: 'spara', beve: 0.5, d: 'Ruba forza e guarisce chi la usa.' }, foglia: { nome: 'Foglia tagliente', tipo: 'Erba', p: 55, gesto: 'spara', crit: 0.2, d: 'Foglie affilate: spesso colpo critico.' }, spore: { nome: 'Spore', tipo: 'Erba', p: 0, gesto: 'canta', stato: ['sonno', 0.75], d: 'Una nuvola che fa addormentare.' }, tempesta: { nome: 'Tempesta di foglie', tipo: 'Erba', p: 84, gesto: 'area', attesa: 1.35, d: 'Un turbine verde che travolge tutto.' },
  sassata: { nome: 'Sassata', tipo: 'Terra', p: 46, gesto: 'spara', d: 'Un sasso, dritto sul muso.' }, pestone: { nome: 'Pestone', tipo: 'Terra', p: 64, gesto: 'pesta', stato: ['lento', 0.25], d: 'Fa tremare il terreno.' }, carica: { nome: 'Carica', tipo: 'Terra', p: 78, gesto: 'balzo', attesa: 1.25, d: 'A testa bassa, senza freni.' }, guscioDuro: { nome: 'Corazza', tipo: 'Terra', p: 0, gesto: 'canta', me: { dif: 1 }, d: 'Si indurisce: subisce meno danni.' },
  raffica: { nome: 'Raffica', tipo: 'Vento', p: 42, gesto: 'spara', d: 'Un colpo d’aria improvviso.' }, lama: { nome: 'Lama di vento', tipo: 'Vento', p: 58, gesto: 'spara', crit: 0.2, d: 'Aria che taglia: spesso colpo critico.' }, turbine: { nome: 'Turbine', tipo: 'Vento', p: 78, gesto: 'area', attesa: 1.25, d: 'Una tromba d’aria attorno al nemico.' }, slancio: { nome: 'Slancio', tipo: 'Vento', p: 0, gesto: 'canta', me: { vel: 1 }, attesa: 0.5, d: 'Prende velocità: agirà più spesso.' },
  sbuffo: { nome: 'Sbuffo', tipo: 'Ombra', p: 38, gesto: 'spara', stato: ['buio', 0.3], d: 'Fumo negli occhi: il nemico può sbagliare.' }, tocco: { nome: 'Tocco spettrale', tipo: 'Ombra', p: 52, gesto: 'balzo', d: 'Una carezza gelida.' }, pallaOmbra: { nome: 'Palla ombra', tipo: 'Ombra', p: 74, gesto: 'spara', attesa: 1.2, d: 'Una sfera di buio.' }, nube: { nome: 'Nube nera', tipo: 'Ombra', p: 0, gesto: 'canta', stato: ['buio', 0.9], d: 'Avvolge il nemico nel buio.' },
  bagliore: { nome: 'Bagliore', tipo: 'Luce', p: 42, gesto: 'spara', d: 'Un lampo di luce calda.' }, raggio: { nome: 'Raggio', tipo: 'Luce', p: 66, gesto: 'spara', attesa: 1.1, d: 'Una riga di luce che non perdona.' }, aurora: { nome: 'Aurora', tipo: 'Luce', p: 86, gesto: 'area', attesa: 1.35, d: 'Il cielo si apre sopra il nemico.' }, conforto: { nome: 'Conforto', tipo: 'Luce', p: 0, gesto: 'canta', cura: 0.35, d: 'Una luce gentile che guarisce.' },
};
export const STATI = { brucia: { nome: 'Scottato', col: '#ff7a3c' }, sonno: { nome: 'Dorme', col: '#9cb0e8' }, lento: { nome: 'Rallentato', col: '#7cc4e8' }, buio: { nome: 'Al buio', col: '#a884d8' } };

// indole: timido (scappa), curioso (viene a vedere), dispettoso (ti colpisce e scappa), feroce (attacca), calmo (si difende se lo colpisci)
const S = (nome, tipo, b, indole, facile, mosse, d, o = {}) => ({ nome, tipo, b, indole, facile, mosse, d, ...o });
export const SPECIE = {
  fiammino: S('Fiammino', 'Fuoco', [44, 52, 43, 65], 'timido', 0.42, [[1, 'graffio'], [1, 'braci'], [5, 'ringhio'], [9, 'codaArdente'], [15, 'fiammata']], 'La fiamma sulla testa dice come sta: alta quando è felice, piccola quando ha freddo.', { evolve: ['volpe', 14], verso: 1.25, vede: 'braci', dove: 'Balze di Carbone (raro)' }),
  volpe: S('Volpe di fuoco', 'Fuoco', [58, 70, 58, 82], 'feroce', 0.24, [[1, 'graffio'], [1, 'braci'], [9, 'codaArdente'], [12, 'morso'], [16, 'fiammata']], 'Corre così in fretta che l’erba si accorge del fuoco quando è già passata.', { verso: 0.95, vede: 'fiammata', dove: 'Balze di Carbone, al tramonto' }),
  foglia: S('Cucciolo d’erba', 'Erba', [48, 48, 50, 47], 'timido', 0.42, [[1, 'azione'], [1, 'assorbi'], [6, 'spore'], [10, 'foglia'], [15, 'tempesta']], 'Dorme di giorno con la foglia aperta al sole. Se la chiude, sta per piovere.', { evolve: ['soffileone', 14], verso: 1.1, vede: 'foglia', dove: 'Bosco Fumoso (raro)' }),
  soffileone: S('Soffileone', 'Erba', [70, 66, 64, 68], 'calmo', 0.22, [[1, 'azione'], [1, 'assorbi'], [10, 'foglia'], [13, 'morso'], [15, 'tempesta']], 'Quando ruggisce la criniera vola via tutta. Ricresce in una notte, e il prato dopo è pieno di soffioni.', { verso: 0.62, da: 'foglia', vede: 'tempesta', dove: 'nessuno l’ha mai visto selvatico' }),
  gocciolo: S('Gocciolo', 'Acqua', [50, 48, 48, 50], 'timido', 0.42, [[1, 'azione'], [1, 'spruzzo'], [6, 'ringhio'], [10, 'ondina'], [15, 'cascata']], 'Porta sempre con sé un po’ di lago. Se glielo versi per sbaglio, ci resta male.', { evolve: ['cavallone', 14], verso: 1.3, vede: 'ondina', dove: 'rive del Lago Specchio (raro)' }),
  orecchiotto: S('Orecchiotto', 'Luce', [42, 42, 38, 64], 'timido', 0.62, [[1, 'azione'], [1, 'bagliore'], [8, 'conforto'], [13, 'raggio']], 'Sente un passo a venti metri. Per avvicinarlo bisogna muoversi piano, bassi nell’erba.', { verso: 1.6, vede: 'bagliore', dove: 'Prato delle Orecchie', suprema: 'Stella' }),
  cavallone: S('Cavallone', 'Acqua', [76, 64, 66, 62], 'calmo', 0.22, [[1, 'azione'], [1, 'spruzzo'], [10, 'ondina'], [12, 'testata'], [15, 'cascata']], 'Un’onda che ha imparato a galoppare. Dove passa l’erba resta bagnata fino a sera.', { verso: 0.6, da: 'gocciolo', vede: 'cascata', dove: 'nessuno l’ha mai visto selvatico' }),
  piumotto: S('Piumotto', 'Vento', [46, 44, 46, 52], 'curioso', 0.58, [[1, 'azione'], [1, 'raffica'], [7, 'slancio'], [12, 'lama']], 'Le orecchie sono piume: le apre e si lascia portare giù dalle colline.', { evolve: ['aliseo', 16], verso: 1.35, vede: 'raffica', dove: 'Prato delle Orecchie, Altopiano del Vento' }),
  fungolo: S('Fungolo', 'Erba', [54, 42, 54, 28], 'curioso', 0.56, [[1, 'azione'], [1, 'assorbi'], [6, 'spore'], [12, 'foglia']], 'Il cappello non è un cappello. Meglio non chiederglielo.', { verso: 0.9, vede: 'spore', dove: 'Prato delle Orecchie, Bosco Fumoso' }),
  fumino: S('Fumino', 'Ombra', [46, 50, 44, 56], 'dispettoso', 0.44, [[1, 'azione'], [1, 'sbuffo'], [8, 'nube'], [13, 'pallaOmbra']], 'Nasce dai ceppi umidi. Fa gli scherzi, poi si nasconde e ride.', { verso: 1.05, vede: 'sbuffo', dove: 'Bosco Fumoso' }),
  spettrino: S('Spettrino', 'Ombra', [40, 50, 42, 62], 'dispettoso', 0.38, [[1, 'sbuffo'], [1, 'tocco'], [9, 'nube'], [13, 'pallaOmbra']], 'Esce col buio e va dove c’è una luce accesa. Ha paura di restare solo.', { verso: 1.5, vede: 'tocco', notte: true, dove: 'Bosco Fumoso, di notte' }),
  gattombra: S('Gattombra', 'Ombra', [46, 60, 42, 70], 'feroce', 0.30, [[1, 'graffio'], [1, 'tocco'], [10, 'morso'], [14, 'pallaOmbra']], 'Se vedi due occhi viola tra gli alberi, non correre: è quello che aspetta.', { verso: 0.85, vede: 'pallaOmbra', notte: true, dove: 'Bosco Fumoso, di notte' }),
  carbonchio: S('Carbonchio', 'Terra', [52, 54, 60, 34], 'calmo', 0.42, [[1, 'testata'], [1, 'sassata'], [9, 'guscioDuro'], [14, 'pestone']], 'Mangia carbone e lo tiene acceso nella pancia. D’inverno tutti gli dormono accanto.', { verso: 0.7, vede: 'guscioDuro', dove: 'Balze di Carbone' }),
  zollacorno: S('Zollacorno', 'Terra', [66, 66, 64, 38], 'feroce', 0.24, [[1, 'testata'], [1, 'sassata'], [12, 'pestone'], [15, 'carica']], 'Carica tutto quello che si muove. Se finisce contro una roccia resta stordito un momento.', { verso: 0.5, vede: 'carica', dove: 'Balze di Carbone' }),
  pinnotto: S('Pinnotto', 'Acqua', [58, 50, 50, 52], 'calmo', 0.36, [[1, 'azione'], [1, 'spruzzo'], [10, 'ondina'], [15, 'cascata']], 'Nuota piano in tondo. Il cerchio che lascia è la sua firma.', { verso: 0.8, vede: 'ondina', dove: 'Lago Specchio, in acqua' }),
  lanternino: S('Lanternino', 'Luce', [48, 50, 44, 54], 'curioso', 0.40, [[1, 'azione'], [1, 'bagliore'], [9, 'conforto'], [13, 'raggio']], 'Accende la lanterna per chi si è perso. Nessuno sa chi gliel’ha insegnato.', { verso: 1.45, vede: 'conforto', notte: true, dove: 'Lago Specchio, di notte' }),
  aliseo: S('Aliseo', 'Vento', [64, 68, 56, 84], 'calmo', 0.18, [[1, 'azione'], [1, 'raffica'], [12, 'lama'], [14, 'morso'], [17, 'turbine']], 'Il vento buono, quello che riporta a casa. Atterra solo per chi ha smesso di avere fretta.', { verso: 0.6, da: 'piumotto', vede: 'turbine', dove: 'sopra le nuvole, di solito' }),
  cervento: S('Cervento', 'Vento', [62, 62, 52, 80], 'timido', 0.20, [[1, 'testata'], [1, 'raffica'], [13, 'lama'], [16, 'turbine']], 'Più veloce della sua ombra. Si lascia cavalcare solo da chi non ha mai corso dietro di lui.', { verso: 0.75, vede: 'lama', dove: 'Altopiano del Vento' }),
  bramaluce: S('Bramaluce', 'Luce', [90, 80, 74, 70], 'guardiano', 0, [[1, 'testata'], [1, 'raggio'], [1, 'pestone'], [1, 'aurora']], 'Il Guardiano della valle. Le sue corna tenevano accese le notti di tutti, prima della Foschia.', { verso: 0.45, vede: 'aurora', dove: 'Cerchio Antico' }),
};
export const ORDINE = ['fiammino', 'volpe', 'foglia', 'soffileone', 'gocciolo', 'cavallone', 'orecchiotto', 'piumotto', 'aliseo', 'fungolo', 'fumino', 'spettrino', 'gattombra', 'carbonchio', 'zollacorno', 'pinnotto', 'lanternino', 'cervento', 'bramaluce'];
export const INIZIALI = ['fiammino', 'foglia', 'gocciolo'];

// chi si incontra dove: [specie, peso, livello minimo, massimo, solo quando ('giorno', 'notte', 'sera')]
export const INCONTRI = {
  prato: [['orecchiotto', 5, 3, 5], ['piumotto', 4, 3, 6], ['fungolo', 3, 4, 6], ['lanternino', 1, 6, 8, 'notte']], bosco: [['fungolo', 3, 6, 9], ['fumino', 5, 6, 10], ['foglia', 0.8, 6, 9], ['gattombra', 4, 9, 13, 'notte'], ['spettrino', 4, 8, 11, 'notte']],
  lago: [['gocciolo', 0.8, 6, 9], ['orecchiotto', 2, 5, 8], ['piumotto', 2, 5, 8], ['lanternino', 6, 7, 11, 'notte'], ['spettrino', 1.5, 8, 11, 'notte']], acqua: [['pinnotto', 1, 8, 12]],
  balze: [['carbonchio', 5, 9, 13], ['zollacorno', 3.2, 11, 15], ['fiammino', 0.9, 8, 11], ['volpe', 1.4, 15, 17, 'sera']], altopiano: [['piumotto', 4, 9, 13], ['cervento', 3.6, 12, 16], ['orecchiotto', 1.5, 9, 12]],
};
// i Grandi: uno per zona, occhi rossi, molto piu' forti
export const GRANDI = [{ specie: 'fungolo', liv: 13, x: -128, z: 34, zona: 'bosco' }, { specie: 'zollacorno', liv: 19, x: -112, z: -108, zona: 'balze' }, { specie: 'cervento', liv: 21, x: 74, z: -78, zona: 'altopiano' }];

export const COSE = {
  guscio: { nome: 'Guscio', d: 'Il guscio di una ghianda grande, chiuso con resina e pazienza. Lancialo per catturare.', lancia: true, forza: 1, vel: 17.5, g: 13, var: 'base' },
  guscioVento: { nome: 'Guscio di Vento', d: 'Leggero: vola dritto e lontano.', lancia: true, forza: 1, vel: 29, g: 9, var: 'vento' },
  guscioRoccia: { nome: 'Guscio di Roccia', d: 'Pesante: va poco lontano, ma alle spalle vale il triplo.', lancia: true, forza: 1.35, vel: 13, g: 17, var: 'roccia', schiena: 2.4 },
  bacca: { nome: 'Bacca Solina', d: 'I Niumon ne vanno matti. Lanciala vicino a loro: mentre mangiano non ti guardano.', lancia: true, vel: 14, g: 14 },
  pozione: { nome: 'Infuso', d: 'Rende 30 punti di salute a un compagno.', cura: 30 }, risveglio: { nome: 'Foglia Sveglia', d: 'Rimette in piedi un compagno esausto.', rianima: 0.5 },
  ghianda: { nome: 'Ghianda grande', d: 'Dura e cava: perfetta per i Gusci.' }, erbetta: { nome: 'Erba buona', d: 'Profuma di menta. Serve per gli Infusi.' }, minerale: { nome: 'Cristallo grezzo', d: 'Pesa più di quanto sembra.' }, piuma: { nome: 'Piuma di vento', d: 'Non tocca mai terra del tutto.' },
  lumino: { nome: 'Lumino', d: 'Una scintilla di Lanternino in un guscio aperto. Scioglie la Foschia.', lancia: true, vel: 21, g: 11 },
};
export const RICETTE = [
  { da: { ghianda: 2 }, fa: ['guscio', 3], grado: 0 }, { da: { erbetta: 2 }, fa: ['pozione', 1], grado: 0 }, { da: { erbetta: 2, bacca: 1 }, fa: ['risveglio', 1], grado: 0 }, { da: { ghianda: 1, piuma: 1 }, fa: ['guscioVento', 3], grado: 1 }, { da: { ghianda: 1, minerale: 1 }, fa: ['guscioRoccia', 3], grado: 1 },
];
export const GRADI = [
  { nome: 'Primo Passo', punti: 0 }, { nome: 'Passo Lieve', punti: 60, premio: 'Tarso ti insegna i Gusci di Vento e di Roccia.', cose: { guscioVento: 5, guscioRoccia: 5, pozione: 2 } }, { nome: 'Amico del Vento', punti: 140, premio: 'Un Cervento si è affezionato a te: ora puoi cavalcarlo.', cose: { guscio: 10, pozione: 2 } },
  { nome: 'Occhi della Valle', punti: 230, premio: 'Nives sa come aprire la Foschia del Cerchio Antico.', cose: { pozione: 4, risveglio: 2, guscio: 10 } }, { nome: 'Voce della Valle', punti: 360, premio: 'I Gusci di Tarso tengono meglio: catturi più facilmente.', cose: { guscioVento: 10, guscioRoccia: 10 } }, { nome: 'Custode delle Origini', punti: 550, premio: 'Il Diario è pieno. La valle ti conosce per nome.', cose: { guscio: 20 } },
];
// compiti di ricerca: [chiave, testo, soglie]
export function compiti(id) {
  if (id === 'bramaluce') return [['quiete', 'Riportalo alla quiete', [1]]];
  const s = SPECIE[id], c = [['presi', 'Catturane', [1, 3, 6]], ['zitto', 'Catturane senza farti notare', [1, 3]], ['vinti', 'Battine in lotta', [1, 3]], ['mossa', 'Vedilo usare «' + MOSSE[s.vede].nome + '»', [1, 3]]];
  if (s.notte) c.push(['notte', 'Catturane di notte', [1, 2]]); else if (['timido', 'curioso'].includes(s.indole)) c.push(['bacca', 'Offrigli una Bacca Solina', [1, 3]]); else c.push(['schiena', 'Colpiscilo alle spalle', [1, 2]]);
  if (GRANDI.some((g) => g.specie === id)) c.push(['grande', 'Cattura o batti il Grande', [1]]); if (s.evolve) c.push(['evolve', 'Fanne evolvere', [1]]); return c;
}

// chi non hai scelto arriva nella valle con la sua squadra ('@' e' il compagno che si e' preso al fuoco). Livelli rispetto al tuo piu' forte, fra min e max
export const RIVALE = {
  contro: { fiammino: 'gocciolo', foglia: 'fiammino', gocciolo: 'foglia' },
  duelli: [
    { missione: 'rivale1', x: 50, z: 42, giro: -0.75, via: 1.9, poi: 'torna2', min: 6, max: 13, squadra: [['piumotto', -2], ['@', -1]], premio: { guscioVento: 5, pozione: 3 } },
    { missione: 'rivale2', x: 101, z: -112, giro: -0.6, poi: 'corno', min: 11, max: 20, suprema: true, squadra: [['piumotto', -2], ['gattombra', -1], ['@', 0]], premio: { guscioRoccia: 6, pozione: 3, risveglio: 1 }, resta: true },
    { missione: 'rivale3', x: 2, z: -84, giro: 0.2, poi: 'guardiano', min: 16, max: 27, suprema: true, squadra: [['aliseo', 0], ['gattombra', -1], ['zollacorno', -1], ['@', 1]], premio: { pozione: 5, risveglio: 2 }, resta: true },
  ],
  ancora: ['Pronti? Io sì. Da ieri.', 'Riproviamo. Tanto ho tutto il giorno.', 'Hai la faccia di chi ha un piano. Vediamo.'], aspetto: ['Un minuto. Li conto.', 'Fai pure. Io intanto mi alleno a esultare.'], cade: ['Bravissimo lo stesso!', 'Va bene. Adesso sul serio.', 'Riposati, ci penso io.'],
};

export const GENTE = { rivale: { nome: '{Alba|Elio}', col: '#7a4cc8' }, nives: { nome: 'Nives', col: '#3c8c9c' }, tarso: { nome: 'Tarso', col: '#b0683c' }, tu: { nome: '', col: '#e07c30' }, voce: { nome: '', col: '#303038' } };
export const STORIA = {
  inizio: [['nives', 'Eccoti! Pensavo che il ponte non ti reggesse.', 'largo'], ['nives', 'Benvenut{o|a} nella valle di Niu. Qui, prima di noi, non è mai entrato nessuno. Beh, nessuno che poi sia rimasto.'], ['nives', 'Le creature che vedi le chiamiamo Niumon. Tutti ne hanno paura. Io dico che nessuno ci ha mai provato, a camminarci accanto.'], ['tarso', 'E io dico che senza i miei Gusci finite tutt{i|e} e due nella pancia di qualcuno.'], ['nives', 'Tarso, il falegname. È il suo modo di dire «buongiorno».'], ['nives', 'Questi tre ci seguono da giorni. Uno di loro, credo, stava aspettando proprio te. Vai a salutarlo.', 'tre']],
  scelto: [['nives', 'Guarda come ti guarda. È la prima volta, sai? La prima in assoluto.', 'noi'], ['tarso', 'Tieni. Dodici Gusci, fatti stanotte. Si mira, si lancia, e si spera.'], ['nives', 'Giù nel prato ci sono gli Orecchiotti. Sentono tutto: avvicinati piano, basso nell’erba alta, e prendili alle spalle.', 'prato'], ['nives', 'Scrivi tutto nel Diario. Più cose scopri, più in là ti lascerò andare.']],
  primo: [['voce', 'Il Guscio trema ancora una volta, poi si ferma. Lì dentro qualcuno ha deciso di fidarsi.']],
  tocca: [['voce', 'Il tuo compagno ti tira per la manica. Adesso vuole far vedere lui quanto vale.']],
  lotta: [['voce', 'Avete lottato insieme: lui ci ha messo la forza, tu il momento giusto.'], ['voce', 'Ogni scoperta vale punti nel Diario. Quando ne hai abbastanza, torna al campo da Nives.']],
  primoNives: [['nives', 'L’hai preso! E non è nemmeno scappato via urlando. Lui, dico.'], ['nives', 'Quando il Diario ha abbastanza punti ti passo di Grado, e la valle si apre un po’ di più.']],
  grado1: [['nives', 'Passo Lieve! Te lo sei meritato.'], ['tarso', 'Allora ti insegno due Gusci nuovi. Quello di Vento va lontano. Quello di Roccia pesa, ma alle spalle non perdona.'], ['nives', 'Il bosco a ovest, il lago a est. E di notte la valle cambia faccia: escono quelli timidi. E quelli che timidi non sono.', 'valle'], ['tarso', 'Diglielo, dai. Del ponte.'], ['nives', 'Stanotte è passata un’altra persona. Di corsa. Si chiama {Alba|Elio}, e ti aspetta al bivio del lago. Porta la squadra.']],
  rivale1: [['rivale', 'Eccoti! Sei tu, quell{o|a} del ponte?'], ['rivale', 'Io sono {Alba|Elio}. L’ho passato una notte dopo di te. Una. Notte.'], ['rivale', 'Lo sai cosa vuol dire? Che tu sei la prima persona al mondo a camminare con un Niumon. E io la seconda.'], ['rivale', 'Dei secondi non si ricorda nessuno. Quindi adesso mi fai un favore: perdi.']],
  rivale1vinto: [['rivale', 'No. No, aspetta. Avevo il sole negli occhi.'], ['voce', 'Il sole è alle sue spalle.'], ['rivale', 'E va bene. Oggi sei più brav{o|a} tu. Tieni, li avevo preparati per festeggiare me.'], ['rivale', 'Ci rivediamo in alto. Arrivo prima io.']],
  rivale2: [['rivale', 'Tre ore. Ci ho messo tre ore a salire quassù. E tu hai un Cervento.'], ['rivale', 'Non dico niente. Lo penso e basta.'], ['rivale', 'Lo vedi, il corno? L’ha lasciato qualcosa di molto grande. Ci ho soffiato fino a vedere le stelle: non è venuto nessuno.'], ['rivale', 'Però intanto ho fatto amicizia. In tre. Mordono.']],
  cornoPrima: [['voce', 'Esce un suono da teiera. Il corno, si vede, aspetta un altro momento. O un altro fiato.']],
  cornoRisposta: [['rivale', 'L’hai sentito anche tu?', 'monte'], ['rivale', 'Qualcosa ha risposto. Non da qui. Da laggiù.', 'monte'], ['rivale', 'Sarà l’eco. Diciamo che è l’eco.', 'facce']],
  cornoAliseo: [['voce', 'Sul collo ha il segno di redini antiche. Qualcuno, tanto tempo fa, gli ha già voluto bene.'], ['rivale', 'Io, con quel corno, ho visto le stelle. A te il vento viene a prenderti di persona.'], ['rivale', 'Dai, sali. Prima che cambi idea lui. O io.']],
  cornoAspetta: [['rivale', 'Dai, soffia. Sono rimast{a|o} apposta per ridere.']],
  rivale2vinto: [['rivale', 'Mi stai simpatic{o|a}. È una cosa orribile, non dirlo in giro.'], ['rivale', 'Senti… prova tu, col corno. Tanto a me non dà retta nessuno.']],
  rivale3: [['rivale', 'Ferm{o|a} lì.'], ['rivale', 'Ieri sera sono entrat{a|o} nella Foschia. Tre passi. Quando sono uscit{a|o} non sapevo più come mi chiamo.'], ['rivale', 'Ci ho messo un’ora a ritrovarlo. Era scritto sul Diario, con la calligrafia di Nives.'], ['rivale', 'Se vuoi entrare tu, prima voglio vedere se reggi. Sul serio, stavolta.']],
  rivale3vinto: [['rivale', 'Reggi.'], ['rivale', 'Vai. Io resto qui davanti. Quando esci, qualcuno deve dirti come ti chiami.']],
  rivalePerso: [['rivale', 'Ah! Lo dici tu a Nives, o glielo dico io?'], ['rivale', 'Dai, siediti. Ho un infuso per tutti. Vincere contro chi non sta in piedi non vale.']],
  grado2: [['nives', 'Hai visite.'], ['nives', 'È arrivato stamattina dall’altopiano e ha chiesto di te. A modo suo: ha mangiato il cappello di Tarso.', 'visita'], ['tarso', 'Era un bel cappello.'], ['nives', 'Un Cervento che si lascia cavalcare. Se me l’avessero raccontato non ci avrei creduto.'], ['tarso', '{Alba|Elio} invece è salit{a|o} a piedi, stamattina. Dice che lassù, al Cerchio del Vento, c’è un corno più grande di casa mia.']],
  grado3: [['nives', 'Siediti. È ora che tu sappia perché siamo qui.'], ['nives', 'Al Cerchio Antico, a nord, vive il Guardiano: Bramaluce. Le sue corna tenevano accese le notti di tutta la valle.', 'cerchio'], ['nives', 'Poi è arrivata la Foschia. Gli è entrata negli occhi, e adesso non riconosce più nessuno.'], ['tarso', 'Non si può lottarci e basta. Ci ho provato. Vedi quel bastone? Era una casa.'], ['nives', 'Con le scintille dei Lanternini abbiamo fatto i Lumini. Lanciaglieli: sciolgono la Foschia. E quando cade, fai scendere in campo i tuoi compagni.'], ['nives', 'Non devi batterlo. Devi ricordargli chi è.']],
  grado4: [['nives', 'La valle ti chiama per nome. Io ho dovuto aspettare tre inverni.']], grado5: [['nives', 'Il Diario è pieno. Ci pensi? La prima persona al mondo.'], ['tarso', 'Adesso tocca a chi viene dopo. Speriamo abbiano gambe buone.']],
  arena: [['voce', 'Dentro la Foschia si accendono due occhi. Ti fissano, e non sanno chi sei.'], ['voce', 'Ti torna in mente la voce di Nives: «Non devi batterlo. Devi ricordargli chi è».']],
  quiete: [['voce', 'La Foschia si strappa come tela vecchia. Sotto, due occhi chiari.'], ['voce', 'Bramaluce abbassa la testa. Le corna, una dopo l’altra, si riaccendono.']],
  arrivo: [['nives', 'Abbiamo visto la luce fin dal campo. Ho corso come non correvo da anni.'], ['nives', 'L’hai riportato a casa.'], ['nives', 'Un giorno qualcuno farà città, strade, palestre. Diranno che è sempre stato così, camminare accanto a un Niumon.'], ['nives', 'E invece è cominciato oggi. Con te.']],
  nivesFrasi: ['Dormono tutti con le orecchie dritte, gli Orecchiotti. Se ti vedono, abbassati e aspetta che si calmino.', 'Una Bacca lanciata vicino li distrae: mentre mangiano puoi girargli attorno.', 'Di notte, al lago, cerca le lanterne. Non sono lanterne.', 'Se un tipo ne teme un altro, il tuo compagno colpisce molto più forte. Il fuoco brucia l’erba, l’acqua spegne il fuoco…', 'Quando il tuo compagno attacca, seguilo col fiato: se entri in Sintonia, il colpo vale molto di più.', 'I Grandi hanno gli occhi rossi. Se ne vedi uno da lontano… resta da lontano.'],
  tarsoFrasi: ['Due ghiande, tre Gusci. È matematica da falegname.', 'I cristalli delle Balze? Troppo duri per le mani. Falli rompere al tuo compagno.', 'Il Guscio di Roccia usalo alle spalle. In faccia è solo un sasso maleducato.', 'Le piume dell’altopiano non toccano mai terra. Io ne ho inseguita una per un’ora.'],
};
// quanto e' probabile una cattura, detto a parole (e il colore con cui scriverlo)
export const quantoSicuro = (p) => (p > 0.88 ? ['Quasi sicuro', 'ok'] : p > 0.62 ? ['Buone possibilità', 'ok'] : p > 0.38 ? ['Può farcela', ''] : p > 0.18 ? ['Difficile', 'no'] : ['Quasi impossibile', 'no']);
// il volo su Aliseo: velocita' in metri al secondo, angoli in radianti; gli anelli sono [x, z, altezza dal suolo, verso in cui guardano]
export const VOLO = {
  scala: 1.12, centro: 1.22, sella: [0, 0.35, -0.19], mani: [0.13, 0.16, 0.02], staffe: [0.34, 0.52, -0.30], arrivo: 1.35,
  vira: 1.55, gira: 1.35, piega: 0.68, g: 13, gSu: 6, plana: 16.5, corre: 21, picchia: 31, lento: 9.5, max: 40, raso: 1.55, tetto: 128, bordo: 172,
  raggio: 4.8, punti: 4, premio: { guscioVento: 10, piuma: 6, risveglio: 2 },
  anelli: [[8, 104, 15, 0.1], [-24, 58, 10, 0.5], [-74, 40, 19, 1.35], [-112, 52, 21, 0.9], [-104, -34, 17, 0.1], [-122, -84, 15, 0.2], [-62, -84, 26, 1.5], [0, -58, 20, 1.57], [70, -96, 24, 1.4], [112, -108, 34, 0.7], [121, 5, 9.5, 0.05], [104, 46, 6.6, 0.35]],
};
export const MISSIONI = [
  { id: 'scegli', testo: 'Scegli chi camminerà con te', x: 0, z: 138 }, { id: 'primo', testo: 'Cattura un Niumon nel Prato delle Orecchie', x: -4, z: 74 }, { id: 'lotta', testo: 'Fai lottare il tuo compagno: vinci con un Niumon selvatico' }, { id: 'torna1', testo: 'Riempi il Diario e torna da Nives' }, { id: 'rivale1', testo: 'Qualcuno ti aspetta al bivio del lago', x: 50, z: 42 }, { id: 'rivale2', testo: 'Raggiungi il Cerchio del Vento, sull’altopiano', x: 101, z: -112 }, { id: 'corno', testo: 'Soffia nel corno del Cerchio del Vento', x: 112, z: -108 }, { id: 'rivale3', testo: 'Raggiungi il Cerchio Antico, a nord', x: 2, z: -84 }, { id: 'torna2', testo: 'Esplora bosco e lago, poi torna da Nives' }, { id: 'torna3', testo: 'Balze e altopiano ti aspettano. Poi torna da Nives' }, { id: 'guardiano', testo: 'Raggiungi il Cerchio Antico, a nord', x: 0, z: -112 }, { id: 'libero', testo: 'Completa il Diario della valle' },
];
