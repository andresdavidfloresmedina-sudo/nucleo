// Hoja que se abre al tocar la Meta del Dashboard: todas las metas, igual que la de Deudas.
import { motion } from 'framer-motion'
import type { ResumenMeta } from '../data'
import { formatMonto } from '../lib/formato'
import { Hoja } from './Hoja'
import { PuntosProgreso } from './HojaDeudas'
import { Monto } from './Monto'

interface Props {
  abierta: boolean
  onCerrar: () => void
  metas: ResumenMeta[]
  /** La que se ve en el Dashboard (★). */
  elegida: string | null
}

export function HojaMetas({ abierta, onCerrar, metas, elegida }: Props) {
  const ahorradoTotal = metas.reduce((s, m) => s + m.ahorrado, 0)
  return (
    <Hoja
      abierta={abierta}
      onCerrar={onCerrar}
      etiqueta="Detalle de metas"
      titulo="Metas"
      subtitulo={
        <>
          Ahorrado en total <strong>{formatMonto(ahorradoTotal)}</strong>
        </>
      }
    >
      <ul className="hoja__lista">
        {metas.map((m, i) => (
          <motion.li key={m.meta.id} className="deuda" initial={{ opacity: 0, y: 14 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.08 + i * 0.07 }}>
            <div className="deuda__fila">
              <span className="deuda__nombre">
                {m.meta.nombre}
                {m.meta.id === elegida && (
                  <span className="meta__estrella" title="Se ve en el Dashboard" aria-label="(se ve en el Dashboard)">
                    {' '}
                    ★
                  </span>
                )}
              </span>
              <span className="deuda__pct">{Math.round(m.progreso * 100)}%</span>
            </div>
            <Monto valor={m.ahorrado} retraso={0.1 + i * 0.07} className="deuda__monto" />
            <PuntosProgreso progreso={m.progreso} retraso={0.15 + i * 0.07} que="ahorrado" />
            <p className="deuda__detalle">
              {m.falta > 0 ? `Faltan ${formatMonto(m.falta)} de ${formatMonto(m.meta.objetivo)}` : `¡Meta cumplida! (${formatMonto(m.meta.objetivo)})`}
            </p>
          </motion.li>
        ))}
      </ul>
    </Hoja>
  )
}
