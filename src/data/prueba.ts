// Datos de PRUEBA inventados (Fase 1). No son datos reales de dinero.
import type { DatosNucleo, Deuda, Meta, Movimiento } from './tipos'

/** Fecha fija y vieja de los datos de prueba: cualquier dato real (más nuevo) les gana al sincronizar. */
export const MARCA_PRUEBA = Date.UTC(2026, 10, 1)
const t = MARCA_PRUEBA
const doc = (id: string) => ({ id, createdAt: t, updatedAt: t, deleted: false })

const metas: Meta[] = [
  { ...doc('meta-laptop'), nombre: 'Laptop nueva', objetivo: 8000 },
  { ...doc('meta-viaje'), nombre: 'Viaje', objetivo: 5000 },
]

const deudas: Deuda[] = [
  { ...doc('deuda-mama'), nombre: 'Préstamo de mamá', montoTotal: 2000 },
  { ...doc('deuda-depa'), nombre: 'Tienda departamental', montoTotal: 3500 },
  { ...doc('deuda-amigo'), nombre: 'Amigo (boletos)', montoTotal: 600 },
]

const mov = (
  id: string,
  fecha: string,
  tipo: Movimiento['tipo'],
  metodo: Movimiento['metodo'],
  monto: number,
  descripcion: string,
  extra: Partial<Movimiento> = {},
): Movimiento => ({ ...doc(id), fecha, tipo, metodo, monto, descripcion, ...extra })

const movimientos: Movimiento[] = [
  mov('m1', '2026-11-02', 'Ingreso', 'Tarjeta', 2500, 'Mesada'),
  mov('m2', '2026-11-04', 'Gasto', 'Efectivo', 350, 'Comida'),
  mov('m3', '2026-11-06', 'Gasto', 'Tarjeta', 899, 'Audífonos'),
  mov('m4', '2026-11-10', 'Ahorro', 'Tarjeta', 1500, 'Ahorro laptop', { metaId: 'meta-laptop' }),
  mov('m5', '2026-11-12', 'Ahorro', 'Efectivo', 800, 'Ahorro laptop', { metaId: 'meta-laptop' }),
  mov('m6', '2026-11-15', 'Deuda', 'Tarjeta', 400, 'Abono', { deudaId: 'deuda-mama' }),
  mov('m7', '2026-11-18', 'Deuda', 'Efectivo', 150, 'Abono', { deudaId: 'deuda-depa' }),
  mov('m8', '2026-11-20', 'Gasto', 'Efectivo', 120, 'Uber'),
  mov('m9', '2026-11-22', 'Ingreso', 'Efectivo', 900, 'Trabajo de fin de semana'),
  mov('m10', '2026-11-25', 'Deuda', 'Efectivo', 300, 'Abono', { deudaId: 'deuda-amigo' }),
]

export const datosDePrueba: DatosNucleo = {
  movimientos,
  metas,
  deudas,
  config: { saldoInicialEfectivo: 1200, saldoInicialTarjeta: 4500, metaDashboardId: 'meta-laptop', notasFilas: 30, notasColumnas: 10 },
}
