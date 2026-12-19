// Dibuja las microesferas. Cada cuadro se juntan todas (anillos + polvo, ~1000) y se pintan:
//  · con WebGL en UNA sola llamada al GPU (puntos con brillo calculado en el shader, mezcla aditiva)
//  · o, si el equipo no tiene WebGL, con canvas 2D y sprites (como antes; más lento).
// Dibujar 1000 sprites uno por uno con canvas 2D era lo que tiraba los FPS en el celular.

import { mezclarOklch, type RGB } from '../lib/color'

export type { RGB }

/**
 * Qué tan "corto" es el desvanecido morado → amarillo (lo pidió Andrés: que a simple vista se vea
 * mitad morado y mitad amarillo, con un desvanecido bonito en medio, sin zonas grises).
 * La mitad del recorrido es morado y la otra mitad amarillo; la transición se concentra en medio
 * (curva tanh simétrica) y pasa por rosa → naranja (mezcla OKLCH), siempre con color vivo.
 * 1 = desvanecido parejo de punta a punta; más alto = transición más corta.
 */
export const NITIDEZ = 5

const TAM_PALETA = 64

type Color4 = [number, number, number, number]

/** Curva simétrica 0→1: plana en las puntas y la transición en medio. f(0.5) = 0.5. */
const curva = (x: number) => 0.5 + (0.5 * Math.tanh(NITIDEZ * (x - 0.5))) / Math.tanh(NITIDEZ * 0.5)

/**
 * Degradado a → b; el 4.º valor es el peso (opacidad relativa, 1).
 * `equilibrar` (paleta morado-amarillo del Dashboard): mitad y mitad, desvanecido vivo en OKLCH.
 * Sin equilibrar (paleta morada de Movimientos): mezcla RGB directa, tal como siempre se vio.
 */
export function paleta(a: RGB, b: RGB, equilibrar: boolean, pasos = TAM_PALETA): Color4[] {
  return Array.from({ length: pasos }, (_, i) => {
    const lineal = i / (pasos - 1)
    if (!equilibrar) return [...a.map((v, k) => Math.round(v + (b[k] - v) * lineal)), 1] as Color4
    return [...mezclarOklch(a, b, curva(lineal)), 1] as Color4
  })
}

export interface Pintor {
  /** Ajusta el lienzo al tamaño de la ventana (en px CSS) y la densidad de pantalla. */
  redimensionar(ancho: number, alto: number, dpr: number): void
  /** Empieza un cuadro nuevo con la paleta indicada (degradado de a → b). */
  empezar(a: RGB, b: RGB, equilibrar?: boolean): void
  /** Una esfera: centro, radio (px CSS), opacidad 0..1 y posición en el degradado 0..1. */
  punto(x: number, y: number, radio: number, alfa: number, t: number): void
  /** Manda todo a pantalla. */
  terminar(): void
  destruir(): void
}

// ── WebGL ──────────────────────────────────────────────────────────────

const VERTICES = `
attribute vec2 a_pos;
attribute float a_radio;
attribute float a_alfa;
attribute float a_t;
uniform vec2 u_res;
uniform float u_dpr;
uniform float u_max;
varying float v_alfa;
varying float v_t;
void main() {
  vec2 c = a_pos / u_res * 2.0 - 1.0;
  gl_Position = vec4(c.x, -c.y, 0.0, 1.0);
  gl_PointSize = min(a_radio * 2.0 * u_dpr, u_max);
  v_alfa = a_alfa;
  v_t = a_t;
}`

// Mismo degradado radial que el sprite del canvas 2D: blanco al centro → color → transparente.
// El color sale de la paleta (textura de 1 fila): mezcla OKLab + peso del amarillo en el canal alfa.
const FRAGMENTOS = `
precision mediump float;
uniform sampler2D u_pal;
varying float v_alfa;
varying float v_t;
void main() {
  float d = length(gl_PointCoord - 0.5) * 2.0;
  if (d >= 1.0) discard;
  vec4 p = texture2D(u_pal, vec2(v_t * ${(TAM_PALETA - 1) / TAM_PALETA} + ${0.5 / TAM_PALETA}, 0.5));
  vec3 rgb = p.rgb;
  vec3 col = rgb;
  float a;
  if (d < 0.1) { col = mix(vec3(1.0), rgb, d / 0.1); a = 1.0; }
  else if (d < 0.25) { a = mix(1.0, 0.5, (d - 0.1) / 0.15); }
  else if (d < 0.5) { a = mix(0.5, 0.1, (d - 0.25) / 0.25); }
  else { a = mix(0.1, 0.0, (d - 0.5) / 0.5); }
  a *= v_alfa * p.a;
  gl_FragColor = vec4(col * a, a);
}`

