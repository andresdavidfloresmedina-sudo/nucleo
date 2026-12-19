import '@fontsource-variable/space-grotesk'
import '@fontsource-variable/unbounded'
import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { registerSW } from 'virtual:pwa-register'
import App from './App.tsx'
import './lib/instalar' // escucha desde el arranque si se puede instalar en la PC
import { arrancarSync } from './sync'
import './index.css'
import './movimientos.css'
import './paginas.css'
import './notas.css'
import './resumen.css'
import './horizontal.css'

// Service worker: guarda la app para que abra sin internet y se actualice sola.
registerSW({ immediate: true })

// Sincronización (solo si ya se configuró Firebase en src/sync/config.ts).
void arrancarSync()

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
)
