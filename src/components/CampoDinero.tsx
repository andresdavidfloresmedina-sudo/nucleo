import { filtrarMonto } from '../lib/montos'

interface Props {
  etiqueta: string
  valor: string
  onCambio: (texto: string) => void
  placeholder?: string
  autoFocus?: boolean
}

/** Campo de texto para montos con "$" al frente y teclado numérico en el celular. */
export function CampoDinero({ etiqueta, valor, onCambio, placeholder = '0.00', autoFocus }: Props) {
  return (
    <label className="campo">
      <span className="campo__etiqueta">{etiqueta}</span>
      <span className="campo__control campo__dinero">
        <span className="campo__peso">$</span>
        <input
          inputMode="decimal"
          autoComplete="off"
          placeholder={placeholder}
          value={valor}
          autoFocus={autoFocus}
          onChange={(e) => {
            const t = filtrarMonto(e.target.value)
            if (t !== null) onCambio(t)
          }}
        />
      </span>
    </label>
  )
}
