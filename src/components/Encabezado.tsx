import { motion } from 'framer-motion'
import { saludo } from '../lib/formato'
import type { Pantalla } from './BarraInferior'
import { IconoConfig, IconoNotas } from './Iconos'

export function Encabezado({ actual, onIr }: { actual: Pantalla; onIr: (p: Pantalla) => void }) {
  // Tocar la bolita de la pantalla en la que ya estás te regresa al Dashboard.
  const ir = (p: Pantalla) => onIr(actual === p ? 'dashboard' : p)

  return (
    <header className="encabezado">
      <motion.button
        type="button"
        className="encabezado__marca"
        onClick={() => onIr('dashboard')}
        aria-label="Ir al Dashboard"
        initial={{ opacity: 0, y: -10 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.6 }}
      >
        <span className="marca">NÚCLEO</span>
        <span className="saludo">
          {saludo()}, <span>Andrés</span>
        </span>
      </motion.button>
      <div className="burbujas">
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
