// "Reloj" de la sincronización: marca de tiempo que nunca va hacia atrás.
//
// Cada escritura lleva `updatedAt` y gana la más alta. Si el reloj de otro
// dispositivo va adelantado, sus documentos traen marcas "del futuro"; si aquí
// usáramos solo Date.now(), una edición nueva podría quedar con una marca MENOR
// y perder (o no subirse nunca). Por eso: marca = max(ahora, la más alta vista + 1).

let ultima = 0

/** Registra marcas vistas (datos locales al abrir, o que llegan de la nube). */
export function verMarca(t: number): void {
  if (Number.isFinite(t) && t > ultima) ultima = t
}

/** Marca para una escritura nueva: siempre mayor que todo lo visto. */
export function marcaNueva(): number {
  ultima = Math.max(Date.now(), ultima + 1)
  return ultima
}
