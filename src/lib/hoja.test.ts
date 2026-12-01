import { describe, expect, it } from 'vitest'
import { evaluarHoja, mostrarResultado } from './formulas'
import { cambiarRefs, construirFormula, destinoRelleno, desplazarFormula, moverCeldas, normalizarEntrada, rangoDe, rellenar } from './hoja'

const R = (a: string, b: string) => {
  const p = (x: string) => ({ col: x.charCodeAt(0) - 65, fila: Number(x.slice(1)) - 1 })
  return rangoDe(p(a), p(b))
}

describe('escribir cuentas sin "="', () => {
  it('se vuelven fórmula y muestran el resultado', () => {
    expect(normalizarEntrada('500-250')).toBe('=500-250')
    expect(normalizarEntrada('3 x 4')).toBe('=3 * 4')
    expect(normalizarEntrada('100÷4')).toBe('=100/4')
    expect(normalizarEntrada('2,500 + 300')).toBe('=2500 + 300')
    expect(mostrarResultado(evaluarHoja({ A1: normalizarEntrada('500-250') }).A1)).toBe('250')
  })
  it('lo demás se queda como está', () => {
    for (const t of ['500', '-20', '1,500', 'Renta', 'Pago 2', '5-', 'abc-3', '']) expect(normalizarEntrada(t)).toBe(t.trim())
    expect(normalizarEntrada('=A1*2')).toBe('=A1*2')
  })
})

describe('referencias', () => {
  it('recorre referencias al copiar, sin tocar nombres de funciones', () => {
    expect(desplazarFormula('=A1+B2', 0, 1)).toBe('=A2+B3')
    expect(desplazarFormula('=SUMA(A1:A3)*2', 1, 0)).toBe('=SUMA(B1:B3)*2')
    expect(desplazarFormula('=A1', 0, -1)).toBe('=#REF')
    expect(desplazarFormula('hola A1', 0, 1)).toBe('hola A1')
  })
  it('cambiarRefs con mapa propio', () => {
    expect(cambiarRefs('=a1+c3', (p) => ({ col: p.col, fila: p.fila + 10 }))).toBe('=A11+C13')
  })
})

describe('rellenar series', () => {
  it('5, 10 → 15, 20, 25', () => {
    const c = rellenar({ A1: '5', A2: '10' }, R('A1', 'A2'), R('A1', 'A5'))
    expect(c).toEqual({ A3: '15', A4: '20', A5: '25' })
  })
  it('hacia la derecha y con decimales', () => {
    expect(rellenar({ A1: '0.1', B1: '0.2' }, R('A1', 'B1'), R('A1', 'D1'))).toEqual({ C1: '0.3', D1: '0.4' })
  })
  it('hacia arriba continúa hacia atrás', () => {
    expect(rellenar({ A3: '30', A4: '40' }, R('A3', 'A4'), R('A1', 'A4'))).toEqual({ A1: '10', A2: '20' })
  })
  it('un solo número se copia; texto con número se incrementa', () => {
    expect(rellenar({ A1: '7' }, R('A1', 'A1'), R('A1', 'A3'))).toEqual({ A2: '7', A3: '7' })
    expect(rellenar({ A1: 'Semana 1' }, R('A1', 'A1'), R('A1', 'A3'))).toEqual({ A2: 'Semana 2', A3: 'Semana 3' })
  })
  it('las fórmulas se copian recorriendo referencias', () => {
    expect(rellenar({ C1: '=A1*B1' }, R('C1', 'C1'), R('C1', 'C3'))).toEqual({ C2: '=A2*B2', C3: '=A3*B3' })
  })
  it('texto sin número se repite', () => {
    expect(rellenar({ A1: 'sí', A2: 'no' }, R('A1', 'A2'), R('A1', 'A5'))).toEqual({ A3: 'sí', A4: 'no', A5: 'sí' })
  })
  it('decide la dirección según dónde está el dedo', () => {
    expect(destinoRelleno(R('A1', 'A2'), { col: 0, fila: 5 })).toEqual(R('A1', 'A6'))
    expect(destinoRelleno(R('B2', 'B2'), { col: 4, fila: 1 })).toEqual(R('B2', 'E2'))
    expect(destinoRelleno(R('A1', 'B2'), { col: 1, fila: 1 })).toBeNull()
  })
})

describe('mover celdas', () => {
  it('mueve el bloque, vacía el origen y actualiza las fórmulas que apuntaban ahí', () => {
    const c = moverCeldas({ A1: '5', A2: '10', B1: '=A1+A2', C1: '=SUMA(A1:A2)' }, R('A1', 'A2'), 3, 2)
    expect(c.A1).toBe('')
    expect(c.A2).toBe('')
    expect(c.D3).toBe('5')
    expect(c.D4).toBe('10')
    expect(c.B1).toBe('=D3+D4')
    expect(c.C1).toBe('=SUMA(D3:D4)')
  })
  it('mover una fórmula conserva a dónde apunta', () => {
    const c = moverCeldas({ A1: '2', B1: '=A1*3' }, R('B1', 'B1'), 0, 4)
    expect(c.B5).toBe('=A1*3')
    expect(c.B1).toBe('')
  })
  it('sin desplazamiento no cambia nada', () => {
    expect(moverCeldas({ A1: '1' }, R('A1', 'A1'), 0, 0)).toEqual({})
  })
})

describe('fórmulas con botones', () => {
  it('arma la fórmula según la operación', () => {
    expect(construirFormula('suma', ['A1', 'A2', 'A3'], R('A1', 'A3'))).toBe('=SUMA(A1:A3)')
    expect(construirFormula('suma', ['A1', 'C4'])).toBe('=A1+C4')
    expect(construirFormula('multiplica', ['A1', 'B1'])).toBe('=A1*B1')
    expect(construirFormula('resta', ['B2', 'A1'])).toBe('=B2-A1')
    expect(construirFormula('divide', ['A1', 'B1'])).toBe('=A1/B1')
    expect(construirFormula('promedio', ['A1', 'C1'])).toBe('=PROMEDIO(A1,C1)')
    expect(construirFormula('promedio', ['A1', 'A2'], R('A1', 'A2'))).toBe('=PROMEDIO(A1:A2)')
  })
})
