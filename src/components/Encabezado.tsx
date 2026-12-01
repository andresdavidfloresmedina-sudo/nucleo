import { motion } from 'framer-motion'
import { saludo } from '../lib/formato'
import { IconoConfig, IconoNotas } from './Iconos'

export function Encabezado({ onNotas, onConfig }: { onNotas: () => void; onConfig: () => void }) {
  return (
    <header className="encabezado">
      <motion.div initial={{ opacity: 0, y: -10 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.6 }}>
        <p className="marca">NÚCLEO</p>
        <h1 className="saludo">
          {saludo()}, <span>Andrés</span>
        </h1>
      </motion.div>
      <div className="burbujas">
        <motion.button type="button" className="burbuja" onClick={onNotas} aria-label="Notas" whileHover={{ scale: 1.12, rotate: -6 }} whileTap={{ scale: 0.9 }}>
          <IconoNotas />
        </motion.button>
        <motion.button type="button" className="burbuja" onClick={onConfig} aria-label="Configuración" whileHover={{ scale: 1.12, rotate: 45 }} whileTap={{ scale: 0.9 }}>
          <IconoConfig />
        </motion.button>
      </div>
    </header>
  )
}
