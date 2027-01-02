export const meta = {
  name: 'clip-giudizio-finale',
  description: 'Otto giudici che non conoscono il progetto: confronto tra due versioni, ricerca di ritocchi, giudizio della clip da sola',
  phases: [{ title: 'Confronto', detail: 'tre giudici, ordine diverso' }, { title: 'Giunte', detail: 'un perito cerca ritocchi' }, { title: 'Da sola', detail: 'quattro lenti diverse sulla clip nuova' }],
}
const D = args.dir, FF = args.ffmpeg
const S = { type: 'object', properties: {
  piu_vero: { type: 'string', enum: ['uno', 'due', 'uguali'], description: 'quale sembra di piu\' un video vero' },
  quanto: { type: 'integer', description: '0 = nessuna differenza, 5 = differenza enorme' },
  occhi: { type: 'string', enum: ['uno', 'due', 'uguali'] }, pelle: { type: 'string', enum: ['uno', 'due', 'uguali'] }, capelli: { type: 'string', enum: ['uno', 'due', 'uguali'] }, continuita_nel_tempo: { type: 'string', enum: ['uno', 'due', 'uguali'], description: 'quale ha il viso piu\' stabile, senza dettagli che vanno e vengono' },
  perche: { type: 'string' },
  probabilita_vero_uno: { type: 'number' }, probabilita_vero_due: { type: 'number' },
  difetti_uno: { type: 'array', maxItems: 6, items: { type: 'object', properties: { cosa: { type: 'string' }, secondi: { type: 'string' }, gravita: { type: 'integer' } }, required: ['cosa', 'secondi', 'gravita'] } },
  difetti_due: { type: 'array', maxItems: 6, items: { type: 'object', properties: { cosa: { type: 'string' }, secondi: { type: 'string' }, gravita: { type: 'integer' } }, required: ['cosa', 'secondi', 'gravita'] } },
}, required: ['piu_vero', 'quanto', 'occhi', 'pelle', 'capelli', 'continuita_nel_tempo', 'perche', 'probabilita_vero_uno', 'probabilita_vero_due', 'difetti_uno', 'difetti_due'] }
const B = (a, b) => `Nelle cartelle ${D}/${a} e ${D}/${b} ci sono due versioni dello stesso video verticale di 4 secondi (clip.mp4, 30 fotogrammi al secondo): una donna adulta cammina in un campo di grano. Non ti dico che cosa cambia tra le due ne' da dove vengono, per non influenzarti. I video non li puoi vedere scorrere: guardali per fotogrammi. In ciascuna cartella ci sono gli stessi fogli, con lo stesso nome e gli stessi fotogrammi (il numero rosso, diviso 30 = secondi). Aprili con lo strumento Read a coppie, prima quello di ${a} e poi quello di ${b}: 1_viso_nel_tempo.jpg, 2_occhi_e_bocca.jpg, 4_capelli.jpg, 6_maglione.jpg, 7_fotogrammi_di_fila_1.jpg, 7_fotogrammi_di_fila_2.jpg, 7_fotogrammi_di_fila_3.jpg, 0_come_scorre.jpg. Se vuoi guardare meglio un momento estrai altri fotogrammi con ffmpeg (${FF}) scrivendo SOLO in una cartella nuova tua dentro ${D}/appunti_<la tua lente>/; un processo alla volta, la macchina e' occupata. Non aprire altre cartelle. Sii sincero: se sono uguali dillo, e segnala solo difetti che vedi davvero (gravita' 1 = solo fermando e ingrandendo, 5 = si nota subito sul telefono).`
const G = [
  { k: 'telefono', p: `Sei una persona giovane che passa ore su Instagram e TikTok e si accorge subito dei video fatti con l'intelligenza artificiale. ${B('uno', 'due')} La tua domanda: quale delle due ti sembra di piu' una ragazza vera ripresa davvero?` },
  { k: 'occhi', p: `Sei un truccatore e direttore della fotografia che da vent'anni guarda visi in primo piano. ${B('due', 'uno')} La tua lente: occhi, palpebre, ciglia, pelle, bocca, sorriso, e se il viso resta lo stesso dall'inizio alla fine.` },
  { k: 'montatore', p: `Sei un montatore e colorist. ${B('uno', 'due')} La tua lente: nitidezza che va e viene, dettaglio del viso rispetto al resto del corpo, sfarfallii, coerenza tra un fotogramma e il successivo.` },
]
const D2 = D + '/due'
const GIUDIZIO = {
  type: 'object',
  properties: {
    prima_impressione: { type: 'string', description: 'che cosa hai pensato nei primi due secondi' },
    probabilita_video_vero: { type: 'number', description: '0-100: quanto una persona normale, sul telefono, lo prenderebbe per un video vero' },
    stessa_persona_dall_inizio_alla_fine: { type: 'boolean' },
    come_cambia_il_viso: { type: 'string', description: 'se e quando il viso cambia forma, eta\' o lineamenti' },
    chiaramente_adulta: { type: 'boolean' },
    movimento_naturale: { type: 'number', description: '0-100' },
    capelli: { type: 'string' }, mani: { type: 'string' }, sfondo: { type: 'string' },
    cosa_convince: { type: 'string' },
    cosa_tradisce: { type: 'string', description: 'la cosa che piu\' di tutte lo fa sembrare finto, o "niente"' },
    difetti: { type: 'array', maxItems: 8, items: { type: 'object', properties: {
      cosa: { type: 'string' }, da_secondi: { type: 'number' }, a_secondi: { type: 'number' }, dove: { type: 'string', description: 'zona dell\'inquadratura' },
      gravita: { type: 'integer', description: '1 = si vede solo fermando e ingrandendo, 5 = si nota subito sul telefono' } },
      required: ['cosa', 'da_secondi', 'a_secondi', 'dove', 'gravita'] } },
  },
  required: ['prima_impressione', 'probabilita_video_vero', 'stessa_persona_dall_inizio_alla_fine', 'come_cambia_il_viso', 'chiaramente_adulta', 'movimento_naturale', 'capelli', 'mani', 'sfondo', 'cosa_convince', 'cosa_tradisce', 'difetti'],
}
const BASE2 = `Nella cartella ${D2} c'e' un video verticale di ${args.durata} secondi (clip.mp4, ${args.fps} fotogrammi al secondo) di una donna adulta in un campo di grano. Devi dire, con sincerita' e senza gentilezze, se sembra un video vero girato da qualcuno oppure un video finto (3D o generato). Non ti dico altro per non influenzarti. Il video non lo puoi vedere scorrere: guardalo per fotogrammi. Sono gia' pronti questi fogli, da aprire tutti con lo strumento Read, in quest'ordine: ${args.fogli}. Il numero rosso su ogni riquadro e' il numero del fotogramma (diviso ${args.fps} = secondi). Se vuoi guardare meglio un momento, puoi estrarre altri fotogrammi da clip.mp4 con ffmpeg scrivendo SOLO dentro una cartella nuova tua sotto ${D2}/appunti_<la tua lente>/ (il programma ffmpeg e' in ${args.ffmpeg}). Non usare piu' di un processo alla volta: la macchina e' occupata. Non aprire altre cartelle, non cercare da dove viene il video. Segnala solo difetti che vedi davvero, con i secondi; se non ce ne sono di seri dillo, non inventarne per riempire.`
const GIUDICI = [
  { k: 'telefono', p: `Sei una persona qualunque, giovane, che passa ore su Instagram e TikTok e si accorge subito dei video fatti con l'intelligenza artificiale. ${BASE2} La tua domanda: scorrendo il telefono, ci caschi? E se lo fermi e ingrandisci?` },
  { k: 'operatore', p: `Sei un operatore e montatore con vent'anni di riprese. ${BASE2} La tua lente: movimento di macchina, sfocatura di movimento, luce coerente da un fotogramma all'altro, sfarfallii, nitidezza che va e viene, scatti, profondita' di campo, parallasse tra lei e il campo.` },
  { k: 'perito', p: `Sei un perito che per lavoro distingue i video veri da quelli generati. ${BASE2} La tua lente: tratti del viso che cambiano nel tempo, denti, occhi che non guardano insieme, palpebre, dita che cambiano numero o forma, tasche, trama della lana che striscia o si rigenera, spighe che compaiono e spariscono, orizzonte che si muove male.` },
  { k: 'movimento', p: `Sei una persona che anima personaggi per mestiere e conosce bene come si muove un corpo vero. ${BASE2} La tua lente: respiro, peso, battito delle palpebre, tempo del sorriso, collo e spalle, come cadono e si muovono i capelli nel vento, se il vento sui capelli e quello sul grano vanno d'accordo, se qualcosa galleggia o scivola.` },
]
phase('Confronto')
const P = { type: 'object', properties: { giunte_visibili: { type: 'boolean' }, dove_e_quando: { type: 'string' }, gravita: { type: 'integer', description: '0 = nessuna, 5 = si nota subito' }, viso_staccato_dal_resto: { type: 'string', description: 'il viso sembra ritagliato, troppo nitido o con luce diversa rispetto a capelli, collo e maglione?' }, altro: { type: 'string' } }, required: ['giunte_visibili', 'dove_e_quando', 'gravita', 'viso_staccato_dal_resto', 'altro'] }
const r = await parallel([
  ...G.map(g => () => agent(g.p, { label: `confronto:${g.k}`, phase: 'Confronto', schema: S, effort: 'high' }).then(v => v && ({ chi: g.k, ...v }))),
  () => agent(`Sei un perito di ritocchi video. In ${D}/due c'e' clip.mp4 (verticale 1080x1920, 30 fotogrammi al secondo, 4 secondi: una donna adulta cammina in un campo di grano). Forse una parte dell'immagine e' stata ritoccata o sostituita, forse no: devi dire se si vede. Estrai con ffmpeg (${FF}) una ventina di fotogrammi a piena grandezza in una cartella nuova tua, ${D}/appunti_giunte/, e guarda ingrandite le zone dove di solito si vede un ritocco: contorno dei capelli contro il cielo, capelli lunghi sulle spalle, collo alto del maglione, petto appena sotto il collo, orecchie. Cerca bordi doppi, strisce sfumate, zone rettangolari piu' nitide o piu' morbide, colore diverso, grana diversa. Un processo alla volta. Non aprire altre cartelle. Di' solo quello che vedi davvero.`, { label: 'giunte', phase: 'Giunte', schema: P, effort: 'high' }),
  ...GIUDICI.map(g => () => agent(g.p, { label: `giudice:${g.k}`, phase: 'Da sola', schema: GIUDIZIO, effort: 'high' }).then(v => v && ({ chi: g.k, ...v }))),
])
return { confronti: r.slice(0, 3).filter(Boolean), giunte: r[3], voti: r.slice(4).filter(Boolean) }
