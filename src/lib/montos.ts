/** Filtra lo que se teclea en un campo de dinero: solo dígitos y hasta 2 decimales. Devuelve null si no es válido. */
export function filtrarMonto(texto: string): string | null {
  const limpio = texto.replace(/,/g, '').replace(/[^\d.]/g, '')
  return /^\d{0,9}(\.\d{0,2})?$/.test(limpio) ? limpio : null
}

/** 1200 → "1200" · 12.5 → "12.50" (para rellenar un campo de texto) */
export const montoATexto = (n: number) => (Number.isInteger(n) ? String(n) : n.toFixed(2))
