import { AnimatePresence, motion } from 'framer-motion'
import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState, type KeyboardEvent, type PointerEvent as ReactPointerEvent } from 'react'
import { useAviso } from '../components/Aviso'
import { BotonVolver } from '../components/BotonVolver'
import { ResumenMes } from '../components/ResumenMes'
import { cambiarTamanoNotas, guardarCeldas, useCeldas, useDatos } from '../data'
import { evaluarHoja, letraColumna, mostrarResultado, nombreCelda, separarRef } from '../lib/formulas'
import { SALIDA } from '../lib/transiciones'
import {
  celdaResultado,
  construirFormula,
  destinoRelleno,
  enRango,
  idsDeRango,
  moverCeldas,
  normalizarEntrada,
  OPERACIONES,
  rangoDe,
  rellenar,
  tamRango,
  type Operacion,
  type Pos,
  type Rango,
} from '../lib/hoja'

const MAX_FILAS = 500
const MAX_COLUMNAS = 52
const MAX_DESHACER = 50

/** Cálculo con botones: elegir operación → elegir celdas → tocar dónde va el resultado. */
interface Calculo {
  op: Operacion
  ids: string[]
  rango?: Rango
  paso: 'eligiendo' | 'destino'
}

interface Arrastre {
  tipo: 'mover' | 'rellenar'
  destino: Rango | null
}

const posDeEvento = (x: number, y: number): Pos | null => {
  const td = document.elementFromPoint(x, y)?.closest<HTMLElement>('td[data-celda]')
  return td ? separarRef(td.dataset.celda!) : null
}

