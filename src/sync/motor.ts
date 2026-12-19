// Motor de sincronización. No sabe nada de Firebase: habla con un `Remoto`
// (Firestore en la app, uno falso en los tests).
//
// Reglas:
//  · IndexedDB es la fuente local; todo funciona sin internet.
//  · Cada documento lleva `updatedAt` y `deleted` (borrado suave).
//  · Gana la última escritura (el `updatedAt` más alto).
//  · Subir: todo lo que cambió localmente desde la última subida confirmada.
//  · Bajar: se escucha la nube y se aplica lo que sea más nuevo que lo local.
import { liveQuery, type Subscription, type Table } from 'dexie'
import type { BaseNucleo } from '../data/db'
import { verMarca } from '../data/reloj'

export const TABLAS = ['movimientos', 'metas', 'deudas', 'ajustes', 'notas'] as const
export type NombreTabla = (typeof TABLAS)[number]

export interface Doc {
  id: string
  updatedAt: number
  [campo: string]: unknown
}

export interface Remoto {
  /** Guarda (reemplaza) estos documentos en la nube. Resuelve cuando la nube los confirmó. */
  escribir(tabla: NombreTabla, docs: Doc[]): Promise<void>
  /** Avisa de documentos nuevos o cambiados en la nube. Devuelve la función para dejar de escuchar. */
  escuchar(tabla: NombreTabla, alCambiar: (docs: Doc[]) => void, alError: (e: unknown) => void): () => void
}

export type EstadoSync =
  | { fase: 'sincronizando' }
  | { fase: 'al-dia'; ultima: number }
  | { fase: 'sin-conexion' }
  | { fase: 'error'; mensaje: string }

const esDoc = (x: unknown): x is Doc =>
  typeof x === 'object' && x !== null && typeof (x as Doc).id === 'string' && typeof (x as Doc).updatedAt === 'number'

type Marcas = Partial<Record<NombreTabla, number>>

export interface AlmacenMarcas {
  leer(): Marcas
  guardar(m: Marcas): void
}

/** Marcas de "hasta dónde ya subí" guardadas en localStorage, una por usuario. */
export function marcasEnLocalStorage(clave: string): AlmacenMarcas {
  const k = `nucleo:sync:${clave}`
  return {
    leer: () => {
      try {
        return JSON.parse(localStorage.getItem(k) ?? '{}') as Marcas
      } catch {
        return {}
      }
    },
    guardar: (m) => {
      try {
        localStorage.setItem(k, JSON.stringify(m))
      } catch {
        /* sin almacenamiento: se volverá a subir todo, no pasa nada */
      }
    },
  }
}

interface Opciones {
  alEstado?: (e: EstadoSync) => void
  /** Milisegundos de espera antes de subir (junta varios cambios seguidos). */
  espera?: number
  reintento?: number
  /** Tiempo máximo esperando a que la nube confirme una subida (si no, se reintenta). */
  limite?: number
  /** Documentos que nunca se suben (p. ej. los datos de prueba). */
  ignorar?: (tabla: NombreTabla, d: Doc) => boolean
}

class TiempoAgotado extends Error {
  constructor() {
    super('La nube no respondió a tiempo')
  }
}

function conLimite<T>(p: Promise<T>, ms: number): Promise<T> {
  let t: ReturnType<typeof setTimeout> | undefined
  return Promise.race([p, new Promise<never>((_, rechazar) => (t = setTimeout(() => rechazar(new TiempoAgotado()), ms)))]).finally(() => clearTimeout(t))
}

