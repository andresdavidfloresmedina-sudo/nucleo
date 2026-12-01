import { AnimatePresence, motion } from 'framer-motion'
import { useId, useState } from 'react'
import { aISO, deISO, DIAS_SEMANA, fechaCorta, hoyISO, MESES } from '../lib/fechas'

interface Props {
  valor: string
  abierto: boolean
  onAbrir: (abierto: boolean) => void
  onElegir: (iso: string) => void
}

/** Campo de fecha con calendario propio desplegable (semana empieza en lunes). */
export function Calendario({ valor, abierto, onAbrir, onElegir }: Props) {
  const id = useId()
  const elegida = deISO(valor)
  const [mes, setMes] = useState({ a: elegida.getFullYear(), m: elegida.getMonth() })
  const hoy = hoyISO()

  const primero = new Date(mes.a, mes.m, 1)
  const huecos = (primero.getDay() + 6) % 7 // lunes = 0
  const diasMes = new Date(mes.a, mes.m + 1, 0).getDate()
  const celdas: (string | null)[] = [
    ...Array<null>(huecos).fill(null),
    ...Array.from({ length: diasMes }, (_, i) => aISO(new Date(mes.a, mes.m, i + 1))),
  ]

  const moverMes = (delta: number) => {
    const d = new Date(mes.a, mes.m + delta, 1)
    setMes({ a: d.getFullYear(), m: d.getMonth() })
  }

  const abrir = () => {
    if (!abierto) setMes({ a: elegida.getFullYear(), m: elegida.getMonth() })
    onAbrir(!abierto)
  }

  return (
    <div className={`campo ${abierto ? 'es-abierto' : ''}`}>
      <span className="campo__etiqueta" id={`${id}-et`}>
        Fecha
      </span>
      <button type="button" className="campo__control" aria-expanded={abierto} aria-labelledby={`${id}-et`} onClick={abrir}>
        <span>{fechaCorta(valor)}</span>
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
            <div className="calendario">
              <div className="calendario__cabeza">
                <button type="button" className="calendario__flecha" onClick={() => moverMes(-1)} aria-label="Mes anterior">
                  ‹
                </button>
                <span>
                  {MESES[mes.m]} {mes.a}
                </span>
                <button type="button" className="calendario__flecha" onClick={() => moverMes(1)} aria-label="Mes siguiente">
                  ›
                </button>
              </div>
              <div className="calendario__rejilla">
                {DIAS_SEMANA.map((d, i) => (
                  <span key={i} className="calendario__dia-semana">
                    {d}
                  </span>
                ))}
                {celdas.map((iso, i) =>
                  iso ? (
                    <button
                      key={iso}
                      type="button"
                      className={`calendario__dia ${iso === valor ? 'es-elegido' : ''} ${iso === hoy ? 'es-hoy' : ''}`}
                      onClick={() => {
                        onElegir(iso)
                        onAbrir(false)
                      }}
                      aria-label={iso}
                      aria-pressed={iso === valor}
                    >
                      {Number(iso.slice(8))}
                    </button>
                  ) : (
                    <span key={`h${i}`} />
                  ),
                )}
              </div>
              {valor !== hoy && (
                <button
                  type="button"
                  className="calendario__hoy"
                  onClick={() => {
                    onElegir(hoy)
                    onAbrir(false)
                  }}
                >
                  Volver a hoy
                </button>
              )}
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  )
}
