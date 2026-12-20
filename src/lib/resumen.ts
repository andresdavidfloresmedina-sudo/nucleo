/**
 * "De cada $100 que ganaste": cuánto se fue a cada cosa (en pesos de cada 100).
 * Lo que quedó (o faltó) sale del balance real, así su signo siempre coincide con "Te quedó / Te faltó"
 * aunque lo gastado y ahorrado pase de lo que ganaste. `null` si no entró dinero.
 */
export function deCadaCien(entro: number, gastado: number, ahorrado: number, abonado: number) {
  if (entro <= 0) return null
  const pct = (n: number) => Math.round((n / entro) * 100)
  return { gastado: pct(gastado), ahorrado: pct(ahorrado), abonado: pct(abonado), resto: pct(entro - gastado - ahorrado - abonado) }
}
