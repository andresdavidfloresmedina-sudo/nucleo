import { motion } from 'framer-motion'
import { useState, type ReactNode } from 'react'
import { useAviso } from '../components/Aviso'
import { BotonVolver } from '../components/BotonVolver'
import { CampoDinero } from '../components/CampoDinero'
import { Hoja } from '../components/Hoja'
import { ListaEditable } from '../components/ListaEditable'
import { TarjetaInstalar } from '../components/TarjetaInstalar'
import { TarjetaRespaldo } from '../components/TarjetaRespaldo'
import { TarjetaSync } from '../components/TarjetaSync'
import {
  ahorradoEnMeta,
  borrarDeuda,
  borrarMeta,
  elegirMetaDashboard,
  guardarDeuda,
  guardarMeta,
  guardarSaldosIniciales,
  resetear,
  useDatos,
  useResumen,
  type Config as ConfigDatos,
  type OpcionesReset,
} from '../data'
import { formatMonto } from '../lib/formato'
import { SALIDA } from '../lib/transiciones'
import { olvidarCuenta } from '../sync'
import { montoATexto } from '../lib/montos'

function Tarjeta({ titulo, sub, peligro, children, retraso }: { titulo: string; sub?: string; peligro?: boolean; children: ReactNode; retraso: number }) {
  return (
    <motion.section
      className={`tarjeta ${peligro ? 'tarjeta--peligro' : ''}`}
      initial={{ opacity: 0, y: 18 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ delay: retraso, duration: 0.4, ease: [0.16, 1, 0.3, 1] }}
    >
      <h3 className="tarjeta__titulo">{titulo}</h3>
      {sub && <p className="tarjeta__sub">{sub}</p>}
      {children}
    </motion.section>
  )
}

function SaldosIniciales({ config }: { config: ConfigDatos }) {
  const avisar = useAviso()
  const [efectivo, setEfectivo] = useState(montoATexto(config.saldoInicialEfectivo))
  const [tarjeta, setTarjeta] = useState(montoATexto(config.saldoInicialTarjeta))
  const cambio = Number(efectivo || 0) !== config.saldoInicialEfectivo || Number(tarjeta || 0) !== config.saldoInicialTarjeta

  return (
    <form
      className="saldos"
      onSubmit={async (e) => {
        e.preventDefault()
        await guardarSaldosIniciales(Number(efectivo || 0), Number(tarjeta || 0))
        avisar('Saldos iniciales guardados ✓')
      }}
    >
      <div className="saldos__campos">
        <CampoDinero etiqueta="Efectivo" valor={efectivo} onCambio={setEfectivo} />
        <CampoDinero etiqueta="Tarjeta" valor={tarjeta} onCambio={setTarjeta} />
      </div>
      <motion.button type="submit" className="boton boton--principal" disabled={!cambio} whileTap={{ scale: 0.97 }}>
        {cambio ? 'Guardar saldos' : 'Sin cambios'}
      </motion.button>
    </form>
  )
}

const OPCIONES_RESET: { clave: keyof OpcionesReset; texto: string }[] = [
  { clave: 'movimientos', texto: 'Movimientos' },
  { clave: 'metas', texto: 'Metas' },
  { clave: 'deudas', texto: 'Deudas' },
  { clave: 'saldos', texto: 'Saldos iniciales' },
  { clave: 'notas', texto: 'Notas' },
]
const NINGUNA: OpcionesReset = { movimientos: false, metas: false, deudas: false, saldos: false, notas: false }
const TODAS: OpcionesReset = { movimientos: true, metas: true, deudas: true, saldos: true, notas: true }

