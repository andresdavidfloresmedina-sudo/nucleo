import { describe, expect, it } from 'vitest'
import { deCadaCien } from './resumen'

describe('de cada $100 que ganaste', () => {
  it('reparte lo que ganaste y lo que te quedó', () => {
    expect(deCadaCien(4200, 1034, 1500, 500)).toEqual({ gastado: 25, ahorrado: 36, abonado: 12, resto: 28 })
  })

  it('si gastaste y ahorraste más de lo que ganaste, lo que falta sale negativo (te faltaron)', () => {
    // El caso de la captura de Andrés: ganó $1,500, gastó $212 y ahorró $1,500 → le faltaron $212.
    expect(deCadaCien(1500, 212, 1500, 0)).toEqual({ gastado: 14, ahorrado: 100, abonado: 0, resto: -14 })
  })

  it('sin ingresos no hay "de cada $100"', () => {
    expect(deCadaCien(0, 50, 0, 0)).toBeNull()
  })
})
