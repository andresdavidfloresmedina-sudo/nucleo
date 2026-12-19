// Config → Instalar en la PC (Chrome / Edge): ventana propia, ícono y menú de inicio.
import { motion } from 'framer-motion'
import { instalar, useInstalar } from '../lib/instalar'
import { useAviso } from './Aviso'

export function TarjetaInstalar() {
  const estado = useInstalar()
  const avisar = useAviso()

  if (estado === 'instalada') return <p className="tarjeta__sub sync__nota">✅ Ya estás usando Núcleo instalada.</p>

  if (estado === 'disponible')
    return (
      <motion.button
        type="button"
        className="boton boton--principal"
        whileTap={{ scale: 0.97 }}
        onClick={async () => {
          if (await instalar()) avisar('Núcleo quedó instalada ✓ Búscala en el menú de inicio')
        }}
      >
        Instalar Núcleo en esta PC
      </motion.button>
    )

  return (
    <p className="tarjeta__sub sync__nota">
      Abre esta página en <strong>Chrome</strong> o <strong>Edge</strong> en tu PC y aquí aparecerá el botón para instalarla (o usa el ícono de instalar en la barra de direcciones).
    </p>
  )
}
