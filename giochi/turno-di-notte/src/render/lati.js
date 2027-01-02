// Quanto sono grandi al massimo le texture [colore, rilievo e ruvidezza] per genere e qualita'. I mobili sono tanti e si vedono da lontano, armi e zombie stanno davanti agli occhi.
// Sul telefono la memoria della scheda video e' poca: con «telefono» si sta sui 415 MB. Lo usano il gioco (modello.js) e chi prepara le copie leggere (strumenti/impacchetta.mjs).
const GENERI = [['_testa_', 'testa'], ['/arredi/', 'arredi'], ['/materiali/', 'materiali'], ['/armi/', 'armi'], ['/braccia/', 'armi'], ['/zombie/', 'zombie'], ['/vivi/', 'zombie']];
export const LATI = {
  bassa: { arredi: [384, 192], materiali: [768, 384], armi: [1024, 512], zombie: [512, 256], testa: [1024, 512] },
  media: { arredi: [512, 256], materiali: [1024, 512], armi: [1024, 1024], zombie: [1024, 512], testa: [1024, 512] },
  alta: { arredi: [1024, 512], materiali: [2048, 1024], armi: [2048, 2048], zombie: [2048, 1024], testa: [2048, 1024] },
  telefono: { arredi: [384, 192], materiali: [768, 384], armi: [1024, 512], zombie: [512, 256], testa: [1024, 512] } }; // telefono: sempre queste, qualunque sia la qualita' scelta (se no l'iPhone chiude la pagina)
export const latoPer = (url, colore, qualita, altro) => { const g = GENERI.find(([k]) => url.includes(k))?.[1], l = LATI[qualita]?.[g]; return l ? l[colore ? 0 : 1] : altro; };
