import { describe, expect, it } from 'vitest'
import { evaluarHoja, indiceColumna, letraColumna, mostrarResultado, separarRef } from './formulas'

const ver = (celdas: Record<string, string>, id: string) => mostrarResultado(evaluarHoja(celdas)[id])

describe('coordenadas', () => {
  it('convierte columnas a letras y de regreso', () => {
    expect(letraColumna(0)).toBe('A')
    expect(letraColumna(25)).toBe('Z')
    expect(letraColumna(26)).toBe('AA')
    expect(indiceColumna('AA')).toBe(26)
    expect(separarRef('b12')).toEqual({ col: 1, fila: 11 })
    expect(separarRef('A0')).toBeNull()
  })
})

describe('valores escritos', () => {
  it('números, texto y vacío', () => {
    const c = { A1: '12', A2: '1,234.5', A3: 'hola', A4: '$50' }
    expect(ver(c, 'A1')).toBe('12')
    expect(ver(c, 'A2')).toBe('1,234.5')
    expect(ver(c, 'A3')).toBe('hola')
    expect(ver(c, 'A4')).toBe('50')
    expect(ver(c, 'Z9')).toBe('')
  })
})

describe('fórmulas', () => {
  it('aritmética con precedencia y paréntesis', () => {
    expect(ver({ A1: '=2+3*4' }, 'A1')).toBe('14')
    expect(ver({ A1: '=(2+3)*4' }, 'A1')).toBe('20')
    expect(ver({ A1: '=10/4' }, 'A1')).toBe('2.5')
    expect(ver({ A1: '=-3+5' }, 'A1')).toBe('2')
    expect(ver({ A1: '=2*-3' }, 'A1')).toBe('-6')
    expect(ver({ A1: '=0.1+0.2' }, 'A1')).toBe('0.3')
  })

  it('referencias (mayúsculas o minúsculas) y celdas vacías como 0', () => {
    const c = { A1: '10', B1: '5', C1: '=a1*B1', D1: '=A1+Z99' }
    expect(ver(c, 'C1')).toBe('50')
    expect(ver(c, 'D1')).toBe('10')
  })

  it('SUMA y PROMEDIO con rangos y varios argumentos', () => {
    const c = { A1: '1', A2: '2', A3: '3', A4: 'texto', B1: '=SUMA(A1:A4)', B2: '=PROMEDIO(A1:A3)', B3: '=SUMA(A1:A2; 10)', B4: '=suma(A1,A2)*2', B5: '=SUM(A1:A3)', B6: '=AVERAGE(A1:A3)' }
    expect(ver(c, 'B1')).toBe('6')
    expect(ver(c, 'B2')).toBe('2')
    expect(ver(c, 'B3')).toBe('13')
    expect(ver(c, 'B4')).toBe('6')
    expect(ver(c, 'B5')).toBe('6')
    expect(ver(c, 'B6')).toBe('2')
  })

  it('rango al revés y rango rectangular', () => {
    const c = { A1: '1', B1: '2', A2: '3', B2: '4', C1: '=SUMA(B2:A1)' }
    expect(ver(c, 'C1')).toBe('10')
  })

  it('fórmulas que dependen de otras fórmulas', () => {
    const c = { A1: '=B1+1', B1: '=C1*2', C1: '4' }
    expect(ver(c, 'A1')).toBe('9')
  })

  it('#ERROR en todo lo que está mal', () => {
    const errores = ['=', '=2+', '=(1+2', '=1+2)', '=FOO(1)', '=A1:A3', '=1/0', '=PROMEDIO(Z1:Z3)', '=2**3', '=hola', '=1 2', '=SUMA(', '=alert(1)', '=A1+B1']
    for (const f of errores) {
      const c = { A1: 'texto', B1: '2', X1: f }
      expect(ver(c, 'X1'), f).toBe('#ERROR')
    }
  })

  it('referencias circulares → #ERROR sin colgarse', () => {
    const c = { A1: '=B1', B1: '=A1', C1: '=C1+1', D1: '=SUMA(D1:D2)' }
    expect(ver(c, 'A1')).toBe('#ERROR')
    expect(ver(c, 'B1')).toBe('#ERROR')
    expect(ver(c, 'C1')).toBe('#ERROR')
    expect(ver(c, 'D1')).toBe('#ERROR')
  })

  it('un error dentro de un rango contagia', () => {
    const c = { A1: '=1/0', A2: '5', B1: '=SUMA(A1:A2)' }
    expect(ver(c, 'B1')).toBe('#ERROR')
  })
})
