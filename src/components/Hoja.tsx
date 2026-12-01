import { AnimatePresence, motion } from 'framer-motion'
import { useEffect, useRef, type KeyboardEvent, type ReactNode } from 'react'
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

const ENFOCABLES = 'button:not([disabled]), input:not([disabled]), [href], [tabindex]:not([tabindex="-1"])'

/** Hoja que sube desde abajo (en PC: ventana anclada arriba). Se cierra con Esc, la X o tocando afuera. */
export function Hoja({ abierta, onCerrar, titulo, subtitulo, etiqueta, children }: Props) {
  const caja = useRef<HTMLElement>(null)
  const cerrarRef = useRef(onCerrar)
  useEffect(() => {
    cerrarRef.current = onCerrar
  }, [onCerrar])

  useEffect(() => {
    if (!abierta) return
    const tecla = (e: globalThis.KeyboardEvent) => e.key === 'Escape' && cerrarRef.current()
    window.addEventListener('keydown', tecla)

    // Bloquea el scroll de la página de atrás (quien se desplaza es <html>, no <body>).
    const raiz = document.documentElement
    const overflow = raiz.style.overflow
    raiz.style.overflow = 'hidden'

    // Foco: entra a la hoja (si nada de adentro lo tomó ya) y al cerrar regresa a donde estaba.
    const antes = document.activeElement as HTMLElement | null
    const raf = requestAnimationFrame(() => {
      if (caja.current && !caja.current.contains(document.activeElement)) caja.current.focus()
    })

    return () => {
      cancelAnimationFrame(raf)
      window.removeEventListener('keydown', tecla)
      raiz.style.overflow = overflow
      if (antes?.isConnected) antes.focus({ preventScroll: true })
    }
  }, [abierta])

  // Tab no se sale de la hoja mientras está abierta.
  const atraparTab = (e: KeyboardEvent) => {
    if (e.key !== 'Tab' || !caja.current) return
    const lista = [...caja.current.querySelectorAll<HTMLElement>(ENFOCABLES)].filter((el) => el.offsetParent !== null)
    if (lista.length === 0) return
    const primero = lista[0]
    const ultimo = lista[lista.length - 1]
    if (e.shiftKey && (document.activeElement === primero || document.activeElement === caja.current)) {
      e.preventDefault()
      ultimo.focus()
    } else if (!e.shiftKey && document.activeElement === ultimo) {
      e.preventDefault()
      primero.focus()
    }
  }

  return createPortal(
    <AnimatePresence>
      {abierta && (
        <motion.div className="hoja-fondo" onClick={onCerrar} initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
          <motion.section
            ref={caja}
            className="hoja"
            role="dialog"
            aria-modal="true"
            aria-label={etiqueta}
            tabIndex={-1}
            onKeyDown={atraparTab}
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
