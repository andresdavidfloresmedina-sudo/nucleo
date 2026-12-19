// Hoja con todo lo que se puede filtrar en Movimientos (menos cantidades).
// Los cambios se ven al momento en la lista; el botón de abajo solo cierra.
import { useState } from 'react'
import type { DatosNucleo } from '../data'
import { ESTILO_TIPO, METODOS, TIPOS } from '../lib/estiloTipos'
import { fechaCorta, hoyISO } from '../lib/fechas'
import { alternar, contarActivos, SIN_FILTROS, type Filtros, type Periodo } from '../lib/filtros'
import { Calendario } from './Calendario'
import { Hoja } from './Hoja'

const PERIODOS: { valor: Exclude<Periodo, 'dia'>; texto: string }[] = [
  { valor: 'todo', texto: 'Todo' },
  { valor: 'hoy', texto: 'Hoy' },
  { valor: 'semana', texto: 'Esta semana' },
  { valor: 'mes', texto: 'Este mes' },
]

interface Props {
  abierta: boolean
  onCerrar: () => void
  filtros: Filtros
  onCambiar: (f: Filtros) => void
  datos: DatosNucleo
  /** Cuántos movimientos quedan con los filtros actuales. */
  resultados: number
  diasConMovs: Set<string>
}

function Chip({ activo, onClick, color, children }: { activo: boolean; onClick: () => void; color?: string; children: React.ReactNode }) {
  return (
    <button type="button" className={`filtro-chip ${activo ? 'es-activo' : ''}`} aria-pressed={activo} onClick={onClick} style={color ? ({ '--color-chip': color } as React.CSSProperties) : undefined}>
      {color && <span className="filtro-chip__punto" />}
      {children}
    </button>
  )
}

export function HojaFiltros({ abierta, onCerrar, filtros: f, onCambiar, datos, resultados, diasConMovs }: Props) {
  const [calendario, setCalendario] = useState(false)
  const cambiar = (c: Partial<Filtros>) => onCambiar({ ...f, ...c })

  return (
    <Hoja abierta={abierta} onCerrar={onCerrar} etiqueta="Filtrar movimientos" titulo="Filtrar" subtitulo="Todo menos cantidades. Se combina con la búsqueda.">
      <div className="filtros">
        <section className="filtros__grupo">
          <h4>Fecha</h4>
          <div className="filtros__chips">
            {PERIODOS.map((p) => (
              <Chip key={p.valor} activo={f.periodo === p.valor} onClick={() => cambiar({ periodo: p.valor, dia: null })}>
                {p.texto}
              </Chip>
            ))}
          </div>
          <Calendario
            etiqueta="Un día"
            valor={f.dia ?? hoyISO()}
            texto={f.periodo === 'dia' && f.dia ? undefined : 'Elegir un día…'}
            abierto={calendario}
            onAbrir={setCalendario}
            onElegir={(dia) => cambiar({ periodo: 'dia', dia })}
            marcados={diasConMovs}
          />
          {f.periodo === 'dia' && f.dia && <p className="filtros__nota">Solo el {fechaCorta(f.dia)}</p>}
        </section>

        <section className="filtros__grupo">
          <h4>Tipo</h4>
          <div className="filtros__chips">
            {TIPOS.map((t) => (
              <Chip key={t} activo={f.tipos.includes(t)} color={ESTILO_TIPO[t].color} onClick={() => cambiar({ tipos: alternar(f.tipos, t) })}>
                {t}
              </Chip>
            ))}
          </div>
        </section>

        <section className="filtros__grupo">
          <h4>Método</h4>
          <div className="filtros__chips">
            {METODOS.map((m) => (
              <Chip key={m} activo={f.metodos.includes(m)} onClick={() => cambiar({ metodos: alternar(f.metodos, m) })}>
                {m}
              </Chip>
            ))}
          </div>
        </section>

        {datos.metas.length > 0 && (
          <section className="filtros__grupo">
            <h4>Meta</h4>
            <div className="filtros__chips">
              {datos.metas.map((m) => (
                <Chip key={m.id} activo={f.metas.includes(m.id)} onClick={() => cambiar({ metas: alternar(f.metas, m.id) })}>
                  {m.nombre}
                </Chip>
              ))}
            </div>
          </section>
        )}

        {datos.deudas.length > 0 && (
          <section className="filtros__grupo">
            <h4>Deuda</h4>
            <div className="filtros__chips">
              {datos.deudas.map((d) => (
                <Chip key={d.id} activo={f.deudas.includes(d.id)} onClick={() => cambiar({ deudas: alternar(f.deudas, d.id) })}>
                  {d.nombre}
                </Chip>
              ))}
            </div>
          </section>
        )}

        <div className="editor__botones">
          <button type="button" className="boton" disabled={contarActivos(f) === 0} onClick={() => onCambiar(SIN_FILTROS)}>
            Quitar todo
          </button>
          <button type="button" className="boton boton--principal" onClick={onCerrar}>
            Ver {resultados} {resultados === 1 ? 'movimiento' : 'movimientos'}
          </button>
        </div>
      </div>
    </Hoja>
  )
}
