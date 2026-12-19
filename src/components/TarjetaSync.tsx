import { motion } from 'framer-motion'
import { entrar, salir, useSesion, type EstadoSync } from '../sync'

const hora = new Intl.DateTimeFormat('es-MX', { hour: 'numeric', minute: '2-digit' })

function textoEstado(s: EstadoSync): { texto: string; tono: 'ok' | 'trabajando' | 'alerta' } {
  switch (s.fase) {
    case 'sincronizando':
      return { texto: 'Sincronizando…', tono: 'trabajando' }
    case 'al-dia':
      return { texto: `Todo sincronizado · ${hora.format(s.ultima)}`, tono: 'ok' }
    case 'sin-conexion':
      return { texto: 'Sin internet: tus cambios se guardan aquí y se sincronizan solos cuando vuelvas a tener conexión (wifi o datos).', tono: 'alerta' }
    case 'error':
      return { texto: `Problema al sincronizar: ${s.mensaje}`, tono: 'alerta' }
  }
}

export function TarjetaSync() {
  const sesion = useSesion()

  if (sesion.estado === 'sin-configurar') {
    return (
      <p className="tarjeta__sub sync__nota">
        Todavía no está conectada a Firebase: por ahora tus datos viven solo en este dispositivo. (Falta pegar la configuración en <code>src/sync/config.ts</code>.)
      </p>
    )
  }

  if (sesion.estado === 'cargando') return <p className="tarjeta__sub">Cargando…</p>

  if (sesion.estado === 'fuera') {
    return (
      <div className="sync">
        {sesion.error && (
          <p className="form__error" role="alert">
            {sesion.error}
          </p>
        )}
        <motion.button type="button" className="boton boton--google" onClick={() => void entrar()} whileTap={{ scale: 0.97 }}>
          <svg width="18" height="18" viewBox="0 0 48 48" aria-hidden="true">
            <path fill="#FFC107" d="M43.6 20.5H42V20H24v8h11.3C33.7 32.7 29.2 36 24 36c-6.6 0-12-5.4-12-12s5.4-12 12-12c3.1 0 5.8 1.2 7.9 3.1l5.7-5.7C34 6.1 29.3 4 24 4 12.9 4 4 12.9 4 24s8.9 20 20 20 20-8.9 20-20c0-1.3-.1-2.4-.4-3.5z" />
            <path fill="#FF3D00" d="m6.3 14.7 6.6 4.8C14.7 15.1 19 12 24 12c3.1 0 5.8 1.2 7.9 3.1l5.7-5.7C34 6.1 29.3 4 24 4 16.3 4 9.7 8.3 6.3 14.7z" />
            <path fill="#4CAF50" d="M24 44c5.2 0 9.9-2 13.4-5.2l-6.2-5.2C29.2 35.1 26.7 36 24 36c-5.2 0-9.6-3.3-11.3-7.9l-6.5 5C9.5 39.6 16.2 44 24 44z" />
            <path fill="#1976D2" d="M43.6 20.5H42V20H24v8h11.3c-.8 2.2-2.2 4.2-4.1 5.6l6.2 5.2C37 39.2 44 34 44 24c0-1.3-.1-2.4-.4-3.5z" />
          </svg>
          Iniciar sesión con Google
        </motion.button>
      </div>
    )
  }

  const { usuario, sync } = sesion
  const estado = textoEstado(sync)
  return (
    <div className="sync">
      <div className="sync__usuario">
        {usuario.foto ? <img src={usuario.foto} alt="" className="sync__foto" referrerPolicy="no-referrer" /> : <span className="sync__foto sync__foto--letra">{usuario.nombre.charAt(0)}</span>}
        <div>
          <p className="sync__nombre">{usuario.nombre}</p>
          <p className="sync__correo">{usuario.correo}</p>
        </div>
      </div>
      <p className={`sync__estado sync__estado--${estado.tono}`} role="status">
        <span className="sync__punto" aria-hidden="true" />
        {estado.texto}
      </p>
      <button type="button" className="boton boton--fantasma" onClick={() => void salir()}>
        Cerrar sesión
      </button>
    </div>
  )
}
