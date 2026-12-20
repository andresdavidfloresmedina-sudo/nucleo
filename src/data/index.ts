// Capa de datos: TODA la UI lee y escribe por aquí.
// IndexedDB (Dexie) es la fuente local. La sincronización (src/sync) se cuelga de
// `updatedAt` / `deleted` sin que las pantallas sepan que existe.
import { useLiveQuery } from 'dexie-react-hooks'
import { liveQuery } from 'dexie'
import { useMemo, useSyncExternalStore } from 'react'
import { nuevoId } from '../lib/id'
import { abonadoEnDeuda, ahorradoEnMeta, calcularResumen, cambioPct, otroMes, resumenDelMes, type Resumen } from './calculos'
import { CONFIG_VACIA, db, type FilaConfig } from './db'
import { marcaNueva } from './reloj'
import type { Celda, Config, DatosNucleo, Deuda, Meta, Movimiento } from './tipos'

export { abonadoEnDeuda, ahorradoEnMeta, calcularResumen, cambioPct, otroMes, resumenDelMes }
export type { Resumen, ResumenDeuda, ResumenMes, ResumenMeta } from './calculos'
export type * from './tipos'

const centavos = (n: number) => Math.round(n * 100) / 100
const vivo = <T extends { deleted: boolean }>(x: T) => !x.deleted

async function leerConfig(): Promise<Config> {
  const fila = await db.ajustes.get('config')
  if (!fila) return { ...CONFIG_VACIA }
  const { id: _id, updatedAt: _u, deleted: _d, ...config } = fila
  return { ...CONFIG_VACIA, ...config }
}

// Una sola lectura de la base, compartida por todas las pantallas (antes cada pantalla abría su
// propia consulta en vivo y, con cada cambio, IndexedDB se leía completo una vez por pantalla).
// Los últimos datos se quedan guardados: al volver a una pantalla se pinta completa desde el primer cuadro.
let ultimosDatos: DatosNucleo | undefined
const oyentesDatos = new Set<() => void>()
let suscripcion: { unsubscribe(): void } | null = null
const resumenes = new WeakMap<DatosNucleo, Resumen>()

async function leerDatos(): Promise<DatosNucleo> {
  const [movimientos, metas, deudas, config] = await Promise.all([db.movimientos.toArray(), db.metas.toArray(), db.deudas.toArray(), leerConfig()])
  return {
    movimientos: movimientos.filter(vivo),
    metas: metas.filter(vivo).sort((a, b) => a.createdAt - b.createdAt),
    deudas: deudas.filter(vivo).sort((a, b) => a.createdAt - b.createdAt),
    config,
  }
}

function suscribirDatos(avisar: () => void): () => void {
  oyentesDatos.add(avisar)
  if (!suscripcion) {
    suscripcion = liveQuery(leerDatos).subscribe({
      next: (d) => {
        ultimosDatos = d
        oyentesDatos.forEach((f) => f())
      },
      error: (e) => console.error('[datos]', e),
    })
  }
  return () => {
    oyentesDatos.delete(avisar)
    if (oyentesDatos.size === 0) {
      suscripcion?.unsubscribe()
      suscripcion = null
    }
  }
}

/** Todos los datos vivos (sin borrados). `undefined` solo la primera vez, mientras carga. */
export function useDatos(): DatosNucleo | undefined {
  return useSyncExternalStore(suscribirDatos, () => ultimosDatos)
}

export function useResumen(): Resumen | undefined {
  const datos = useDatos()
  return useMemo(() => {
    if (!datos) return undefined
    let r = resumenes.get(datos)
    if (!r) {
      r = calcularResumen(datos)
      resumenes.set(datos, r)
    }
    return r
  }, [datos])
}

// ── Config ─────────────────────────────────────────

export async function actualizarConfig(cambios: Partial<Config>): Promise<void> {
  await db.transaction('rw', db.ajustes, async () => {
    const actual = await leerConfig()
    const fila: FilaConfig = { ...actual, ...cambios, id: 'config', updatedAt: marcaNueva(), deleted: false }
    await db.ajustes.put(fila)
  })
}

export const guardarSaldosIniciales = (efectivo: number, tarjeta: number) =>
  actualizarConfig({ saldoInicialEfectivo: centavos(efectivo), saldoInicialTarjeta: centavos(tarjeta) })

export const elegirMetaDashboard = (id: string) => actualizarConfig({ metaDashboardId: id })

// ── Movimientos ────────────────────────────────────

export type DatosMovimiento = Pick<Movimiento, 'fecha' | 'tipo' | 'metodo' | 'monto' | 'descripcion' | 'metaId' | 'deudaId'>

