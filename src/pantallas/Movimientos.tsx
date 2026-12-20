import { AnimatePresence, motion, useIsPresent } from 'framer-motion'
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { FormMovimiento } from '../components/FormMovimiento'
import { Hoja } from '../components/Hoja'
import { HojaFiltros } from '../components/HojaFiltros'
import { IconoFiltro, IconoLupa } from '../components/Iconos'
import { useDatos, type DatosNucleo, type Movimiento } from '../data'
import { ESTILO_TIPO } from '../lib/estiloTipos'
import { etiquetaDia, fechaCorta, hoyISO } from '../lib/fechas'
import { contarActivos, filtrar, SIN_FILTROS, totales, type Filtros } from '../lib/filtros'
import { formatMonto } from '../lib/formato'
import { SALIDA } from '../lib/transiciones'

const NOMBRE_PERIODO = { hoy: 'Hoy', semana: 'Esta semana', mes: 'Este mes' } as const

/** Chips de lo que está filtrado, cada uno con lo que hay que quitar al tocarlo. */
function chipsActivos(f: Filtros, datos: DatosNucleo): { clave: string; texto: string; sin: Filtros }[] {
  const chips: { clave: string; texto: string; sin: Filtros }[] = []
  if (f.periodo === 'dia' && f.dia) chips.push({ clave: 'dia', texto: fechaCorta(f.dia), sin: { ...f, periodo: 'todo', dia: null } })
  else if (f.periodo !== 'todo' && f.periodo !== 'dia') chips.push({ clave: 'periodo', texto: NOMBRE_PERIODO[f.periodo], sin: { ...f, periodo: 'todo' } })
  for (const t of f.tipos) chips.push({ clave: `t-${t}`, texto: t, sin: { ...f, tipos: f.tipos.filter((x) => x !== t) } })
  for (const m of f.metodos) chips.push({ clave: `m-${m}`, texto: m, sin: { ...f, metodos: f.metodos.filter((x) => x !== m) } })
  for (const id of f.metas) chips.push({ clave: `meta-${id}`, texto: datos.metas.find((x) => x.id === id)?.nombre ?? 'Meta', sin: { ...f, metas: f.metas.filter((x) => x !== id) } })
  for (const id of f.deudas) chips.push({ clave: `deuda-${id}`, texto: datos.deudas.find((x) => x.id === id)?.nombre ?? 'Deuda', sin: { ...f, deudas: f.deudas.filter((x) => x !== id) } })
  return chips
}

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
/** Nombres de metas y deudas por id (se arma una vez por cambio de datos, en vez de buscar en la lista por cada tarjeta). */
interface Nombres {
  metas: Map<string, string>
  deudas: Map<string, string>
}
const nombresDe = (datos: DatosNucleo): Nombres => ({ metas: new Map(datos.metas.map((x) => [x.id, x.nombre])), deudas: new Map(datos.deudas.map((x) => [x.id, x.nombre])) })

function titulo(m: Movimiento, n: Nombres): string {
  if (m.descripcion) return m.descripcion
  if (m.tipo === 'Ahorro') return `Para ${(m.metaId && n.metas.get(m.metaId)) || 'una meta'}`
  if (m.tipo === 'Deuda') return `Abono a ${(m.deudaId && n.deudas.get(m.deudaId)) || 'una deuda'}`
  return m.tipo
}

