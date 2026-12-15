// personaggi/cast.js — i personaggi del film «Il lato oscuro di GTA» (fork «cast», 15/12). Tutti inventati: nessuno somiglia a una persona vera
// (i nomi veri compaiono solo come scritte). Descrizioni, altezze e colori ricolorabili: personaggi/CAST.md.
//   NOMI[nome] = 'base'                       il personaggio com'è (pezzi in personaggi/dati/, o in vite-gue/personaggi/dati/ per i generici di Guè)
//   NOMI[nome] = ['base', { colori, faccia }] lo stesso corpo ricolorato (colori: maglia, sotto, capelli, cappello, cravatta, cordino, scarpaS, scarpaD, …;
//                                             faccia: ritocchi alla faccia, es. { occhiali: true, barba: '#8A8680', barbaTipo: 'curata' })
// La pelle e la forma del corpo non si ricolorano: per un'altra pelle serve un altro personaggio.
const rc = (base, colori, faccia) => [base, faccia ? { colori, faccia } : { colori }];

export const NOMI = {
  // ---- il cast nuovo (nomi fissi di REGIA.md)
  hacker: 'hacker', modder: 'modder',
  poliziotto: 'poliziotto', poliziotta: 'poliziotta',
  pr: 'pr', dirigente: 'dirigente', dirigente2: 'dirigente2',
  avvocato: 'avvocato', avvocata: 'avvocata',
  giudice: 'giudice', giudice2: 'giudice2', giudice3: 'giudice3', giudice4: 'giudice4',
  senatrice: 'senatrice', produttore: 'produttore', autore: 'autore',
  dev1: 'dev1', dev2: 'dev2', dev3: 'dev3',
  moglie: 'moglie', commesso: 'commesso',
  donna_a: 'donna_a', donna_b: 'donna_b', donna_c: 'donna_c',
  lord: 'lord', sindacalista: 'sindacalista', testimone: 'testimone',
  gente_d: 'gente_d', gente_e: 'gente_e', gente_f: 'gente_f',
  ragazza_fila: 'ragazza_fila', ragazzo_fila: 'ragazzo_fila', tassista: 'tassista',

  // ---- i generici già fatti per il video su Guè (arrivano da vite-gue/personaggi/dati: nessuna copia)
  gente_a: 'gente_a', gente_b: 'gente_b', gente_c: 'gente_c', intervistatrice: 'intervistatrice', papa: 'papa',
  bullo1: 'bullo1', bullo2: 'bullo2', bullo3: 'bullo3', bimba1: 'bimba1', bimba2: 'bimba2',

  // ---- i nove giudici della Corte Suprema: i quattro con la toga più cinque ricolorazioni (capelli e faccia diversi)
  giudice5: rc('giudice2', { capelli: '#3A2A22' }, { occhiali: 'tondi' }),
  giudice6: rc('giudice', { capelli: '#8A8680' }, { baffi: '#8A8680', occhiali: false }),
  giudice7: rc('giudice4', { capelli: '#6A6A70' }, { occhiali: 'sottili' }),
  giudice8: rc('giudice3', {}, { barba: '#D9D6CF', barbaTipo: 'curata', barbaAlfa: 0.7, occhiali: 'sottili' }),
  giudice9: rc('giudice2', { capelli: '#E4E1DA' }),

  // ---- ricolorazioni utili (stesso corpo, vestiti e capelli diversi)
  ex_dev1: rc('dev1', { maglia: '#8A6A9A', capelli: '#2A1C14', cordino: '#8A8A90' }),
  ex_dev2: rc('dev2', { maglia: '#3E8E8A', capelli: '#2A1A12', cordino: '#E8742A' }),
  collega1: rc('dev3', { maglia: '#7A8A3A', capelli: '#4A3222' }),
  collega2: rc('dev2', { maglia: '#B34A4A', capelli: '#1C1612' }),
  collega3: rc('dev1', { maglia: '#D9A441', capelli: '#2A1A12', cordino: '#2F5FA8' }),
  dirigente3: rc('dirigente', { maglia: '#34383F', sotto: '#34383F', cravatta: '#D4A62A', capelli: '#8A8680' }),
  dirigente4: rc('dirigente2', { maglia: '#2A4F8A', sotto: '#2A4F8A', capelli: '#C79A5A' }),
  avvocato2: rc('avvocato', { maglia: '#2A3550', sotto: '#2A3550', cravatta: '#2F5FA8', capelli: '#4A3222' }),
  avvocata2: rc('avvocata', { maglia: '#2A2D36', sotto: '#2A2D36', capelli: '#2A1A12' }),
  poliziotto2: rc('poliziotto', { capelli: '#4A3222' }),
  poliziotta2: rc('poliziotta', { capelli: '#D9B26A' }),
  receptionist: rc('dirigente2', { maglia: '#2F6F7A', sotto: '#2F6F7A', capelli: '#C79A5A' }),
  dottore: rc('testimone', { maglia: '#F2F2EE', sotto: '#3A4A5A', capelli: '#8A8680' }),
  cliente1: rc('gente_d', { maglia: '#2F8F8A', cappello: '#C23A30' }),
  cliente2: rc('donna_a', { maglia: '#C0392B', capelli: '#7A4A2A' }),
  cliente3: rc('gente_f', { maglia: '#2D5FA8', capelli: '#D9D6CF' }),
  passante: rc('gente_e', { maglia: '#3E8E57', capelli: '#7A4A2A' }),
  passante2: rc('gente_f', { maglia: '#8A4A2E', capelli: '#5A5A60' }),
  passante3: rc('donna_c', { maglia: '#2F8F8A', capelli: '#8A8680' }),
  passante4: rc('gente_d', { maglia: '#E2B22E', cappello: '#2A2D36' }),
  fan1: rc('ragazza_fila', { maglia: '#3E8E57', capelli: '#B5532E' }),
  fan2: rc('ragazzo_fila', { maglia: '#E2B22E', cappello: '#2A2D36' }),
  fan3: rc('ragazza_fila', { maglia: '#8A3FA8', capelli: '#141210' }),
  fan4: rc('ragazzo_fila', { maglia: '#C0392B', cappello: '#2F6FB3' }),
  giornalista: rc('intervistatrice', { maglia: '#7B2638', sotto: '#7B2638', capelli: '#5A3A24' }),
  pubblico1: rc('gente_a', { maglia: '#8A4A2E', capelli: '#8A8680' }),
  pubblico2: rc('gente_b', { maglia: '#2F8F8A', capelli: '#2A1A12' }),
  pubblico3: rc('gente_c', { maglia: '#8A3FA8', capelli: '#3A2A20' }),
  pubblico4: rc('gente_a', { maglia: '#E2812E', capelli: '#B5532E' }),
};

