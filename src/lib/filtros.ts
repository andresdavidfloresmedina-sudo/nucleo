// Filtros y búsqueda de Movimientos (lógica pura, sin React).
// Se filtra por todo menos cantidades: fecha, tipo, método, meta y deuda; y se busca por texto.
import type { Metodo, Movimiento, TipoMovimiento } from '../data/tipos'
import { aISO, deISO } from './fechas'

export type Periodo = 'todo' | 'hoy' | 'semana' | 'mes' | 'dia'

export interface Filtros {
  periodo: Periodo
  /** Solo cuando periodo = 'dia' (AAAA-MM-DD). */
  dia: string | null
  tipos: TipoMovimiento[]
  metodos: Metodo[]
  metas: string[]
  deudas: string[]
}

export const SIN_FILTROS: Filtros = { periodo: 'todo', dia: null, tipos: [], metodos: [], metas: [], deudas: [] }

/** [desde, hasta] inclusivos (AAAA-MM-DD) del periodo, o null si es "todo". La semana empieza en lunes. */
export function rangoDe(f: Pick<Filtros, 'periodo' | 'dia'>, hoy: string): [string, string] | null {
  const d = deISO(hoy)
  switch (f.periodo) {
    case 'todo':
      return null
    case 'hoy':
      return [hoy, hoy]
    case 'dia':
      return f.dia ? [f.dia, f.dia] : null
    case 'semana': {
      const lunes = new Date(d.getFullYear(), d.getMonth(), d.getDate() - ((d.getDay() + 6) % 7))
      const domingo = new Date(lunes.getFullYear(), lunes.getMonth(), lunes.getDate() + 6)
      return [aISO(lunes), aISO(domingo)]
    }
    case 'mes':
      return [aISO(new Date(d.getFullYear(), d.getMonth(), 1)), aISO(new Date(d.getFullYear(), d.getMonth() + 1, 0))]
  }
}

/** Minúsculas, sin acentos ni espacios de más: "Impresión 3D " → "impresion 3d". */
export function normalizar(texto: string): string {
  return texto.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().trim()
}

/**
 * Aplica filtros y búsqueda. `titulo` da el texto que se ve de cada movimiento
 * (su descripción o, si no tiene, el automático como "Para Laptop").
 */
export function filtrar(movs: Movimiento[], f: Filtros, busqueda: string, hoy: string, titulo: (m: Movimiento) => string): Movimiento[] {
  const rango = rangoDe(f, hoy)
  const q = normalizar(busqueda)
  return movs.filter((m) => {
    if (rango && (m.fecha < rango[0] || m.fecha > rango[1])) return false
    if (f.tipos.length && !f.tipos.includes(m.tipo)) return false
    if (f.metodos.length && !f.metodos.includes(m.metodo)) return false
    if (f.metas.length && !(m.tipo === 'Ahorro' && m.metaId && f.metas.includes(m.metaId))) return false
    if (f.deudas.length && !(m.tipo === 'Deuda' && m.deudaId && f.deudas.includes(m.deudaId))) return false
    if (q && !normalizar(`${m.descripcion} ${titulo(m)}`).includes(q)) return false
    return true
  })
}

/** Cuántas cosas hay elegidas (para el numerito sobre el ícono). */
export function contarActivos(f: Filtros): number {
  return (f.periodo !== 'todo' ? 1 : 0) + f.tipos.length + f.metodos.length + f.metas.length + f.deudas.length
}

/** Agrega o quita un valor de una lista (chips de selección múltiple). */
export function alternar<T>(lista: T[], valor: T): T[] {
  return lista.includes(valor) ? lista.filter((x) => x !== valor) : [...lista, valor]
}

/** Lo que entró (ingresos) y lo que salió (gastos, ahorros y abonos) de una lista. */
export function totales(movs: Movimiento[]): { n: number; entro: number; salio: number } {
  let entro = 0
  let salio = 0
  for (const m of movs) {
    if (m.tipo === 'Ingreso') entro += m.monto
    else salio += m.monto
  }
  const c = (n: number) => Math.round(n * 100) / 100
  return { n: movs.length, entro: c(entro), salio: c(salio) }
}
