// Bacheca degli eventi: la logica annuncia che cosa succede, grafica, suoni e interfaccia ascoltano.
export class Eventi {
  constructor() { this.chi = new Map(); }

  // Ascolta un evento ('*' = tutti: la funzione riceve anche il nome). Ritorna la funzione che smette di ascoltare.
  su(nome, fn) {
    this.chi.set(nome, [...(this.chi.get(nome) ?? []), fn]);
    return () => this.chi.set(nome, (this.chi.get(nome) ?? []).filter(f => f !== fn));
  }

  // Le liste non si modificano mai sul posto: si può smettere di ascoltare anche mentre l'evento sta girando.
  invia(nome, dati) {
    const suoi = this.chi.get(nome), tutti = this.chi.get('*');
    if (suoi) for (const fn of suoi) fn(dati, nome);
    if (tutti) for (const fn of tutti) fn(dati, nome);
  }
}