/** Arranca la sincronización. Devuelve una función para detenerla. */
export function iniciarSync(base: BaseNucleo, remoto: Remoto, marcasAlmacen: AlmacenMarcas, op: Opciones = {}): () => void {
  const { alEstado: avisar = () => {}, espera = 600, reintento = 15000, limite = 30000, ignorar = () => false } = op
  // Una vez detenido (cerró sesión / cambió de cuenta), el motor ya no reporta nada.
  const alEstado = (e: EstadoSync) => {
    if (!detenido) avisar(e)
  }
  const marcas = marcasAlmacen.leer()
  const ecos = new Set<string>() // docs que bajaron de la nube: no hay que volver a subirlos
  const tabla = (t: NombreTabla) => base[t] as unknown as Table<Doc, string>

  let detenido = false
  let subiendo = false
  let pendiente = false
  let temporizador: ReturnType<typeof setTimeout> | undefined

  const sinConexion = () => typeof navigator !== 'undefined' && navigator.onLine === false

  const subir = async () => {
    if (detenido) return
    // Sin internet no se intenta nada: los cambios quedan guardados aquí y se suben
    // solos con el evento `online` (wifi o datos, da igual).
    if (sinConexion()) {
      clearTimeout(temporizador)
      alEstado({ fase: 'sin-conexion' })
      return
    }
    if (subiendo) {
      pendiente = true
      return
    }
    subiendo = true
    try {
      do {
        pendiente = false
        for (const t of TABLAS) {
          const desde = marcas[t] ?? 0
          const cambiados = await tabla(t).where('updatedAt').above(desde).toArray()
          if (cambiados.length === 0) continue
          const porSubir = cambiados.filter((d) => !ecos.delete(`${t}/${d.id}@${d.updatedAt}`) && !ignorar(t, d))
          if (porSubir.length > 0) {
            alEstado(sinConexion() ? { fase: 'sin-conexion' } : { fase: 'sincronizando' })
            await conLimite(remoto.escribir(t, porSubir), limite)
          }
          if (detenido) return
          marcas[t] = Math.max(desde, ...cambiados.map((d) => d.updatedAt))
          marcasAlmacen.guardar(marcas)
        }
      } while (pendiente && !detenido)
      alEstado({ fase: 'al-dia', ultima: Date.now() })
    } catch (e) {
      if (detenido) return
      alEstado(sinConexion() || e instanceof TiempoAgotado ? { fase: 'sin-conexion' } : { fase: 'error', mensaje: e instanceof Error ? e.message : String(e) })
      programar(reintento)
    } finally {
      subiendo = false
    }
  }

  const programar = (ms: number) => {
    clearTimeout(temporizador)
    temporizador = setTimeout(() => void subir(), ms)
  }

  const aplicarRemotos = async (t: NombreTabla, docs: unknown[]) => {
    const validos = docs.filter(esDoc)
    if (validos.length === 0 || detenido) return
    for (const d of validos) verMarca(d.updatedAt) // las ediciones locales siguientes tendrán marca mayor
    await base.transaction('rw', tabla(t), async () => {
      if (detenido) return
      const locales = await tabla(t).bulkGet(validos.map((d) => d.id))
      const ganan = validos.filter((d, i) => !locales[i] || d.updatedAt > locales[i]!.updatedAt)
      for (const d of ganan) ecos.add(`${t}/${d.id}@${d.updatedAt}`)
      if (ganan.length) await tabla(t).bulkPut(ganan)
    })
  }

  // Bajar: escuchar cada colección.
  const dejarDeEscuchar = TABLAS.map((t) =>
    remoto.escuchar(
      t,
      (docs) => void aplicarRemotos(t, docs).catch((e) => alEstado({ fase: 'error', mensaje: String(e) })),
      // Un listener que se cae por falta de internet no es un "problema": es estar sin conexión.
      (e) => alEstado(sinConexion() ? { fase: 'sin-conexion' } : { fase: 'error', mensaje: e instanceof Error ? e.message : String(e) }),
    ),
  )

  // Subir: cada vez que cambia el último updatedAt de alguna tabla (o sea, cualquier escritura).
  const vigilancia: Subscription = liveQuery(() => Promise.all(TABLAS.map((t) => tabla(t).orderBy('updatedAt').last()))).subscribe({
    next: () => programar(espera),
    error: (e) => alEstado({ fase: 'error', mensaje: String(e) }),
  })

  const alVolverInternet = () => void subir()
  const alPerderInternet = () => {
    if (detenido) return
    clearTimeout(temporizador)
    alEstado({ fase: 'sin-conexion' })
  }
  if (typeof window !== 'undefined') {
    window.addEventListener('online', alVolverInternet)
    window.addEventListener('offline', alPerderInternet)
  }

  return () => {
    detenido = true
    clearTimeout(temporizador)
    vigilancia.unsubscribe()
    dejarDeEscuchar.forEach((f) => f())
    if (typeof window !== 'undefined') {
      window.removeEventListener('online', alVolverInternet)
      window.removeEventListener('offline', alPerderInternet)
    }
  }
}
