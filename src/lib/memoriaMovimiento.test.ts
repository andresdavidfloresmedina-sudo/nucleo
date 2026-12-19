import { beforeEach, describe, expect, it, vi } from 'vitest'
import { CLAVE_ULTIMO, leerUltimo, recordar } from './memoriaMovimiento'

// localStorage falso (las pruebas corren en Node)
beforeEach(() => {
  const mapa = new Map<string, string>()
  vi.stubGlobal('localStorage', {
    getItem: (k: string) => mapa.get(k) ?? null,
    setItem: (k: string, v: string) => void mapa.set(k, v),
    removeItem: (k: string) => void mapa.delete(k),
  })
  return () => vi.unstubAllGlobals()
})

describe('memoria del formulario de movimientos', () => {
  it('sin nada guardado no inventa valores', () => {
    expect(leerUltimo()).toEqual({})
  })

  it('cambiar el tipo NO cambia el método', () => {
    recordar({ metodo: 'Efectivo' })
    recordar({ tipo: 'Ingreso' })
    recordar({ tipo: 'Gasto' })
    expect(leerUltimo()).toEqual({ metodo: 'Efectivo', tipo: 'Gasto' })
  })

  it('lo último que eliges es lo que queda, aunque no guardes el movimiento', () => {
    recordar({ tipo: 'Gasto', metodo: 'Tarjeta' })
    recordar({ metodo: 'Efectivo' }) // lo eligió y cerró sin guardar
    expect(leerUltimo().metodo).toBe('Efectivo')
    expect(leerUltimo().tipo).toBe('Gasto')
  })

  it('meta y deuda se recuerdan por separado', () => {
    recordar({ metaId: 'm1' })
    recordar({ deudaId: 'd1' })
    recordar({ metaId: 'm2' })
    expect(leerUltimo()).toEqual({ metaId: 'm2', deudaId: 'd1' })
  })

  it('si lo guardado está dañado, empieza limpio', () => {
    localStorage.setItem(CLAVE_ULTIMO, '{no es json')
    expect(leerUltimo()).toEqual({})
    recordar({ metodo: 'Tarjeta' })
    expect(leerUltimo()).toEqual({ metodo: 'Tarjeta' })
  })
})
