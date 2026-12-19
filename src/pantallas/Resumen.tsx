// Resumen del mes: su propia pantalla (botón arriba, a la izquierda de Notas y Ajustes).
// Pensada para el celular primero: una esfera con lo que te quedó, la lista
// ganaste → gastaste → ahorraste → abonaste = te quedó, y a dónde se fue tu dinero.
import { motion, useIsPresent } from 'framer-motion'
import { useState } from 'react'
import { BotonVolver } from '../components/BotonVolver'
import { Monto } from '../components/Monto'
import { cambioPct, otroMes, resumenDelMes, useDatos } from '../data'
import { ESTILO_TIPO } from '../lib/estiloTipos'
import { MESES } from '../lib/fechas'
import { formatMonto } from '../lib/formato'
import { SALIDA } from '../lib/transiciones'

const mesDe = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`
const nombreMes = (mes: string) => MESES[Number(mes.slice(5)) - 1]
const diasDelMes = (mes: string) => new Date(Number(mes.slice(0, 4)), Number(mes.slice(5)), 0).getDate()

interface Fila {
  clave: string
  etiqueta: string
  valor: number
  antes: number
  color: string
  icono: string
  signo: '+' | '−'
  /** ¿Que suba es bueno? (gastar más no lo es) */
  subirEsBueno: boolean
}

function Comparacion({ valor, antes, subirEsBueno, mesAnterior }: { valor: number; antes: number; subirEsBueno: boolean; mesAnterior: string }) {
  const pct = cambioPct(valor, antes)
  if (pct === null) return <span className="resumen__vs">{valor > 0 ? `nuevo vs ${mesAnterior}` : '—'}</span>
  if (pct === 0) return <span className="resumen__vs">igual que en {mesAnterior}</span>
  const bueno = subirEsBueno ? pct > 0 : pct < 0
  return (
    <span className={`resumen__vs ${bueno ? 'es-bueno' : 'es-malo'}`}>
      {pct > 0 ? '▲' : '▼'} {Math.abs(pct)}% vs {mesAnterior}
    </span>
  )
}

export function Resumen({ onVolver }: { onVolver: () => void }) {
  const datos = useDatos()
  const presente = useIsPresent()
  // "Hoy" se toma una vez al abrir la pantalla.
  const [hoy] = useState(() => new Date())
  const [mes, setMes] = useState(() => mesDe(hoy))
  const esEste = mes === mesDe(hoy)

  const r = datos ? resumenDelMes(datos.movimientos, mes) : null
  const a = datos ? resumenDelMes(datos.movimientos, otroMes(mes, -1)) : null
  const mesAnterior = nombreMes(otroMes(mes, -1)).toLowerCase()

  const filas: Fila[] =
    r && a
      ? [
          { clave: 'entro', etiqueta: 'Ganaste', valor: r.entro, antes: a.entro, color: ESTILO_TIPO.Ingreso.color, icono: ESTILO_TIPO.Ingreso.icono, signo: '+', subirEsBueno: true },
          { clave: 'gasto', etiqueta: 'Gastaste', valor: r.gastado, antes: a.gastado, color: ESTILO_TIPO.Gasto.color, icono: ESTILO_TIPO.Gasto.icono, signo: '−', subirEsBueno: false },
          { clave: 'ahorro', etiqueta: 'Ahorraste', valor: r.ahorrado, antes: a.ahorrado, color: ESTILO_TIPO.Ahorro.color, icono: ESTILO_TIPO.Ahorro.icono, signo: '−', subirEsBueno: true },
          { clave: 'deuda', etiqueta: 'Abonaste a deudas', valor: r.abonado, antes: a.abonado, color: ESTILO_TIPO.Deuda.color, icono: ESTILO_TIPO.Deuda.icono, signo: '−', subirEsBueno: true },
        ]
      : []

  const salidas = r ? r.gastado + r.ahorrado + r.abonado : 0
  const escala = r ? Math.max(r.entro, salidas, 1) : 1
  const sobrante = r ? Math.max(0, r.entro - salidas) : 0
  const negativo = !!r && r.balance < 0
  // Gasto promedio por día: en el mes actual, contando solo los días que ya pasaron.
  const dias = esEste ? hoy.getDate() : diasDelMes(mes)
  const porCien = (n: number) => (r && r.entro > 0 ? Math.round((n / r.entro) * 100) : 0)

  return (
    <motion.section
      className="pagina pagina--resumen"
      // El anillo de la esfera se apaga junto con la pantalla al salir (CampoEsferas lee data-saliendo).
      data-saliendo={presente ? undefined : ''}
      initial={{ opacity: 0, y: 24 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, y: 24, transition: { duration: SALIDA } }}
      transition={{ duration: 0.35 }}
    >
      <header className="pagina__cabeza pagina__cabeza--con-volver">
        <BotonVolver onClick={onVolver} />
        <div className="resumen__titulo">
          <h2>Resumen</h2>
          <div className="resumen__mes" role="group" aria-label="Mes">
            <button type="button" className="resumen__flecha" onClick={() => setMes(otroMes(mes, -1))} aria-label="Mes anterior">
              ‹
            </button>
            <span className="resumen__mes-nombre">
              {nombreMes(mes)} <small>{mes.slice(0, 4)}</small>
            </span>
            <button type="button" className="resumen__flecha" onClick={() => setMes(otroMes(mes, 1))} disabled={esEste} aria-label="Mes siguiente">
              ›
            </button>
          </div>
        </div>
      </header>

      {r && (
        <div className="resumen__cuerpo">
          {/* ── La cifra que resalta ── */}
          <div className="resumen__heroe">
            <motion.div
              key={mes}
              className="resumen__orbe"
              data-orb="resumen"
              data-tam="lg"
              data-retraso={0.05}
              initial={{ opacity: 0, scale: 0.6 }}
              animate={{ opacity: 1, scale: 1 }}
              transition={{ delay: 0.05, type: 'spring', stiffness: 140, damping: 16 }}
            >
              <span className="resumen__etiqueta">{negativo ? 'Te faltó' : 'Te quedó'}</span>
              <span className={`resumen__cifra ${negativo ? 'es-negativo' : ''}`}>
                <Monto valor={Math.abs(r.balance)} retraso={0.15} />
              </span>
              <span className="resumen__pie">{r.entro > 0 ? `de ${formatMonto(r.entro)} que ganaste` : r.movimientos ? 'este mes no entró dinero' : 'sin movimientos'}</span>
            </motion.div>
            {r.entro > 0 && (
              <p className="resumen__frase">
                De cada <strong>$100</strong> que ganaste: gastaste <strong>${porCien(r.gastado)}</strong>, ahorraste <strong>${porCien(r.ahorrado)}</strong>
                {r.abonado > 0 && (
                  <>
                    , abonaste <strong>${porCien(r.abonado)}</strong>
                  </>
                )}{' '}
                y te {negativo ? 'faltaron' : 'quedaron'} <strong className="resumen__frase-final">${Math.abs(100 - porCien(r.gastado) - porCien(r.ahorrado) - porCien(r.abonado))}</strong>.
              </p>
            )}
            {r.movimientos === 0 && <p className="resumen__frase">Aún no hay movimientos en {nombreMes(mes).toLowerCase()}.</p>}
          </div>

          <div className="resumen__detalle">
            {/* ── La lista: ganaste − gastaste − ahorraste − abonaste = te quedó ── */}
            <ol className="resumen__lista">
              {filas.map((f, i) => (
                <motion.li
                  key={`${mes}-${f.clave}`}
                  className="resumen__fila"
                  style={{ '--color-fila': f.color } as React.CSSProperties}
                  initial={{ opacity: 0, x: -14 }}
                  animate={{ opacity: 1, x: 0 }}
                  transition={{ delay: 0.12 + i * 0.06, duration: 0.35, ease: [0.16, 1, 0.3, 1] }}
                >
                  <span className="resumen__icono" aria-hidden="true">
                    {f.icono}
                  </span>
                  <span className="resumen__texto">
                    <span className="resumen__nombre">{f.etiqueta}</span>
                    <Comparacion valor={f.valor} antes={f.antes} subirEsBueno={f.subirEsBueno} mesAnterior={mesAnterior} />
                  </span>
                  <span className={`resumen__monto ${f.clave === 'entro' && f.valor > 0 ? 'es-entrada' : ''}`}>
                    {f.valor > 0 ? f.signo : ''}
                    {formatMonto(f.valor)}
                  </span>
                  <span className="resumen__barrita" aria-hidden="true">
                    <motion.span initial={{ scaleX: 0 }} animate={{ scaleX: f.valor / escala }} transition={{ delay: 0.25 + i * 0.06, duration: 0.7, ease: [0.16, 1, 0.3, 1] }} />
                  </span>
                </motion.li>
              ))}
              <motion.li
                key={`${mes}-total`}
                className={`resumen__total ${negativo ? 'es-negativo' : ''}`}
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: 0.4, duration: 0.4, ease: [0.16, 1, 0.3, 1] }}
              >
                <span>{negativo ? 'Te faltó' : 'Te quedó'}</span>
                <strong>
                  {negativo ? '−' : '+'}
                  {formatMonto(Math.abs(r.balance))}
                </strong>
              </motion.li>
            </ol>

            {/* ── A dónde se fue el dinero ── */}
            {r.movimientos > 0 && (
              <section className="resumen__reparto" aria-label="A dónde se fue tu dinero">
                <h3>¿A dónde se fue tu dinero?</h3>
                <div className="resumen__pila">
                  {[
                    { k: 'g', v: r.gastado, c: ESTILO_TIPO.Gasto.color },
                    { k: 'a', v: r.ahorrado, c: ESTILO_TIPO.Ahorro.color },
                    { k: 'd', v: r.abonado, c: ESTILO_TIPO.Deuda.color },
                    { k: 's', v: sobrante, c: ESTILO_TIPO.Ingreso.color },
                  ]
                    .filter((s) => s.v > 0)
                    .map((s, i) => (
                      <motion.span
                        key={`${mes}-${s.k}`}
                        style={{ background: s.c, flexGrow: s.v }}
                        initial={{ opacity: 0, scaleY: 0.3 }}
                        animate={{ opacity: 1, scaleY: 1 }}
                        transition={{ delay: 0.35 + i * 0.07, duration: 0.4 }}
                      />
                    ))}
                </div>
                <ul className="resumen__leyenda">
                  {r.gastado > 0 && <li style={{ '--c': ESTILO_TIPO.Gasto.color } as React.CSSProperties}>Gastos</li>}
                  {r.ahorrado > 0 && <li style={{ '--c': ESTILO_TIPO.Ahorro.color } as React.CSSProperties}>Ahorro</li>}
                  {r.abonado > 0 && <li style={{ '--c': ESTILO_TIPO.Deuda.color } as React.CSSProperties}>Deudas</li>}
                  {sobrante > 0 && <li style={{ '--c': ESTILO_TIPO.Ingreso.color } as React.CSSProperties}>Te quedó</li>}
                </ul>
              </section>
            )}

            <div className="resumen__datos">
              <div>
                <span>Movimientos</span>
                <strong>{r.movimientos}</strong>
              </div>
              <div>
                <span>Gasto por día</span>
                <strong>{formatMonto(dias ? r.gastado / dias : 0)}</strong>
              </div>
            </div>
          </div>
        </div>
      )}
    </motion.section>
  )
}
