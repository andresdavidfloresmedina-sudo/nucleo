import 'fake-indexeddb/auto'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { crearBase, type BaseNucleo } from '../data/db'
import { marcaNueva } from '../data/reloj'
import { iniciarSync, TABLAS, type AlmacenMarcas, type Doc, type EstadoSync, type NombreTabla, type Remoto } from './motor'

/** Nube falsa en memoria, compartida por varios "dispositivos". */
function crearNube() {
  const datos = new Map<string, Doc>()
  const oyentes = new Set<{ t: NombreTabla; cb: (d: Doc[]) => void }>()
  let escrituras = 0
  let caida = false
  const remoto = (): Remoto => ({
    async escribir(t, docs) {
      if (caida) throw new Error('sin red')
      escrituras += docs.length
      for (const d of docs) datos.set(`${t}/${d.id}`, structuredClone(d))
      for (const o of oyentes) if (o.t === t) o.cb(docs.map((d) => structuredClone(d)))
    },
    escuchar(t, cb) {
      const o = { t, cb }
      oyentes.add(o)
      const actuales = [...datos.entries()].filter(([k]) => k.startsWith(`${t}/`)).map(([, d]) => structuredClone(d))
      queueMicrotask(() => cb(actuales))
      return () => oyentes.delete(o)
    },
  })
  return {
    remoto,
    datos,
    get escrituras() {
      return escrituras
    },
    caer: (v: boolean) => (caida = v),
  }
}

const memoria = (): AlmacenMarcas => {
  let m = {}
  return { leer: () => ({ ...m }), guardar: (x) => (m = { ...x }) }
}

const esperar = (ms = 120) => new Promise((r) => setTimeout(r, ms))
let n = 0
const abiertas: { base: BaseNucleo; parar: () => void }[] = []

function dispositivo(nube: ReturnType<typeof crearNube>, ignorar?: (t: NombreTabla, d: Doc) => boolean) {
  const base = crearBase(`prueba-${n++}`, { semilla: false })
  const parar = iniciarSync(base, nube.remoto(), memoria(), { espera: 20, reintento: 50, ignorar })
  abiertas.push({ base, parar })
  return base
}

afterEach(async () => {
  for (const { base, parar } of abiertas.splice(0)) {
    parar()
    base.close()
    await base.delete()
  }
})

const mov = (id: string, updatedAt: number, extra: Partial<Doc> = {}) => ({
  id,
  fecha: '2026-12-01',
  tipo: 'Gasto' as const,
  metodo: 'Efectivo' as const,
  monto: 10,
  descripcion: id,
  createdAt: updatedAt,
  updatedAt,
  deleted: false,
  ...extra,
})

