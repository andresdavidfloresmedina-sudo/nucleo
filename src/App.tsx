import { AnimatePresence, MotionConfig, useReducedMotion } from 'framer-motion'
import { lazy, Suspense, useCallback, useEffect, useRef, useState } from 'react'
import { ProveedorAviso } from './components/Aviso'
import { BarraInferior, type Pantalla } from './components/BarraInferior'
import { CampoEsferas } from './components/CampoEsferas'
import { Encabezado } from './components/Encabezado'
import { Dashboard } from './pantallas/Dashboard'
import { cuandoEsteLibre } from './lib/libre'

// Las demás pantallas se cargan aparte: la app abre más rápido (solo trae el Dashboard) y, en cuanto
// está quieta, las precarga en segundo plano para que al tocarlas no haya ninguna espera.
const cargar = {
  movimientos: () => import('./pantallas/Movimientos'),
  config: () => import('./pantallas/Config'),
  notas: () => import('./pantallas/Notas'),
  resumen: () => import('./pantallas/Resumen'),
}
const Movimientos = lazy(() => cargar.movimientos().then((m) => ({ default: m.Movimientos })))
const Config = lazy(() => cargar.config().then((m) => ({ default: m.Config })))
const Notas = lazy(() => cargar.notas().then((m) => ({ default: m.Notas })))
const Resumen = lazy(() => cargar.resumen().then((m) => ({ default: m.Resumen })))
cuandoEsteLibre(() => Object.values(cargar).forEach((f) => void f()))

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
    config: <Config key="config" />,
    notas: <Notas key="notas" />,
    resumen: <Resumen key="resumen" />,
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
          <Suspense fallback={null}>
            <AnimatePresence mode="wait">{contenido}</AnimatePresence>
          </Suspense>
        </main>
        <BarraInferior actual={pantalla} onCambiar={ir} />
      </div>
    </>
  )
}
