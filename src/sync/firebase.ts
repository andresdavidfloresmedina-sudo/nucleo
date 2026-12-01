// Todo lo de Firebase vive aquí y se carga aparte (import dinámico),
// así la app abre igual de rápido aunque no haya sincronización.
import { initializeApp, type FirebaseOptions } from 'firebase/app'
import { browserLocalPersistence, getAuth, getRedirectResult, GoogleAuthProvider, onAuthStateChanged, setPersistence, signInWithPopup, signInWithRedirect, signOut, type User } from 'firebase/auth'
import { collection, doc, getDoc, initializeFirestore, onSnapshot, setDoc, writeBatch, type Firestore } from 'firebase/firestore'
import type { Doc, NombreTabla, Remoto } from './motor'

export interface ConexionFirebase {
  alCambiarUsuario(cb: (u: User | null) => void): () => void
  /** Si el inicio de sesión por redirección falló, devuelve el error (para mostrarlo). */
  errorDeRedireccion(): Promise<unknown>
  entrar(): Promise<void>
  salir(): Promise<void>
  remotoPara(uid: string): Remoto
}

const MAX_POR_LOTE = 450 // Firestore permite 500 operaciones por lote

const esPermisoDenegado = (e: unknown) => (e as { code?: string }).code === 'permission-denied'

/** Escribe un documento; si la nube ya tiene una versión MÁS NUEVA, se descarta en silencio (es correcto). */
async function escribirUno(coleccion: ReturnType<typeof collection>, d: Doc): Promise<void> {
  const ref = doc(coleccion, d.id)
  try {
    await setDoc(ref, d)
  } catch (e) {
    if (!esPermisoDenegado(e)) throw e
    const enNube = await getDoc(ref)
    const marca = enNube.exists() ? (enNube.data() as Partial<Doc>).updatedAt : undefined
    if (typeof marca === 'number' && marca > d.updatedAt) return // la nube gana; el listener nos traerá su versión
    throw e // permiso denegado de verdad (¿reglas sin publicar?): que se vea el error
  }
}

export function conectarFirebase(config: FirebaseOptions): ConexionFirebase {
  const app = initializeApp(config)
  const auth = getAuth(app)
  void setPersistence(auth, browserLocalPersistence)
  // ignoreUndefinedProperties: los movimientos sin meta/deuda llevan campos undefined.
  const fs: Firestore = initializeFirestore(app, { ignoreUndefinedProperties: true })
  const proveedor = new GoogleAuthProvider()
  proveedor.setCustomParameters({ prompt: 'select_account' })

  return {
    alCambiarUsuario: (cb) => onAuthStateChanged(auth, cb),

    errorDeRedireccion: () => getRedirectResult(auth).then(
      () => null,
      (e: unknown) => e,
    ),

    async entrar() {
      try {
        await signInWithPopup(auth, proveedor)
      } catch (e) {
        // En la app instalada del celular a veces no se permiten ventanas emergentes.
        const codigo = (e as { code?: string }).code
        if (codigo === 'auth/popup-blocked' || codigo === 'auth/operation-not-supported-in-this-environment') {
          await signInWithRedirect(auth, proveedor)
          return
        }
        throw e
      }
    },

    salir: () => signOut(auth),

    remotoPara(uid) {
      const col = (t: NombreTabla) => collection(fs, 'users', uid, t)
      return {
        async escribir(t, docs) {
          for (let i = 0; i < docs.length; i += MAX_POR_LOTE) {
            const grupo = docs.slice(i, i + MAX_POR_LOTE)
            const lote = writeBatch(fs)
            for (const d of grupo) lote.set(doc(col(t), d.id), d)
            try {
              await lote.commit()
            } catch (e) {
              if (!esPermisoDenegado(e)) throw e
              // Las reglas rechazan versiones más viejas que la de la nube (gana la última escritura).
              // Un rechazo hace fallar todo el lote: se reintenta uno por uno y se descartan solo los viejos.
              for (const d of grupo) await escribirUno(col(t), d)
            }
          }
        },
        escuchar(t, alCambiar, alError) {
          return onSnapshot(
            col(t),
            (snap) => {
              const cambios = snap
                .docChanges()
                .filter((c) => c.type !== 'removed')
                .map((c) => c.doc.data() as Doc)
              if (cambios.length) alCambiar(cambios)
            },
            alError,
          )
        },
      }
    },
  }
}
