import { motion } from 'framer-motion'

// Marcador de lugar: la pantalla real llega en la Fase 2.
export function Movimientos() {
  return (
    <motion.section
      className="proximamente"
      initial={{ opacity: 0, y: 24 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, y: 24, filter: 'blur(6px)' }}
      transition={{ duration: 0.35 }}
    >
      <p className="proximamente__fase">Fase 2</p>
      <h2>Movimientos</h2>
      <p>Aquí irán el formulario y tu lista de movimientos, guardados de verdad en el dispositivo.</p>
    </motion.section>
  )
}
