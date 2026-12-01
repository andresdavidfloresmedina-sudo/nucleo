import Dexie, { type EntityTable } from 'dexie'
import { datosDePrueba } from './prueba'
import type { Config, Deuda, Meta, Movimiento } from './tipos'

export interface FilaConfig extends Config {
  id: 'config'
}

export const db = new Dexie('nucleo') as Dexie & {
  movimientos: EntityTable<Movimiento, 'id'>
  metas: EntityTable<Meta, 'id'>
  deudas: EntityTable<Deuda, 'id'>
  ajustes: EntityTable<FilaConfig, 'id'>
}

// updatedAt indexado: la Fase 6 lo usará para sincronizar.
db.version(1).stores({
  movimientos: 'id, fecha, tipo, updatedAt',
  metas: 'id, updatedAt',
  deudas: 'id, updatedAt',
  ajustes: 'id',
})

// Solo la primera vez que se crea la base: datos de prueba para poder probar.
// En la Fase 3 llega el botón de Reset para dejarla en blanco.
db.on('populate', async (tx) => {
  await tx.table('metas').bulkAdd(datosDePrueba.metas)
  await tx.table('deudas').bulkAdd(datosDePrueba.deudas)
  await tx.table('movimientos').bulkAdd(datosDePrueba.movimientos)
  await tx.table('ajustes').add({ id: 'config', ...datosDePrueba.config })
})

export const CONFIG_VACIA: Config = { saldoInicialEfectivo: 0, saldoInicialTarjeta: 0, metaDashboardId: null }
