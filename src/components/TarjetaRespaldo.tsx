// Config → Respaldo: exportar a Excel (CSV), descargar respaldo completo y cargarlo.
import { motion } from 'framer-motion'
import { useRef, useState } from 'react'
import { cargarRespaldo, leerNotas, type DatosNucleo } from '../data'
import { descargar } from '../lib/descargar'
import { crearRespaldo, leerRespaldo, movimientosACSV, type Respaldo } from '../lib/exportar'
import { hoyISO } from '../lib/fechas'
import { useAviso } from './Aviso'
import { Hoja } from './Hoja'

const plural = (n: number, palabra: string) => `${n} ${palabra}${n === 1 ? '' : 's'}`

export function TarjetaRespaldo({ datos }: { datos: DatosNucleo }) {
  const avisar = useAviso()
  const archivo = useRef<HTMLInputElement>(null)
  const [porCargar, setPorCargar] = useState<{ nombre: string; respaldo: Respaldo } | null>(null)
  const [error, setError] = useState<string | null>(null)

  const exportarCSV = () => {
    descargar(`nucleo-movimientos-${hoyISO()}.csv`, movimientosACSV(datos), 'text/csv;charset=utf-8')
    avisar('Listo: se descargó el Excel (CSV) ✓')
  }

  const descargarRespaldo = async () => {
    const r = crearRespaldo(datos, await leerNotas())
    descargar(`nucleo-respaldo-${hoyISO()}.json`, JSON.stringify(r, null, 1), 'application/json')
    avisar('Respaldo descargado ✓ Guárdalo en un lugar seguro')
  }

  const alElegirArchivo = async (f: File | undefined) => {
    if (archivo.current) archivo.current.value = '' // poder elegir el mismo archivo otra vez
    if (!f) return
    try {
      setError(null)
      setPorCargar({ nombre: f.name, respaldo: leerRespaldo(await f.text()) })
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e))
    }
  }

  const confirmarCarga = async () => {
    if (!porCargar) return
    const n = await cargarRespaldo(porCargar.respaldo)
    setPorCargar(null)
    avisar(`Respaldo cargado ✓ ${n.movimientos} movimientos`)
  }

  return (
    <div className="respaldo">
      <motion.button type="button" className="boton" onClick={exportarCSV} disabled={datos.movimientos.length === 0} whileTap={{ scale: 0.97 }}>
        📊 Exportar movimientos a Excel
      </motion.button>
      <motion.button type="button" className="boton" onClick={() => void descargarRespaldo()} whileTap={{ scale: 0.97 }}>
        💾 Descargar respaldo completo
      </motion.button>
      <motion.button type="button" className="boton boton--fantasma" onClick={() => archivo.current?.click()} whileTap={{ scale: 0.97 }}>
        📂 Cargar un respaldo…
      </motion.button>
      <input ref={archivo} type="file" accept=".json,application/json" hidden onChange={(e) => void alElegirArchivo(e.target.files?.[0])} />
      {error && (
        <p className="form__error" role="alert">
          {error}
        </p>
      )}

      <Hoja abierta={!!porCargar} onCerrar={() => setPorCargar(null)} etiqueta="Cargar respaldo" titulo="¿Cargar este respaldo?" subtitulo={porCargar?.nombre}>
        {porCargar && (
          <>
            <p className="reset__lista">
              Trae <strong>{plural(porCargar.respaldo.movimientos.length, 'movimiento')}</strong>, {plural(porCargar.respaldo.metas.length, 'meta')} y {plural(porCargar.respaldo.deudas.length, 'deuda')} (del{' '}
              {new Date(porCargar.respaldo.creado).toLocaleDateString('es-MX', { day: 'numeric', month: 'long', year: 'numeric' })}).
            </p>
            <p className="tarjeta__sub">Se agrega a lo que ya tienes (no borra nada) y también se sincroniza.</p>
            <div className="editor__botones">
              <button type="button" className="boton" onClick={() => setPorCargar(null)}>
                Cancelar
              </button>
              <button type="button" className="boton boton--principal" onClick={() => void confirmarCarga()}>
                Sí, cargar
              </button>
            </div>
          </>
        )}
      </Hoja>
    </div>
  )
}
