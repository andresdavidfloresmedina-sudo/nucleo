import { animate, useReducedMotion } from 'framer-motion'
import { useEffect, useRef } from 'react'
import { partesMonto } from '../lib/formato'

/**
 * Número grande que "cuenta" hasta su valor. En rojo si es negativo.
 * La cuenta escribe directo en el DOM (sin setState por cuadro): con cinco montos contando a la vez,
 * re-renderizar React 60 veces por segundo hacía tropezar la entrada al Dashboard en el celular.
 */
export function Monto({ valor, retraso = 0, className = '' }: { valor: number; retraso?: number; className?: string }) {
  const reducido = !!useReducedMotion()
  const actual = useRef(reducido ? valor : 0)
  const cifraRef = useRef<HTMLSpanElement>(null)
  const signoRef = useRef<HTMLSpanElement>(null)

  useEffect(() => {
    const pintar = (v: number) => {
      const { negativo, cifra } = partesMonto(Math.round(v * 100) / 100)
      if (cifraRef.current) cifraRef.current.textContent = cifra
      if (signoRef.current) signoRef.current.hidden = !negativo
    }
    if (reducido) {
      actual.current = valor
      pintar(valor)
      return
    }
    const control = animate(actual.current, valor, {
      duration: 1.3,
      delay: retraso,
      ease: [0.16, 1, 0.3, 1],
      onUpdate: (v) => {
        actual.current = v
        pintar(v)
      },
    })
    return () => control.stop()
  }, [valor, retraso, reducido])

  // Lo que React pinta al montar; de ahí en adelante el efecto actualiza el texto.
  const inicial = partesMonto(reducido ? valor : 0)
  return (
    <span className={`monto ${valor < 0 ? 'monto--negativo' : ''} ${className}`}>
      <span ref={signoRef} className="monto__signo" hidden={!inicial.negativo}>
        -
      </span>
      <span className="monto__peso">$</span>
      <span ref={cifraRef}>{inicial.cifra}</span>
    </span>
  )
}
