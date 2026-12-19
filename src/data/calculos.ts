import type { DatosNucleo, Deuda, Meta, Metodo, Movimiento } from './tipos'

export interface ResumenMeta {
  meta: Meta
  ahorrado: number
  falta: number
  progreso: number // 0..1
}

export interface ResumenDeuda {
  deuda: Deuda
  abonado: number
  restante: number
  progreso: number // 0..1
}

export interface Resumen {
  efectivo: number
  tarjeta: number
  total: number
  meta: ResumenMeta | null
  deudas: ResumenDeuda[]
  deudaRestante: number
  deudaAbonado: number
  deudaProgreso: number
}

const centavos = (n: number) => Math.round(n * 100) / 100
const fraccion = (parte: number, todo: number) => (todo > 0 ? Math.min(1, Math.max(0, parte / todo)) : 0)
const vivos = <T extends { deleted: boolean }>(xs: T[]) => xs.filter((x) => !x.deleted)

/** Lo ahorrado en una meta: lo que traía de antes de un reset + los ahorros vivos hacia ella. */
export function ahorradoEnMeta(movimientos: Movimiento[], meta: Meta): number {
  return centavos(
    vivos(movimientos)
      .filter((m) => m.tipo === 'Ahorro' && m.metaId === meta.id)
      .reduce((s, m) => s + m.monto, meta.ahorradoPrevio ?? 0),
  )
}

/** Lo abonado a una deuda: lo que traía de antes de un reset + los pagos vivos a ella. */
export function abonadoEnDeuda(movimientos: Movimiento[], deuda: Deuda): number {
  return centavos(
    vivos(movimientos)
      .filter((m) => m.tipo === 'Deuda' && m.deudaId === deuda.id)
      .reduce((s, m) => s + m.monto, deuda.abonadoPrevio ?? 0),
  )
}

/** Saldo inicial + Ingresos − (Gastos + Ahorros + Pagos de deuda) del método dado. */
function saldoDe(movs: Movimiento[], metodo: Metodo, inicial: number): number {
  return centavos(
    movs
      .filter((m) => m.metodo === metodo)
      .reduce((s, m) => s + (m.tipo === 'Ingreso' ? m.monto : -m.monto), inicial),
  )
}

export function calcularResumen(datos: DatosNucleo): Resumen {
  const movs = vivos(datos.movimientos)
  const { config } = datos

  const efectivo = saldoDe(movs, 'Efectivo', config.saldoInicialEfectivo)
  const tarjeta = saldoDe(movs, 'Tarjeta', config.saldoInicialTarjeta)

  const metaElegida = vivos(datos.metas).find((m) => m.id === config.metaDashboardId)
  let meta: ResumenMeta | null = null
  if (metaElegida) {
    const ahorrado = ahorradoEnMeta(movs, metaElegida)
    meta = {
      meta: metaElegida,
      ahorrado,
      falta: centavos(Math.max(0, metaElegida.objetivo - ahorrado)),
      progreso: fraccion(ahorrado, metaElegida.objetivo),
    }
  }

  const deudas = vivos(datos.deudas).map((deuda) => {
    const abonado = abonadoEnDeuda(movs, deuda)
    return {
      deuda,
      abonado,
      restante: centavos(Math.max(0, deuda.montoTotal - abonado)),
      progreso: fraccion(abonado, deuda.montoTotal),
    }
  })
  const deudaRestante = centavos(deudas.reduce((s, d) => s + d.restante, 0))
  const deudaAbonado = centavos(deudas.reduce((s, d) => s + d.abonado, 0))
  const deudaTotal = deudas.reduce((s, d) => s + d.deuda.montoTotal, 0)

  return {
    efectivo,
    tarjeta,
    total: centavos(efectivo + tarjeta),
    meta,
    deudas,
    deudaRestante,
    deudaAbonado,
    deudaProgreso: fraccion(deudaAbonado, deudaTotal),
  }
}

// ── Resumen del mes (panel junto al mini-Excel) ───────────────

export interface ResumenMes {
  mes: string // AAAA-MM
  entro: number // ingresos
  gastado: number
  ahorrado: number
  abonado: number // pagos de deuda
  balance: number // entró − (gastado + ahorrado + abonado)
  movimientos: number
}

/** Totales de un mes ("AAAA-MM"), sin contar los saldos iniciales. */
export function resumenDelMes(movimientos: Movimiento[], mes: string): ResumenMes {
  const delMes = vivos(movimientos).filter((m) => m.fecha.startsWith(mes))
  const suma = (tipo: Movimiento['tipo']) => centavos(delMes.filter((m) => m.tipo === tipo).reduce((s, m) => s + m.monto, 0))
  const entro = suma('Ingreso')
  const gastado = suma('Gasto')
  const ahorrado = suma('Ahorro')
  const abonado = suma('Deuda')
  return { mes, entro, gastado, ahorrado, abonado, balance: centavos(entro - gastado - ahorrado - abonado), movimientos: delMes.length }
}

/** "2026-12" → "2026-11" (o con delta +1 → "2027-01"). */
export function otroMes(mes: string, delta: number): string {
  const [a, m] = mes.split('-').map(Number)
  const d = new Date(a, m - 1 + delta, 1)
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`
}

/** Cambio porcentual contra el mes anterior; null si el anterior fue 0 (no hay con qué comparar). */
export function cambioPct(actual: number, anterior: number): number | null {
  if (anterior === 0) return null
  return Math.round(((actual - anterior) / anterior) * 100)
}
