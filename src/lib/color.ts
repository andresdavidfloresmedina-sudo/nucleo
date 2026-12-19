// Mezcla de colores en OKLab (espacio "perceptual"): el punto medio entre morado y amarillo
// sale rosa-lila y no café/amarillento, como pasa al mezclar RGB directo.
export type RGB = [number, number, number] // 0..255

const aLineal = (c: number) => {
  const x = c / 255
  return x <= 0.04045 ? x / 12.92 : ((x + 0.055) / 1.055) ** 2.4
}
const aSRGB = (x: number) => {
  const v = x <= 0.0031308 ? 12.92 * x : 1.055 * Math.max(0, x) ** (1 / 2.4) - 0.055
  return Math.round(Math.min(1, Math.max(0, v)) * 255)
}

export type Lab = [number, number, number]

export function aOklab([r8, g8, b8]: RGB): Lab {
  const r = aLineal(r8)
  const g = aLineal(g8)
  const b = aLineal(b8)
  const l = Math.cbrt(0.4122214708 * r + 0.5363325363 * g + 0.0514459929 * b)
  const m = Math.cbrt(0.2119034982 * r + 0.6806995451 * g + 0.1073969566 * b)
  const s = Math.cbrt(0.0883024619 * r + 0.2817188376 * g + 0.6299787005 * b)
  return [
    0.2104542553 * l + 0.793617785 * m - 0.0040720468 * s,
    1.9779984951 * l - 2.428592205 * m + 0.4505937099 * s,
    0.0259040371 * l + 0.7827717662 * m - 0.808675766 * s,
  ]
}

export function deOklab([L, A, B]: Lab): RGB {
  const l = (L + 0.3963377774 * A + 0.2158037573 * B) ** 3
  const m = (L - 0.1055613458 * A - 0.0638541728 * B) ** 3
  const s = (L - 0.0894841775 * A - 1.291485548 * B) ** 3
  return [
    aSRGB(4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s),
    aSRGB(-1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s),
    aSRGB(-0.0041960863 * l - 0.7034186147 * m + 1.707614701 * s),
  ]
}

/**
 * Color a la fracción t, mezclado en OKLCH dando la vuelta corta por el círculo de color.
 * Morado → amarillo pasa por rosa y naranja (siempre vivo), en vez de cruzar por grises/beige
 * como pasa al ir "en línea recta" (RGB u OKLab).
 */
export function mezclarOklch(a: RGB, b: RGB, t: number): RGB {
  const [La, Aa, Ba] = aOklab(a)
  const [Lb, Ab, Bb] = aOklab(b)
  const Ca = Math.hypot(Aa, Ba)
  const Cb = Math.hypot(Ab, Bb)
  const ha = Math.atan2(Ba, Aa)
  let dh = Math.atan2(Bb, Ab) - ha
  if (dh > Math.PI) dh -= 2 * Math.PI
  if (dh < -Math.PI) dh += 2 * Math.PI
  const L = La + (Lb - La) * t
  const C = Ca + (Cb - Ca) * t
  const h = ha + dh * t
  return deOklab([L, C * Math.cos(h), C * Math.sin(h)])
}

/** Color a la fracción t (0 = a, 1 = b), mezclado en OKLab. */
export function mezclarOklab(a: RGB, b: RGB, t: number): RGB {
  const la = aOklab(a)
  const lb = aOklab(b)
  return deOklab([la[0] + (lb[0] - la[0]) * t, la[1] + (lb[1] - la[1]) * t, la[2] + (lb[2] - la[2]) * t])
}
