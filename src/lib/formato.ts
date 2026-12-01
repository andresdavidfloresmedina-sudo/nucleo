const numero = new Intl.NumberFormat('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })

/** 1350.5 → "$1,350.50" · −12 → "-$12.00" */
export function formatMonto(n: number): string {
  return `${n < 0 ? '-' : ''}$${numero.format(Math.abs(n))}`
}

/** Partes separadas para dar estilo distinto al signo y al "$". */
export function partesMonto(n: number) {
  return { negativo: n < 0, cifra: numero.format(Math.abs(n)) }
}

export function saludo(fecha = new Date()): string {
  const h = fecha.getHours()
  if (h < 6) return 'Buenas noches'
  if (h < 12) return 'Buenos días'
  if (h < 19) return 'Buenas tardes'
  return 'Buenas noches'
}
