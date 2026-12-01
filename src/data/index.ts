// Capa de datos: TODA la UI lee y escribe por aquí.
// Fase 2: IndexedDB (Dexie). Fase 6: se le suma la sincronización sin tocar pantallas.
import { useLiveQuery } from 'dexie-react-hooks'
import { useMemo } from 'react'
import { nuevoId } from '../lib/id'
import { calcularResumen, type Resumen } from './calculos'
import { CONFIG_VACIA, db } from './db'
import type { DatosNucleo, Movimiento } from './tipos'

export { calcularResumen }
export type { Resumen, ResumenDeuda, ResumenMeta } from './calculos'
export type * from './tipos'

/** Todos los datos vivos (sin borrados). `undefined` mientras carga. */
export function useDatos(): DatosNucleo | undefined {
  return useLiveQuery(async () => {
    const [movimientos, metas, deudas, ajustes] = await Promise.all([
      db.movimientos.toArray(),
      db.metas.toArray(),
      db.deudas.toArray(),
      db.ajustes.get('config'),
    ])
    const vivo = <T extends { deleted: boolean }>(x: T) => !x.deleted
    const { id: _id, ...config } = ajustes ?? { id: 'config', ...CONFIG_VACIA }
    return {
      movimientos: movimientos.filter(vivo),
      metas: metas.filter(vivo),
      deudas: deudas.filter(vivo),
      config,
    }
  })
}

export function useResumen(): Resumen | undefined {
  const datos = useDatos()
  return useMemo(() => (datos ? calcularResumen(datos) : undefined), [datos])
}

export type DatosMovimiento = Pick<Movimiento, 'fecha' | 'tipo' | 'metodo' | 'monto' | 'descripcion' | 'metaId' | 'deudaId'>

/** Limpia metaId/deudaId que no correspondan al tipo. */
function normalizar(m: DatosMovimiento): DatosMovimiento {
  return {
    ...m,
    monto: Math.round(m.monto * 100) / 100,
    descripcion: m.descripcion.trim(),
    metaId: m.tipo === 'Ahorro' ? m.metaId : undefined,
    deudaId: m.tipo === 'Deuda' ? m.deudaId : undefined,
  }
}

/** Crea (sin id) o edita (con id) un movimiento. */
export async function guardarMovimiento(datos: DatosMovimiento, id?: string): Promise<void> {
  const ahora = Date.now()
  const limpio = normalizar(datos)
  if (id) {
    const actual = await db.movimientos.get(id)
    if (!actual) throw new Error('El movimiento ya no existe')
    await db.movimientos.put({ ...actual, ...limpio, updatedAt: ahora })
  } else {
    await db.movimientos.add({ ...limpio, id: nuevoId(), createdAt: ahora, updatedAt: ahora, deleted: false })
  }
}

/** Borrado suave: se marca, no se elimina (para poder sincronizar en la Fase 6). */
export async function borrarMovimiento(id: string): Promise<void> {
  await db.movimientos.update(id, { deleted: true, updatedAt: Date.now() })
}

/** Simula guardar el movimiento y devuelve cómo quedarían los saldos (para avisar de negativos). */
export function simularResumen(datos: DatosNucleo, mov: DatosMovimiento, id?: string): Resumen {
  const limpio = normalizar(mov)
  const base = { id: id ?? '__nuevo__', createdAt: 0, updatedAt: 0, deleted: false }
  const movimientos = id
    ? datos.movimientos.map((m) => (m.id === id ? { ...m, ...limpio } : m))
    : [...datos.movimientos, { ...base, ...limpio }]
  return calcularResumen({ ...datos, movimientos })
}
