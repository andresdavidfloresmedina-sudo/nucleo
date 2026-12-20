import { describe, expect, it } from 'vitest'
import { saludo } from './formato'

const a = (h: number, m: number) => new Date(2026, 11, 19, h, m)

describe('saludo según la hora', () => {
  it('buenos días de 4:00 a 11:59', () => {
    expect(saludo(a(4, 0))).toBe('Buenos días')
    expect(saludo(a(11, 59))).toBe('Buenos días')
  })
  it('buenas tardes de 12:00 a 7:29 pm', () => {
    expect(saludo(a(12, 0))).toBe('Buenas tardes')
    expect(saludo(a(19, 29))).toBe('Buenas tardes')
  })
  it('buenas noches de 7:30 pm a 3:59 am', () => {
    expect(saludo(a(19, 30))).toBe('Buenas noches')
    expect(saludo(a(23, 59))).toBe('Buenas noches')
    expect(saludo(a(0, 0))).toBe('Buenas noches')
    expect(saludo(a(3, 59))).toBe('Buenas noches')
  })
})