const POR_PUNTO = 5 // x, y, radio, alfa, t

function compilar(gl: WebGLRenderingContext, tipo: number, fuente: string): WebGLShader | null {
  const s = gl.createShader(tipo)
  if (!s) return null
  gl.shaderSource(s, fuente)
  gl.compileShader(s)
  if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) {
    gl.deleteShader(s)
    return null
  }
  return s
}

function pintorWebGL(lienzo: HTMLCanvasElement): Pintor | null {
  const gl = lienzo.getContext('webgl', { alpha: true, premultipliedAlpha: true, antialias: false, depth: false, stencil: false })
  if (!gl) return null
  const vs = compilar(gl, gl.VERTEX_SHADER, VERTICES)
  const fs = compilar(gl, gl.FRAGMENT_SHADER, FRAGMENTOS)
  const prog = gl.createProgram()
  if (!vs || !fs || !prog) return null
  gl.attachShader(prog, vs)
  gl.attachShader(prog, fs)
  gl.linkProgram(prog)
  if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) return null
  gl.useProgram(prog)

  const buffer = gl.createBuffer()
  gl.bindBuffer(gl.ARRAY_BUFFER, buffer)
  const paso = POR_PUNTO * 4
  const atributo = (nombre: string, tam: number, desfase: number) => {
    const loc = gl.getAttribLocation(prog, nombre)
    gl.enableVertexAttribArray(loc)
    gl.vertexAttribPointer(loc, tam, gl.FLOAT, false, paso, desfase * 4)
  }
  atributo('a_pos', 2, 0)
  atributo('a_radio', 1, 2)
  atributo('a_alfa', 1, 3)
  atributo('a_t', 1, 4)

  const uRes = gl.getUniformLocation(prog, 'u_res')
  const uDpr = gl.getUniformLocation(prog, 'u_dpr')
  const uMax = gl.getUniformLocation(prog, 'u_max')
  const rango = gl.getParameter(gl.ALIASED_POINT_SIZE_RANGE) as Float32Array
  gl.uniform1f(uMax, rango?.[1] ?? 64)

  // Una textura de 1 fila por paleta (mixto / morado), creada la primera vez que se usa.
  gl.uniform1i(gl.getUniformLocation(prog, 'u_pal'), 0)
  gl.activeTexture(gl.TEXTURE0)
  const texturas = new Map<string, WebGLTexture>()
  const texturaDe = (a: RGB, b: RGB, equilibrar: boolean) => {
    const clave = `${a}|${b}|${equilibrar}`
    let tex = texturas.get(clave)
    if (!tex) {
      tex = gl.createTexture()!
      gl.bindTexture(gl.TEXTURE_2D, tex)
      const px = new Uint8Array(paleta(a, b, equilibrar).flatMap(([r, g, bl, peso]) => [r, g, bl, Math.round(peso * 255)]))
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, TAM_PALETA, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE, px)
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR)
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR)
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE)
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE)
      texturas.set(clave, tex)
    }
    return tex
  }
  let texturaActual: WebGLTexture | null = null

  gl.enable(gl.BLEND)
  gl.blendFunc(gl.ONE, gl.ONE) // aditivo, como 'lighter' en canvas 2D
  gl.clearColor(0, 0, 0, 0)

  let datos = new Float32Array(2048 * POR_PUNTO)
  let n = 0

  return {
    redimensionar(ancho, alto, dpr) {
      lienzo.width = Math.round(ancho * dpr)
      lienzo.height = Math.round(alto * dpr)
      gl.viewport(0, 0, lienzo.width, lienzo.height)
      gl.uniform2f(uRes, ancho, alto)
      gl.uniform1f(uDpr, dpr)
    },
    empezar(a, b, equilibrar = false) {
      n = 0
      const tex = texturaDe(a, b, equilibrar)
      if (tex !== texturaActual) {
        gl.bindTexture(gl.TEXTURE_2D, tex)
        texturaActual = tex
      }
    },
    punto(x, y, radio, alfa, t) {
      if (alfa <= 0.003) return
      if ((n + 1) * POR_PUNTO > datos.length) {
        const mas = new Float32Array(datos.length * 2)
        mas.set(datos)
        datos = mas
      }
      const i = n * POR_PUNTO
      datos[i] = x
      datos[i + 1] = y
      datos[i + 2] = radio
      datos[i + 3] = alfa > 1 ? 1 : alfa
      datos[i + 4] = t
      n++
    },
    terminar() {
      gl.clear(gl.COLOR_BUFFER_BIT)
      if (!n) return
      gl.bufferData(gl.ARRAY_BUFFER, datos.subarray(0, n * POR_PUNTO), gl.DYNAMIC_DRAW)
      gl.drawArrays(gl.POINTS, 0, n)
    },
    destruir() {
      texturas.forEach((t) => gl.deleteTexture(t))
      gl.deleteBuffer(buffer)
      gl.deleteProgram(prog)
      gl.deleteShader(vs)
      gl.deleteShader(fs)
    },
  }
}

