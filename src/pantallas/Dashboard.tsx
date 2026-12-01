import { motion } from 'framer-motion'
import { useCallback, useEffect, useState } from 'react'
import { HojaDeudas } from '../components/HojaDeudas'
import { Monto } from '../components/Monto'
import { Orbe } from '../components/Orbe'
import { useResumen } from '../data'
import { formatMonto } from '../lib/formato'

export function Dashboard() {
  const r = useResumen()
  const [verDeudas, setVerDeudas] = useState(false)
  const cerrarDeudas = useCallback(() => setVerDeudas(false), [])

  // El Dashboard siempre se ve desde arriba.
  useEffect(() => {
    window.scrollTo({ top: 0, behavior: 'instant' })
  }, [])

  if (!r) return <section className="dash" aria-busy="true" />
  const nDeudas = r.deudas.length

  return (
    <motion.section className="dash" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0, scale: 0.94, filter: 'blur(6px)' }} transition={{ duration: 0.35 }}>
      <Orbe id="efectivo" posicion="efe" tam="sm" etiqueta="Efectivo" retraso={0.15}>
        <Monto valor={r.efectivo} retraso={0.2} />
      </Orbe>

      <Orbe id="tarjeta" posicion="tar" tam="sm" etiqueta="Tarjeta" retraso={0.25}>
        <Monto valor={r.tarjeta} retraso={0.3} />
      </Orbe>

      <Orbe id="total" posicion="tot" tam="lg" etiqueta="Total" retraso={0}>
        <Monto valor={r.total} retraso={0.05} />
        <span className="orbe__pie">disponible</span>
      </Orbe>

      {r.meta ? (
        <Orbe id="meta" posicion="met" tam="sm" etiqueta={`Meta · ${Math.round(r.meta.progreso * 100)}%`} progreso={r.meta.progreso} retraso={0.35}>
          <span className="orbe__nombre">{r.meta.meta.nombre}</span>
          <Monto valor={r.meta.ahorrado} retraso={0.4} />
          <span className="orbe__pie">faltan {formatMonto(r.meta.falta)}</span>
        </Orbe>
      ) : (
        <Orbe id="meta" posicion="met" tam="sm" etiqueta="Meta" retraso={0.35}>
          <span className="orbe__pie orbe__pie--aviso">Elige una meta<br />en Config</span>
        </Orbe>
      )}

      {nDeudas > 0 ? (
        <Orbe
          id="deuda"
          posicion="deu"
          tam="sm"
          etiqueta={nDeudas > 1 ? `Deudas · ${nDeudas}` : 'Deuda'}
          progreso={r.deudaProgreso}
          retraso={0.45}
          onClick={() => setVerDeudas(true)}
          ariaLabel={`Deudas: restan ${formatMonto(r.deudaRestante)}. Toca para ver cada una.`}
        >
          <Monto valor={r.deudaRestante} retraso={0.5} />
          <span className="orbe__pie">abonado {formatMonto(r.deudaAbonado)}</span>
          <span className="orbe__ver">ver {nDeudas > 1 ? 'cada una' : 'detalle'} ›</span>
        </Orbe>
      ) : (
        <Orbe id="deuda" posicion="deu" tam="sm" etiqueta="Deudas" retraso={0.45}>
          <span className="orbe__pie">Sin deudas ✨</span>
        </Orbe>
      )}

      <HojaDeudas abierta={verDeudas} onCerrar={cerrarDeudas} deudas={r.deudas} restante={r.deudaRestante} />
    </motion.section>
  )
}