/** Limpia metaId/deudaId que no correspondan al tipo. */
function normalizar(m: DatosMovimiento): DatosMovimiento {
  return {
    ...m,
    monto: centavos(m.monto),
    descripcion: m.descripcion.trim(),
    metaId: m.tipo === 'Ahorro' ? m.metaId : undefined,
    deudaId: m.tipo === 'Deuda' ? m.deudaId : undefined,
  }
}

/** Crea (sin id) o edita (con id) un movimiento. */
export async function guardarMovimiento(datos: DatosMovimiento, id?: string): Promise<void> {
  const ahora = marcaNueva()
  const limpio = normalizar(datos)
  if (id) {
    const actual = await db.movimientos.get(id)
    if (!actual) throw new Error('El movimiento ya no existe')
    await db.movimientos.put({ ...actual, ...limpio, updatedAt: ahora })
  } else {
    await db.movimientos.add({ ...limpio, id: nuevoId(), createdAt: ahora, updatedAt: ahora, deleted: false })
  }
}

/** Borrado suave: se marca, no se elimina (para que el borrado también se sincronice). */
export async function borrarMovimiento(id: string): Promise<void> {
  await db.movimientos.update(id, { deleted: true, updatedAt: marcaNueva() })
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

// ── Metas ──────────────────────────────────────────

export type DatosMeta = Pick<Meta, 'nombre' | 'objetivo' | 'ahorradoPrevio'>

/** Crea o edita una meta. La primera meta que se crea queda como meta del Dashboard. */
export async function guardarMeta(datos: DatosMeta, id?: string): Promise<void> {
  const ahora = marcaNueva()
  // ahorradoPrevio = "Saldo inicial" de la meta: lo que ya tenía (no sale de efectivo ni tarjeta).
  const limpio = { nombre: datos.nombre.trim(), objetivo: centavos(datos.objetivo), ahorradoPrevio: centavos(Math.max(0, datos.ahorradoPrevio ?? 0)) }
  await db.transaction('rw', db.metas, db.ajustes, async () => {
    if (id) {
      await db.metas.update(id, { ...limpio, updatedAt: ahora })
      return
    }
    const nueva: Meta = { ...limpio, id: nuevoId(), createdAt: ahora, updatedAt: ahora, deleted: false }
    await db.metas.add(nueva)
    const config = await leerConfig()
    const actual = config.metaDashboardId ? await db.metas.get(config.metaDashboardId) : undefined
    if (!actual || actual.deleted) await actualizarConfig({ metaDashboardId: nueva.id })
  })
}

/** Borra una meta. Si era la del Dashboard, pasa a la siguiente que quede (o a ninguna). */
export async function borrarMeta(id: string): Promise<void> {
  await db.transaction('rw', db.metas, db.ajustes, async () => {
    await db.metas.update(id, { deleted: true, updatedAt: marcaNueva() })
    const config = await leerConfig()
    if (config.metaDashboardId === id) {
      const restantes = (await db.metas.toArray()).filter(vivo).sort((a, b) => a.createdAt - b.createdAt)
      await actualizarConfig({ metaDashboardId: restantes[0]?.id ?? null })
    }
  })
}

// ── Deudas ─────────────────────────────────────────

export type DatosDeuda = Pick<Deuda, 'nombre' | 'montoTotal' | 'abonadoPrevio'>

export async function guardarDeuda(datos: DatosDeuda, id?: string): Promise<void> {
  const ahora = marcaNueva()
  // abonadoPrevio = "Saldo inicial" de la deuda: lo que ya había abonado (no sale de efectivo ni tarjeta).
  const limpio = { nombre: datos.nombre.trim(), montoTotal: centavos(datos.montoTotal), abonadoPrevio: centavos(Math.max(0, datos.abonadoPrevio ?? 0)) }
  if (id) await db.deudas.update(id, { ...limpio, updatedAt: ahora })
  else await db.deudas.add({ ...limpio, id: nuevoId(), createdAt: ahora, updatedAt: ahora, deleted: false })
}

export async function borrarDeuda(id: string): Promise<void> {
  await db.deudas.update(id, { deleted: true, updatedAt: marcaNueva() })
}

// ── Reset ──────────────────────────────────────────

export interface OpcionesReset {
  movimientos: boolean
  metas: boolean
  deudas: boolean
  saldos: boolean
  notas: boolean
}

/**
 * Borra (suave) lo elegido. Así el reset también llega a los demás dispositivos al sincronizar.
 * Al borrar solo los movimientos, lo ahorrado en cada meta y lo abonado a cada deuda se conserva
 * (pasa a `ahorradoPrevio` / `abonadoPrevio`); efectivo y tarjeta sí regresan a los saldos iniciales.
 */
export async function resetear(op: OpcionesReset): Promise<void> {
  const ahora = marcaNueva()
  const marcar = { deleted: true, updatedAt: ahora }
  await db.transaction('rw', [db.movimientos, db.metas, db.deudas, db.notas, db.ajustes], async () => {
    if (op.movimientos) {
      const movimientos = await db.movimientos.filter(vivo).toArray()
      if (!op.metas) {
        for (const meta of await db.metas.filter(vivo).toArray()) {
          const ahorrado = ahorradoEnMeta(movimientos, meta)
          if (ahorrado !== (meta.ahorradoPrevio ?? 0)) await db.metas.update(meta.id, { ahorradoPrevio: ahorrado, updatedAt: ahora })
        }
      }
      if (!op.deudas) {
        for (const deuda of await db.deudas.filter(vivo).toArray()) {
          const abonado = abonadoEnDeuda(movimientos, deuda)
          if (abonado !== (deuda.abonadoPrevio ?? 0)) await db.deudas.update(deuda.id, { abonadoPrevio: abonado, updatedAt: ahora })
        }
      }
      await db.movimientos.filter(vivo).modify(marcar)
    }
    if (op.metas) await db.metas.filter(vivo).modify(marcar)
    if (op.deudas) await db.deudas.filter(vivo).modify(marcar)
    if (op.notas) await db.notas.filter(vivo).modify(marcar)
    const cambios: Partial<Config> = {}
    if (op.saldos) Object.assign(cambios, { saldoInicialEfectivo: 0, saldoInicialTarjeta: 0 })
    if (op.metas) cambios.metaDashboardId = null
    if (op.notas) Object.assign(cambios, { notasFilas: CONFIG_VACIA.notasFilas, notasColumnas: CONFIG_VACIA.notasColumnas })
    if (Object.keys(cambios).length) await actualizarConfig(cambios)
  })
}

// ── Notas (mini-Excel) ─────────────────────────────

/** Mapa "A1" → texto escrito. `undefined` mientras carga. */
export function useCeldas(): Record<string, string> | undefined {
  return useLiveQuery(async () => {
    const celdas = await db.notas.toArray()
    const mapa: Record<string, string> = {}
    for (const c of celdas) if (!c.deleted && c.valor !== '') mapa[c.id] = c.valor
    return mapa
  })
}

export async function guardarCelda(id: string, valor: string): Promise<void> {
  const celda: Celda = { id, valor, updatedAt: marcaNueva(), deleted: valor === '' }
  await db.notas.put(celda)
}

export async function guardarCeldas(cambios: Record<string, string>): Promise<void> {
  const ahora = marcaNueva()
  await db.notas.bulkPut(Object.entries(cambios).map(([id, valor]) => ({ id, valor, updatedAt: ahora, deleted: valor === '' })))
}

export const cambiarTamanoNotas = (filas: number, columnas: number) => actualizarConfig({ notasFilas: filas, notasColumnas: columnas })

// ── Respaldo ───────────────────────────────────────

/** Las celdas de Notas (vivas), para meterlas en el respaldo. */
export async function leerNotas(): Promise<Celda[]> {
  return (await db.notas.toArray()).filter(vivo)
}

/**
 * Carga un respaldo ENCIMA de lo que hay: agrega lo que falta y reemplaza lo que tenga el mismo id.
 * No borra nada. Todo se marca como cambio nuevo, así también llega a los otros dispositivos.
 */
export async function cargarRespaldo(r: {
  movimientos: Movimiento[]
  metas: Meta[]
  deudas: Deuda[]
  notas: Celda[]
  config: Partial<Config>
}): Promise<{ movimientos: number; metas: number; deudas: number }> {
  const ahora = marcaNueva()
  const vivoNuevo = <T extends { id: string }>(x: T) => ({ ...x, updatedAt: ahora, deleted: false })
  const creado = (x: { createdAt?: number }) => (Number.isFinite(x.createdAt) ? (x.createdAt as number) : ahora)
  await db.transaction('rw', [db.movimientos, db.metas, db.deudas, db.notas, db.ajustes], async () => {
    await db.movimientos.bulkPut(r.movimientos.map((m) => ({ ...vivoNuevo(m), createdAt: creado(m) })))
    await db.metas.bulkPut(r.metas.map((m) => ({ ...vivoNuevo(m), createdAt: creado(m) })))
    await db.deudas.bulkPut(r.deudas.map((d) => ({ ...vivoNuevo(d), createdAt: creado(d) })))
    await db.notas.bulkPut(r.notas.map((c) => vivoNuevo(c)))
    const c = r.config
    const cambios: Partial<Config> = {}
    for (const k of ['saldoInicialEfectivo', 'saldoInicialTarjeta', 'notasFilas', 'notasColumnas'] as const) if (typeof c[k] === 'number') cambios[k] = c[k]
    if (typeof c.metaDashboardId === 'string' || c.metaDashboardId === null) cambios.metaDashboardId = c.metaDashboardId
    if (Object.keys(cambios).length) await actualizarConfig(cambios)
  })
  return { movimientos: r.movimientos.length, metas: r.metas.length, deudas: r.deudas.length }
}
