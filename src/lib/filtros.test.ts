import { describe, expect, it } from 'vitest'
import type { Movimiento } from '../data/tipos'
import { alternar, contarActivos, filtrar, normalizar, rangoDe, SIN_FILTROS, totales } from './filtros'

const m = (id: string, fecha: string, tipo: Movimiento['tipo'], metodo: Movimiento['metodo'], descripcion = '', extra: Partial<Movimiento> = {}): Movimiento => ({
  id,
  fecha,
  tipo,
  metodo,
  monto: 10,
  descripcion,
  createdAt: 0,
  updatedAt: 0,
  deleted: false,
  ...extra,
})

// Miércoles 16 de diciembre de 2026
const HOY = '2026-12-16'
const movs = [
  m('a', '2026-12-16', 'Gasto', 'Efectivo', 'Burritos'),
  m('b', '2026-12-14', 'Ingreso', 'Tarjeta', 'Navidad adelantada'),
  m('c', '2026-12-13', 'Gasto', 'Tarjeta', 'Impresión 3D'),
  m('d', '2026-11-30', 'Ahorro', 'Efectivo', '', { metaId: 'laptop' }),
  m('e', '2026-12-02', 'Deuda', 'Tarjeta', '', { deudaId: 'mama' }),
]
const titulo = (x: Movimiento) => x.descripcion || (x.tipo === 'Ahorro' ? 'Para Laptop' : x.tipo === 'Deuda' ? 'Abono a Préstamo de mamá' : x.tipo)
const ids = (xs: Movimiento[]) => xs.map((x) => x.id).sort()

describe('filtros de movimientos', () => {
  it('sin filtros regresa todo', () => {
    expect(ids(filtrar(movs, SIN_FILTROS, '', HOY, titulo))).toEqual(['a', 'b', 'c', 'd', 'e'])
  })

  it('la semana va de lunes a domingo', () => {
    expect(rangoDe({ periodo: 'semana', dia: null }, HOY)).toEqual(['2026-12-14', '2026-12-20'])
    expect(ids(filtrar(movs, { ...SIN_FILTROS, periodo: 'semana' }, '', HOY, titulo))).toEqual(['a', 'b'])
  })

  it('el mes, hoy y un día específico', () => {
    expect(rangoDe({ periodo: 'mes', dia: null }, HOY)).toEqual(['2026-12-01', '2026-12-31'])
    expect(ids(filtrar(movs, { ...SIN_FILTROS, periodo: 'mes' }, '', HOY, titulo))).toEqual(['a', 'b', 'c', 'e'])
    expect(ids(filtrar(movs, { ...SIN_FILTROS, periodo: 'hoy' }, '', HOY, titulo))).toEqual(['a'])
    expect(ids(filtrar(movs, { ...SIN_FILTROS, periodo: 'dia', dia: '2026-12-13' }, '', HOY, titulo))).toEqual(['c'])
  })

  it('tipo y método se combinan (varios tipos a la vez)', () => {
    const f = { ...SIN_FILTROS, tipos: ['Gasto' as const, 'Ingreso' as const], metodos: ['Tarjeta' as const] }
    expect(ids(filtrar(movs, f, '', HOY, titulo))).toEqual(['b', 'c'])
  })

  it('por meta y por deuda', () => {
    expect(ids(filtrar(movs, { ...SIN_FILTROS, metas: ['laptop'] }, '', HOY, titulo))).toEqual(['d'])
    expect(ids(filtrar(movs, { ...SIN_FILTROS, deudas: ['mama'] }, '', HOY, titulo))).toEqual(['e'])
  })

  it('la lupa no distingue mayúsculas ni acentos, y busca también en el título automático', () => {
    expect(ids(filtrar(movs, SIN_FILTROS, 'BURR', HOY, titulo))).toEqual(['a'])
    expect(ids(filtrar(movs, SIN_FILTROS, 'impresion', HOY, titulo))).toEqual(['c'])
    expect(ids(filtrar(movs, SIN_FILTROS, 'laptop', HOY, titulo))).toEqual(['d'])
    expect(ids(filtrar(movs, SIN_FILTROS, 'mama', HOY, titulo))).toEqual(['e'])
  })

  it('lupa + filtros juntos', () => {
    // "r": Burritos (efectivo), Para Laptop (efectivo) e Impresión 3D (tarjeta → fuera)
    expect(ids(filtrar(movs, { ...SIN_FILTROS, metodos: ['Efectivo'] }, 'r', HOY, titulo))).toEqual(['a', 'd'])
  })

  it('contar, alternar y totales', () => {
    expect(contarActivos(SIN_FILTROS)).toBe(0)
    expect(contarActivos({ ...SIN_FILTROS, periodo: 'mes', tipos: ['Gasto', 'Ahorro'], metodos: ['Tarjeta'] })).toBe(4)
    expect(alternar(['Gasto'], 'Gasto')).toEqual([])
    expect(alternar(['Gasto'], 'Ahorro')).toEqual(['Gasto', 'Ahorro'])
    expect(totales(movs)).toEqual({ n: 5, entro: 10, salio: 40 })
    expect(normalizar('  Impresión 3D ')).toBe('impresion 3d')
  })
})
