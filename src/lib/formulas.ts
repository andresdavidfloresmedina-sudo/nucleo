// Motor de fórmulas del mini-Excel de Notas. Parser propio (NADA de eval).
//
// Soporta: números, + - * /, paréntesis, signo negativo, referencias (A1),
// rangos (A1:B5) y las funciones SUMA / PROMEDIO (también SUM / AVERAGE).
// Los argumentos se separan con "," o ";". Cualquier problema → #ERROR.

export type Resultado =
  | { tipo: 'vacio' }
  | { tipo: 'numero'; valor: number }
  | { tipo: 'texto'; valor: string }
  | { tipo: 'error' }

const VACIO: Resultado = { tipo: 'vacio' }
const ERROR: Resultado = { tipo: 'error' }

class ErrorFormula extends Error {}

// ── Coordenadas ────────────────────────────────────

/** 0 → "A", 25 → "Z", 26 → "AA" */
export function letraColumna(i: number): string {
  let s = ''
  let n = i + 1
  while (n > 0) {
    const r = (n - 1) % 26
    s = String.fromCharCode(65 + r) + s
    n = Math.floor((n - 1) / 26)
  }
  return s
}

/** "A" → 0, "AA" → 26 */
export function indiceColumna(letras: string): number {
  let n = 0
  for (const c of letras.toUpperCase()) n = n * 26 + (c.charCodeAt(0) - 64)
  return n - 1
}

/** "B12" → { col: 1, fila: 11 } (base 0) */
export function separarRef(ref: string): { col: number; fila: number } | null {
  const m = /^([A-Za-z]{1,3})(\d{1,5})$/.exec(ref)
  if (!m || Number(m[2]) < 1) return null
  return { col: indiceColumna(m[1]), fila: Number(m[2]) - 1 }
}

export const nombreCelda = (col: number, fila: number) => `${letraColumna(col)}${fila + 1}`

// ── Números escritos a mano ────────────────────────

/** "1,234.50" / "$12" / "-3" → número; otra cosa → null */
export function aNumero(texto: string): number | null {
  const t = texto.trim().replace(/^\$/, '').replace(/,/g, '')
  if (!/^[-+]?(\d+\.?\d*|\.\d+)$/.test(t)) return null
  return Number(t)
}

// ── Tokens ─────────────────────────────────────────

type Token =
  | { t: 'num'; v: number }
  | { t: 'id'; v: string } // A1, SUMA…
  | { t: 'op'; v: '+' | '-' | '*' | '/' }
  | { t: '(' }
  | { t: ')' }
  | { t: ':' }
  | { t: ',' }

function tokenizar(src: string): Token[] {
  const tokens: Token[] = []
  let i = 0
  while (i < src.length) {
    const c = src[i]
    if (c === ' ' || c === '\t') {
      i++
    } else if (/[0-9.]/.test(c)) {
      const m = /^(\d+\.?\d*|\.\d+)/.exec(src.slice(i))
      if (!m) throw new ErrorFormula()
      tokens.push({ t: 'num', v: Number(m[0]) })
      i += m[0].length
    } else if (/[A-Za-z]/.test(c)) {
      const m = /^[A-Za-z]+\d*/.exec(src.slice(i))!
      tokens.push({ t: 'id', v: m[0].toUpperCase() })
      i += m[0].length
    } else if ('+-*/'.includes(c)) {
      tokens.push({ t: 'op', v: c as '+' | '-' | '*' | '/' })
      i++
    } else if (c === '(' || c === ')' || c === ':') {
      tokens.push({ t: c })
      i++
    } else if (c === ',' || c === ';') {
      tokens.push({ t: ',' })
      i++
    } else {
      throw new ErrorFormula()
    }
  }
  return tokens
}

// ── Evaluación ─────────────────────────────────────

const FUNCIONES: Record<string, 'suma' | 'promedio'> = {
  SUMA: 'suma',
  SUM: 'suma',
  PROMEDIO: 'promedio',
  AVERAGE: 'promedio',
}

const MAX_CELDAS_RANGO = 20000

