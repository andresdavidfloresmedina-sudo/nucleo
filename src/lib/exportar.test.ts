import 'fake-indexeddb/auto'
import { afterEach, describe, expect, it } from 'vitest'
import { calcularResumen } from '../data/calculos'
import { db } from '../data/db'
import { cargarRespaldo, guardarCelda, guardarMeta, guardarMovimiento, guardarSaldosIniciales, leerNotas } from '../data/index'
import type { DatosNucleo } from '../data/tipos'
import { crearRespaldo, leerRespaldo, movimientosACSV } from './exportar'

const base = { createdAt: 0, updatedAt: 0, deleted: false }
const datos: DatosNucleo = {
  movimientos: [
    { ...base, id: '1', fecha: '2026-12-10', tipo: 'Gasto', metodo: 'Efectivo', monto: 60, descripcion: 'Tacos, "los buenos"' },
    { ...base, id: '2', fecha: '2026-12-12', tipo: 'Ahorro', metodo: 'Tarjeta', monto: 100.5, descripcion: '', metaId: 'm' },
    { ...base, id: '3', fecha: '2026-12-11', tipo: 'Gasto', metodo: 'Efectivo', monto: 5, descripcion: 'borrado', deleted: true },
  ],
  metas: [{ ...base, id: 'm', nombre: 'Laptop', objetivo: 1000 }],
  deudas: [],
  config: { saldoInicialEfectivo: 100, saldoInicialTarjeta: 200, metaDashboardId: 'm', notasFilas: 30, notasColumnas: 10 },
}

describe('exportar a Excel (CSV)', () => {
  it('trae encabezado, BOM, comillas bien escapadas, nombres de meta y sin borrados', () => {
    const csv = movimientosACSV(datos)
    expect(csv.startsWith('﻿')).toBe(true)
    const lineas = csv.slice(1).trim().split('\r\n')
    expect(lineas[0]).toBe('Fecha,Tipo,Método,Monto,Descripción,Meta,Deuda')
    expect(lineas[1]).toBe('2026-12-12,Ahorro,Tarjeta,100.50,,Laptop,') // el más reciente primero
    expect(lineas[2]).toBe('2026-12-10,Gasto,Efectivo,60.00,"Tacos, ""los buenos""",,')
    expect(lineas).toHaveLength(3)
  })
})

describe('respaldo', () => {
  afterEach(async () => {
    await Promise.all([db.movimientos.clear(), db.metas.clear(), db.deudas.clear(), db.ajustes.clear(), db.notas.clear()])
  })

  it('rechaza archivos que no son respaldo', () => {
    expect(() => leerRespaldo('hola')).toThrow(/no es un respaldo/)
    expect(() => leerRespaldo('{"app":"otra"}')).toThrow(/no es un respaldo/)
    expect(() => leerRespaldo(JSON.stringify({ app: 'nucleo', version: 1, movimientos: [{ id: 1 }], metas: [], deudas: [], notas: [], config: {} }))).toThrow(/dañado/)
  })

  it('ida y vuelta: lo que se respalda se puede cargar en un dispositivo vacío y da los mismos números', async () => {
    await guardarSaldosIniciales(500, 1000)
    await guardarMeta({ nombre: 'Viaje', objetivo: 2000 })
    const metaId = (await db.metas.toArray())[0].id
    await guardarMovimiento({ fecha: '2026-12-10', tipo: 'Ahorro', metodo: 'Efectivo', monto: 150, descripcion: 'primer ahorro', metaId })
    await guardarMovimiento({ fecha: '2026-12-11', tipo: 'Gasto', metodo: 'Tarjeta', monto: 99.9, descripcion: 'súper' })
    await guardarCelda('A1', '=5+5')

    const leer = async (): Promise<DatosNucleo> => {
      const fila = await db.ajustes.get('config')
      return {
        movimientos: (await db.movimientos.toArray()).filter((x) => !x.deleted),
        metas: (await db.metas.toArray()).filter((x) => !x.deleted),
        deudas: [],
        config: { saldoInicialEfectivo: fila!.saldoInicialEfectivo, saldoInicialTarjeta: fila!.saldoInicialTarjeta, metaDashboardId: fila!.metaDashboardId, notasFilas: 30, notasColumnas: 10 },
      }
    }
    const antes = await leer()
    const texto = JSON.stringify(crearRespaldo(antes, await leerNotas()))

    await Promise.all([db.movimientos.clear(), db.metas.clear(), db.ajustes.clear(), db.notas.clear()]) // "dispositivo nuevo"
    await cargarRespaldo(leerRespaldo(texto))

    const despues = await leer()
    // Los números son iguales (las marcas updatedAt cambian a propósito: así se sincroniza lo cargado).
    const numeros = (d: DatosNucleo) => {
      const r = calcularResumen(d)
      return { efectivo: r.efectivo, tarjeta: r.tarjeta, total: r.total, ahorrado: r.meta?.ahorrado, falta: r.meta?.falta }
    }
    expect(numeros(despues)).toEqual(numeros(antes))
    expect(numeros(despues)).toEqual({ efectivo: 350, tarjeta: 900.1, total: 1250.1, ahorrado: 150, falta: 1850 })
    expect(despues.movimientos.map((m) => m.descripcion).sort()).toEqual(['primer ahorro', 'súper'])
    expect((await leerNotas()).map((c) => c.valor)).toEqual(['=5+5'])
  })
})
