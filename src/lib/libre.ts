/** Corre `f` cuando el navegador esté desocupado (después de pintar lo importante). */
export function cuandoEsteLibre(f: () => void, maxEspera = 1500): void {
  if (typeof window === 'undefined') return
  if ('requestIdleCallback' in window) window.requestIdleCallback(() => f(), { timeout: maxEspera })
  else setTimeout(f, 300)
}
