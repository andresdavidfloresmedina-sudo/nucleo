import { AnimatePresence, motion } from 'framer-motion'
import { useEffect } from 'react'
import { createPortal } from 'react-dom'
import type { ResumenDeuda } from '../data'
import { formatMonto } from '../lib/formato'
import { IconoCerrar } from './Iconos'
import { Monto } from './Monto'

const PUNTOS = 24

function PuntosProgreso({ progreso, retraso }: { progreso: number; retraso: number }) {
  const encendidos = Math.round(progreso * PUNTOS)
  return (
    <div className="puntos" role="img" aria-label={`${Math.round(progreso * 100)}% pagado`}>
      {Array.from({ length: PUNTOS }, (_, i) => (
        <motion.span
          key={i}
          className={`puntos__punto ${i < encendidos ? 'es-encendido' : ''}`}
          initial={{ scale: 0 }}
          animate={{ scale: 1 }}
          transition={{ delay: retraso + i * 0.015, type: 'spring', stiffness: 400, damping: 18 }}
        />
      ))}
    </div>
  )
}

interface Props {
  abierta: boolean
  onCerrar: () => void
  deudas: ResumenDeuda[]
  restante: number
}

export function HojaDeudas({ abierta, onCerrar, deudas, restante }: Props) {
  useEffect(() => {
    if (!abierta) return
    const tecla = (e: KeyboardEvent) => e.key === 'Escape' && onCerrar()
    window.addEventListener('keydown', tecla)
    return () => window.removeEventListener('keydown', tecla)
  }, [abierta, onCerrar])

  return createPortal(
    <AnimatePresence>
      {abierta && (
        <motion.div className="hoja-fondo" onClick={onCerrar} initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
          <motion.section
            className="hoja"
            role="dialog"
            aria-modal="true"
            aria-label="Detalle de deudas"
            onClick={(e) => e.stopPropagation()}
            initial={{ y: 60, opacity: 0, scale: 0.97 }}
            animate={{ y: 0, opacity: 1, scale: 1 }}
            exit={{ y: 60, opacity: 0, scale: 0.97 }}
            transition={{ type: 'spring', stiffness: 260, damping: 28 }}
          >
            <header className="hoja__cabeza">
              <div>
                <p className="hoja__titulo">Deudas</p>
                <p className="hoja__sub">
                  Restante total <strong>{formatMonto(restante)}</strong>
                </p>
              </div>
              <button type="button" className="burbuja burbuja--chica" onClick={onCerrar} aria-label="Cerrar">
                <IconoCerrar />
              </button>
            </header>
            <ul className="hoja__lista">
              {deudas.map((d, i) => (
                <motion.li key={d.deuda.id} className="deuda" initial={{ opacity: 0, y: 14 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.08 + i * 0.07 }}>
                  <div className="deuda__fila">
                    <span className="deuda__nombre">{d.deuda.nombre}</span>
                    <span className="deuda__pct">{Math.round(d.progreso * 100)}%</span>
                  </div>
                  <Monto valor={d.restante} retraso={0.1 + i * 0.07} className="deuda__monto" />
                  <PuntosProgreso progreso={d.progreso} retraso={0.15 + i * 0.07} />
                  <p className="deuda__detalle">
                    Abonado {formatMonto(d.abonado)} de {formatMonto(d.deuda.montoTotal)}
                  </p>
                </motion.li>
              ))}
            </ul>
          </motion.section>
        </motion.div>
      )}
    </AnimatePresence>,
    document.body,
  )
}
