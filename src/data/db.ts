import Dexie, { type EntityTable } from 'dexie'
import { datosDePrueba, MARCA_PRUEBA } from './prueba'
import { verMarca } from './reloj'
import type { Celda, Config, Deuda, Meta, Movimiento } from './tipos'

export interface FilaConfig extends Config {
  id: 'config'
  updatedAt: number
  deleted: false
}

export const CONFIG_VACIA: Config = {
  saldoInicialEfectivo: 0,
  saldoInicialTarjeta: 0,
  metaDashboardId: null,
  notasFilas: 30,
  notasColumnas: 10,
}

export type BaseNucleo = Dexie & {
  movimientos: EntityTable<Movimiento, 'id'>
  metas: EntityTable<Meta, 'id'>
  deudas: EntityTable<Deuda, 'id'>
  ajustes: EntityTable<FilaConfig, 'id'>
  notas: EntityTable<Celda, 'id'>
}

/** Crea la base local. `semilla`: cargar los datos de prueba al crearla por primera vez. */
export function crearBase(nombre: string, { semilla }: { semilla: boolean }): BaseNucleo {
  const base = new Dexie(nombre) as BaseNucleo

  // updatedAt indexado en todo: la sincronización busca "lo que cambió desde X".
  base.version(1).stores({
    movimientos: 'id, fecha, tipo, updatedAt',
    metas: 'id, updatedAt',
    deudas: 'id, updatedAt',
    ajustes: 'id',
  })

  base
    .version(2)
    .stores({
      ajustes: 'id, updatedAt',
      notas: 'id, updatedAt',
    })
    .upgrade(async (tx) => {
      await tx
        .table('ajustes')
        .toCollection()
        .modify((fila: Partial<FilaConfig>) => {
          // Marca vieja a propósito: si llega una config de la nube, debe ganarle a esta.
          Object.assign(fila, { ...CONFIG_VACIA, ...fila, updatedAt: fila.updatedAt ?? MARCA_PRUEBA, deleted: false })
        })
    })

  if (semilla) {
    base.on('populate', async (tx) => {
      await tx.table('metas').bulkAdd(datosDePrueba.metas)
      await tx.table('deudas').bulkAdd(datosDePrueba.deudas)
      await tx.table('movimientos').bulkAdd(datosDePrueba.movimientos)
      await tx.table('ajustes').add({ id: 'config', ...datosDePrueba.config, updatedAt: MARCA_PRUEBA, deleted: false })
    })
  }

  // Al abrir: el reloj de escrituras arranca después de lo más nuevo que ya hay guardado.
  base.on('ready', async () => {
    for (const t of ['movimientos', 'metas', 'deudas', 'ajustes', 'notas'] as const) {
      const ultimo = await base.table(t).orderBy('updatedAt').last()
      if (ultimo) verMarca(ultimo.updatedAt)
    }
  })

  return base
}

// Datos de prueba solo mientras se desarrolla (npm run dev). La versión publicada arranca vacía.
export const db = crearBase('nucleo', { semilla: import.meta.env.DEV && import.meta.env.MODE !== 'test' })
