import { AnimatePresence, MotionConfig, useReducedMotion } from 'framer-motion'
import { useCallback, useEffect, useRef, useState } from 'react'
import { ProveedorAviso } from './components/Aviso'
import { BarraInferior, type Pantalla } from './components/BarraInferior'
import { CampoEsferas } from './components/CampoEsferas'
import { Encabezado } from './components/Encabezado'
import { Config } from './pantallas/Config'
import { Dashboard } from './pantallas/Dashboard'
import { Movimientos } from './pantallas/Movimientos'
import { Notas } from './pantallas/Notas'
import { Resumen } from './pantallas/Resumen'

export default function App() {
  return (
    <MotionConfig reducedMotion="user">
      <ProveedorAviso>
        <Nucleo />
      </ProveedorAviso>
    </MotionConfig>
  )
}

const esCapa = (p: Pantalla) => p === 'config' || p === 'notas' || p === 'resumen'

function Nucleo() {
  // Siempre arranca en Dashboard (no se guarda).
  const [pantalla, setPantalla] = useState<Pantalla>('dashboard')
  const reducido = !!useReducedMotion()
  // Config y Notas son "capas": al cerrarlas regresas a la pantalla desde la que las abriste.
  const anterior = useRef<Pantalla>('dashboard')

  const volver = useCallback(() => {
    setPantalla((actual) => (esCapa(actual) ? anterior.current : 'dashboard'))
  }, [])

  const ir = (p: Pantalla) => {
    if (p === pantalla) return
    if (esCapa(p) && !esCapa(pantalla)) anterior.current = pantalla
    if (p === 'dashboard' && history.state?.nucleo) history.back() // consume la entrada del "atrás"
    setPantalla(p)
  }

  // Botón "atrás" de Android / navegador: hace lo mismo que "← Volver" en vez de cerrar la app.
  // Mientras no estés en el Dashboard hay una entrada extra en el historial que lo atrapa.
  const volverRef = useRef(volver)
  useEffect(() => {
    volverRef.current = volver
  }, [volver])
  useEffect(() => {
    history.replaceState(null, '') // al abrir: sin estado viejo, siempre Dashboard
    const alAtras = () => volverRef.current()
    window.addEventListener('popstate', alAtras)
    return () => window.removeEventListener('popstate', alAtras)
  }, [])
  useEffect(() => {
    if (pantalla !== 'dashboard' && !history.state?.nucleo) history.pushState({ nucleo: true }, '')
  }, [pantalla])

  // El Dashboard no entra aquí: vive siempre montado en su propia capa (ver Dashboard.tsx).
  const contenido = {
    dashboard: null,
    movimientos: <Movimientos key="movimientos" />,
    config: <Config key="config" onVolver={volver} />,
    notas: <Notas key="notas" onVolver={volver} />,
    resumen: <Resumen key="resumen" onVolver={volver} />,
  }[pantalla]

  // Tocar la bolita de la capa en la que ya estás = volver.
  const irDesdeEncabezado = (p: Pantalla) => (p === pantalla && esCapa(p) ? volver() : ir(p))

  return (
    <>
      <div className={`fondo ${pantalla === 'movimientos' ? 'fondo--morado' : ''}`} aria-hidden="true" />
      <CampoEsferas modo={pantalla === 'movimientos' ? 'morado' : 'mixto'} reducido={reducido} />

      <Dashboard activo={pantalla === 'dashboard'} />

      <div className="app">
        <Encabezado actual={pantalla} onIr={irDesdeEncabezado} />
        <main className="contenido">
          <AnimatePresence mode="wait">{contenido}</AnimatePresence>
        </main>
        <BarraInferior actual={pantalla} onCambiar={ir} />
      </div>
    </>
  )
}
