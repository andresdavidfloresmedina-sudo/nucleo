// Sesión + sincronización, expuestas a la UI como un pequeño "store".
import { useSyncExternalStore } from 'react'
import { db } from '../data/db'
import { MARCA_PRUEBA } from '../data/prueba'
import { firebaseConfig } from './config'
import type { ConexionFirebase } from './firebase'
import { iniciarSync, marcasEnLocalStorage, type EstadoSync } from './motor'

export type { EstadoSync }

export interface Usuario {
  nombre: string
  correo: string
  foto: string | null
}

export type Sesion =
  | { estado: 'sin-configurar' }
  | { estado: 'cargando' }
  | { estado: 'fuera'; error?: string }
  | { estado: 'dentro'; usuario: Usuario; sync: EstadoSync }

let sesion: Sesion = firebaseConfig ? { estado: 'cargando' } : { estado: 'sin-configurar' }
const oyentes = new Set<() => void>()
const fijar = (s: Sesion) => {
  sesion = s
  oyentes.forEach((f) => f())
}

let conexion: ConexionFirebase | null = null
let pararSync: (() => void) | null = null
let errorAlSalir: string | undefined // mensaje a mostrar cuando se cierre la sesión

// De qué cuenta son los datos de este dispositivo. Evita subir los datos de una
// cuenta a otra si alguien cierra sesión y entra con otro correo.
const CLAVE_DUENO = 'nucleo:cuenta'
const leerDueno = () => {
  try {
    return JSON.parse(localStorage.getItem(CLAVE_DUENO) ?? 'null') as { uid: string; correo: string } | null
  } catch {
    return null
  }
}
const fijarDueno = (uid: string, correo: string) => {
  try {
    localStorage.setItem(CLAVE_DUENO, JSON.stringify({ uid, correo }))
  } catch {
    /* sin almacenamiento */
  }
}
/** Lo llama el Reset total: el dispositivo queda "sin dueño" y puede usarse con otra cuenta. */
export function olvidarCuenta(): void {
  try {
    localStorage.removeItem(CLAVE_DUENO)
  } catch {
    /* sin almacenamiento */
  }
}

/** Se llama una vez al abrir la app. Si no hay configuración de Firebase, no hace nada. */
export async function arrancarSync(): Promise<void> {
  if (!firebaseConfig || conexion) return
  try {
    const { conectarFirebase } = await import('./firebase')
    conexion = conectarFirebase(firebaseConfig)
  } catch (e) {
    fijar({ estado: 'fuera', error: `No se pudo cargar Firebase: ${String(e)}` })
    return
  }
  // Si un inicio de sesión por redirección falló, se avisa, pero solo si NO hay sesión.
  // Sin internet, getRedirectResult falla con un error de red: eso no es un fallo de la cuenta,
  // y antes "sacaba" al usuario de la pantalla aunque Firebase lo siguiera teniendo dentro.
  void conexion.errorDeRedireccion().then((e) => {
    if (!e || esErrorDeRed(e) || sesion.estado === 'dentro') return
    fijar({ estado: 'fuera', error: mensajeDeError(e) })
  })
  conexion.alCambiarUsuario((u) => {
    pararSync?.()
    pararSync = null
    if (!u || !conexion) {
      fijar({ estado: 'fuera', error: errorAlSalir })
      errorAlSalir = undefined
      return
    }
    const usuario: Usuario = { nombre: u.displayName ?? 'Sin nombre', correo: u.email ?? '', foto: u.photoURL }
    const dueno = leerDueno()
    if (dueno && dueno.uid !== u.uid) {
      errorAlSalir = `Este dispositivo tiene los datos de ${dueno.correo || 'otra cuenta'}. Para usarlo con ${usuario.correo}, primero haz Reset → Todo.`
      fijar({ estado: 'fuera', error: errorAlSalir })
      void conexion.salir()
      return
    }
    fijarDueno(u.uid, usuario.correo)
    fijar({ estado: 'dentro', usuario, sync: sinInternet() ? { fase: 'sin-conexion' } : { fase: 'sincronizando' } })
    pararSync = iniciarSync(db, conexion.remotoPara(u.uid), marcasEnLocalStorage(u.uid), {
      alEstado: (sync) => {
        if (sesion.estado === 'dentro') fijar({ ...sesion, sync })
      },
      // Los datos de prueba (solo en npm run dev) jamás se suben a la cuenta real.
      ignorar: (_t, d) => d.updatedAt === MARCA_PRUEBA,
    })
  })
}

export async function entrar(): Promise<void> {
  if (!conexion) return
  try {
    await conexion.entrar()
  } catch (e) {
    const codigo = (e as { code?: string }).code
    if (codigo === 'auth/popup-closed-by-user' || codigo === 'auth/cancelled-popup-request') return
    fijar({ estado: 'fuera', error: mensajeDeError(e) })
  }
}

const sinInternet = () => typeof navigator !== 'undefined' && navigator.onLine === false
const esErrorDeRed = (e: unknown) => (e as { code?: string }).code === 'auth/network-request-failed'

function mensajeDeError(e: unknown): string {
  const codigo = (e as { code?: string }).code
  if (codigo === 'auth/unauthorized-domain') return 'Este dominio no está autorizado en Firebase (Authentication → Settings → Authorized domains).'
  if (esErrorDeRed(e)) return 'Sin internet. Cuando vuelvas a tener conexión podrás iniciar sesión.'
  return e instanceof Error ? e.message : String(e)
}

export async function salir(): Promise<void> {
  await conexion?.salir()
}

export function useSesion(): Sesion {
  return useSyncExternalStore(
    (f) => {
      oyentes.add(f)
      return () => oyentes.delete(f)
    },
    () => sesion,
  )
}
