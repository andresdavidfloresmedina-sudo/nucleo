import type { FirebaseOptions } from 'firebase/app'

// ┌───────────────────────────────────────────────────────────────────────┐
// │  Pega aquí la configuración de TU proyecto de Firebase.                │
// │  Consola de Firebase → ⚙️ Configuración del proyecto → Tus apps → Web  │
// │  (el bloque `const firebaseConfig = { ... }`).                        │
// │                                                                       │
// │  Estas claves son públicas a propósito: la seguridad está en las      │
// │  reglas de Firestore (firestore.rules), no en esconder esto.          │
// │  Mientras sea `null`, la app funciona solo en este dispositivo.       │
// └───────────────────────────────────────────────────────────────────────┘
export const firebaseConfig: FirebaseOptions | null = null
