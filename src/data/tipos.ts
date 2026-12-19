export type TipoMovimiento = 'Ingreso' | 'Gasto' | 'Ahorro' | 'Deuda'
export type Metodo = 'Efectivo' | 'Tarjeta'

interface Documento {
  id: string
  createdAt: number
  updatedAt: number
  deleted: boolean
}

export interface Movimiento extends Documento {
  fecha: string // AAAA-MM-DD
  tipo: TipoMovimiento
  metodo: Metodo
  monto: number
  descripcion: string
  metaId?: string
  deudaId?: string
}

export interface Meta extends Documento {
  nombre: string
  objetivo: number
  /** Lo ahorrado en movimientos que ya se resetearon (se conserva al limpiar la lista). */
  ahorradoPrevio?: number
}

export interface Deuda extends Documento {
  nombre: string
  montoTotal: number
  /** Lo abonado en movimientos que ya se resetearon (se conserva al limpiar la lista). */
  abonadoPrevio?: number
}

export interface Config {
  saldoInicialEfectivo: number
  saldoInicialTarjeta: number
  metaDashboardId: string | null
  notasFilas: number
  notasColumnas: number
}

/** Una celda de Notas (mini-Excel). id = "A1", "C12"… */
export interface Celda {
  id: string
  valor: string // lo que escribió el usuario (número, texto o fórmula "=…")
  updatedAt: number
  deleted: boolean
}

export interface DatosNucleo {
  movimientos: Movimiento[]
  metas: Meta[]
  deudas: Deuda[]
  config: Config
}
