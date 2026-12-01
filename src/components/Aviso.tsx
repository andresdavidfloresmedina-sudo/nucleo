import { AnimatePresence, motion } from 'framer-motion'
import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from 'react'

type Tono = 'normal' | 'alerta'
interface EstadoAviso {
  texto: string
  tono: Tono
  clave: number
}

const ContextoAviso = createContext<(texto: string, tono?: Tono) => void>(() => {})

// oxlint-disable-next-line react/only-export-components
export const useAviso = () => useContext(ContextoAviso)

export function ProveedorAviso({ children }: { children: ReactNode }) {
  const [aviso, setAviso] = useState<EstadoAviso | null>(null)
  const avisar = useCallback((texto: string, tono: Tono = 'normal') => setAviso({ texto, tono, clave: Date.now() }), [])

  useEffect(() => {
    if (!aviso) return
    const id = setTimeout(() => setAviso(null), aviso.tono === 'alerta' ? 3800 : 2200)
    return () => clearTimeout(id)
  }, [aviso])

  return (
    <ContextoAviso.Provider value={avisar}>
      {children}
      <AnimatePresence>
        {aviso && (
          <motion.div
            key={aviso.clave}
            className={`aviso aviso--${aviso.tono}`}
            role="status"
            initial={{ opacity: 0, y: -16, x: '-50%' }}
            animate={{ opacity: 1, y: 0, x: '-50%' }}
            exit={{ opacity: 0, y: -16, x: '-50%' }}
          >
            {aviso.texto}
          </motion.div>
        )}
      </AnimatePresence>
    </ContextoAviso.Provider>
  )
}
