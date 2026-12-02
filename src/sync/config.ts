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
export const firebaseConfig: FirebaseOptions | null = {
  apiKey: 'AIzaSyC9VkQR2s9EutjRld6BbM1M6_PpBXffXUI',
  authDomain: 'nucleo-b1e47.firebaseapp.com',
  projectId: 'nucleo-b1e47',
  storageBucket: 'nucleo-b1e47.firebasestorage.app',
  messagingSenderId: '1029879848537',
  appId: '1:1029879848537:web:baf1edc3957597957a5b48',
}
