import { AnimatePresence, motion } from 'framer-motion'
import { useState, type FormEvent } from 'react'
import { formatMonto } from '../lib/formato'
import { montoATexto } from '../lib/montos'
import { CampoDinero } from './CampoDinero'

export interface ItemLista {
  id: string
  nombre: string
  monto: number // objetivo de la meta o total de la deuda
  avance: number // ahorrado o abonado
}

interface Props {
  items: ItemLista[]
  nombreSingular: string // "meta" / "deuda"
  etiquetaMonto: string // "Objetivo" / "Monto total"
  textoAvance: (i: ItemLista) => string
  onGuardar: (datos: { nombre: string; monto: number }, id?: string) => Promise<void>
  onBorrar: (id: string) => Promise<void>
  /** Solo metas: cuál se ve en el Dashboard. */
  estrella?: { elegida: string | null; onElegir: (id: string) => void }
}

/** Lista de metas o deudas: tocar una la edita en línea; "+" agrega una nueva. */
export function ListaEditable({ items, nombreSingular, etiquetaMonto, textoAvance, onGuardar, onBorrar, estrella }: Props) {
  const [editando, setEditando] = useState<string | 'nuevo' | null>(null)

  return (
    <div className="lista-ed">
      {items.length === 0 && editando !== 'nuevo' && <p className="lista-ed__vacia">Aún no tienes ninguna {nombreSingular}.</p>}
      <ul>
        <AnimatePresence initial={false}>
          {items.map((it) => {
            const progreso = it.monto > 0 ? Math.min(1, it.avance / it.monto) : 0
            const esEstrella = estrella?.elegida === it.id
            return (
              <motion.li key={it.id} layout initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, height: 0 }} className="lista-ed__item">
                {editando === it.id ? (
                  <Editor
                    inicial={it}
                    etiquetaMonto={etiquetaMonto}
                    nombreSingular={nombreSingular}
                    onGuardar={async (d) => {
                      await onGuardar(d, it.id)
                      setEditando(null)
                    }}
                    onBorrar={async () => {
                      await onBorrar(it.id)
                      setEditando(null)
                    }}
                    onCancelar={() => setEditando(null)}
                  />
                ) : (
                  <div className="lista-ed__fila">
                    <button type="button" className="lista-ed__principal" onClick={() => setEditando(it.id)} aria-label={`Editar ${it.nombre}`}>
                      <span className="lista-ed__nombre">{it.nombre}</span>
                      <span className="lista-ed__detalle">{textoAvance(it)}</span>
                      <span className="barra-progreso" aria-hidden="true">
                        <motion.span initial={{ width: 0 }} animate={{ width: `${progreso * 100}%` }} transition={{ duration: 0.8, ease: [0.16, 1, 0.3, 1] }} />
                      </span>
                    </button>
                    {estrella && (
                      <motion.button
                        type="button"
                        className={`estrella ${esEstrella ? 'es-elegida' : ''}`}
                        onClick={() => estrella.onElegir(it.id)}
                        aria-pressed={esEstrella}
                        aria-label={esEstrella ? `${it.nombre} se ve en el Dashboard` : `Mostrar ${it.nombre} en el Dashboard`}
                        title={esEstrella ? 'Se ve en el Dashboard' : 'Mostrar en el Dashboard'}
                        whileTap={{ scale: 0.8, rotate: -20 }}
                      >
                        {esEstrella ? '★' : '☆'}
                      </motion.button>
                    )}
                  </div>
                )}
              </motion.li>
            )
          })}
        </AnimatePresence>
      </ul>

      <AnimatePresence initial={false}>
        {editando === 'nuevo' ? (
          <motion.div key="editor" className="lista-ed__item" initial={{ opacity: 0, height: 0 }} animate={{ opacity: 1, height: 'auto' }} exit={{ opacity: 0, height: 0 }}>
            <Editor
              etiquetaMonto={etiquetaMonto}
              nombreSingular={nombreSingular}
              onGuardar={async (d) => {
                await onGuardar(d)
                setEditando(null)
              }}
              onCancelar={() => setEditando(null)}
            />
          </motion.div>
        ) : (
          <motion.button key="agregar" type="button" className="boton boton--agregar" onClick={() => setEditando('nuevo')} initial={{ opacity: 0 }} animate={{ opacity: 1 }}>
            + Agregar {nombreSingular}
          </motion.button>
        )}
      </AnimatePresence>
    </div>
  )
}

interface EditorProps {
  inicial?: ItemLista
  etiquetaMonto: string
  nombreSingular: string
  onGuardar: (d: { nombre: string; monto: number }) => Promise<void>
  onBorrar?: () => Promise<void>
  onCancelar: () => void
}

function Editor({ inicial, etiquetaMonto, nombreSingular, onGuardar, onBorrar, onCancelar }: EditorProps) {
  const [nombre, setNombre] = useState(inicial?.nombre ?? '')
  const [monto, setMonto] = useState(inicial ? montoATexto(inicial.monto) : '')
  const [error, setError] = useState<string | null>(null)
  const [confirmar, setConfirmar] = useState(false)

  const enviar = async (e: FormEvent) => {
    e.preventDefault()
    const n = Number(monto)
    if (!nombre.trim()) return setError('Ponle un nombre')
    if (!(n > 0)) return setError('El monto debe ser mayor a 0')
    await onGuardar({ nombre, monto: n })
  }

  return (
    <form className="editor" onSubmit={enviar} noValidate>
      <label className="campo">
        <span className="campo__etiqueta">Nombre</span>
        <input
          className="campo__control campo__texto"
          value={nombre}
          maxLength={40}
          autoFocus={!inicial}
          placeholder={nombreSingular === 'meta' ? 'Ej. Laptop nueva' : 'Ej. Préstamo de mamá'}
          onChange={(e) => setNombre(e.target.value)}
        />
      </label>
      <CampoDinero etiqueta={etiquetaMonto} valor={monto} onCambio={setMonto} />
      {inicial && inicial.avance > 0 && (
        <p className="editor__nota">
          Llevas {formatMonto(inicial.avance)}. Eso sale de tus movimientos; aquí solo cambias el nombre y el monto.
        </p>
      )}
      {error && (
        <p className="form__error" role="alert">
          {error}
        </p>
      )}
      <div className="editor__botones">
        <button type="button" className="boton" onClick={onCancelar}>
          Cancelar
        </button>
        <button type="submit" className="boton boton--principal">
          Guardar
        </button>
      </div>
      {onBorrar &&
        (confirmar ? (
          <div className="form__confirmar">
            <span>
              ¿Borrar esta {nombreSingular}? Sus movimientos se quedan, pero ya no contarán para ninguna {nombreSingular}.
            </span>
            <div>
              <button type="button" className="boton boton--peligro" onClick={onBorrar}>
                Sí, borrar
              </button>
              <button type="button" className="boton" onClick={() => setConfirmar(false)}>
                No
              </button>
            </div>
          </div>
        ) : (
          <button type="button" className="boton boton--fantasma" onClick={() => setConfirmar(true)}>
            Borrar {nombreSingular}
          </button>
        ))}
    </form>
  )
}
