const numero = new Intl.NumberFormat('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })

/** 1350.5 → "$1,350.50" · −12 → "-$12.00" */
export function formatMonto(n: number): string {
  return `${n < 0 ? '-' : ''}$${numero.format(Math.abs(n))}`
}

/** Partes separadas para dar estilo distinto al signo y al "$". */
export function partesMonto(n: number) {
  return { negativo: n < 0, cifra: numero.format(Math.abs(n)) }
}

/** Saludo según la hora (pedido de Andrés): días 4:00–11:59, tardes 12:00–19:29, noches 19:30–3:59. */
export function saludo(fecha = new Date()): string {
  const min = fecha.getHours() * 60 + fecha.getMinutes()
  if (min >= 4 * 60 && min < 12 * 60) return 'Buenos días'
  if (min >= 12 * 60 && min < 19 * 60 + 30) return 'Buenas tardes'
  return 'Buenas noches'
}
