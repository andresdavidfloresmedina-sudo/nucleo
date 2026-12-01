// Herramientas del mini-Excel de Notas: rangos, mover celdas, rellenar series,
// armar fórmulas con botones y "500-250" → resultado sin escribir "=".
import { aNumero, evaluarHoja, nombreCelda, separarRef } from './formulas'

export interface Pos {
  col: number
  fila: number
}

export interface Rango {
  c1: number
  f1: number
  c2: number
  f2: number
}

export const rangoDe = (a: Pos, b: Pos): Rango => ({
  c1: Math.min(a.col, b.col),
  f1: Math.min(a.fila, b.fila),
  c2: Math.max(a.col, b.col),
  f2: Math.max(a.fila, b.fila),
})

export const enRango = (r: Rango, col: number, fila: number) => col >= r.c1 && col <= r.c2 && fila >= r.f1 && fila <= r.f2

export const tamRango = (r: Rango) => (r.c2 - r.c1 + 1) * (r.f2 - r.f1 + 1)

/** Ids del rango, fila por fila: A1, B1, A2, B2… */
export function idsDeRango(r: Rango): string[] {
  const ids: string[] = []
  for (let f = r.f1; f <= r.f2; f++) for (let c = r.c1; c <= r.c2; c++) ids.push(nombreCelda(c, f))
  return ids
}

export const textoRango = (r: Rango) => (tamRango(r) === 1 ? nombreCelda(r.c1, r.f1) : `${nombreCelda(r.c1, r.f1)}:${nombreCelda(r.c2, r.f2)}`)

// ── Referencias dentro de fórmulas ─────────────────

