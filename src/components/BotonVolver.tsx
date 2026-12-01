import { motion } from 'framer-motion'

/** "← Volver" a la pantalla en la que estabas antes de abrir Config o Notas. */
export function BotonVolver({ onClick }: { onClick: () => void }) {
  return (
    <motion.button type="button" className="volver" onClick={onClick} whileHover={{ x: -3 }} whileTap={{ scale: 0.94 }} aria-label="Volver a la pantalla anterior">
      <span aria-hidden="true">←</span> Volver
    </motion.button>
  )
}
