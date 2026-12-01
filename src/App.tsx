import { AnimatePresence, MotionConfig, useReducedMotion } from 'framer-motion'
import { useState } from 'react'
import { ProveedorAviso, useAviso } from './components/Aviso'
import { BarraInferior, type Pantalla } from './components/BarraInferior'
import { CampoEsferas } from './components/CampoEsferas'
import { Encabezado } from './components/Encabezado'
import { Dashboard } from './pantallas/Dashboard'
import { Movimientos } from './pantallas/Movimientos'

export default function App() {
  return (
    <MotionConfig reducedMotion="user">
      <ProveedorAviso>
        <Nucleo />
      </ProveedorAviso>
    </MotionConfig>
  )
}

function Nucleo() {
  // Siempre arranca en Dashboard (no se guarda).
  const [pantalla, setPantalla] = useState<Pantalla>('dashboard')
  const avisar = useAviso()
  const reducido = !!useReducedMotion()

  return (
    <>
      <div className={`fondo ${pantalla === 'movimientos' ? 'fondo--morado' : ''}`} aria-hidden="true" />
      <CampoEsferas modo={pantalla === 'dashboard' ? 'mixto' : 'morado'} reducido={reducido} />

      <div className="app">
        <Encabezado onNotas={() => avisar('📝 Notas llega en la Fase 4')} onConfig={() => avisar('⚙️ Config llega en la Fase 3')} />
        <main className="contenido">
          <AnimatePresence mode="wait">{pantalla === 'dashboard' ? <Dashboard key="dashboard" /> : <Movimientos key="movimientos" />}</AnimatePresence>
        </main>
        <BarraInferior actual={pantalla} onCambiar={setPantalla} />
      </div>

    </>
  )
}