// ── Canvas 2D (respaldo) ───────────────────────────────────────────────

const PASOS = 20

function crearSprite(rgb: string): HTMLCanvasElement {
  const tam = 64
  const c = document.createElement('canvas')
  c.width = c.height = tam
  const g = c.getContext('2d')
  if (!g) return c
  const h = tam / 2
  const grad = g.createRadialGradient(h, h, 0, h, h, h)
  grad.addColorStop(0, 'rgba(255,255,255,1)')
  grad.addColorStop(0.1, `rgba(${rgb},1)`)
  grad.addColorStop(0.25, `rgba(${rgb},0.5)`)
  grad.addColorStop(0.5, `rgba(${rgb},0.1)`)
  grad.addColorStop(1, `rgba(${rgb},0)`)
  g.fillStyle = grad
  g.fillRect(0, 0, tam, tam)
  return c
}

function pintor2D(lienzo: HTMLCanvasElement): Pintor | null {
  const ctx = lienzo.getContext('2d')
  if (!ctx) return null
  // Misma paleta que WebGL (OKLab + peso del amarillo), en 20 sprites.
  const cache = new Map<string, { sprites: HTMLCanvasElement[]; pesos: number[] }>()
  const paletaDe = (a: RGB, b: RGB, equilibrar: boolean) => {
    const clave = `${a}|${b}|${equilibrar}`
    let p = cache.get(clave)
    if (!p) {
      const colores = paleta(a, b, equilibrar, PASOS)
      p = { sprites: colores.map(([r, g, bl]) => crearSprite(`${r},${g},${bl}`)), pesos: colores.map((c) => c[3]) }
      cache.set(clave, p)
    }
    return p
  }
  let pal: { sprites: HTMLCanvasElement[]; pesos: number[] } = { sprites: [], pesos: [] }
  let ancho = 0
  let alto = 0

  return {
    redimensionar(w, h, dpr) {
      ancho = w
      alto = h
      lienzo.width = Math.round(w * dpr)
      lienzo.height = Math.round(h * dpr)
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
    },
    empezar(a, b, equilibrar = false) {
      pal = paletaDe(a, b, equilibrar)
      ctx.clearRect(0, 0, ancho, alto)
      ctx.globalCompositeOperation = 'lighter'
    },
    punto(x, y, radio, alfa, t) {
      if (alfa <= 0.003) return
      const i = Math.round(t * (PASOS - 1))
      const a = alfa * pal.pesos[i]
      ctx.globalAlpha = a > 1 ? 1 : a
      ctx.drawImage(pal.sprites[i], x - radio, y - radio, radio * 2, radio * 2)
    },
    terminar() {
      ctx.globalAlpha = 1
      ctx.globalCompositeOperation = 'source-over'
    },
    destruir() {},
  }
}

export function crearPintor(lienzo: HTMLCanvasElement): Pintor | null {
  return pintorWebGL(lienzo) ?? pintor2D(lienzo)
}