// le scritte della scheda: «ruolo|dettaglio» (la seconda riga è gialla)
export const ETICHETTE = {
  hacker: 'Hacker|17 anni', modder: 'Modder|felpa verde',
  poliziotto: 'Poliziotto|divisa', poliziotta: 'Poliziotta|divisa',
  pr: 'PR|55 anni', dirigente: 'Dirigente|50 anni', dirigente2: 'Portavoce|45 anni',
  avvocato: 'Avvocato|40 anni', avvocata: 'Avvocata|38 anni',
  giudice: 'Giudice|toga', giudice2: 'Giudice|donna', giudice3: 'Giudice|calvo', giudice4: 'Giudice|donna',
  senatrice: 'Senatrice|55 anni', produttore: 'Produttore|45 anni', autore: 'Autore|48 anni',
  dev1: 'Sviluppatore|30 anni', dev2: 'Sviluppatrice|30 anni', dev3: 'Sviluppatore|25 anni',
  moglie: 'Moglie|35 anni', commesso: 'Commesso|25 anni',
  donna_a: 'Donna|38 anni', donna_b: 'Donna|45 anni', donna_c: 'Donna|55 anni',
  lord: 'Lord|70 anni', sindacalista: 'Sindacalista|40 anni', testimone: 'Testimone|35 anni',
  gente_d: 'Passante|felpa rossa', gente_e: 'Passante|arancione', gente_f: 'Passante|piumino',
  ragazza_fila: 'Ragazza|in fila', ragazzo_fila: 'Ragazzo|in fila', tassista: 'Tassista|45 anni',
};
