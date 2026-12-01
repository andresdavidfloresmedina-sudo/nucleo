import { motion } from 'framer-motion'
import { useEffect, useMemo, useRef, useState, type KeyboardEvent, type PointerEvent } from 'react'
import { cambiarTamanoNotas, guardarCelda, useCeldas, useDatos } from '../data'
import { evaluarHoja, letraColumna, mostrarResultado, nombreCelda } from '../lib/formulas'

const MAX_FILAS = 500
const MAX_COLUMNAS = 52

interface Pos {
  col: number
  fila: number
}

export function Notas() {
  const celdas = useCeldas()
  const datos = useDatos()
  const filas = datos?.config.notasFilas ?? 30
  const columnas = datos?.config.notasColumnas ?? 10

  const [sel, setSel] = useState<Pos>({ col: 0, fila: 0 })
  const [editando, setEditando] = useState(false)
  const [borrador, setBorrador] = useState('')
  const entrada = useRef<HTMLInputElement>(null)
  const rejilla = useRef<HTMLDivElement>(null)

  const resultados = useMemo(() => evaluarHoja(celdas ?? {}), [celdas])
  const idSel = nombreCelda(sel.col, sel.fila)
  const original = celdas?.[idSel] ?? ''

  // Mantener visible la celda elegida al moverse con el teclado.
  useEffect(() => {
    rejilla.current?.querySelector<HTMLElement>(`[data-celda="${idSel}"]`)?.scrollIntoView({ block: 'nearest', inline: 'nearest' })
  }, [idSel])

  // Copia inmediata de `editando` (el estado de React tarda un render en verse en los manejadores).
  const editandoYa = useRef(false)

  const empezar = (inicial?: string) => {
    editandoYa.current = true
    setBorrador(inicial ?? original)
    setEditando(true)
    // Foco YA (no en el siguiente cuadro): si no, las teclas que llegan rápido se pierden.
    entrada.current?.focus()
    requestAnimationFrame(() => {
      const el = entrada.current
      if (el) el.setSelectionRange(el.value.length, el.value.length)
    })
  }

  /** Cierra la edición al instante y guarda en segundo plano. */
  const confirmar = () => {
    if (!editandoYa.current) return
    editandoYa.current = false
    setEditando(false)
    const limpio = borrador.trim()
    if (limpio !== original) void guardarCelda(idSel, limpio)
  }

  const cancelar = () => {
    editandoYa.current = false
    setEditando(false)
    rejilla.current?.focus()
  }

  const mover = (dc: number, df: number) =>
    setSel((s) => ({ col: Math.min(columnas - 1, Math.max(0, s.col + dc)), fila: Math.min(filas - 1, Math.max(0, s.fila + df)) }))

  const teclaEntrada = (e: KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Enter') {
      e.preventDefault()
      confirmar()
      mover(0, 1)
      rejilla.current?.focus()
    } else if (e.key === 'Tab') {
      e.preventDefault()
      confirmar()
      mover(e.shiftKey ? -1 : 1, 0)
      rejilla.current?.focus()
    } else if (e.key === 'Escape') {
      e.preventDefault()
      cancelar()
    }
  }

  const teclaRejilla = (e: KeyboardEvent<HTMLDivElement>) => {
    if (editandoYa.current) return
    const flechas: Record<string, [number, number]> = { ArrowUp: [0, -1], ArrowDown: [0, 1], ArrowLeft: [-1, 0], ArrowRight: [1, 0], Tab: [e.shiftKey ? -1 : 1, 0] }
    if (flechas[e.key]) {
      e.preventDefault()
      mover(...flechas[e.key])
    } else if (e.key === 'Enter' || e.key === 'F2') {
      e.preventDefault()
      empezar()
    } else if (e.key === 'Delete' || e.key === 'Backspace') {
      e.preventDefault()
      if (original) void guardarCelda(idSel, '')
    } else if (e.key.length === 1 && !e.ctrlKey && !e.metaKey && !e.altKey) {
      e.preventDefault()
      empezar(e.key) // escribir directo reemplaza el contenido, como en Excel
    }
  }

  const tocarCelda = (e: PointerEvent, pos: Pos) => {
    const id = nombreCelda(pos.col, pos.fila)
    // Escribiendo una fórmula: tocar otra celda inserta su referencia.
    if (editando && borrador.startsWith('=') && id !== idSel) {
      e.preventDefault()
      const el = entrada.current
      const ini = el?.selectionStart ?? borrador.length
      const fin = el?.selectionEnd ?? borrador.length
      const nuevo = borrador.slice(0, ini) + id + borrador.slice(fin)
      setBorrador(nuevo)
      requestAnimationFrame(() => {
        el?.focus()
        el?.setSelectionRange(ini + id.length, ini + id.length)
      })
      return
    }
    if (id === idSel && !editando) {
      e.preventDefault()
      empezar() // segundo toque en la misma celda = editar
      return
    }
    if (editando) confirmar()
    setSel(pos)
    rejilla.current?.focus({ preventScroll: true }) // para que las flechas y el teclado funcionen
    e.preventDefault()
  }

  const crecer = (df: number, dc: number) => cambiarTamanoNotas(Math.min(MAX_FILAS, filas + df), Math.min(MAX_COLUMNAS, columnas + dc))

  return (
    <motion.section className="pagina pagina--ancha" initial={{ opacity: 0, y: 24 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: 24, filter: 'blur(6px)' }} transition={{ duration: 0.35 }}>
      <header className="pagina__cabeza">
        <h2>Notas</h2>
        <p>
          Fórmulas: <code>=SUMA(A1:A5)</code> <code>=PROMEDIO(B1:B3)</code> <code>+ − * / ( )</code>
        </p>
      </header>

      <div className="notas__barra">
        <span className="notas__ref">{idSel}</span>
        <span className="notas__fx" aria-hidden="true">
          fx
        </span>
        <input
          ref={entrada}
          className="notas__entrada"
          value={editando ? borrador : original}
          placeholder="Escribe un número, texto o =fórmula"
          aria-label={`Contenido de ${idSel}`}
          autoComplete="off"
          spellCheck={false}
          onFocus={() => !editandoYa.current && empezar()}
          onChange={(e) => setBorrador(e.target.value)}
          onKeyDown={teclaEntrada}
          onBlur={confirmar}
        />
        {editando && (
          <button type="button" className="notas__ok" onPointerDown={(e) => e.preventDefault()} onClick={confirmar} aria-label="Confirmar">
            ✓
          </button>
        )}
      </div>

      <div ref={rejilla} className="notas__rejilla" tabIndex={0} onKeyDown={teclaRejilla} role="grid" aria-label="Hoja de notas" aria-rowcount={filas} aria-colcount={columnas}>
        <table>
          <thead>
            <tr>
              <th className="notas__esquina" aria-hidden="true" />
              {Array.from({ length: columnas }, (_, c) => (
                <th key={c} scope="col" className={c === sel.col ? 'es-activa' : ''}>
                  {letraColumna(c)}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {Array.from({ length: filas }, (_, f) => (
              <tr key={f}>
                <th scope="row" className={f === sel.fila ? 'es-activa' : ''}>
                  {f + 1}
                </th>
                {Array.from({ length: columnas }, (_, c) => {
                  const id = nombreCelda(c, f)
                  const esSel = c === sel.col && f === sel.fila
                  const r = resultados[id]
                  const texto = esSel && editando ? borrador : mostrarResultado(r)
                  const clase = [
                    'celda',
                    esSel ? 'es-sel' : '',
                    esSel && editando ? 'es-editando' : '',
                    r?.tipo === 'numero' && !(esSel && editando) ? 'es-num' : '',
                    r?.tipo === 'error' && !(esSel && editando) ? 'es-error' : '',
                    celdas?.[id]?.startsWith('=') ? 'es-formula' : '',
                  ].join(' ')
                  return (
                    <td key={c} data-celda={id} className={clase} onPointerDown={(e) => tocarCelda(e, { col: c, fila: f })} onDoubleClick={() => empezar()} aria-selected={esSel} role="gridcell">
                      {texto}
                    </td>
                  )
                })}
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <div className="notas__acciones">
        <button type="button" className="boton boton--agregar" onClick={() => crecer(10, 0)} disabled={filas >= MAX_FILAS}>
          + 10 filas
        </button>
        <button type="button" className="boton boton--agregar" onClick={() => crecer(0, 1)} disabled={columnas >= MAX_COLUMNAS}>
          + 1 columna
        </button>
      </div>
    </motion.section>
  )
}
