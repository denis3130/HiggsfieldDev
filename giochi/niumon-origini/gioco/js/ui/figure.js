// Le figurine dell'interfaccia come pezzetti di HTML: icone disegnate, ritratti fotografati dai modelli, tipi, barre
import { ICONE, FOGLIO, SPIRALE } from './foglio.js';
import { TIPI, SPECIE } from '../partita/dati.js';
document.body.insertAdjacentHTML('beforeend', `<svg width="0" height="0" style="position:absolute" aria-hidden="true">${Object.entries(ICONE).map(([k, d]) => `<symbol id="${k}" viewBox="0 0 24 24">${d}</symbol>`).join('')}<symbol id="chiocciola" viewBox="0 0 200 200"><path d="${SPIRALE(94, 106, 90, 3.6, -1.1, 1.78, 60)}" fill="none" stroke="currentColor" stroke-width="11" stroke-linecap="round"/></symbol></svg>`);
export const fig = (nome, cls = '') => { if (ICONE[nome]) return `<svg class="fig ico ${cls}" aria-hidden="true"><use href="#${nome}"/></svg>`; const f = FOGLIO[nome]; return f ? `<i class="fig ${f[0]} ${cls}" style="--x:${f[1]}%;--y:${f[2]}%"></i>` : `<i class="fig ${cls}"></i>`; };
export const testa = (id, cls) => fig('t_' + id, 'faccia ' + (cls || ''));
export const intero = (id, cls) => fig('i_' + id, cls);
export const busto = (id, cls) => fig('b_' + id, cls);
// la spirale grande, tenue, dietro alle cose importanti
export const chiocciola = '<svg class="chiocciola" aria-hidden="true"><use href="#chiocciola"/></svg>';
export const marchio = '<img class="marchio" src="immagini/ui/marchio.webp" alt="Niumon Origini" draggable="false">';
export const tipo = (t, corto) => `<span class="tipo ${corto ? 'corto' : ''}" style="--c:${TIPI[t].col}">${fig(t)}${corto ? '' : `<span>${t}</span>`}</span>`;
// le frasi cambiano se a giocare e' lei: 'Benvenut{o|a}'
let lei = false; export const parlaA = (eroe) => { lei = eroe === 'eroina'; };
export const declina = (s) => String(s).replace(/\{([^{}|]*)\|([^{}|]*)\}/g, lei ? '$2' : '$1').replace(/…/g, '...');
export const testo = (s) => declina(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
export const nome = (n) => testo(n.nome || SPECIE[n.id].nome);
// la barra ha due strati: davanti il valore, dietro la scia che lo raggiunge un attimo dopo
export const colore = (q) => (q > 0.5 ? 'v' : q > 0.22 ? 'g' : 'r');
export const barra = (v, m, cls = '') => { const q = Math.max(0, Math.min(1, v / m)); return `<span class="barra ${cls || colore(q)}"><u style="transform:scaleX(${q})"></u><i style="transform:scaleX(${q})"></i></span>`; };
export const muoviBarra = (b, q) => { if (!b) return; q = Math.max(0, Math.min(1, q)); b.classList.remove('v', 'g', 'r'); b.classList.add(colore(q)); for (const e of b.children) e.style.transform = `scaleX(${q})`; };
export const crea = (tag, cls, html = '') => { const e = document.createElement(tag); if (cls) e.className = cls; e.innerHTML = html; return e; };
// l'indice dice dove sta ogni figurina: qui diventa subito una posizione in percentuale, buona a ogni grandezza
export const foglioPronto = async () => { const j = await (await fetch('immagini/ui/indice.json')).json(); for (const k in j) { if (k[0] === '*') { document.documentElement.style.setProperty('--s-' + k.slice(1), `${j[k][0] * 100}% ${j[k][1] * 100}%`); continue; } const [f, x, y] = j[k], [c, r] = j['*' + f]; FOGLIO[k] = [f, c > 1 ? +((x / (c - 1)) * 100).toFixed(3) : 0, r > 1 ? +((y / (r - 1)) * 100).toFixed(3) : 0]; } await Promise.all(['figure', 'teste', 'busti'].map((f) => new Promise((r) => { const i = new Image(); i.onload = () => (i.decode ? i.decode().then(r, r) : r()); i.onerror = r; i.src = `immagini/ui/${f}.webp`; (foglioPronto.tieni ||= []).push(i); }))); };
export { FOGLIO };
