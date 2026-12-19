import { motion } from 'framer-motion'
import { IconoDashboard, IconoMovimientos } from './Iconos'

export type Pantalla = 'dashboard' | 'movimientos' | 'resumen' | 'config' | 'notas'

const PESTANAS: { id: 'dashboard' | 'movimientos'; nombre: string; Icono: () => React.JSX.Element }[] = [
  { id: 'dashboard', nombre: 'Dashboard', Icono: IconoDashboard },
  { id: 'movimientos', nombre: 'Movimientos', Icono: IconoMovimientos },
]

export function BarraInferior({ actual, onCambiar }: { actual: Pantalla; onCambiar: (p: Pantalla) => void }) {
  return (
    <nav className="barra" aria-label="Navegación principal">
      {PESTANAS.map(({ id, nombre, Icono }) => (
        <button key={id} type="button" className={`barra__boton ${actual === id ? 'es-activo' : ''}`} onClick={() => onCambiar(id)} aria-current={actual === id ? 'page' : undefined}>
          {actual === id && <motion.span layoutId="indicador" className="barra__indicador" transition={{ type: 'spring', stiffness: 380, damping: 32 }} />}
          <Icono />
          <span>{nombre}</span>
        </button>
      ))}
    </nav>
  )
}
