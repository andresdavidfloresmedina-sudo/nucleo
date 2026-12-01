import { AnimatePresence, motion, MotionConfig, useReducedMotion } from 'framer-motion'
import { useEffect, useState } from 'react'
import { BarraInferior, type Pantalla } from './components/BarraInferior'
import { CampoEsferas } from './components/CampoEsferas'
import { Encabezado } from './components/Encabezado'
import { Dashboard } from './pantallas/Dashboard'
import { Movimientos } from './pantallas/Movimientos'

export default function App() {
  // Siempre arranca en Dashboard (no se guarda).
  const [pantalla, setPantalla] = useState<Pantalla>('dashboard')
  const [aviso, setAviso] = useState<string | null>(null)
  const reducido = !!useReducedMotion()

  useEffect(() => {
    if (!aviso) return
    const id = setTimeout(() => setAviso(null), 2200)
    return () => clearTimeout(id)
  }, [aviso])

  return (
    <MotionConfig reducedMotion="user">
      <div className={`fondo ${pantalla === 'movimientos' ? 'fondo--morado' : ''}`} aria-hidden="true" />
      <CampoEsferas modo={pantalla === 'dashboard' ? 'mixto' : 'morado'} reducido={reducido} />

      <div className="app">
        <Encabezado onNotas={() => setAviso('📝 Notas llega en la Fase 4')} onConfig={() => setAviso('⚙️ Config llega en la Fase 3')} />
        <main className="contenido">
          <AnimatePresence mode="wait">{pantalla === 'dashboard' ? <Dashboard key="dashboard" /> : <Movimientos key="movimientos" />}</AnimatePresence>
        </main>
        <BarraInferior actual={pantalla} onCambiar={setPantalla} />
      </div>

      <AnimatePresence>
        {aviso && (
          <motion.div className="aviso" role="status" initial={{ opacity: 0, y: -16, x: '-50%' }} animate={{ opacity: 1, y: 0, x: '-50%' }} exit={{ opacity: 0, y: -16, x: '-50%' }}>
            {aviso}
          </motion.div>
        )}
      </AnimatePresence>
    </MotionConfig>
  )
}