/** Evalúa todas las celdas. `celdas` = { "A1": "texto escrito", … } */
export function evaluarHoja(celdas: Record<string, string>): Record<string, Resultado> {
  const cache = new Map<string, Resultado>()
  const enCurso = new Set<string>()

  const valorCelda = (id: string): Resultado => {
    const hecho = cache.get(id)
    if (hecho) return hecho
    if (enCurso.has(id)) return ERROR // referencia circular
    enCurso.add(id)
    const r = evaluarTexto(celdas[id] ?? '')
    enCurso.delete(id)
    cache.set(id, r)
    return r
  }

  const evaluarTexto = (texto: string): Resultado => {
    if (texto.trim() === '') return VACIO
    if (!texto.startsWith('=')) {
      const n = aNumero(texto)
      return n === null ? { tipo: 'texto', valor: texto } : { tipo: 'numero', valor: n }
    }
    try {
      const valor = evaluarFormula(texto.slice(1))
      if (!Number.isFinite(valor)) return ERROR
      return { tipo: 'numero', valor }
    } catch {
      return ERROR
    }
  }

  const numeroDeRef = (id: string): number => {
    const r = valorCelda(id)
    if (r.tipo === 'vacio') return 0
    if (r.tipo === 'numero') return r.valor
    throw new ErrorFormula() // texto o error dentro de una operación
  }

  const celdasDeRango = (a: string, b: string): string[] => {
    const pa = separarRef(a)
    const pb = separarRef(b)
    if (!pa || !pb) throw new ErrorFormula()
    const [c1, c2] = [Math.min(pa.col, pb.col), Math.max(pa.col, pb.col)]
    const [f1, f2] = [Math.min(pa.fila, pb.fila), Math.max(pa.fila, pb.fila)]
    if ((c2 - c1 + 1) * (f2 - f1 + 1) > MAX_CELDAS_RANGO) throw new ErrorFormula()
    const ids: string[] = []
    for (let f = f1; f <= f2; f++) for (let c = c1; c <= c2; c++) ids.push(nombreCelda(c, f))
    return ids
  }

  const evaluarFormula = (src: string): number => {
    const tk = tokenizar(src)
    let pos = 0
    const ver = () => tk[pos]
    const tomar = () => tk[pos++]
    const esperar = (t: Token['t']) => {
      if (ver()?.t !== t) throw new ErrorFormula()
      pos++
    }

    // expr := term (("+"|"-") term)*
    const expr = (): number => {
      let v = term()
      for (let s = ver(); s?.t === 'op' && (s.v === '+' || s.v === '-'); s = ver()) {
        pos++
        const d = term()
        v = s.v === '+' ? v + d : v - d
      }
      return v
    }
    // term := factor (("*"|"/") factor)*
    const term = (): number => {
      let v = factor()
      for (let s = ver(); s?.t === 'op' && (s.v === '*' || s.v === '/'); s = ver()) {
        pos++
        const d = factor()
        if (s.v === '/' && d === 0) throw new ErrorFormula() // división entre cero
        v = s.v === '*' ? v * d : v / d
      }
      return v
    }
    // factor := ("-"|"+") factor | primario
    const factor = (): number => {
      const s = ver()
      if (s?.t === 'op' && (s.v === '-' || s.v === '+')) {
        pos++
        const v = factor()
        return s.v === '-' ? -v : v
      }
      return primario()
    }
    // primario := número | ref | FUNCION "(" args ")" | "(" expr ")"
    const primario = (): number => {
      const s = tomar()
      if (!s) throw new ErrorFormula()
      if (s.t === 'num') return s.v
      if (s.t === '(') {
        const v = expr()
        esperar(')')
        return v
      }
      if (s.t === 'id') {
        if (ver()?.t === '(') {
          const fn = FUNCIONES[s.v]
          if (!fn) throw new ErrorFormula()
          pos++
          const nums = argumentos()
          esperar(')')
          const suma = nums.reduce((a, b) => a + b, 0)
          if (fn === 'suma') return suma
          if (nums.length === 0) throw new ErrorFormula()
          return suma / nums.length
        }
        if (ver()?.t === ':') throw new ErrorFormula() // un rango solo vale dentro de una función
        if (!separarRef(s.v)) throw new ErrorFormula()
        return numeroDeRef(s.v)
      }
      throw new ErrorFormula()
    }
    // args := (arg ("," arg)*)?   arg := ref ":" ref | expr
    const argumentos = (): number[] => {
      const nums: number[] = []
      if (ver()?.t === ')') return nums
      for (;;) {
        const a = ver()
        const b = tk[pos + 1]
        const c = tk[pos + 2]
        if (a?.t === 'id' && b?.t === ':' && c?.t === 'id') {
          pos += 3
          for (const id of celdasDeRango(a.v, c.v)) {
            // En rangos, como Excel: se ignoran vacías y texto; un error contagia.
            const r = valorCelda(id)
            if (r.tipo === 'numero') nums.push(r.valor)
            else if (r.tipo === 'error') throw new ErrorFormula()
          }
        } else {
          nums.push(expr())
        }
        if (ver()?.t !== ',') break
        pos++
      }
      return nums
    }

    const v = expr()
    if (pos !== tk.length) throw new ErrorFormula()
    return v
  }

  const resultado: Record<string, Resultado> = {}
  for (const id of Object.keys(celdas)) resultado[id] = valorCelda(id)
  return resultado
}

const formatoNumero = new Intl.NumberFormat('en-US', { maximumFractionDigits: 6 })

/** Cómo se ve el resultado dentro de la celda. */
export function mostrarResultado(r: Resultado | undefined): string {
  if (!r || r.tipo === 'vacio') return ''
  if (r.tipo === 'error') return '#ERROR'
  if (r.tipo === 'texto') return r.valor
  return formatoNumero.format(Math.round(r.valor * 1e10) / 1e10)
}
