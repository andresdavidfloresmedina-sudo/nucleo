import { AnimatePresence, motion } from 'framer-motion'
import { useEffect, type ReactNode } from 'react'
import { createPortal } from 'react-dom'
import { IconoCerrar } from './Iconos'

interface Props {
  abierta: boolean
  onCerrar: () => void
  titulo: ReactNode
  subtitulo?: ReactNode
  etiqueta: string
  children: ReactNode
}

/** Hoja que sube desde abajo (en PC: ventana centrada). Se cierra con Esc, la X o tocando afuera. */
export function Hoja({ abierta, onCerrar, titulo, subtitulo, etiqueta, children }: Props) {
  useEffect(() => {
    if (!abierta) return
    const tecla = (e: KeyboardEvent) => e.key === 'Escape' && onCerrar()
    window.addEventListener('keydown', tecla)
    // Bloquea el scroll de la página de atrás (quien se desplaza es <html>, no <body>).
    const raiz = document.documentElement
    const overflow = raiz.style.overflow
    raiz.style.overflow = 'hidden'
    return () => {
      window.removeEventListener('keydown', tecla)
      raiz.style.overflow = overflow
    }
  }, [abierta, onCerrar])

  return createPortal(
    <AnimatePresence>
      {abierta && (
        <motion.div className="hoja-fondo" onClick={onCerrar} initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
          <motion.section
            className="hoja"
            role="dialog"
            aria-modal="true"
            aria-label={etiqueta}
            onClick={(e) => e.stopPropagation()}
            initial={{ y: 60, opacity: 0, scale: 0.97 }}
            animate={{ y: 0, opacity: 1, scale: 1 }}
            exit={{ y: 60, opacity: 0, scale: 0.97 }}
            transition={{ type: 'spring', stiffness: 260, damping: 28 }}
          >
            <header className="hoja__cabeza">
              <div>
                <p className="hoja__titulo">{titulo}</p>
                {subtitulo && <p className="hoja__sub">{subtitulo}</p>}
              </div>
              <button type="button" className="burbuja burbuja--chica" onClick={onCerrar} aria-label="Cerrar">
                <IconoCerrar />
              </button>
            </header>
            {children}
          </motion.section>
        </motion.div>
      )}
    </AnimatePresence>,
    document.body,
  )
}
