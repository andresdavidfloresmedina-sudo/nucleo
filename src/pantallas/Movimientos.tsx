import { AnimatePresence, motion, useIsPresent } from 'framer-motion'
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { FormMovimiento } from '../components/FormMovimiento'
import { Hoja } from '../components/Hoja'
import { useDatos, type DatosNucleo, type Movimiento } from '../data'
import { Calendario } from '../components/Calendario'
import { ESTILO_TIPO } from '../lib/estiloTipos'
import { etiquetaDia, hoyISO } from '../lib/fechas'
import { formatMonto } from '../lib/formato'
import { SALIDA } from '../lib/transiciones'

const CLAVE_SCROLL = 'nucleo:scroll-movimientos'

const leerScroll = () => {
  try {
    return Number(localStorage.getItem(CLAVE_SCROLL)) || 0
  } catch {
    return 0
  }
}

/**
 * Recuerda dónde te quedaste, aunque cierres la app.
 * Mientras hay un filtro de día no guarda nada (esa lista es corta y no es "tu lugar").
 */
function useMemoriaScroll(listo: boolean, filtrando: boolean) {
  const filtrandoRef = useRef(filtrando)
  useEffect(() => {
    filtrandoRef.current = filtrando
  }, [filtrando])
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
      if (!restaurado.current || pendiente || filtrandoRef.current) return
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
  const presente = useIsPresent()
  // Filtro por día: null = todos. Solo vive mientras estás en esta pantalla.
  const [filtro, setFiltro] = useState<string | null>(null)
  const [calendarioAbierto, setCalendarioAbierto] = useState(false)
  useMemoriaScroll(!!datos, filtro !== null)

  const elegirDia = (iso: string | null) => {
    setFiltro(iso)
    window.scrollTo({ top: 0, behavior: 'instant' })
  }

  const diasConMovs = useMemo(() => new Set(datos?.movimientos.map((m) => m.fecha)), [datos])

  const dias = useMemo(() => {
    if (!datos) return []
    const lista = filtro ? datos.movimientos.filter((m) => m.fecha === filtro) : datos.movimientos
    const orden = [...lista].sort((a, b) => b.fecha.localeCompare(a.fecha) || b.createdAt - a.createdAt)
    const grupos: { fecha: string; movs: Movimiento[] }[] = []
    for (const m of orden) {
      const ultimo = grupos[grupos.length - 1]
      if (ultimo?.fecha === m.fecha) ultimo.movs.push(m)
      else grupos.push({ fecha: m.fecha, movs: [m] })
    }
    return grupos
  }, [datos, filtro])

  // Totales del día filtrado: lo que entró y lo que salió (gastos, ahorros y abonos).
  const delDia = useMemo(() => {
    if (!filtro) return null
    const movs = dias.flatMap((d) => d.movs)
    const entro = movs.filter((m) => m.tipo === 'Ingreso').reduce((s, m) => s + m.monto, 0)
    return { n: movs.length, entro, salio: movs.reduce((s, m) => s + m.monto, 0) - entro }
  }, [dias, filtro])

  return (
    <motion.section className="movs" initial={{ opacity: 0, y: 24 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: 24, transition: { duration: SALIDA } }} transition={{ duration: 0.35 }}>
      <header className="movs__cabeza">
        <h2>Movimientos</h2>
        {datos && <span>{datos.movimientos.length} en total</span>}
      </header>

      {datos && datos.movimientos.length > 0 && (
        <div className="movs__filtro">
          <Calendario
            etiqueta="Filtrar por día"
            valor={filtro ?? hoyISO()}
            texto={filtro ? undefined : 'Todos los días'}
            abierto={calendarioAbierto}
            onAbrir={setCalendarioAbierto}
            onElegir={elegirDia}
            marcados={diasConMovs}
          />
          {filtro && (
            <button type="button" className="movs__quitar-filtro" onClick={() => elegirDia(null)}>
              ✕ Ver todos
            </button>
          )}
        </div>
      )}

      {delDia && (
        <p className="movs__dia-resumen">
          <span>
            {delDia.n} {delDia.n === 1 ? 'movimiento' : 'movimientos'}
          </span>
          {delDia.entro > 0 && (
            <span>
              Entró <span className="entro">+{formatMonto(delDia.entro)}</span>
            </span>
          )}
          {delDia.salio > 0 && (
            <span>
              Salió <span className="salio">−{formatMonto(delDia.salio)}</span>
            </span>
          )}
        </p>
      )}

      {datos && filtro && dias.length === 0 && (
        <div className="movs__vacio movs__vacio--dia">
          <p>Ese día no hay movimientos.</p>
          <p>Elige otro día (los que tienen un puntito sí tienen) o toca “Ver todos”.</p>
        </div>
      )}

      {datos && !filtro && dias.length === 0 && (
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
        // Vive en un portal (fuera de la sección), así que no hereda su salida:
        // con useIsPresent se desvanece a la par de la lista al ir a otra pantalla.
        style={{ pointerEvents: presente ? 'auto' : 'none' }}
        initial={{ scale: 0, rotate: -90, opacity: 1 }}
        animate={presente ? { scale: 1, rotate: 0, opacity: 1 } : { scale: 0.6, opacity: 0, transition: { duration: SALIDA } }}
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