function Reset() {
  const avisar = useAviso()
  const [op, setOp] = useState<OpcionesReset>(NINGUNA)
  const [confirmando, setConfirmando] = useState(false)
  const elegidas = OPCIONES_RESET.filter((o) => op[o.clave])
  const todas = elegidas.length === OPCIONES_RESET.length

  return (
    <>
      <div className="chips" role="group" aria-label="Qué resetear">
        <button type="button" className={`chip ${todas ? 'es-activo' : ''}`} aria-pressed={todas} onClick={() => setOp(todas ? NINGUNA : TODAS)}>
          Todo
        </button>
        {OPCIONES_RESET.map((o) => (
          <button key={o.clave} type="button" className={`chip ${op[o.clave] ? 'es-activo' : ''}`} aria-pressed={op[o.clave]} onClick={() => setOp({ ...op, [o.clave]: !op[o.clave] })}>
            {o.texto}
          </button>
        ))}
      </div>
      {op.movimientos && (!op.metas || !op.deudas) && (
        <p className="tarjeta__sub reset__nota">
          {!op.metas && !op.deudas ? 'Lo ahorrado en metas y lo abonado a deudas se conserva.' : !op.metas ? 'Lo ahorrado en metas se conserva.' : 'Lo abonado a deudas se conserva.'} Efectivo y tarjeta regresan a tus saldos iniciales.
        </p>
      )}
      <button type="button" className="boton boton--peligro" disabled={elegidas.length === 0} onClick={() => setConfirmando(true)}>
        Resetear…
      </button>

      <Hoja abierta={confirmando} onCerrar={() => setConfirmando(false)} etiqueta="Confirmar reset" titulo="¿Seguro?" subtitulo="Esto no se puede deshacer.">
        <p className="reset__lista">
          Se borrará: <strong>{todas ? 'todo' : elegidas.map((o) => o.texto.toLowerCase()).join(', ')}</strong>.
        </p>
        <div className="editor__botones">
          <button type="button" className="boton" onClick={() => setConfirmando(false)}>
            Cancelar
          </button>
          <button
            type="button"
            className="boton boton--peligro"
            onClick={async () => {
              await resetear(op)
              if (todas) olvidarCuenta() // el dispositivo queda libre para otra cuenta
              setConfirmando(false)
              setOp(NINGUNA)
              avisar('Listo, se reseteó ✓')
            }}
          >
            Sí, resetear
          </button>
        </div>
      </Hoja>
    </>
  )
}

export function Config({ onVolver }: { onVolver: () => void }) {
  const datos = useDatos()
  const r = useResumen()

  return (
    <motion.section className="pagina" initial={{ opacity: 0, y: 24 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: 24, transition: { duration: SALIDA } }} transition={{ duration: 0.35 }}>
      <header className="pagina__cabeza pagina__cabeza--con-volver">
        <BotonVolver onClick={onVolver} />
        <h2>Config</h2>
      </header>

      {datos && r && (
        <>
          <Tarjeta titulo="Saldos iniciales" sub="Con cuánto empiezas en cada lado, sin necesidad de registrar un movimiento." retraso={0.05}>
            <SaldosIniciales key={`${datos.config.saldoInicialEfectivo}|${datos.config.saldoInicialTarjeta}`} config={datos.config} />
          </Tarjeta>

          <Tarjeta titulo="Metas" sub="La de la ★ es la que se ve en el Dashboard." retraso={0.1}>
            <ListaEditable
              items={datos.metas.map((m) => ({
                id: m.id,
                nombre: m.nombre,
                monto: m.objetivo,
                avance: ahorradoEnMeta(datos.movimientos, m),
              }))}
              nombreSingular="meta"
              etiquetaMonto="Objetivo"
              textoAvance={(i) => `${formatMonto(i.avance)} de ${formatMonto(i.monto)}`}
              onGuardar={(d, id) => guardarMeta({ nombre: d.nombre, objetivo: d.monto }, id)}
              onBorrar={borrarMeta}
              estrella={{ elegida: datos.config.metaDashboardId, onElegir: elegirMetaDashboard }}
            />
          </Tarjeta>

          <Tarjeta titulo="Deudas" sub="Aquí se crean; en Movimientos solo se pagan." retraso={0.15}>
            <ListaEditable
              items={r.deudas.map((d) => ({ id: d.deuda.id, nombre: d.deuda.nombre, monto: d.deuda.montoTotal, avance: d.abonado }))}
              nombreSingular="deuda"
              etiquetaMonto="Monto total"
              textoAvance={(i) => `Restan ${formatMonto(Math.max(0, i.monto - i.avance))} · abonado ${formatMonto(i.avance)}`}
              onGuardar={(d, id) => guardarDeuda({ nombre: d.nombre, montoTotal: d.monto }, id)}
              onBorrar={borrarDeuda}
            />
          </Tarjeta>

          <Tarjeta titulo="Sincronización" sub="Para tener lo mismo en la PC y en el celular." retraso={0.2}>
            <TarjetaSync />
          </Tarjeta>

          <Tarjeta titulo="Respaldo" sub="Llévate tus datos: a Excel o en un archivo que puedes volver a cargar." retraso={0.22}>
            <TarjetaRespaldo datos={datos} />
          </Tarjeta>

          <Tarjeta titulo="App en la PC" sub="Ventana propia, ícono y menú de inicio, como cualquier programa." retraso={0.24}>
            <TarjetaInstalar />
          </Tarjeta>

          <Tarjeta titulo="Reset" sub="Elige qué borrar. Siempre te pide confirmación." peligro retraso={0.26}>
            <Reset />
          </Tarjeta>
        </>
      )}
    </motion.section>
  )
}
