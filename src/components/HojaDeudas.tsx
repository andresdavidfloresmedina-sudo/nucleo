import { motion } from 'framer-motion'
import type { ResumenDeuda } from '../data'
import { formatMonto } from '../lib/formato'
import { Hoja } from './Hoja'
import { Monto } from './Monto'

const PUNTOS = 24

/** Fila de puntitos que se encienden según el avance (deudas y metas). */
export function PuntosProgreso({ progreso, retraso, que = 'pagado' }: { progreso: number; retraso: number; que?: string }) {
  const encendidos = Math.round(progreso * PUNTOS)
  return (
    <div className="puntos" role="img" aria-label={`${Math.round(progreso * 100)}% ${que}`}>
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
  return (
    <Hoja
      abierta={abierta}
      onCerrar={onCerrar}
      etiqueta="Detalle de deudas"
      titulo="Deudas"
      subtitulo={
        <>
          Restante total <strong>{formatMonto(restante)}</strong>
        </>
      }
    >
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
    </Hoja>
  )
}
