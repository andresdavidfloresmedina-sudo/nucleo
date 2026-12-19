// Exportar a Excel (CSV) y respaldo completo (.json). Lógica pura; la descarga vive aparte.
import type { Celda, Config, DatosNucleo, Deuda, Meta, Movimiento } from '../data/tipos'

/** Comillas solo si hace falta (comas, comillas, saltos de línea); las comillas se duplican. */
function celdaCSV(v: string | number): string {
  const s = String(v)
  return /[",\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s
}

/**
 * CSV que abre bien en Excel en español: con BOM (para los acentos), coma como separador
 * y montos con punto decimal. Ordenado del más reciente al más viejo, como en la app.
 */
export function movimientosACSV(datos: DatosNucleo): string {
  const meta = new Map(datos.metas.map((m) => [m.id, m.nombre]))
  const deuda = new Map(datos.deudas.map((d) => [d.id, d.nombre]))
  const filas = [...datos.movimientos]
    .filter((m) => !m.deleted)
    .sort((a, b) => b.fecha.localeCompare(a.fecha) || b.createdAt - a.createdAt)
    .map((m) =>
      [m.fecha, m.tipo, m.metodo, m.monto.toFixed(2), m.descripcion, (m.metaId && meta.get(m.metaId)) || '', (m.deudaId && deuda.get(m.deudaId)) || '']
        .map(celdaCSV)
        .join(','),
    )
  return '﻿' + ['Fecha,Tipo,Método,Monto,Descripción,Meta,Deuda', ...filas].join('\r\n') + '\r\n'
}

// ── Respaldo ───────────────────────────────────────

export interface Respaldo {
  app: 'nucleo'
  version: 1
  creado: string // fecha ISO
  movimientos: Movimiento[]
  metas: Meta[]
  deudas: Deuda[]
  config: Config
  notas: Celda[]
}

export function crearRespaldo(datos: DatosNucleo, notas: Celda[], ahora = new Date()): Respaldo {
  const vivos = <T extends { deleted: boolean }>(xs: T[]) => xs.filter((x) => !x.deleted)
  return {
    app: 'nucleo',
    version: 1,
    creado: ahora.toISOString(),
    movimientos: vivos(datos.movimientos),
    metas: vivos(datos.metas),
    deudas: vivos(datos.deudas),
    config: datos.config,
    notas: vivos(notas),
  }
}

const esTexto = (x: unknown): x is string => typeof x === 'string'
const esNumero = (x: unknown): x is number => typeof x === 'number' && Number.isFinite(x)
const esObjeto = (x: unknown): x is Record<string, unknown> => typeof x === 'object' && x !== null && !Array.isArray(x)
const TIPOS = ['Ingreso', 'Gasto', 'Ahorro', 'Deuda']
const METODOS = ['Efectivo', 'Tarjeta']

/** Lee y valida un respaldo. Lanza un Error con un mensaje claro si el archivo no sirve. */
export function leerRespaldo(texto: string): Respaldo {
  let r: unknown
  try {
    r = JSON.parse(texto)
  } catch {
    throw new Error('Ese archivo no es un respaldo de Núcleo (no se pudo leer).')
  }
  if (!esObjeto(r) || r.app !== 'nucleo' || r.version !== 1) throw new Error('Ese archivo no es un respaldo de Núcleo.')
  const lista = (k: string) => {
    const v = r[k]
    if (!Array.isArray(v) || !v.every(esObjeto)) throw new Error(`El respaldo está dañado (${k}).`)
    return v as Record<string, unknown>[]
  }
  const movimientos = lista('movimientos')
  if (!movimientos.every((m) => esTexto(m.id) && esTexto(m.fecha) && TIPOS.includes(m.tipo as string) && METODOS.includes(m.metodo as string) && esNumero(m.monto)))
    throw new Error('El respaldo está dañado (movimientos).')
  const metas = lista('metas')
  if (!metas.every((m) => esTexto(m.id) && esTexto(m.nombre) && esNumero(m.objetivo))) throw new Error('El respaldo está dañado (metas).')
  const deudas = lista('deudas')
  if (!deudas.every((d) => esTexto(d.id) && esTexto(d.nombre) && esNumero(d.montoTotal))) throw new Error('El respaldo está dañado (deudas).')
  const notas = lista('notas')
  if (!notas.every((c) => esTexto(c.id) && esTexto(c.valor))) throw new Error('El respaldo está dañado (notas).')
  if (!esObjeto(r.config)) throw new Error('El respaldo está dañado (config).')
  return r as unknown as Respaldo
}
