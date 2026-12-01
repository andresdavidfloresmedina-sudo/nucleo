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
}

export interface Deuda extends Documento {
  nombre: string
  montoTotal: number
}

export interface Config {
  saldoInicialEfectivo: number
  saldoInicialTarjeta: number
  metaDashboardId: string | null
}

export interface DatosNucleo {
  movimientos: Movimiento[]
  metas: Meta[]
  deudas: Deuda[]
  config: Config
}
