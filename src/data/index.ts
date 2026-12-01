// Capa de datos: TODA la UI lee de aquí.
// Fase 1: datos de prueba en memoria. Fase 2: IndexedDB (Dexie). Fase 6: + sincronización.
import { useMemo } from 'react'
import { calcularResumen, type Resumen } from './calculos'
import { datosDePrueba } from './prueba'

export type { Resumen, ResumenDeuda, ResumenMeta } from './calculos'

export function useResumen(): Resumen {
  return useMemo(() => calcularResumen(datosDePrueba), [])
}
