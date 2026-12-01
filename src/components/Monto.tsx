import { animate, useReducedMotion } from 'framer-motion'
import { useEffect, useRef, useState } from 'react'
import { partesMonto } from '../lib/formato'

/** Número grande que "cuenta" hasta su valor. En rojo si es negativo. */
export function Monto({ valor, retraso = 0, className = '' }: { valor: number; retraso?: number; className?: string }) {
  const reducido = useReducedMotion()
  const [mostrado, setMostrado] = useState(reducido ? valor : 0)
  const actual = useRef(mostrado)

  useEffect(() => {
    if (reducido) return
    const control = animate(actual.current, valor, {
      duration: 1.3,
      delay: retraso,
      ease: [0.16, 1, 0.3, 1],
      onUpdate: (v) => {
        actual.current = v
        setMostrado(v)
      },
    })
    return () => control.stop()
  }, [valor, retraso, reducido])

  const { negativo, cifra } = partesMonto(reducido ? valor : Math.round(mostrado * 100) / 100)
  return (
    <span className={`monto ${valor < 0 ? 'monto--negativo' : ''} ${className}`}>
      {negativo && <span className="monto__signo">-</span>}
      <span className="monto__peso">$</span>
      {cifra}
    </span>
  )
}
