import { AnimatePresence, motion } from 'framer-motion'
import { useState, type FormEvent } from 'react'
import { borrarMovimiento, calcularResumen, guardarMovimiento, simularResumen, type DatosNucleo, type Metodo, type Movimiento, type TipoMovimiento } from '../data'
import { ESTILO_TIPO, METODOS, TIPOS } from '../lib/estiloTipos'
import { hoyISO } from '../lib/fechas'
import { formatMonto } from '../lib/formato'
import { useAviso } from './Aviso'
import { Calendario } from './Calendario'
import { Desplegable } from './Desplegable'

type CampoAbierto = 'fecha' | 'tipo' | 'metodo' | 'meta' | 'deuda' | null

// Lo último que se eligió (tipo, método, meta, deuda) se recuerda aunque se cierre la app.
const CLAVE_ULTIMO = 'nucleo:ultimo-movimiento'
interface Ultimo {
  tipo?: TipoMovimiento
  metodo?: Metodo
  metaId?: string
  deudaId?: string
}
function leerUltimo(): Ultimo {
  try {
    return JSON.parse(localStorage.getItem(CLAVE_ULTIMO) ?? '{}') as Ultimo
  } catch {
    return {}
  }
}
function guardarUltimo(u: Ultimo) {
  try {
    localStorage.setItem(CLAVE_ULTIMO, JSON.stringify({ ...leerUltimo(), ...u }))
  } catch {
    /* sin almacenamiento: no pasa nada */
  }
}

interface Props {
  datos: DatosNucleo
  editando?: Movimiento
  onListo: () => void
}

const montoATexto = (n: number) => (Number.isInteger(n) ? String(n) : n.toFixed(2))