export function Notas({ onVolver }: { onVolver: () => void }) {
  const avisar = useAviso()
  const celdas = useCeldas()
  const datos = useDatos()
  const filas = datos?.config.notasFilas ?? 30
  const columnas = datos?.config.notasColumnas ?? 10

  const [ancla, setAncla] = useState<Pos>({ col: 0, fila: 0 })
  const [fin, setFin] = useState<Pos>({ col: 0, fila: 0 })
  const [editando, setEditando] = useState(false)
  const [borrador, setBorrador] = useState('')
  const [varias, setVarias] = useState(false) // celular: tocar otra celda extiende la selección
  const [calculo, setCalculo] = useState<Calculo | null>(null)
  const [arrastre, setArrastre] = useState<Arrastre | null>(null)
  const [deshacer, setDeshacer] = useState<Record<string, string>[]>([])
  const [rehacer, setRehacer] = useState<Record<string, string>[]>([])
  const [marco, setMarco] = useState<{ x: number; y: number; w: number; h: number } | null>(null)

  const entrada = useRef<HTMLInputElement>(null)
  const rejilla = useRef<HTMLDivElement>(null)
  const tabla = useRef<HTMLTableElement>(null)
  const editandoYa = useRef(false) // copia inmediata de `editando` para los manejadores
  const seleccionandoRaton = useRef(false)

  const hoja = useMemo(() => celdas ?? {}, [celdas])
  const resultados = useMemo(() => evaluarHoja(hoja), [hoja])
  const rango = rangoDe(ancla, fin)
  const idAncla = nombreCelda(ancla.col, ancla.fila)
  const original = hoja[idAncla] ?? ''
  const limitar = useCallback((p: Pos): Pos => ({ col: Math.min(columnas - 1, Math.max(0, p.col)), fila: Math.min(filas - 1, Math.max(0, p.fila)) }), [columnas, filas])

  // ── Guardar con "deshacer" ──
  const aplicar = useCallback(
    (cambios: Record<string, string>) => {
      const ids = Object.keys(cambios).filter((id) => (hoja[id] ?? '') !== cambios[id])
      if (ids.length === 0) return
      const antes = Object.fromEntries(ids.map((id) => [id, hoja[id] ?? '']))
      setDeshacer((d) => [...d.slice(-(MAX_DESHACER - 1)), antes])
      setRehacer([]) // un cambio nuevo borra lo que se podía rehacer
      void guardarCeldas(Object.fromEntries(ids.map((id) => [id, cambios[id]])))
    },
    [hoja],
  )

  /** Toma el último paso de `desde`, guarda lo que hay ahora en `hacia` y aplica el paso. */
  const viajar = (desde: Record<string, string>[], setDesde: typeof setDeshacer, setHacia: typeof setDeshacer) => {
    const paso = desde[desde.length - 1]
    if (!paso) return
    const ahora = Object.fromEntries(Object.keys(paso).map((id) => [id, hoja[id] ?? '']))
    setDesde((d) => d.slice(0, -1))
    setHacia((h) => [...h.slice(-(MAX_DESHACER - 1)), ahora])
    void guardarCeldas(paso)
  }
  const deshacerUltimo = () => viajar(deshacer, setDeshacer, setRehacer)
  const rehacerUltimo = () => viajar(rehacer, setRehacer, setDeshacer)

  // ── Selección ──
  const seleccionar = (p: Pos, extender = false) => {
    const q = limitar(p)
    if (!extender) setAncla(q)
    setFin(q)
  }

  // Mantener visible la celda activa al moverse con el teclado.
  useEffect(() => {
    rejilla.current?.querySelector<HTMLElement>(`[data-celda="${nombreCelda(fin.col, fin.fila)}"]`)?.scrollIntoView({ block: 'nearest', inline: 'nearest' })
  }, [fin])

  // Marco de la selección (con las agarraderas) medido sobre la tabla real.
  useLayoutEffect(() => {
    const t = tabla.current
    if (!t) return
    const a = t.querySelector<HTMLElement>(`[data-celda="${nombreCelda(rango.c1, rango.f1)}"]`)
    const b = t.querySelector<HTMLElement>(`[data-celda="${nombreCelda(rango.c2, rango.f2)}"]`)
    if (!a || !b) return setMarco(null)
    setMarco({ x: a.offsetLeft, y: a.offsetTop, w: b.offsetLeft + b.offsetWidth - a.offsetLeft, h: b.offsetTop + b.offsetHeight - a.offsetTop })
  }, [rango.c1, rango.f1, rango.c2, rango.f2, filas, columnas, celdas])

  useEffect(() => {
    const soltar = () => (seleccionandoRaton.current = false)
    window.addEventListener('pointerup', soltar)
    return () => window.removeEventListener('pointerup', soltar)
  }, [])

  // ── Edición ──
  const empezar = (inicial?: string) => {
    editandoYa.current = true
    setBorrador(inicial ?? original)
    setEditando(true)
    entrada.current?.focus() // YA, o se pierden las primeras teclas
    requestAnimationFrame(() => {
      const el = entrada.current
      if (el) el.setSelectionRange(el.value.length, el.value.length)
    })
  }

  const confirmar = () => {
    if (!editandoYa.current) return
    editandoYa.current = false
    setEditando(false)
    const limpio = normalizarEntrada(borrador) // "500-250" → muestra 250
    if (limpio !== original) aplicar({ [idAncla]: limpio })
  }

  const cancelar = () => {
    editandoYa.current = false
    setEditando(false)
    rejilla.current?.focus()
  }

  const moverCursor = (dc: number, df: number, extender = false) => {
    const base = extender ? fin : ancla
    seleccionar({ col: base.col + dc, fila: base.fila + df }, extender)
  }

  const teclaEntrada = (e: KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Enter' || e.key === 'Tab') {
      e.preventDefault()
      confirmar()
      if (e.key === 'Enter') moverCursor(0, 1)
      else moverCursor(e.shiftKey ? -1 : 1, 0)
      rejilla.current?.focus()
    } else if (e.key === 'Escape') {
      e.preventDefault()
      cancelar()
    }
  }

  const borrarSeleccion = () => aplicar(Object.fromEntries(idsDeRango(rango).map((id) => [id, ''])))

  const teclaRejilla = (e: KeyboardEvent<HTMLDivElement>) => {
    if (editandoYa.current) return
    const tecla = e.key.toLowerCase()
    if ((e.ctrlKey || e.metaKey) && (tecla === 'y' || (tecla === 'z' && e.shiftKey))) {
      e.preventDefault()
      rehacerUltimo()
      return
    }
    if ((e.ctrlKey || e.metaKey) && tecla === 'z') {
      e.preventDefault()
      deshacerUltimo()
      return
    }
    if (e.key === 'Escape') {
      setCalculo(null)
      return
    }
    const flechas: Record<string, [number, number]> = { ArrowUp: [0, -1], ArrowDown: [0, 1], ArrowLeft: [-1, 0], ArrowRight: [1, 0] }
    if (flechas[e.key]) {
      e.preventDefault()
      moverCursor(...flechas[e.key], e.shiftKey)
    } else if (e.key === 'Tab') {
      e.preventDefault()
      moverCursor(e.shiftKey ? -1 : 1, 0)
    } else if (e.key === 'Enter' || e.key === 'F2') {
      e.preventDefault()
      empezar()
    } else if (e.key === 'Delete' || e.key === 'Backspace') {
      e.preventDefault()
      borrarSeleccion()
    } else if (e.key.length === 1 && !e.ctrlKey && !e.metaKey && !e.altKey) {
      e.preventDefault()
      setFin(ancla)
      empezar(e.key) // escribir directo reemplaza el contenido, como en Excel
    }
  }

  // ── Cálculo con botones ──
  const iniciarCalculo = (op: Operacion) => {
    if (editandoYa.current) confirmar()
    if (tamRango(rango) >= 2) {
      setCalculo({ op, ids: idsDeRango(rango), rango, paso: 'destino' })
    } else {
      setCalculo({ op, ids: original ? [idAncla] : [], paso: 'eligiendo' })
    }
  }

  const ponerResultado = (destino: Pos) => {
    if (!calculo) return
    const id = nombreCelda(destino.col, destino.fila)
    const ids = calculo.ids.filter((x) => x !== id) // una celda no puede usarse a sí misma
    if (ids.length === 0) return
    if (destino.fila >= filas || destino.col >= columnas) void cambiarTamanoNotas(Math.max(filas, destino.fila + 1), Math.max(columnas, destino.col + 1))
    aplicar({ [id]: construirFormula(calculo.op, ids, ids.length === calculo.ids.length ? calculo.rango : undefined) })
    setCalculo(null)
    setAncla(destino)
    setFin(destino)
    avisar(`Listo: ${id} ${mostrarFormula(construirFormula(calculo.op, ids))}`)
  }

  const formulaCalculo = calculo ? construirFormula(calculo.op, calculo.ids, calculo.rango) : ''
  const vistaCalculo = formulaCalculo ? mostrarResultado(evaluarHoja({ ...hoja, '#': formulaCalculo })['#']) : ''

  // ── Toques en las celdas ──
  const tocarCelda = (e: ReactPointerEvent, pos: Pos) => {
    const id = nombreCelda(pos.col, pos.fila)
    e.preventDefault()

    if (calculo?.paso === 'eligiendo') {
      setCalculo({ ...calculo, ids: calculo.ids.includes(id) ? calculo.ids.filter((x) => x !== id) : [...calculo.ids, id] })
      return
    }
    if (calculo?.paso === 'destino') {
      ponerResultado(pos)
      return
    }

    // Escribiendo una fórmula: tocar otra celda inserta su referencia.
    if (editando && borrador.startsWith('=') && id !== idAncla) {
      const el = entrada.current
      const ini = el?.selectionStart ?? borrador.length
      const finTexto = el?.selectionEnd ?? borrador.length
      setBorrador(borrador.slice(0, ini) + id + borrador.slice(finTexto))
      requestAnimationFrame(() => {
        el?.focus()
        el?.setSelectionRange(ini + id.length, ini + id.length)
      })
      return
    }

    const unaSola = tamRango(rango) === 1
    if (!editando && unaSola && id === idAncla && !e.shiftKey) {
      empezar() // segundo toque en la misma celda = editar
      return
    }
    if (editandoYa.current) confirmar()
    const extender = e.shiftKey || (varias && e.pointerType !== 'mouse')
    seleccionar(pos, extender)
    if (e.pointerType === 'mouse' && !e.shiftKey) seleccionandoRaton.current = true
    rejilla.current?.focus({ preventScroll: true })
  }

  const entrarCelda = (e: ReactPointerEvent, pos: Pos) => {
    if (seleccionandoRaton.current && e.buttons === 1 && !calculo) setFin(pos) // arrastrar con el mouse = seleccionar varias
  }

  // ── Agarraderas: ✥ mover · ■ rellenar ──
  const empezarArrastre = (e: ReactPointerEvent<HTMLElement>, tipo: Arrastre['tipo']) => {
    e.preventDefault()
    e.stopPropagation()
    if (editandoYa.current) confirmar()
    e.currentTarget.setPointerCapture(e.pointerId)
    setArrastre({ tipo, destino: null })
  }

  /** Rango destino según la celda bajo el dedo/ratón. */
  const calcularDestino = (tipo: Arrastre['tipo'], x: number, y: number): Rango | null => {
    const p = posDeEvento(x, y)
    if (!p) return null
    if (tipo === 'rellenar') return destinoRelleno(rango, p)
    const ancho = rango.c2 - rango.c1
    const alto = rango.f2 - rango.f1
    const c1 = Math.min(columnas - 1 - ancho, Math.max(0, p.col))
    const f1 = Math.min(filas - 1 - alto, Math.max(0, p.fila))
    return { c1, f1, c2: c1 + ancho, f2: f1 + alto }
  }

  const moverArrastre = (e: ReactPointerEvent<HTMLElement>) => {
    if (!arrastre) return
    // Auto-scroll al acercarse a la orilla de la hoja.
    const caja = rejilla.current?.getBoundingClientRect()
    if (caja && rejilla.current) {
      const dx = e.clientX > caja.right - 30 ? 16 : e.clientX < caja.left + 50 ? -16 : 0
      const dy = e.clientY > caja.bottom - 30 ? 16 : e.clientY < caja.top + 40 ? -16 : 0
      if (dx || dy) rejilla.current.scrollBy(dx, dy)
    }
    const destino = calcularDestino(arrastre.tipo, e.clientX, e.clientY)
    if (destino) setArrastre({ ...arrastre, destino })
  }

  const soltarArrastre = (e: ReactPointerEvent<HTMLElement>) => {
    if (!arrastre) return
    // Se recalcula con la posición al soltar (el último "mover" puede no haberse pintado aún).
    const d = calcularDestino(arrastre.tipo, e.clientX, e.clientY) ?? arrastre.destino
    setArrastre(null)
    if (!d) return
    if (arrastre.tipo === 'mover') {
      const dc = d.c1 - rango.c1
      const df = d.f1 - rango.f1
      if (dc === 0 && df === 0) return
      aplicar(moverCeldas(hoja, rango, dc, df))
    } else {
      aplicar(rellenar(hoja, rango, d))
    }
    setAncla({ col: d.c1, fila: d.f1 })
    setFin({ col: d.c2, fila: d.f2 })
  }

  const crecer = (df: number, dc: number) => cambiarTamanoNotas(Math.min(MAX_FILAS, filas + df), Math.min(MAX_COLUMNAS, columnas + dc))

  const textoBarra = editando ? borrador : original
  const sugerida = celdaResultado(calculo?.rango ?? rango)

  return (
    <motion.section className="pagina pagina--ancha" initial={{ opacity: 0, y: 24 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: 24, transition: { duration: SALIDA } }} transition={{ duration: 0.35 }}>
      <header className="pagina__cabeza pagina__cabeza--con-volver">
        <BotonVolver onClick={onVolver} />
        <div className="notas__titulo">
          <h2>Notas</h2>
          <div className="notas__historial">
            <button type="button" className="notas__hist" onClick={deshacerUltimo} disabled={deshacer.length === 0} aria-label="Deshacer" title="Deshacer (Ctrl+Z)">
              ↶<span>Deshacer</span>
            </button>
            <button type="button" className="notas__hist" onClick={rehacerUltimo} disabled={rehacer.length === 0} aria-label="Rehacer" title="Rehacer (Ctrl+Y)">
              <span>Rehacer</span>↷
            </button>
          </div>
        </div>
      </header>

      {/* Hoja a un lado y Resumen del mes al otro (en celular, el resumen va arriba, plegable). */}
      <div className="notas__cuerpo">
      <div className="notas__principal">

      {/* Operaciones con botones */}
      <div className="notas__ops" role="toolbar" aria-label="Operaciones">
        {OPERACIONES.map((o) => (
          <button key={o.op} type="button" className={`notas__op ${calculo?.op === o.op ? 'es-activa' : ''}`} onClick={() => iniciarCalculo(o.op)}>
            <span className="notas__op-simbolo">{o.simbolo}</span>
            {o.nombre}
          </button>
        ))}
        <span className="notas__ops-sep" />
        <button type="button" className={`notas__op ${varias ? 'es-activa' : ''}`} onClick={() => setVarias(!varias)} aria-pressed={varias} title="Al tocar otra celda, se agrega a la selección">
          <span className="notas__op-simbolo">▦</span>
          Varias
        </button>
      </div>

      <AnimatePresence>
        {calculo && (
          <motion.div className="notas__guia" role="status" initial={{ opacity: 0, height: 0 }} animate={{ opacity: 1, height: 'auto' }} exit={{ opacity: 0, height: 0 }}>
            <p>
              <strong>{OPERACIONES.find((o) => o.op === calculo.op)!.nombre}:</strong>{' '}
              {calculo.paso === 'eligiendo'
                ? calculo.ids.length === 0
                  ? 'toca las celdas que quieres usar.'
                  : `${calculo.ids.join(` ${OPERACIONES.find((o) => o.op === calculo.op)!.simbolo} `)}${calculo.ids.length >= 2 ? ` = ${vistaCalculo}` : ' … toca otra celda'}`
                : `= ${vistaCalculo}. Ahora toca la celda donde quieres el resultado.`}
            </p>
            <div className="notas__guia-botones">
              {calculo.paso === 'eligiendo' ? (
                <button type="button" className="boton boton--principal" disabled={calculo.ids.length < (calculo.op === 'suma' || calculo.op === 'promedio' ? 1 : 2)} onClick={() => setCalculo({ ...calculo, paso: 'destino' })}>
                  Listo
                </button>
              ) : (
                <button type="button" className="boton boton--principal" onClick={() => ponerResultado(sugerida)}>
                  Ponerlo en {nombreCelda(sugerida.col, sugerida.fila)}
                </button>
              )}
              <button type="button" className="boton" onClick={() => setCalculo(null)}>
                Cancelar
              </button>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      <div className="notas__barra">
        <span className="notas__ref">{idAncla}</span>
        <input
          ref={entrada}
          className="notas__entrada"
          value={textoBarra}
          aria-label={`Contenido de ${idAncla}`}
          autoComplete="off"
          spellCheck={false}
          inputMode="text"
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

      <div ref={rejilla} className={`notas__rejilla ${calculo ? 'es-calculando' : ''}`} tabIndex={0} onKeyDown={teclaRejilla} role="grid" aria-label="Hoja de notas" aria-rowcount={filas} aria-colcount={columnas}>
        <div className="notas__lienzo">
          <table ref={tabla}>
            <thead>
              <tr>
                <th className="notas__esquina" aria-hidden="true" />
                {Array.from({ length: columnas }, (_, c) => (
                  <th key={c} scope="col" className={c >= rango.c1 && c <= rango.c2 ? 'es-activa' : ''}>
                    {letraColumna(c)}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {Array.from({ length: filas }, (_, f) => (
                <tr key={f}>
                  <th scope="row" className={f >= rango.f1 && f <= rango.f2 ? 'es-activa' : ''}>
                    {f + 1}
                  </th>
                  {Array.from({ length: columnas }, (_, c) => {
                    const id = nombreCelda(c, f)
                    const esAncla = c === ancla.col && f === ancla.fila
                    const r = resultados[id]
                    const enEdicion = esAncla && editando
                    const clase = [
                      'celda',
                      enRango(rango, c, f) && !calculo ? 'en-rango' : '',
                      esAncla && !calculo ? 'es-sel' : '',
                      enEdicion ? 'es-editando' : '',
                      r?.tipo === 'numero' && !enEdicion ? 'es-num' : '',
                      r?.tipo === 'error' && !enEdicion ? 'es-error' : '',
                      hoja[id]?.startsWith('=') ? 'es-formula' : '',
                      calculo?.ids.includes(id) ? 'en-calculo' : '',
                      arrastre?.destino && enRango(arrastre.destino, c, f) ? 'en-destino' : '',
                    ].join(' ')
                    return (
                      <td
                        key={c}
                        data-celda={id}
                        className={clase}
                        onPointerDown={(e) => tocarCelda(e, { col: c, fila: f })}
                        onPointerEnter={(e) => entrarCelda(e, { col: c, fila: f })}
                        onDoubleClick={() => empezar()}
                        aria-selected={enRango(rango, c, f)}
                        role="gridcell"
                      >
                        {enEdicion ? borrador : mostrarResultado(r)}
                      </td>
                    )
                  })}
                </tr>
              ))}
            </tbody>
          </table>

          {marco && !calculo && !editando && (
            <div className="notas__marco" style={{ left: marco.x, top: marco.y, width: marco.w, height: marco.h }}>
              <button
                type="button"
                // En la fila 1 o la columna A, la esquina de arriba/izquierda queda bajo los encabezados: se cambia de lado.
                className={`notas__agarre notas__agarre--mover ${rango.f1 === 0 && rango.c1 === 0 ? 'en-centro' : `${rango.f1 === 0 ? 'v-abajo' : ''} ${rango.c1 === 0 ? 'h-der' : ''}`}`}
                aria-label="Arrastra para mover"
                title="Arrastra para mover"
                onPointerDown={(e) => empezarArrastre(e, 'mover')}
                onPointerMove={moverArrastre}
                onPointerUp={soltarArrastre}
                onPointerCancel={() => setArrastre(null)}
              >
                ✥
              </button>
              <button
                type="button"
                className="notas__agarre notas__agarre--rellenar"
                aria-label="Arrastra para continuar la serie"
                title="Arrastra para continuar (5, 10 → 15, 20…)"
                onPointerDown={(e) => empezarArrastre(e, 'rellenar')}
                onPointerMove={moverArrastre}
                onPointerUp={soltarArrastre}
                onPointerCancel={() => setArrastre(null)}
              />
            </div>
          )}
        </div>
      </div>

      <p className="notas__ayuda">
        <strong>✥</strong> arrastra para mover · <strong>■</strong> arrastra para continuar la serie · escribe <code>500-250</code> y Enter para ver el resultado
      </p>

      <div className="notas__acciones">
        <button type="button" className="boton boton--agregar" onClick={() => crecer(10, 0)} disabled={filas >= MAX_FILAS}>
          + 10 filas
        </button>
        <button type="button" className="boton boton--agregar" onClick={() => crecer(0, 1)} disabled={columnas >= MAX_COLUMNAS}>
          + 1 columna
        </button>
      </div>
      </div>
      <ResumenMes />
      </div>
    </motion.section>
  )
}

/** "=A1*B1" → "= A1 × B1" para el aviso. */
function mostrarFormula(f: string): string {
  return f.replace(/\*/g, ' × ').replace(/\//g, ' ÷ ').replace(/\+/g, ' + ').replace(/-/g, ' − ')
}
