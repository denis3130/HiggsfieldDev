// Riunisce i crediti di ogni area (dati/crediti/*.json) in dati/crediti.json, che il gioco mostra, e in CREDITI.md.   node strumenti/crediti.mjs
import { readdirSync, readFileSync, writeFileSync } from 'node:fs';
const G = new URL('../', import.meta.url), AREE = { motore: 'Motore e scritte', braccia_pistola: 'Braccia e pistola', armi: 'Armi', zombie_corpi: 'Persone', zombie_moto: 'Movimenti', guscio: 'Edificio e materiali', luce: 'Luce', arredi_medici: 'Arredi medici', arredi_vari: 'Arredi e oggetti', suoni: 'Suoni', suoni_raccolta: 'Raccolta dei suoni' };
const file = readdirSync(new URL('dati/crediti/', G)).filter(f => f.endsWith('.json')).map(f => f.slice(0, -5)).sort((a, b) => (Object.keys(AREE).indexOf(a) + 1 || 99) - (Object.keys(AREE).indexOf(b) + 1 || 99)), tutti = [], md = ['# Crediti di «Turno di notte»', '', 'Tutto quello che non è fatto da zero viene da autori che lo hanno condiviso con licenze libere. Grazie a tutti loro.', ''];
let male = 0;
for (const f of file) {
  const voci = JSON.parse(readFileSync(new URL(`dati/crediti/${f}.json`, G))), area = AREE[f] || f; md.push(`## ${area}`, '');
  for (const v of voci) {
    for (const k of ['cosa', 'autore', 'licenza', 'fonte']) if (!v[k]) { male++; console.log(`manca «${k}» in ${f}: ${v.cosa || JSON.stringify(v).slice(0, 80)}`); }
    if (!/^(CC BY(?!-)|CC0|MIT|SIL O(FL|pen Font)|Pubblico dominio|BSD|Apache)/i.test(v.licenza || '')) { male++; console.log(`licenza da controllare in ${f}: ${v.licenza} (${v.cosa})`); }
    const cosa = v.cosa.replace(/(: |, )[\w]+\.mp3/g, ''); tutti.push({ area, cosa, autore: v.autore, licenza: v.licenza, fonte: v.fonte }); md.push(`- ${cosa}. Autore: ${v.autore}. Licenza: ${v.licenza}. ${v.fonte}${v.modifiche ? `. Modifiche: ${v.modifiche}` : ''}`);
  }
  md.push('');
}
writeFileSync(new URL('dati/crediti.json', G), JSON.stringify(tutti)); writeFileSync(new URL('CREDITI.md', G), md.join('\n')); console.log(`${tutti.length} voci, ${file.length} aree, ${male} da sistemare`);
