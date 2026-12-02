import { motion } from 'framer-motion'
import type { ReactNode } from 'react'

interface OrbeProps {
  id: string
  posicion: 'efe' | 'tar' | 'tot' | 'met' | 'deu'
  tam: 'sm' | 'lg'
  etiqueta: ReactNode
  retraso: number
  progreso?: number
  onClick?: () => void
  ariaLabel?: string
  children: ReactNode
}

/** Bloque circular del Dashboard. El anillo de microesferas lo dibuja CampoEsferas leyendo data-orb. */
export function Orbe({ id, posicion, tam, etiqueta, retraso, progreso, onClick, ariaLabel, children }: OrbeProps) {
  const comunes = {
    'data-orb': id,
    'data-tam': tam,
    'data-progreso': progreso,
    'data-retraso': retraso, // el anillo espera lo mismo que el bloque para aparecer junto con él
    className: `orbe orbe--${tam} ${onClick ? 'orbe--clic' : ''}`,
    initial: { opacity: 0, scale: 0.6 },
    animate: { opacity: 1, scale: 1 },
    transition: { delay: retraso, type: 'spring' as const, stiffness: 140, damping: 16 },
    whileHover: { scale: 1.04 },
    whileTap: { scale: 0.96 },
  }
  const contenido = (
    <>
      <span className="orbe__etiqueta">{etiqueta}</span>
      {children}
    </>
  )

  return (
    <div className={`orbe-pos orbe-pos--${posicion}`}>
      {onClick ? (
        <motion.button type="button" {...comunes} onClick={onClick} aria-label={ariaLabel}>
          {contenido}
        </motion.button>
      ) : (
        <motion.div {...comunes}>{contenido}</motion.div>
      )}
    </div>
  )
}
