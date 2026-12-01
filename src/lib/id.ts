// crypto.randomUUID solo existe en contextos seguros (https / localhost).
// Desde el celular por la IP de la red local no lo es, así que hay respaldo.
export function nuevoId(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') return crypto.randomUUID()
  const bytes = new Uint8Array(16)
  crypto.getRandomValues(bytes)
  return Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('')
}
