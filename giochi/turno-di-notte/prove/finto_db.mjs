// Un archivio «db» finto: una memoria sola, tante pagine, ognuna col suo permesso. Chi non può scrivere riceve invalid_argument, come quello vero.
const rifiuta = code => Promise.reject(Object.assign(new Error(code), { code }));
export class Archivio {
  constructor() { Object.assign(this, { docs: new Map(), ascolta: new Set(), scritture: 0 }); }
  pagina({ scrive = true, muto = false, rotto = null } = {}) {
    const A = this, p = { scrive, muto, rotto }, foto = c => ({ docs: [...A.docs].filter(([k]) => k.startsWith(`${c}/`)).sort(([a], [b]) => (a < b ? -1 : 1)).map(([k, v]) => ({ id: k.slice(c.length + 1), exists: true, data: () => structuredClone(v) })), metadata: { fromCache: false, hasPendingWrites: false } });
    const di = (c, id) => ({ id, set: async d => { if (p.rotto) return rifiuta(p.rotto); if (!p.scrive) return rifiuta('invalid_argument'); A.docs.set(`${c}/${id}`, structuredClone(d)); A.scritture++; A.avvisa(); }, delete: async () => { if (!p.scrive) return rifiuta('invalid_argument'); A.docs.delete(`${c}/${id}`); A.avvisa(); } });
    p.collection = c => ({ doc: id => { if (!/^[\w.~:@+-]{1,200}$/.test(id)) throw new TypeError(id); return di(c, id); }, onSnapshot: (fn, errore) => { const a = { p, fn: () => fn(foto(c)) }; if (!p.muto) { A.ascolta.add(a); queueMicrotask(a.fn); } p.chiudi = () => { A.ascolta.delete(a); errore?.({ code: 'revoked' }); }; return () => A.ascolta.delete(a); } }); return p;
  }
  avvisa() { for (const a of this.ascolta) queueMicrotask(a.fn); }
}
