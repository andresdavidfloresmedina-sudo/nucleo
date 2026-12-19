import { describe, expect, it } from 'vitest'
import { calcularResumen, cambioPct, otroMes, resumenDelMes } from './calculos'
import { datosDePrueba } from './prueba'
import type { DatosNucleo, Movimiento } from './tipos'

const base = { createdAt: 0, updatedAt: 0, deleted: false, fecha: '2026-01-01', descripcion: '' }
const mov = (id: string, tipo: Movimiento['tipo'], metodo: Movimiento['metodo'], monto: number, extra: Partial<Movimiento> = {}): Movimiento => ({
  ...base,
  id,
  tipo,
  metodo,
  monto,
  ...extra,
})

const vacio: DatosNucleo = {
  movimientos: [],
  metas: [],
  deudas: [],
  config: { saldoInicialEfectivo: 0, saldoInicialTarjeta: 0, metaDashboardId: null, notasFilas: 30, notasColumnas: 10 },
}

describe('calcularResumen', () => {
  it('cuadra con la comprobación de la hoja original', () => {
    // tarjeta inicial 1250.5 − gasto 300 = 950.5; + efectivo 400 = 1350.5
    const r = calcularResumen({
      ...vacio,
      config: { ...vacio.config, saldoInicialTarjeta: 1250.5, saldoInicialEfectivo: 400 },
      movimientos: [mov('g', 'Gasto', 'Tarjeta', 300)],
    })
    expect(r.tarjeta).toBe(950.5)
    expect(r.efectivo).toBe(400)
    expect(r.total).toBe(1350.5)
  })

  it('los datos de prueba dan lo esperado', () => {
    const r = calcularResumen(datosDePrueba)
    expect(r.efectivo).toBe(380)
    expect(r.tarjeta).toBe(4201)
    expect(r.total).toBe(4581)
    expect(r.meta?.ahorrado).toBe(2300)
    expect(r.meta?.falta).toBe(5700)
    expect(r.deudaRestante).toBe(5250)
    expect(r.deudaAbonado).toBe(850)
  })

  it('ahorros y pagos de deuda salen del método elegido', () => {
    const r = calcularResumen({
      ...vacio,
      config: { ...vacio.config, saldoInicialEfectivo: 100, saldoInicialTarjeta: 100 },
      metas: [{ id: 'm', nombre: 'M', objetivo: 1000, createdAt: 0, updatedAt: 0, deleted: false }],
      deudas: [{ id: 'd', nombre: 'D', montoTotal: 500, createdAt: 0, updatedAt: 0, deleted: false }],
      movimientos: [mov('a', 'Ahorro', 'Efectivo', 30, { metaId: 'm' }), mov('p', 'Deuda', 'Tarjeta', 40, { deudaId: 'd' }), mov('i', 'Ingreso', 'Tarjeta', 10)],
    })
    expect(r.efectivo).toBe(70)
    expect(r.tarjeta).toBe(70)
    expect(r.deudas[0].restante).toBe(460)
    expect(r.deudas[0].progreso).toBeCloseTo(40 / 500)
  })

  it('los saldos iniciales no cuentan para metas ni deudas', () => {
    const r = calcularResumen({
      ...vacio,
      config: { ...vacio.config, saldoInicialEfectivo: 5000, metaDashboardId: 'm' },
      metas: [{ id: 'm', nombre: 'M', objetivo: 1000, createdAt: 0, updatedAt: 0, deleted: false }],
    })
    expect(r.meta?.ahorrado).toBe(0)
    expect(r.meta?.progreso).toBe(0)
  })

  it('permite saldos negativos (avisar, no bloquear)', () => {
    const r = calcularResumen({ ...vacio, movimientos: [mov('g', 'Gasto', 'Efectivo', 50)] })
    expect(r.efectivo).toBe(-50)
  })

  it('ignora lo borrado y evita errores de centavos', () => {
    const r = calcularResumen({
      ...vacio,
      movimientos: [mov('a', 'Ingreso', 'Efectivo', 0.1), mov('b', 'Ingreso', 'Efectivo', 0.2), mov('c', 'Ingreso', 'Efectivo', 999, { deleted: true })],
    })
    expect(r.efectivo).toBe(0.3)
  })

  it('meta sin elegir o borrada → null', () => {
    expect(calcularResumen(vacio).meta).toBeNull()
  })
})

describe('resumen del mes', () => {
  const movs = [
    mov('a', 'Ingreso', 'Tarjeta', 1000, { fecha: '2026-12-01' }),
    mov('b', 'Gasto', 'Efectivo', 120.5, { fecha: '2026-12-15' }),
    mov('c', 'Ahorro', 'Efectivo', 200, { fecha: '2026-12-20', metaId: 'm' }),
    mov('d', 'Deuda', 'Tarjeta', 300, { fecha: '2026-12-31', deudaId: 'd' }),
    mov('e', 'Gasto', 'Efectivo', 80, { fecha: '2026-11-30' }),
    mov('f', 'Gasto', 'Efectivo', 999, { fecha: '2026-12-10', deleted: true }),
  ]

  it('suma solo lo del mes y sin borrados', () => {
    expect(resumenDelMes(movs, '2026-12')).toEqual({ mes: '2026-12', entro: 1000, gastado: 120.5, ahorrado: 200, abonado: 300, balance: 379.5, movimientos: 4 })
    expect(resumenDelMes(movs, '2026-11').gastado).toBe(80)
    expect(resumenDelMes(movs, '2027-01').movimientos).toBe(0)
  })

  it('cambia de mes cruzando el año y compara contra el anterior', () => {
    expect(otroMes('2026-12', 1)).toBe('2027-01')
    expect(otroMes('2026-01', -1)).toBe('2025-12')
    expect(cambioPct(120.5, 80)).toBe(51)
    expect(cambioPct(50, 0)).toBeNull()
  })
})