function subtitulo(m: Movimiento, n: Nombres): string {
  if (m.tipo === 'Ahorro') return `Ahorro → ${(m.metaId && n.metas.get(m.metaId)) || 'meta borrada'} · ${m.metodo}`
  if (m.tipo === 'Deuda') return `Abono → ${(m.deudaId && n.deudas.get(m.deudaId)) || 'deuda borrada'} · ${m.metodo}`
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
  // Filtros y búsqueda: solo viven mientras estás en esta pantalla (no se guardan).
  const [filtros, setFiltros] = useState<Filtros>(SIN_FILTROS)
  const [busqueda, setBusqueda] = useState('')
  const [lupaAbierta, setLupaAbierta] = useState(false)
  const [hojaFiltros, setHojaFiltros] = useState(false)
  const nActivos = contarActivos(filtros)
  const filtrando = nActivos > 0 || busqueda.trim() !== ''
  useMemoriaScroll(!!datos, filtrando)

  const cambiarFiltros = (f: Filtros) => {
    setFiltros(f)
    window.scrollTo({ top: 0, behavior: 'instant' })
  }
  const cerrarLupa = () => {
    setBusqueda('')
    setLupaAbierta(false)
  }

  const diasConMovs = useMemo(() => new Set(datos?.movimientos.map((m) => m.fecha)), [datos])
  const nombres = useMemo(() => (datos ? nombresDe(datos) : { metas: new Map<string, string>(), deudas: new Map<string, string>() }), [datos])

  const visibles = useMemo(
    () => (datos ? filtrar(datos.movimientos, filtros, busqueda, hoyISO(), (m) => titulo(m, nombres)) : []),
    [datos, filtros, busqueda, nombres],
  )

  const dias = useMemo(() => {
    if (!datos) return []
    const orden = [...visibles].sort((a, b) => b.fecha.localeCompare(a.fecha) || b.createdAt - a.createdAt)
    const grupos: { fecha: string; movs: Movimiento[] }[] = []
    for (const m of orden) {
      const ultimo = grupos[grupos.length - 1]
      if (ultimo?.fecha === m.fecha) ultimo.movs.push(m)
      else grupos.push({ fecha: m.fecha, movs: [m] })
    }
    return grupos
  }, [datos, visibles])

  // Lo que entró y lo que salió (gastos, ahorros y abonos) de lo filtrado.
  const resumen = useMemo(() => (filtrando ? totales(visibles) : null), [filtrando, visibles])
  const chips = datos ? chipsActivos(filtros, datos) : []

  return (
    <motion.section className="movs" initial={{ opacity: 0, y: 24 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: 24, transition: { duration: SALIDA } }} transition={{ duration: 0.35 }}>
      <header className="movs__cabeza">
        <div>
          <h2>Movimientos</h2>
          {datos && <span className="movs__total">{datos.movimientos.length} en total</span>}
        </div>
        {datos && datos.movimientos.length > 0 && (
          <div className="movs__acciones">
            <motion.button
              type="button"
              className={`boton-redondo ${lupaAbierta ? 'es-activo' : ''}`}
              aria-label={lupaAbierta ? 'Cerrar búsqueda' : 'Buscar por descripción'}
              aria-pressed={lupaAbierta}
              onClick={() => (lupaAbierta ? cerrarLupa() : setLupaAbierta(true))}
              whileTap={{ scale: 0.9 }}
            >
              <IconoLupa />
            </motion.button>
            <motion.button type="button" className="boton-redondo" aria-label={`Filtrar${nActivos ? ` (${nActivos} activos)` : ''}`} onClick={() => setHojaFiltros(true)} whileTap={{ scale: 0.9 }}>
              <IconoFiltro />
              {nActivos > 0 && <span className="boton-redondo__numero">{nActivos}</span>}
            </motion.button>
          </div>
        )}
      </header>

      <AnimatePresence initial={false}>
        {lupaAbierta && (
          <motion.div key="lupa" className="movs__busqueda" initial={{ height: 0, opacity: 0 }} animate={{ height: 'auto', opacity: 1 }} exit={{ height: 0, opacity: 0 }}>
            <label className="busqueda">
              <IconoLupa />
              <input
                autoFocus
                value={busqueda}
                onChange={(e) => setBusqueda(e.target.value)}
                onKeyDown={(e) => e.key === 'Escape' && cerrarLupa()}
                placeholder="Buscar por descripción…"
                aria-label="Buscar por descripción"
                enterKeyHint="search"
              />
              {busqueda && (
                <button type="button" className="busqueda__borrar" aria-label="Borrar búsqueda" onClick={() => setBusqueda('')}>
                  ✕
                </button>
              )}
            </label>
          </motion.div>
        )}
      </AnimatePresence>

      {chips.length > 0 && (
        <div className="movs__chips">
          {chips.map((c) => (
            <button key={c.clave} type="button" className="filtro-activo" onClick={() => cambiarFiltros(c.sin)} aria-label={`Quitar filtro ${c.texto}`}>
              {c.texto} <span aria-hidden="true">✕</span>
            </button>
          ))}
          {chips.length > 1 && (
            <button type="button" className="filtro-activo filtro-activo--todo" onClick={() => cambiarFiltros(SIN_FILTROS)}>
              Quitar todo
            </button>
          )}
        </div>
      )}

      {resumen && (
        <p className="movs__dia-resumen">
          <span>
            {resumen.n} {resumen.n === 1 ? 'movimiento' : 'movimientos'}
          </span>
          {resumen.entro > 0 && (
            <span>
              Entró <span className="entro">+{formatMonto(resumen.entro)}</span>
            </span>
          )}
          {resumen.salio > 0 && (
            <span>
              Salió <span className="salio">−{formatMonto(resumen.salio)}</span>
            </span>
          )}
        </p>
      )}

      {datos && filtrando && dias.length === 0 && (
        <div className="movs__vacio movs__vacio--dia">
          <p>No hay movimientos con eso.</p>
          <p>Prueba con otra palabra o quita algún filtro.</p>
        </div>
      )}

      {datos && datos.movimientos.length === 0 && (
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
                      <motion.li key={m.id} initial={{ opacity: 0, scale: 0.95 }} animate={{ opacity: 1, scale: 1 }} exit={{ opacity: 0, x: -40, transition: { duration: SALIDA } }}>
                        <button type="button" className="mov" style={{ '--color-tipo': e.color } as React.CSSProperties} onClick={() => abrir(m)}>
                          <span className="mov__icono" aria-hidden="true">
                            {e.icono}
                          </span>
                          <span className="mov__texto">
                            <span className="mov__desc">{titulo(m, nombres)}</span>
                            <span className="mov__sub">{subtitulo(m, nombres)}</span>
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
        <HojaFiltros
          abierta={hojaFiltros}
          onCerrar={() => setHojaFiltros(false)}
          filtros={filtros}
          onCambiar={cambiarFiltros}
          datos={datos}
          resultados={visibles.length}
          diasConMovs={diasConMovs}
        />
      )}

      {datos && (
        <Hoja abierta={abierta} onCerrar={cerrar} etiqueta={hoja.editando ? 'Editar movimiento' : 'Nuevo movimiento'} titulo={hoja.editando ? 'Editar movimiento' : 'Nuevo movimiento'}>
          <FormMovimiento key={hoja.clave} datos={datos} editando={hoja.editando} onListo={cerrar} />
        </Hoja>
      )}
    </motion.section>
  )
}
