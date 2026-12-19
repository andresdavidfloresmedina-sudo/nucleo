// Lo último que se eligió en el formulario de movimientos (tipo, método, meta, deuda),
// guardado en este dispositivo aunque se cierre la app.
//
// Reglas (pedidas por Andrés):
//  · se guarda en cuanto eliges algo, no solo al guardar el movimiento;
//  · cada campo se recuerda por separado: cambiar el Tipo NO toca el Método;
//  · editar un movimiento viejo no cambia la memoria.
import type { Metodo, TipoMovimiento } from '../data/tipos'

export const CLAVE_ULTIMO = 'nucleo:ultimo-movimiento'

export interface Ultimo {
  tipo?: TipoMovimiento
  metodo?: Metodo
  metaId?: string
  deudaId?: string
}

export function leerUltimo(): Ultimo {
  try {
    const u = JSON.parse(localStorage.getItem(CLAVE_ULTIMO) ?? '{}') as Ultimo
    return u && typeof u === 'object' ? u : {}
  } catch {
    return {}
  }
}

/** Mezcla con lo que ya había: solo cambia el campo que se elige. */
export function recordar(cambio: Ultimo): void {
  try {
    localStorage.setItem(CLAVE_ULTIMO, JSON.stringify({ ...leerUltimo(), ...cambio }))
  } catch {
    /* sin almacenamiento: no pasa nada */
  }
}
