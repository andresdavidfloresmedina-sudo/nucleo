import { AnimatePresence, motion } from 'framer-motion'
import { useId, type ReactNode } from 'react'

export interface Opcion<T extends string> {
  valor: T
  texto: string
  detalle?: string
  color?: string
}

interface Props<T extends string> {
  etiqueta: string
  valor: T | undefined
  opciones: Opcion<T>[]
  abierto: boolean
  onAbrir: (abierto: boolean) => void
  onElegir: (valor: T) => void
  vacio?: ReactNode
}

/** Desplegable propio (sin <select> nativo). Se abre en línea, empujando el contenido, para no cortarse dentro de la hoja. */
export function Desplegable<T extends string>({ etiqueta, valor, opciones, abierto, onAbrir, onElegir, vacio = 'Elige…' }: Props<T>) {
  const id = useId()
  const actual = opciones.find((o) => o.valor === valor)

  return (
    <div className={`campo ${abierto ? 'es-abierto' : ''}`}>
      <span className="campo__etiqueta" id={`${id}-et`}>
        {etiqueta}
      </span>
      <button
        type="button"
        className="campo__control"
        aria-haspopup="listbox"
        aria-expanded={abierto}
        aria-labelledby={`${id}-et`}
        onClick={() => onAbrir(!abierto)}
      >
        {actual?.color && <span className="campo__punto" style={{ background: actual.color }} />}
        <span className={actual ? '' : 'campo__vacio'}>{actual ? actual.texto : vacio}</span>
        <motion.span className="campo__flecha" animate={{ rotate: abierto ? 180 : 0 }} aria-hidden="true">
          ▾
        </motion.span>
      </button>
      <AnimatePresence initial={false}>
        {abierto && (
          <motion.div
            className="campo__lista-envoltura"
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: 'auto', opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            transition={{ duration: 0.22, ease: [0.2, 0.8, 0.2, 1] }}
          >
            <div className="campo__lista" role="listbox" aria-labelledby={`${id}-et`}>
              {opciones.map((o) => (
                <button
                  key={o.valor}
                  type="button"
                  role="option"
                  aria-selected={o.valor === valor}
                  className={`campo__opcion ${o.valor === valor ? 'es-elegida' : ''}`}
                  onClick={() => {
                    onElegir(o.valor)
                    onAbrir(false)
                  }}
                >
                  {o.color && <span className="campo__punto" style={{ background: o.color }} />}
                  <span>{o.texto}</span>
                  {o.detalle && <span className="campo__detalle">{o.detalle}</span>}
                </button>
              ))}
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  )
}
