import { AnimatePresence, MotionConfig, useReducedMotion } from 'framer-motion'
import { useEffect, useState } from 'react'
import { ProveedorAviso } from './components/Aviso'
import { BarraInferior, type Pantalla } from './components/BarraInferior'
import { CampoEsferas } from './components/CampoEsferas'
import { Encabezado } from './components/Encabezado'
import { Config } from './pantallas/Config'
import { Dashboard } from './pantallas/Dashboard'
import { Movimientos } from './pantallas/Movimientos'
import { Notas } from './pantallas/Notas'

export default function App() {
  return (
    <MotionConfig reducedMotion="user">
      <ProveedorAviso>
        <Nucleo />
      </ProveedorAviso>
    </MotionConfig>
  )
}

const PANTALLAS = {
  dashboard: Dashboard,
  movimientos: Movimientos,
  config: Config,
  notas: Notas,
} satisfies Record<Pantalla, () => React.JSX.Element>

const esPantalla = (x: unknown): x is Pantalla => typeof x === 'string' && x in PANTALLAS

function Nucleo() {
  // Siempre arranca en Dashboard (no se guarda).
  const [pantalla, setPantalla] = useState<Pantalla>('dashboard')
  const reducido = !!useReducedMotion()
  const Actual = PANTALLAS[pantalla]

  // Botón "atrás" (Android / navegador): desde cualquier pantalla regresa al Dashboard en vez de cerrar la app.
  useEffect(() => {
    history.replaceState(null, '') // al abrir, sin estado viejo: siempre Dashboard
    const alVolver = (e: PopStateEvent) => setPantalla(esPantalla(e.state?.nucleo) ? e.state.nucleo : 'dashboard')
    window.addEventListener('popstate', alVolver)
    return () => window.removeEventListener('popstate', alVolver)
  }, [])

  const ir = (p: Pantalla) => {
    if (p === pantalla) return
    if (p === 'dashboard') {
      if (history.state?.nucleo) history.back() // popstate pone el Dashboard
      else setPantalla('dashboard')
      return
    }
    if (pantalla === 'dashboard') history.pushState({ nucleo: p }, '')
    else history.replaceState({ nucleo: p }, '')
    setPantalla(p)
  }

  return (
    <>
      <div className={`fondo ${pantalla === 'movimientos' ? 'fondo--morado' : ''}`} aria-hidden="true" />
      <CampoEsferas modo={pantalla === 'movimientos' ? 'morado' : 'mixto'} reducido={reducido} />

      <div className="app">
        <Encabezado actual={pantalla} onIr={ir} />
        <main className="contenido">
          <AnimatePresence mode="wait">
            <Actual key={pantalla} />
          </AnimatePresence>
        </main>
        <BarraInferior actual={pantalla} onCambiar={ir} />
      </div>
    </>
  )
}