describe('motor de sincronización', () => {
  it('lo que se escribe en la PC aparece en el celular', async () => {
    const nube = crearNube()
    const pc = dispositivo(nube)
    const cel = dispositivo(nube)
    await pc.movimientos.add(mov('a', 1000))
    await esperar()
    expect((await cel.movimientos.get('a'))?.descripcion).toBe('a')
  })

  it('gana la última escritura, en los dos sentidos', async () => {
    const nube = crearNube()
    const pc = dispositivo(nube)
    const cel = dispositivo(nube)
    await pc.movimientos.add(mov('a', 1000, { monto: 10 }))
    await esperar()
    await cel.movimientos.put(mov('a', 2000, { monto: 99 }))
    await esperar()
    expect((await pc.movimientos.get('a'))?.monto).toBe(99)
    // Una versión vieja que llegue tarde no pisa a la nueva.
    await pc.movimientos.put(mov('a', 1500, { monto: 1 }))
    await esperar()
    expect((await cel.movimientos.get('a'))?.monto).toBe(99)
  })

  it('los borrados (suaves) también viajan', async () => {
    const nube = crearNube()
    const pc = dispositivo(nube)
    const cel = dispositivo(nube)
    await pc.movimientos.add(mov('a', 1000))
    await esperar()
    await cel.movimientos.update('a', { deleted: true, updatedAt: 3000 })
    await esperar()
    expect((await pc.movimientos.get('a'))?.deleted).toBe(true)
  })

  it('un dispositivo nuevo recibe todo lo que ya estaba en la nube', async () => {
    const nube = crearNube()
    const pc = dispositivo(nube)
    await pc.metas.add({ id: 'm', nombre: 'Laptop', objetivo: 8000, createdAt: 1, updatedAt: 1, deleted: false })
    await pc.ajustes.put({ id: 'config', saldoInicialEfectivo: 5, saldoInicialTarjeta: 7, metaDashboardId: 'm', notasFilas: 30, notasColumnas: 10, updatedAt: 5, deleted: false })
    await pc.notas.put({ id: 'A1', valor: '=1+1', updatedAt: 6, deleted: false })
    await esperar()
    const nuevo = dispositivo(nube)
    await esperar()
    expect((await nuevo.metas.get('m'))?.nombre).toBe('Laptop')
    expect((await nuevo.ajustes.get('config'))?.saldoInicialTarjeta).toBe(7)
    expect((await nuevo.notas.get('A1'))?.valor).toBe('=1+1')
  })

  it('lo que llega de la nube no se vuelve a subir (sin eco)', async () => {
    const nube = crearNube()
    const pc = dispositivo(nube)
    dispositivo(nube)
    await pc.movimientos.bulkAdd([mov('a', 1), mov('b', 2), mov('c', 3)])
    await esperar(200)
    expect(nube.escrituras).toBe(3)
  })

  it('sin internet no se pierde nada: se sube al volver', async () => {
    const nube = crearNube()
    nube.caer(true)
    const pc = dispositivo(nube)
    await pc.movimientos.add(mov('offline', 1000))
    await esperar()
    expect(nube.datos.has('movimientos/offline')).toBe(false)
    nube.caer(false)
    await esperar(150) // reintento automático
    expect(nube.datos.has('movimientos/offline')).toBe(true)
  })

  it('un reloj adelantado en otro dispositivo no impide subir las ediciones de este', async () => {
    const nube = crearNube()
    const pc = dispositivo(nube)
    const cel = dispositivo(nube)
    const futuro = Date.now() + 10 * 60_000 // la PC va 10 minutos adelantada
    await pc.movimientos.add(mov('a', futuro, { monto: 1 }))
    await esperar()
    // El celular edita después, con su reloj "normal" a través de la capa de datos.
    await cel.movimientos.put(mov('a', marcaNueva(), { monto: 2 }))
    await cel.movimientos.add(mov('b', marcaNueva()))
    await esperar()
    expect(nube.datos.get('movimientos/a')?.monto).toBe(2)
    expect(nube.datos.has('movimientos/b')).toBe(true)
    expect((await pc.movimientos.get('a'))?.monto).toBe(2)
  })

  it('lo marcado para ignorar (datos de prueba) nunca se sube', async () => {
    const nube = crearNube()
    const pc = dispositivo(nube, (_t, d) => d.updatedAt === 42)
    await pc.movimientos.bulkAdd([mov('prueba', 42), mov('real', 1000)])
    await esperar()
    expect(nube.datos.has('movimientos/prueba')).toBe(false)
    expect(nube.datos.has('movimientos/real')).toBe(true)
  })

  it('sin internet (navigator.onLine = false) no intenta subir y avisa; al volver la red sube sola', async () => {
    const ventana = new EventTarget()
    let enLinea = false
    vi.stubGlobal('window', ventana)
    vi.stubGlobal('navigator', {
      get onLine() {
        return enLinea
      },
    })
    try {
      const nube = crearNube()
      const estados: EstadoSync['fase'][] = []
      const base = crearBase(`prueba-${n++}`, { semilla: false })
      const parar = iniciarSync(base, nube.remoto(), memoria(), { espera: 20, reintento: 50, alEstado: (s) => estados.push(s.fase) })
      abiertas.push({ base, parar })

      await base.movimientos.add(mov('sin-red', 1000))
      await esperar()
      expect(nube.escrituras).toBe(0) // ni lo intentó
      expect(estados.at(-1)).toBe('sin-conexion')
      expect(estados).not.toContain('error')

      enLinea = true
      ventana.dispatchEvent(new Event('online'))
      await esperar()
      expect(nube.datos.has('movimientos/sin-red')).toBe(true)
      expect(estados.at(-1)).toBe('al-dia')

      // Se va la señal otra vez: avisa al instante.
      enLinea = false
      ventana.dispatchEvent(new Event('offline'))
      expect(estados.at(-1)).toBe('sin-conexion')
    } finally {
      vi.unstubAllGlobals()
    }
  })

  it('cubre todas las tablas', () => {
    expect([...TABLAS].sort()).toEqual(['ajustes', 'deudas', 'metas', 'movimientos', 'notas'])
  })
})
