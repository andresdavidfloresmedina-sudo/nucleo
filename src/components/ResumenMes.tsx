// Resumen del mes, junto al mini-Excel (en la pantalla de Notas, no es otra pestaña).
// En PC va en una columna a la derecha; en celular, arriba de la hoja y se puede plegar.
import { AnimatePresence, motion } from 'framer-motion'
import { useState } from 'react'
import { cambioPct, otroMes, resumenDelMes, useDatos } from '../data'
import { MESES } from '../lib/fechas'
import { formatMonto } from '../lib/formato'

const CLAVE_PLEGADO = 'nucleo:resumen-mes-plegado'
const mesActual = () => {
  const d = new Date()
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`
}
const nombreMes = (mes: string) => {
  const [a, m] = mes.split('-').map(Number)
  return `${MESES[m - 1]} ${a}`
}

function Fila({ etiqueta, valor, antes, signo, bueno }: { etiqueta: string; valor: number; antes: number; signo: '+' | '−'; bueno: 'sube' | 'baja' }) {
  const pct = cambioPct(valor, antes)
  const mejor = pct !== null && pct !== 0 && (bueno === 'sube' ? pct > 0 : pct < 0)
  return (
    <div className="resumen-mes__fila">
      <span className="resumen-mes__etiqueta">{etiqueta}</span>
      <span className="resumen-mes__valor">
        {valor > 0 ? signo : ''}
        {formatMonto(valor)}
      </span>
      {pct !== null && pct !== 0 && (
        <span className={`resumen-mes__cambio ${mejor ? 'es-bueno' : 'es-malo'}`} title="Contra el mes anterior">
          {pct > 0 ? '▲' : '▼'} {Math.abs(pct)}%
        </span>
      )}
    </div>
  )
}

export function ResumenMes() {
  const datos = useDatos()
  const [mes, setMes] = useState(mesActual)
  const [plegado, setPlegado] = useState(() => {
    try {
      return localStorage.getItem(CLAVE_PLEGADO) === '1'
    } catch {
      return false
    }
  })
  const alternar = () => {
    setPlegado(!plegado)
    try {
      localStorage.setItem(CLAVE_PLEGADO, plegado ? '0' : '1')
    } catch {
      /* sin almacenamiento */
    }
  }
  if (!datos) return null

  const r = resumenDelMes(datos.movimientos, mes)
  const a = resumenDelMes(datos.movimientos, otroMes(mes, -1))
  const esteMes = mes === mesActual()

  return (
    <aside className={`resumen-mes ${plegado ? 'es-plegado' : ''}`} aria-label="Resumen del mes">
      <div className="resumen-mes__cabeza">
        <button type="button" className="resumen-mes__flecha" onClick={() => setMes(otroMes(mes, -1))} aria-label="Mes anterior">
          ‹
        </button>
        <button type="button" className="resumen-mes__titulo" onClick={alternar} aria-expanded={!plegado}>
          <span className="resumen-mes__nombre">
            <small>Resumen del mes</small>
            {nombreMes(mes)}
          </span>
          <span className="resumen-mes__balance-chico">
            {r.balance >= 0 ? '+' : '−'}
            {formatMonto(Math.abs(r.balance))}
          </span>
          <motion.span className="resumen-mes__plegar" animate={{ rotate: plegado ? 0 : 180 }} aria-hidden="true">
            ▾
          </motion.span>
        </button>
        <button type="button" className="resumen-mes__flecha" onClick={() => setMes(otroMes(mes, 1))} disabled={esteMes} aria-label="Mes siguiente">
          ›
        </button>
      </div>

      <AnimatePresence initial={false}>
        {!plegado && (
          <motion.div key="cuerpo" className="resumen-mes__cuerpo" initial={{ height: 0, opacity: 0 }} animate={{ height: 'auto', opacity: 1 }} exit={{ height: 0, opacity: 0 }}>
            {r.movimientos === 0 ? (
              <p className="resumen-mes__vacio">Sin movimientos en {nombreMes(mes).toLowerCase()}.</p>
            ) : (
              <>
                <Fila etiqueta="Entró" valor={r.entro} antes={a.entro} signo="+" bueno="sube" />
                <Fila etiqueta="Gastaste" valor={r.gastado} antes={a.gastado} signo="−" bueno="baja" />
                <Fila etiqueta="Ahorraste" valor={r.ahorrado} antes={a.ahorrado} signo="−" bueno="sube" />
                <Fila etiqueta="Abonaste a deudas" valor={r.abonado} antes={a.abonado} signo="−" bueno="sube" />
                <div className="resumen-mes__balance">
                  <span>Te quedó</span>
                  <strong className={r.balance < 0 ? 'es-negativo' : ''}>
                    {r.balance < 0 ? '−' : '+'}
                    {formatMonto(Math.abs(r.balance))}
                  </strong>
                </div>
                <p className="resumen-mes__nota">
                  {r.movimientos} {r.movimientos === 1 ? 'movimiento' : 'movimientos'} · ▲▼ contra {MESES[Number(otroMes(mes, -1).slice(5)) - 1].toLowerCase()}
                </p>
              </>
            )}
          </motion.div>
        )}
      </AnimatePresence>
    </aside>
  )
}
