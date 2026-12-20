import 'fake-indexeddb/auto'
import { afterEach, describe, expect, it } from 'vitest'
import { calcularResumen } from './calculos'
import { db } from './db'
import { guardarDeuda, guardarMeta, guardarMovimiento, guardarSaldosIniciales, resetear } from './index'
import type { DatosNucleo } from './tipos'

const NADA = { movimientos: false, metas: false, deudas: false, saldos: false, notas: false }

async function leerTodo(): Promise<DatosNucleo> {
  const vivo = <T extends { deleted: boolean }>(x: T) => !x.deleted
  const fila = await db.ajustes.get('config')
  return {
    movimientos: (await db.movimientos.toArray()).filter(vivo),
    metas: (await db.metas.toArray()).filter(vivo),
    deudas: (await db.deudas.toArray()).filter(vivo),
    config: {
      saldoInicialEfectivo: fila?.saldoInicialEfectivo ?? 0,
      saldoInicialTarjeta: fila?.saldoInicialTarjeta ?? 0,
      metaDashboardId: fila?.metaDashboardId ?? null,
      notasFilas: 30,
      notasColumnas: 10,
    },
  }
}

afterEach(async () => {
  await Promise.all([db.movimientos.clear(), db.metas.clear(), db.deudas.clear(), db.ajustes.clear(), db.notas.clear()])
})

describe('reset de movimientos', () => {
  it('conserva lo ahorrado en metas y lo abonado a deudas; efectivo y tarjeta regresan a los saldos iniciales', async () => {
    await guardarSaldosIniciales(500, 1000)
    await guardarMeta({ nombre: 'Viaje', objetivo: 2000 })
    await guardarDeuda({ nombre: 'Préstamo', montoTotal: 800 })
    const { metas, deudas } = await leerTodo()
    const meta = metas[0]
    const deuda = deudas[0]
    await guardarMovimiento({ fecha: '2026-12-10', tipo: 'Ahorro', metodo: 'Efectivo', monto: 150, descripcion: '', metaId: meta.id })
    await guardarMovimiento({ fecha: '2026-12-11', tipo: 'Ahorro', metodo: 'Tarjeta', monto: 100, descripcion: '', metaId: meta.id })
    await guardarMovimiento({ fecha: '2026-12-12', tipo: 'Deuda', metodo: 'Tarjeta', monto: 300, descripcion: '', deudaId: deuda.id })
    await guardarMovimiento({ fecha: '2026-12-12', tipo: 'Gasto', metodo: 'Efectivo', monto: 40, descripcion: '' })

    const antes = calcularResumen(await leerTodo())
    expect(antes.meta?.ahorrado).toBe(250)
    expect(antes.deudas[0].abonado).toBe(300)

    await resetear({ ...NADA, movimientos: true })

    const despues = calcularResumen(await leerTodo())
    expect((await leerTodo()).movimientos).toHaveLength(0)
    expect(despues.meta?.ahorrado).toBe(250)
    expect(despues.meta?.falta).toBe(1750)
    expect(despues.deudas[0].abonado).toBe(300)
    expect(despues.deudas[0].restante).toBe(500)
    expect(despues.efectivo).toBe(500)
    expect(despues.tarjeta).toBe(1000)
  })

  it('un segundo reset suma lo nuevo a lo que ya traía (no lo pierde ni lo duplica)', async () => {
    await guardarMeta({ nombre: 'Laptop', objetivo: 1000 })
    const meta = (await leerTodo()).metas[0]
    await guardarMovimiento({ fecha: '2026-12-01', tipo: 'Ahorro', metodo: 'Efectivo', monto: 100, descripcion: '', metaId: meta.id })
    await resetear({ ...NADA, movimientos: true })
    await guardarMovimiento({ fecha: '2026-12-02', tipo: 'Ahorro', metodo: 'Efectivo', monto: 50, descripcion: '', metaId: meta.id })
    expect(calcularResumen(await leerTodo()).meta?.ahorrado).toBe(150)
    await resetear({ ...NADA, movimientos: true })
    expect(calcularResumen(await leerTodo()).meta?.ahorrado).toBe(150)
  })

  it('saldo inicial de meta y deuda: suma al avance, no sale de efectivo/tarjeta, recibe lo reseteado y se puede bajar', async () => {
    await guardarSaldosIniciales(1000, 0)
    await guardarMeta({ nombre: 'Laptop', objetivo: 5000, ahorradoPrevio: 300 })
    await guardarDeuda({ nombre: 'Préstamo', montoTotal: 2000, abonadoPrevio: 500 })
    const { metas, deudas } = await leerTodo()
    expect(metas[0].ahorradoPrevio).toBe(300)
    let r = calcularResumen(await leerTodo())
    expect(r.meta?.ahorrado).toBe(300) // la primera meta es la del Dashboard: arranca con su saldo inicial
    expect(r.deudas[0].abonado).toBe(500)
    expect(r.efectivo).toBe(1000) // el saldo inicial de la meta/deuda NO se resta de tu dinero

    await guardarMovimiento({ fecha: '2026-12-10', tipo: 'Ahorro', metodo: 'Efectivo', monto: 100, descripcion: '', metaId: metas[0].id })
    await resetear({ ...NADA, movimientos: true })
    expect((await leerTodo()).metas[0].ahorradoPrevio).toBe(400) // 300 + 100 reseteados

    // Agarra $250 de la meta para otra cosa: baja su saldo inicial (como lo haría desde Config).
    await guardarMeta({ nombre: 'Laptop', objetivo: 5000, ahorradoPrevio: 150 }, metas[0].id)
    expect((await leerTodo()).metas[0].ahorradoPrevio).toBe(150)

    // Resetear metas y deudas: se van, con su saldo inicial.
    await resetear({ ...NADA, metas: true, deudas: true })
    r = calcularResumen(await leerTodo())
    expect((await leerTodo()).metas).toHaveLength(0)
    expect(r.deudas).toHaveLength(0)
    expect(deudas).toHaveLength(1)
  })

  it('si también se resetean las metas y deudas, se van con todo', async () => {
    await guardarMeta({ nombre: 'Viaje', objetivo: 2000 })
    const meta = (await leerTodo()).metas[0]
    await guardarMovimiento({ fecha: '2026-12-10', tipo: 'Ahorro', metodo: 'Efectivo', monto: 150, descripcion: '', metaId: meta.id })
    await resetear({ ...NADA, movimientos: true, metas: true, deudas: true })
    const datos = await leerTodo()
    expect(datos.metas).toHaveLength(0)
    expect(datos.movimientos).toHaveLength(0)
  })
})