const REF = /(?<![A-Za-z0-9])([A-Za-z]{1,3})(\d{1,5})(?![A-Za-z0-9(])/g

/** Cambia cada referencia (A1, B7…) de una fórmula. Las que quedan fuera de la hoja se vuelven #REF (→ #ERROR). */
export function cambiarRefs(texto: string, fn: (p: Pos) => Pos): string {
  if (!texto.startsWith('=')) return texto
  return (
    '=' +
    texto.slice(1).replace(REF, (m) => {
      const p = separarRef(m)
      if (!p) return m
      const q = fn(p)
      return q.col < 0 || q.fila < 0 ? '#REF' : nombreCelda(q.col, q.fila)
    })
  )
}

/** Copiar una fórmula a otra celda: las referencias se recorren igual (como en Excel). */
export const desplazarFormula = (texto: string, dc: number, df: number) => cambiarRefs(texto, (p) => ({ col: p.col + dc, fila: p.fila + df }))

// ── Escribir "500-250" sin "=" ─────────────────────

/**
 * Lo que se guarda al escribir en una celda. Si es una cuenta de puros números
 * ("500-250", "3 x 4", "100÷4", "2,500 + 300"), se guarda como fórmula para que
 * la celda muestre el resultado (y al editarla se vea la cuenta).
 */
export function normalizarEntrada(texto: string): string {
  const t = texto.trim()
  if (t === '' || t.startsWith('=') || aNumero(t) !== null) return t
  if (!/^[\d\s.,+\-*/x×÷()]+$/i.test(t) || !/[\d)]\s*[+\-*/x×÷]\s*[\d(.]/i.test(t)) return t
  const formula = '=' + t.replace(/,/g, '').replace(/[x×]/gi, '*').replace(/÷/g, '/')
  return evaluarHoja({ X: formula }).X.tipo === 'numero' ? formula : t
}

// ── Mover un bloque de celdas (arrastrar y soltar) ─

/** Cambios para mover el rango `r` `dc` columnas y `df` filas. Las fórmulas que apuntaban ahí se actualizan. */
export function moverCeldas(celdas: Record<string, string>, r: Rango, dc: number, df: number): Record<string, string> {
  if (dc === 0 && df === 0) return {}
  const mapa = (p: Pos) => (enRango(r, p.col, p.fila) ? { col: p.col + dc, fila: p.fila + df } : p)
  const destino: Rango = { c1: r.c1 + dc, f1: r.f1 + df, c2: r.c2 + dc, f2: r.f2 + df }
  const cambios: Record<string, string> = {}

  // 1) Las demás fórmulas de la hoja siguen apuntando a los datos movidos.
  for (const [id, valor] of Object.entries(celdas)) {
    const p = separarRef(id)
    if (!p || enRango(r, p.col, p.fila) || enRango(destino, p.col, p.fila)) continue
    const nuevo = cambiarRefs(valor, mapa)
    if (nuevo !== valor) cambios[id] = nuevo
  }
  // 2) Vaciar el origen y 3) escribir el destino.
  for (const id of idsDeRango(r)) cambios[id] = ''
  for (let f = r.f1; f <= r.f2; f++)
    for (let c = r.c1; c <= r.c2; c++) {
      const valor = celdas[nombreCelda(c, f)] ?? ''
      cambios[nombreCelda(c + dc, f + df)] = cambiarRefs(valor, mapa)
    }
  return cambios
}

// ── Rellenar series (jalar el cuadrito de la esquina) ─

const formatear = (n: number) => String(Math.round(n * 1e10) / 1e10)

/** Genera el valor k-ésimo (k puede ser negativo o pasarse del final) a partir de una lista de origen. */
function generador(origen: string[]): (k: number, desplazar: (texto: string, pasos: number) => string) => string {
  const n = origen.length
  const nums = origen.map((v) => (v.startsWith('=') ? null : aNumero(v)))

  // Números: 5, 10 → 15, 20…  (uno solo se copia, como en Excel)
  if (n >= 2 && nums.every((x) => x !== null)) {
    const xs = nums as number[]
    const paso = (xs[n - 1] - xs[0]) / (n - 1)
    return (k) => formatear(xs[0] + paso * k)
  }

  // Texto que termina en número: "Semana 1" → "Semana 2"…
  const partes = origen.map((v) => /^(.*?)(\d+)$/.exec(v))
  if (!origen.some((v) => v.startsWith('=')) && partes.every((p) => p && p[1] === partes[0]![1] && p[1] !== '')) {
    const ns = partes.map((p) => Number(p![2]))
    const paso = n >= 2 ? (ns[n - 1] - ns[0]) / (n - 1) : 1
    return (k) => `${partes[0]![1]}${Math.round(ns[0] + paso * k)}`
  }

  // Lo demás se repite en ciclo; las fórmulas se recorren.
  return (k, desplazar) => {
    const i = ((k % n) + n) % n
    return desplazar(origen[i], k - i)
  }
}

/** Cambios para extender `origen` hasta cubrir `destino` (que lo contiene y crece hacia un solo lado). */
export function rellenar(celdas: Record<string, string>, origen: Rango, destino: Rango): Record<string, string> {
  const cambios: Record<string, string> = {}
  const v = (c: number, f: number) => celdas[nombreCelda(c, f)] ?? ''
  const vertical = destino.f1 !== origen.f1 || destino.f2 !== origen.f2

  if (vertical) {
    for (let c = origen.c1; c <= origen.c2; c++) {
      const fuente = Array.from({ length: origen.f2 - origen.f1 + 1 }, (_, i) => v(c, origen.f1 + i))
      const gen = generador(fuente)
      for (let f = destino.f1; f <= destino.f2; f++) {
        if (f >= origen.f1 && f <= origen.f2) continue
        cambios[nombreCelda(c, f)] = gen(f - origen.f1, (t, pasos) => desplazarFormula(t, 0, pasos))
      }
    }
  } else {
    for (let f = origen.f1; f <= origen.f2; f++) {
      const fuente = Array.from({ length: origen.c2 - origen.c1 + 1 }, (_, i) => v(origen.c1 + i, f))
      const gen = generador(fuente)
      for (let c = destino.c1; c <= destino.c2; c++) {
        if (c >= origen.c1 && c <= origen.c2) continue
        cambios[nombreCelda(c, f)] = gen(c - origen.c1, (t, pasos) => desplazarFormula(t, pasos, 0))
      }
    }
  }
  return cambios
}

/** Hacia dónde crece el relleno según la celda bajo el dedo. null = no se salió del origen. */
export function destinoRelleno(origen: Rango, p: Pos): Rango | null {
  const abajo = p.fila - origen.f2
  const arriba = origen.f1 - p.fila
  const derecha = p.col - origen.c2
  const izquierda = origen.c1 - p.col
  const max = Math.max(abajo, arriba, derecha, izquierda)
  if (max <= 0) return null
  if (max === abajo) return { ...origen, f2: p.fila }
  if (max === arriba) return { ...origen, f1: p.fila }
  if (max === derecha) return { ...origen, c2: p.col }
  return { ...origen, c1: p.col }
}

// ── Fórmulas con botones ───────────────────────────

export type Operacion = 'suma' | 'resta' | 'multiplica' | 'divide' | 'promedio'

export const OPERACIONES: { op: Operacion; simbolo: string; nombre: string }[] = [
  { op: 'suma', simbolo: '+', nombre: 'Sumar' },
  { op: 'resta', simbolo: '−', nombre: 'Restar' },
  { op: 'multiplica', simbolo: '×', nombre: 'Multiplicar' },
  { op: 'divide', simbolo: '÷', nombre: 'Dividir' },
  { op: 'promedio', simbolo: 'x̄', nombre: 'Promedio' },
]

/** Arma la fórmula para las celdas elegidas (en el orden en que se eligieron). `rango` = si salieron de un rectángulo. */
export function construirFormula(op: Operacion, ids: string[], rango?: Rango): string {
  if (ids.length === 0) return ''
  const comoRango = rango && tamRango(rango) >= 2 ? textoRango(rango) : null
  switch (op) {
    case 'suma':
      return comoRango ? `=SUMA(${comoRango})` : `=${ids.join('+')}`
    case 'promedio':
      return `=PROMEDIO(${comoRango ?? ids.join(',')})`
    case 'resta':
      return `=${ids.join('-')}`
    case 'multiplica':
      return `=${ids.join('*')}`
    case 'divide':
      return `=${ids.join('/')}`
  }
}

/** Celda sugerida para el resultado: abajo de una columna, a la derecha de una fila. */
export function celdaResultado(r: Rango): Pos {
  if (r.c1 === r.c2 || r.f1 !== r.f2) return { col: r.c1, fila: r.f2 + 1 }
  return { col: r.c2 + 1, fila: r.f1 }
}
