export const meta = {
  name: 'clip-vera-giudizio-cieco',
  description: 'Quattro giudici che non conoscono il progetto guardano la clip fotogramma per fotogramma e dicono se sembra un video vero',
  phases: [{ title: 'Giudizio della clip', detail: 'quattro lenti diverse, alla cieca' }],
}
const D = args.dir, FOGLI = args.fogli, DURATA = args.durata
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
const BASE = `Nella cartella ${D} c'e' un video verticale di ${DURATA} secondi (clip.mp4, ${args.fps} fotogrammi al secondo) di una donna adulta in un campo di grano. Devi dire, con sincerita' e senza gentilezze, se sembra un video vero girato da qualcuno oppure un video finto (3D o generato). Non ti dico altro per non influenzarti. Il video non lo puoi vedere scorrere: guardalo per fotogrammi. Sono gia' pronti questi fogli, da aprire tutti con lo strumento Read, in quest'ordine: ${FOGLI}. Il numero rosso su ogni riquadro e' il numero del fotogramma (diviso ${args.fps} = secondi). Se vuoi guardare meglio un momento, puoi estrarre altri fotogrammi da clip.mp4 con ffmpeg scrivendo SOLO dentro una cartella nuova tua sotto ${D}/appunti_<la tua lente>/ (il programma ffmpeg e' in ${args.ffmpeg}). Non usare piu' di un processo alla volta: la macchina e' occupata. Non aprire altre cartelle, non cercare da dove viene il video. Segnala solo difetti che vedi davvero, con i secondi; se non ce ne sono di seri dillo, non inventarne per riempire.`
const GIUDICI = [
  { k: 'telefono', p: `Sei una persona qualunque, giovane, che passa ore su Instagram e TikTok e si accorge subito dei video fatti con l'intelligenza artificiale. ${BASE} La tua domanda: scorrendo il telefono, ci caschi? E se lo fermi e ingrandisci?` },
  { k: 'operatore', p: `Sei un operatore e montatore con vent'anni di riprese. ${BASE} La tua lente: movimento di macchina, sfocatura di movimento, luce coerente da un fotogramma all'altro, sfarfallii, nitidezza che va e viene, scatti, profondita' di campo, parallasse tra lei e il campo.` },
  { k: 'perito', p: `Sei un perito che per lavoro distingue i video veri da quelli generati. ${BASE} La tua lente: tratti del viso che cambiano nel tempo, denti, occhi che non guardano insieme, palpebre, dita che cambiano numero o forma, tasche, trama della lana che striscia o si rigenera, spighe che compaiono e spariscono, orizzonte che si muove male.` },
  { k: 'movimento', p: `Sei una persona che anima personaggi per mestiere e conosce bene come si muove un corpo vero. ${BASE} La tua lente: respiro, peso, battito delle palpebre, tempo del sorriso, collo e spalle, come cadono e si muovono i capelli nel vento, se il vento sui capelli e quello sul grano vanno d'accordo, se qualcosa galleggia o scivola.` },
]
phase('Giudizio della clip')
const voti = (await parallel(GIUDICI.map(g => () => agent(g.p, { label: `giudice:${g.k}`, phase: 'Giudizio della clip', schema: GIUDIZIO, effort: 'high' }).then(r => r && ({ chi: g.k, ...r }))))).filter(Boolean)
log(voti.map(v => `${v.chi}: vero al ${v.probabilita_video_vero}%, movimento ${v.movimento_naturale}`).join(' | '))
return { voti }
