// Instalar Núcleo como app de escritorio (Chrome / Edge en la PC).
// El navegador avisa que se puede instalar con el evento `beforeinstallprompt`, que llega muy al
// principio: por eso se escucha desde que arranca la app (main.tsx importa este módulo).
import { useSyncExternalStore } from 'react'

interface EventoInstalar extends Event {
  prompt(): Promise<void>
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>
}

export type EstadoInstalar = 'instalada' | 'disponible' | 'no-disponible'

let aviso: EventoInstalar | null = null
let instalada = typeof window !== 'undefined' && window.matchMedia?.('(display-mode: standalone)').matches
const oyentes = new Set<() => void>()
const avisar = () => oyentes.forEach((f) => f())

if (typeof window !== 'undefined') {
  window.addEventListener('beforeinstallprompt', (e) => {
    e.preventDefault() // que no salga la barrita de Chrome: se instala desde Config
    aviso = e as EventoInstalar
    avisar()
  })
  window.addEventListener('appinstalled', () => {
    aviso = null
    instalada = true
    avisar()
  })
}

const estado = (): EstadoInstalar => (instalada ? 'instalada' : aviso ? 'disponible' : 'no-disponible')

export function useInstalar(): EstadoInstalar {
  return useSyncExternalStore(
    (f) => {
      oyentes.add(f)
      return () => oyentes.delete(f)
    },
    estado,
  )
}

/** Abre el cuadro de "Instalar Núcleo" del navegador. */
export async function instalar(): Promise<boolean> {
  if (!aviso) return false
  await aviso.prompt()
  const { outcome } = await aviso.userChoice
  aviso = null
  avisar()
  return outcome === 'accepted'
}
