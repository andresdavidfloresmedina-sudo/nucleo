import { AnimatePresence, motion } from 'framer-motion'
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { FormMovimiento } from '../components/FormMovimiento'
import { Hoja } from '../components/Hoja'
import { useDatos, type DatosNucleo, type Movimiento } from '../data'
import { ESTILO_TIPO } from '../lib/estiloTipos'
import { etiquetaDia } from '../lib/fechas'
import { formatMonto } from '../lib/formato'

const CLAVE_SCROLL = 'nucleo:scroll-movimientos'

const leerScroll = () => {
  try {
    return Number(localStorage.getItem(CLAVE_SCROLL)) || 0
  } catch {
    return 0
  }
}

/** Recuerda dónde te quedaste, aunque cierres la app. */
function useMemoriaScroll(listo: boolean) {
  const restaurado = useRef(false) // hasta que no se restaure, no se guarda nada
  const iniciado = useRef(false)

  useEffect(() => {
    if (!listo || iniciado.current) return
    iniciado.current = true
    const y = leerScroll()
    // La lista tarda unos cuadros en medir su altura final: reintenta hasta llegar (máx. ~1 s).
    let intentos = 0
    let raf = 0
    const intentar = () => {
      window.scrollTo({ top: y, behavior: 'instant' })
      if (Math.abs(window.scrollY - y) > 2 && intentos++ < 60) raf = requestAnimationFrame(intentar)
      else restaurado.current = true
    }
    raf = requestAnimationFrame(intentar)
    return () => {
      cancelAnimationFrame(raf)
      if (!restaurado.current) iniciado.current = false
    }
  }, [listo])

  useEffect(() => {
    let pendiente = 0
    const alDesplazar = () => {
      if (!restaurado.current || pendiente) return
      pendiente = requestAnimationFrame(() => {
        pendiente = 0
        try {
          localStorage.setItem(CLAVE_SCROLL, String(Math.round(window.scrollY)))
        } catch {
          /* sin almacenamiento: no pasa nada */
        }
      })
    }
    window.addEventListener('scroll', alDesplazar, { passive: true })
    return () => {
      window.removeEventListener('scroll', alDesplazar)
      cancelAnimationFrame(pendiente)
    }
  }, [])
}

/** Título cuando no hay descripción: "Para Bici", "Abono a Préstamo de mamá", "Gasto"… */
function titulo(m: Movimiento, datos: DatosNucleo): string {
  if (m.descripcion) return m.descripcion
  if (m.tipo === 'Ahorro') return `Para ${datos.metas.find((x) => x.id === m.metaId)?.nombre ?? 'una meta'}`
  if (m.tipo === 'Deuda') return `Abono a ${datos.deudas.find((x) => x.id === m.deudaId)?.nombre ?? 'una deuda'}`
  return m.tipo
}

function subtitulo(m: Movimiento, datos: DatosNucleo): string {
  if (m.tipo === 'Ahorro') return `Ahorro → ${datos.metas.find((x) => x.id === m.metaId)?.nombre ?? 'meta borrada'} · ${m.metodo}`
  if (m.tipo === 'Deuda') return `Abono → ${datos.deudas.find((x) => x.id === m.deudaId)?.nombre ?? 'deuda borrada'} · ${m.metodo}`
  return `${m.tipo} · ${m.metodo}`
}

export function Movimientos() {
  const datos = useDatos()
  // `hoja` se conserva al cerrar para que el contenido no desaparezca durante la animación.
  const [hoja, setHoja] = useState<{ editando?: Movimiento; clave: number }>({ clave: 0 })
  const [abierta, setAbierta] = useState(false)
  const abrir = (editando?: Movimiento) => {
    setHoja((h) => ({ editando, clave: h.clave + 1 }))
    setAbierta(true)
  }
  const cerrar = useCallback(() => setAbierta(false), [])
  useMemoriaScroll(!!datos)

  const dias = useMemo(() => {
    if (!datos) return []
    const orden = [...datos.movimientos].sort((a, b) => b.fecha.localeCompare(a.fecha) || b.createdAt - a.createdAt)
    const grupos: { fecha: string; movs: Movimiento[] }[] = []
    for (const m of orden) {
      const ultimo = grupos[grupos.length - 1]
      if (ultimo?.fecha === m.fecha) ultimo.movs.push(m)
      else grupos.push({ fecha: m.fecha, movs: [m] })
    }
    return grupos
  }, [datos])

  return (
    <motion.section className="movs" initial={{ opacity: 0, y: 24 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: 24, transition: { duration: 0.2 } }} transition={{ duration: 0.35 }}>
      <header className="movs__cabeza">
        <h2>Movimientos</h2>
        {datos && <span>{datos.movimientos.length} en total</span>}
      </header>

      {datos && dias.length === 0 && (
        <div className="movs__vacio">
          <p>Aún no hay movimientos.</p>
          <p>Toca el botón + para agregar el primero.</p>
        </div>
      )}

      {datos && (
        <ol className="linea">
          {dias.map(({ fecha, movs }) => (
            <li key={fecha} className="linea__dia">
              <h3 className="linea__fecha">{etiquetaDia(fecha)}</h3>
              <ul className="linea__lista">
                <AnimatePresence initial={false}>
                  {movs.map((m) => {
                    const e = ESTILO_TIPO[m.tipo]
                    return (
                      <motion.li key={m.id} initial={{ opacity: 0, scale: 0.95 }} animate={{ opacity: 1, scale: 1 }} exit={{ opacity: 0, x: -40 }}>
                        <button type="button" className="mov" style={{ '--color-tipo': e.color } as React.CSSProperties} onClick={() => abrir(m)}>
                          <span className="mov__icono" aria-hidden="true">
                            {e.icono}
                          </span>
                          <span className="mov__texto">
                            <span className="mov__desc">{titulo(m, datos)}</span>
                            <span className="mov__sub">{subtitulo(m, datos)}</span>
                          </span>
                          <span className={`mov__monto ${m.tipo === 'Ingreso' ? 'es-ingreso' : ''}`}>
                            {e.signo}
                            {formatMonto(m.monto)}
                          </span>
                        </button>
                      </motion.li>
                    )
                  })}
                </AnimatePresence>
              </ul>
            </li>
          ))}
        </ol>
      )}

      {createPortal(
      <motion.button
        type="button"
        className="fab"
        aria-label="Nuevo movimiento"
        onClick={() => abrir()}
        initial={{ scale: 0, rotate: -90 }}
        animate={{ scale: 1, rotate: 0 }}
        whileHover={{ scale: 1.08 }}
        whileTap={{ scale: 0.92 }}
        transition={{ type: 'spring', stiffness: 300, damping: 20 }}
      >
        +
      </motion.button>,
      document.body,
      )}

      {datos && (
        <Hoja abierta={abierta} onCerrar={cerrar} etiqueta={hoja.editando ? 'Editar movimiento' : 'Nuevo movimiento'} titulo={hoja.editando ? 'Editar movimiento' : 'Nuevo movimiento'}>
          <FormMovimiento key={hoja.clave} datos={datos} editando={hoja.editando} onListo={cerrar} />
        </Hoja>
      )}
    </motion.section>
  )
}
