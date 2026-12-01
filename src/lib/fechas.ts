const dos = (n: number) => String(n).padStart(2, '0')

/** Fecha local → "AAAA-MM-DD" */
export const aISO = (d: Date) => `${d.getFullYear()}-${dos(d.getMonth() + 1)}-${dos(d.getDate())}`

export const hoyISO = () => aISO(new Date())

/** "AAAA-MM-DD" → Date local (sin desfase de zona horaria) */
export function deISO(iso: string): Date {
  const [a, m, d] = iso.split('-').map(Number)
  return new Date(a, m - 1, d)
}

const formatoDia = new Intl.DateTimeFormat('es-MX', { weekday: 'long', day: 'numeric', month: 'long' })
const formatoCorto = new Intl.DateTimeFormat('es-MX', { day: 'numeric', month: 'short', year: 'numeric' })

const capital = (s: string) => s.charAt(0).toUpperCase() + s.slice(1)

/** "Hoy", "Ayer" o "Lunes 23 de noviembre" */
export function etiquetaDia(iso: string): string {
  const hoy = new Date()
  const ayer = new Date(hoy.getFullYear(), hoy.getMonth(), hoy.getDate() - 1)
  if (iso === aISO(hoy)) return 'Hoy'
  if (iso === aISO(ayer)) return 'Ayer'
  return capital(formatoDia.format(deISO(iso)))
}

/** "30 nov 2026" (con "Hoy" si aplica) */
export function fechaCorta(iso: string): string {
  return iso === hoyISO() ? `Hoy · ${formatoCorto.format(deISO(iso))}` : formatoCorto.format(deISO(iso))
}

export const MESES = ['Enero', 'Febrero', 'Marzo', 'Abril', 'Mayo', 'Junio', 'Julio', 'Agosto', 'Septiembre', 'Octubre', 'Noviembre', 'Diciembre']
export const DIAS_SEMANA = ['L', 'M', 'M', 'J', 'V', 'S', 'D']
