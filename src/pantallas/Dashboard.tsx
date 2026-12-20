import { motion } from 'framer-motion'
import { useCallback, useState } from 'react'
import { HojaDeudas } from '../components/HojaDeudas'
import { HojaMetas } from '../components/HojaMetas'
import { Monto } from '../components/Monto'
import { Orbe } from '../components/Orbe'
import { useResumen } from '../data'
import { formatMonto } from '../lib/formato'
import { RETRASO_DASHBOARD } from '../lib/transiciones'

/**
 * El Dashboard nunca se desmonta: vive en una capa fija y solo se oculta cuando estás en otra pantalla.
 * Así sus anillos de esferas siguen existiendo y al volver aparecen junto con el texto, sin rearmar nada.
 */
export function Dashboard({ activo }: { activo: boolean }) {
  const r = useResumen()
  const [verDeudas, setVerDeudas] = useState(false)
  const cerrarDeudas = useCallback(() => setVerDeudas(false), [])
  const [verMetas, setVerMetas] = useState(false)
  const cerrarMetas = useCallback(() => setVerMetas(false), [])
  const nDeudas = r?.deudas.length ?? 0

  return (
    <div className={`capa-dash ${activo ? 'es-activa' : ''}`} inert={!activo} aria-hidden={!activo}>
      <motion.section
        className="dash"
        aria-busy={!r}
        initial={{ opacity: 0 }}
        // Al volver espera RETRASO_DASHBOARD (lo que tarda en irse la otra pantalla) para no encimarse;
        // CampoEsferas enciende los anillos con el mismo retraso.
        animate={activo ? { opacity: 1, scale: 1, transition: { duration: 0.3, ease: 'easeOut', delay: RETRASO_DASHBOARD } } : { opacity: 0, scale: 0.96 }}
        transition={{ duration: 0.3, ease: 'easeOut' }}
      >
        {r && (
          <>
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
              <Orbe
                id="meta"
                posicion="met"
                tam="sm"
                etiqueta={`Meta · ${Math.round(r.meta.progreso * 100)}%`}
                progreso={r.meta.progreso}
                retraso={0.35}
                onClick={() => setVerMetas(true)}
                ariaLabel={`Meta ${r.meta.meta.nombre}: llevas ${formatMonto(r.meta.ahorrado)}. Toca para ver todas tus metas.`}
              >
                <span className="orbe__nombre">{r.meta.meta.nombre}</span>
                <Monto valor={r.meta.ahorrado} retraso={0.4} />
                <span className="orbe__pie">faltan {formatMonto(r.meta.falta)}</span>
                <span className="orbe__ver">ver {r.metas.length > 1 ? 'todas' : 'detalle'} ›</span>
              </Orbe>
            ) : (
              <Orbe id="meta" posicion="met" tam="sm" etiqueta="Meta" retraso={0.35}>
                <span className="orbe__pie orbe__pie--aviso">
                  Elige una meta
                  <br />
                  en Config
                </span>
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
          </>
        )}
      </motion.section>
      {r && <HojaDeudas abierta={verDeudas && activo} onCerrar={cerrarDeudas} deudas={r.deudas} restante={r.deudaRestante} />}
      {r && <HojaMetas abierta={verMetas && activo} onCerrar={cerrarMetas} metas={r.metas} elegida={r.meta?.meta.id ?? null} />}
    </div>
  )
}
