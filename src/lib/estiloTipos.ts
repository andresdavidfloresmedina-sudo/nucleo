import type { Metodo, TipoMovimiento } from '../data'

export const ESTILO_TIPO: Record<TipoMovimiento, { color: string; icono: string; signo: '+' | '−'; detalle: string }> = {
  Ingreso: { color: '#facc15', icono: '↓', signo: '+', detalle: 'Dinero que entra' },
  Gasto: { color: '#fb7185', icono: '↑', signo: '−', detalle: 'Dinero que sale' },
  Ahorro: { color: '#a855f7', icono: '◎', signo: '−', detalle: 'Apartar para una meta' },
  Deuda: { color: '#fb923c', icono: '✓', signo: '−', detalle: 'Pagar una deuda' },
}

export const TIPOS: TipoMovimiento[] = ['Ingreso', 'Gasto', 'Ahorro', 'Deuda']
export const METODOS: Metodo[] = ['Efectivo', 'Tarjeta']
