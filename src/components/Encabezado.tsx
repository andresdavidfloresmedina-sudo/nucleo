import { motion } from 'framer-motion'
import { useEffect, useRef } from 'react'
import { saludo } from '../lib/formato'
import type { Pantalla } from './BarraInferior'
import { IconoConfig, IconoNotas, IconoResumen } from './Iconos'

export function Encabezado({ actual, onIr }: { actual: Pantalla; onIr: (p: Pantalla) => void }) {
  const ir = onIr
  const ref = useRef<HTMLElement>(null)

  // La capa del Dashboard empieza justo debajo del encabezado: le pasamos su alto real.
  useEffect(() => {
    const el = ref.current
    if (!el) return
    const medir = () => document.documentElement.style.setProperty('--alto-encabezado', `${el.offsetHeight}px`)
    medir()
    const obs = new ResizeObserver(medir)
    obs.observe(el)
    return () => obs.disconnect()
  }, [])

  return (
    <header className="encabezado" ref={ref}>
      <motion.button
        type="button"
        className="encabezado__marca"
        onClick={() => onIr('dashboard')}
        aria-label="Ir al Dashboard"
        initial={{ opacity: 0, y: -10 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.6 }}
      >
        <span className="marca">Núcleo</span>
        <span className="saludo">
          {saludo()}, <span>Andrés</span>
        </span>
      </motion.button>
      <div className="burbujas">
        <motion.button
          type="button"
          className={`burbuja ${actual === 'resumen' ? 'es-activa' : ''}`}
          onClick={() => ir('resumen')}
          aria-label="Resumen del mes"
          aria-current={actual === 'resumen' ? 'page' : undefined}
          whileHover={{ scale: 1.12, rotate: 6 }}
          whileTap={{ scale: 0.9 }}
        >
          <IconoResumen />
        </motion.button>
        <motion.button
          type="button"
          className={`burbuja ${actual === 'notas' ? 'es-activa' : ''}`}
          onClick={() => ir('notas')}
          aria-label="Notas"
          aria-current={actual === 'notas' ? 'page' : undefined}
          whileHover={{ scale: 1.12, rotate: -6 }}
          whileTap={{ scale: 0.9 }}
        >
          <IconoNotas />
        </motion.button>
        <motion.button
          type="button"
          className={`burbuja ${actual === 'config' ? 'es-activa' : ''}`}
          onClick={() => ir('config')}
          aria-label="Configuración"
          aria-current={actual === 'config' ? 'page' : undefined}
          whileHover={{ scale: 1.12, rotate: 45 }}
          whileTap={{ scale: 0.9 }}
        >
          <IconoConfig />
        </motion.button>
      </div>
    </header>
  )
}
