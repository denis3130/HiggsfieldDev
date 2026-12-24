// Il salvataggio vive nel browser di chi gioca. Se manca o e' rovinato si ricomincia da capo, senza errori.
import { REGOLE } from './dati.js';
const CHIAVE = 'niumon-origini';
export const nuovo = () => ({ v: REGOLE.versioneSalvataggio, eroe: 'eroe', x: 0, z: 134, giro: Math.PI, ora: 8.2, tempo: 0, punti: 0, grado: 0, missione: 'scegli', sacca: { bacca: 3, pozione: 2 }, squadra: [], deposito: [], diario: {}, luoghi: { campo: true }, aiuti: {}, storia: {}, volo: false, anelli: {}, faseGuardiano: 0, raccolti: {}, opz: { musica: 0.7, effetti: 0.9, sens: 1, invertiY: false, scossa: true, qualita: 'auto' } });
export function leggi() { try { const t = localStorage.getItem(CHIAVE); if (!t) return null; const s = JSON.parse(t); if (!s || s.v !== REGOLE.versioneSalvataggio || !Array.isArray(s.squadra)) return null; const b = nuovo(); return { ...b, ...s, opz: { ...b.opz, ...s.opz } }; } catch { return null; } }
export function scrivi(s) { try { localStorage.setItem(CHIAVE, JSON.stringify(s)); return true; } catch { return false; } }
export function cancella() { try { localStorage.removeItem(CHIAVE); } catch { /* niente */ } }