export function FormMovimiento({ datos, editando, onListo }: Props) {
  const avisar = useAviso()
  const [ultimo] = useState(leerUltimo)
  const [fecha, setFecha] = useState(editando?.fecha ?? hoyISO())
  const [tipo, setTipo] = useState<TipoMovimiento>(editando?.tipo ?? ultimo.tipo ?? 'Gasto')
  const [metodo, setMetodo] = useState<Metodo>(editando?.metodo ?? ultimo.metodo ?? 'Efectivo')
  const [montoTexto, setMontoTexto] = useState(editando ? montoATexto(editando.monto) : '')
  const [descripcion, setDescripcion] = useState(editando?.descripcion ?? '')
  const [metaElegida, setMetaElegida] = useState<string | undefined>(editando?.metaId ?? ultimo.metaId ?? datos.config.metaDashboardId ?? undefined)
  const [deudaElegida, setDeudaElegida] = useState<string | undefined>(editando ? editando.deudaId : ultimo.deudaId)
  const [abierto, setAbierto] = useState<CampoAbierto>(null)
  const [error, setError] = useState<string | null>(null)
  const [confirmarBorrar, setConfirmarBorrar] = useState(false)
  const [guardando, setGuardando] = useState(false)

  const { metas, deudas } = datos
  // Con una sola meta/deuda se salta el paso: se usa esa. Excepto al editar un movimiento cuya
  // meta/deuda original ya se borró: ahí hay que elegir a propósito (no reasignar el dinero en silencio).
  const metaHuerfana = !!editando?.metaId && !metas.some((m) => m.id === editando.metaId)
  const deudaHuerfana = !!editando?.deudaId && !deudas.some((d) => d.id === editando.deudaId)
  const autoMeta = metas.length === 1 && !metaHuerfana
  const autoDeuda = deudas.length === 1 && !deudaHuerfana
  const metaId = autoMeta ? metas[0].id : metas.some((m) => m.id === metaElegida) ? metaElegida : undefined
  const deudaId = autoDeuda ? deudas[0].id : deudas.some((d) => d.id === deudaElegida) ? deudaElegida : undefined

  const resumen = calcularResumen(datos)
  const abrir = (campo: Exclude<CampoAbierto, null>) => (v: boolean) => setAbierto(v ? campo : null)

  const sinDestino = (tipo === 'Ahorro' && metas.length === 0) || (tipo === 'Deuda' && deudas.length === 0)

  const alEscribirMonto = (texto: string) => {
    const limpio = texto.replace(/,/g, '').replace(/[^\d.]/g, '')
    if (/^\d{0,9}(\.\d{0,2})?$/.test(limpio)) setMontoTexto(limpio)
  }

  const alGuardar = async (e: FormEvent) => {
    e.preventDefault()
    const monto = Number(montoTexto)
    if (!(monto > 0)) return setError('Escribe un monto mayor a 0')
    if (tipo === 'Ahorro' && !metaId) return setError('Elige a qué meta va el ahorro')
    if (tipo === 'Deuda' && !deudaId) return setError('Elige qué deuda vas a pagar')
    setError(null)

    const mov = { fecha, tipo, metodo, monto, descripcion, metaId, deudaId }
    const despues = simularResumen(datos, mov, editando?.id)
    const saldo = metodo === 'Efectivo' ? despues.efectivo : despues.tarjeta
    const deudaDespues = despues.deudas.find((d) => d.deuda.id === deudaId)
    const sobrepago = tipo === 'Deuda' && deudaDespues && deudaDespues.abonado > deudaDespues.deuda.montoTotal

    setGuardando(true)
    try {
      await guardarMovimiento(mov, editando?.id)
      if (!editando) guardarUltimo({ tipo, metodo, ...(metaId ? { metaId } : {}), ...(deudaId ? { deudaId } : {}) })
      // Avisar, no bloquear.
      if (saldo < 0) avisar(`⚠️ Ojo: tu ${metodo.toLowerCase()} queda en ${formatMonto(saldo)}`, 'alerta')
      else if (sobrepago) avisar('⚠️ Ese abono es mayor a lo que debías', 'alerta')
      else avisar(editando ? 'Movimiento actualizado ✓' : 'Movimiento guardado ✓')
      onListo()
    } catch {
      setError('No se pudo guardar. Intenta otra vez.')
    } finally {
      setGuardando(false)
    }
  }

  const alBorrar = async () => {
    if (!editando) return
    await borrarMovimiento(editando.id)
    avisar('Movimiento borrado')
    onListo()
  }

  const estilo = ESTILO_TIPO[tipo]

  return (
    <form className="form" onSubmit={alGuardar} noValidate>
      <label className="form__monto" style={{ '--color-tipo': estilo.color } as React.CSSProperties}>
        <span className="form__monto-signo">{estilo.signo}$</span>
        <input
          inputMode="decimal"
          autoComplete="off"
          placeholder="0.00"
          value={montoTexto}
          onChange={(e) => alEscribirMonto(e.target.value)}
          onFocus={() => setAbierto(null)}
          aria-label="Monto"
          autoFocus={!editando}
        />
      </label>

      <Desplegable
        etiqueta="Tipo"
        valor={tipo}
        abierto={abierto === 'tipo'}
        onAbrir={abrir('tipo')}
        onElegir={(t) => {
          setTipo(t)
          setError(null)
        }}
        opciones={TIPOS.map((t) => ({ valor: t, texto: t, detalle: ESTILO_TIPO[t].detalle, color: ESTILO_TIPO[t].color }))}
      />

      <AnimatePresence initial={false}>
        {tipo === 'Ahorro' && (
          <motion.div key="meta" className="form__extra" initial={{ height: 0, opacity: 0 }} animate={{ height: 'auto', opacity: 1 }} exit={{ height: 0, opacity: 0 }}>
            {metas.length === 0 && <p className="form__nota">Aún no tienes metas. Créala en ⚙️ Config.</p>}
            {autoMeta && (
              <p className="form__nota form__nota--ok">
                Va a tu meta <strong>{metas[0].nombre}</strong>
              </p>
            )}
            {metas.length > 0 && !autoMeta && (
              <Desplegable
                etiqueta="¿A qué meta?"
                valor={metaId}
                abierto={abierto === 'meta'}
                onAbrir={abrir('meta')}
                onElegir={setMetaElegida}
                opciones={metas.map((m) => ({ valor: m.id, texto: m.nombre, detalle: `faltan ${formatMonto(Math.max(0, m.objetivo - ahorradoEn(datos, m.id)))}` }))}
              />
            )}
          </motion.div>
        )}
        {tipo === 'Deuda' && (
          <motion.div key="deuda" className="form__extra" initial={{ height: 0, opacity: 0 }} animate={{ height: 'auto', opacity: 1 }} exit={{ height: 0, opacity: 0 }}>
            {deudas.length === 0 && <p className="form__nota">No tienes deudas registradas. Agrégalas en ⚙️ Config.</p>}
            {autoDeuda && (
              <p className="form__nota form__nota--ok">
                Abono a <strong>{deudas[0].nombre}</strong>
              </p>
            )}
            {deudas.length > 0 && !autoDeuda && (
              <Desplegable
                etiqueta="¿Qué deuda pagas?"
                valor={deudaId}
                abierto={abierto === 'deuda'}
                onAbrir={abrir('deuda')}
                onElegir={setDeudaElegida}
                opciones={resumen.deudas.map((d) => ({ valor: d.deuda.id, texto: d.deuda.nombre, detalle: `resta ${formatMonto(d.restante)}` }))}
              />
            )}
          </motion.div>
        )}
      </AnimatePresence>

      <Desplegable
        etiqueta={tipo === 'Ingreso' ? '¿Dónde entra?' : '¿De dónde sale?'}
        valor={metodo}
        abierto={abierto === 'metodo'}
        onAbrir={abrir('metodo')}
        onElegir={setMetodo}
        opciones={METODOS.map((m) => ({ valor: m, texto: m, detalle: `saldo ${formatMonto(m === 'Efectivo' ? resumen.efectivo : resumen.tarjeta)}` }))}
      />

      <Calendario valor={fecha} abierto={abierto === 'fecha'} onAbrir={abrir('fecha')} onElegir={setFecha} />

      <label className="campo">
        <span className="campo__etiqueta">Descripción</span>
        <input
          className="campo__control campo__texto"
          value={descripcion}
          maxLength={80}
          onChange={(e) => setDescripcion(e.target.value)}
          onFocus={() => setAbierto(null)}
        />
      </label>

      <AnimatePresence>
        {error && (
          <motion.p className="form__error" role="alert" initial={{ opacity: 0, y: -6 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }}>
            {error}
          </motion.p>
        )}
      </AnimatePresence>

      <motion.button type="submit" className="boton boton--principal" disabled={guardando || sinDestino} whileTap={{ scale: 0.97 }}>
        {editando ? 'Guardar cambios' : 'Guardar movimiento'}
      </motion.button>

      {editando &&
        (confirmarBorrar ? (
          <div className="form__confirmar">
            <span>¿Seguro que lo quieres borrar?</span>
            <div>
              <button type="button" className="boton boton--peligro" onClick={alBorrar}>
                Sí, borrar
              </button>
              <button type="button" className="boton" onClick={() => setConfirmarBorrar(false)}>
                Cancelar
              </button>
            </div>
          </div>
        ) : (
          <button type="button" className="boton boton--fantasma" onClick={() => setConfirmarBorrar(true)}>
            Borrar movimiento
          </button>
        ))}
    </form>
  )
}

function ahorradoEn(datos: DatosNucleo, metaId: string): number {
  return datos.movimientos.filter((m) => m.tipo === 'Ahorro' && m.metaId === metaId).reduce((s, m) => s + m.monto, 0)
}
