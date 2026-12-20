// Un solo <canvas> a pantalla completa que dibuja:
//  · anillos de microesferas alrededor de cada elemento con [data-orb]
//    (capas: adentro esferas grandes, afuera cada vez más chicas)
//  · polvo de fondo
// Reacciona al mouse/toque (atrae, brilla, onda expansiva al hacer clic),
// a la inclinación del celular y respeta prefers-reduced-motion.
//
// Rendimiento (importante en celular):
//  · el dibujo va por WebGL en una sola llamada por cuadro (ver pintorEsferas.ts)
//  · la aparición/desaparición de los anillos la lleva este mismo reloj, sin leer estilos del DOM
//    (Framer Motion anima la opacidad en el navegador y el DOM no la ve a medio camino)
import { useEffect, useRef } from 'react'
import { RETRASO_DASHBOARD, SALIDA } from '../lib/transiciones'
import { crearPintor, type Pintor, type RGB } from './pintorEsferas'

export type ModoEsferas = 'mixto' | 'morado'

const PALETAS: Record<ModoEsferas, [RGB, RGB]> = {
  // Solo morado fuerte y amarillo fuerte (los colores favoritos de Andrés y su novia).
  mixto: [
    [150, 60, 245],
    [255, 210, 10],
  ],
  morado: [
    [109, 40, 217],
    [217, 70, 239],
  ],
}

// radio relativo al borde del bloque, tamaño relativo, separación (en diámetros) y giro (rad/s)
const CAPAS = [
  { radio: 1.0, tam: 1.0, espacio: 2.0, vel: 0.1 },
  { radio: 1.085, tam: 0.7, espacio: 2.9, vel: -0.07 },
  { radio: 1.17, tam: 0.48, espacio: 3.8, vel: 0.05 },
  { radio: 1.255, tam: 0.32, espacio: 4.8, vel: -0.035 },
]

const RESORTE = 0.05
const FRICCION = 0.84
const ALCANCE_PUNTERO = 110
const ATRACCION = 1.4
const ALCANCE_ONDA = 260
const FUERZA_ONDA = 16
const APARECER = 0.35 // s que tarda un anillo en encenderse (después de su retraso), al ritmo de su bloque
const DESVANECER = 0.3 // s que tarda un anillo en encenderse/apagarse cuando su bloque se muestra/oculta (como el fade del Dashboard)

interface Particula {
  capa: number
  ang: number
  jitter: number
  fase: number
  x: number
  y: number
  vx: number
  vy: number
  brillo: number
  /** Umbral fijo (0..1) para decidir su lado en la zona de cambio de color (disolvencia). */
  umbral: number
}

interface Anillo {
  R: number // radio con el que se generaron las partículas
  hover: number
  nacido: number
  retraso: number // s, el mismo con el que aparece su bloque
  arrancado: boolean
  semilla: number
  particulas: Particula[]
  /** Encendido 0..1 (lineal; se dibuja con curva). Lo lleva cada anillo según si su bloque se ve. */
  vis: number
  /** A dónde va `vis`: 1 si su bloque se ve, 0 si está oculto (`inert`) o saliéndose (`data-saliendo`). */
  objetivo: number
  /** Al volver a verse espera hasta este momento (lo mismo que su texto) antes de encenderse. */
  espera: number
  /** Al volver a verse, las partículas aparecen quietas en su lugar (sin velocidad vieja). */
  reubicar: boolean
  /** Centro del cuadro anterior: si el bloque se mueve (scroll), las partículas se mueven con él. */
  cx: number
  cy: number
}

interface Polvo {
  x: number
  y: number
  vx: number
  vy: number
  s: number
  a: number
  fase: number
  tono: number
}

const tamBase = (R: number) => Math.min(4.2, Math.max(1.9, R / 40))

/**
 * Disolvencia morado ↔ amarillo (pedido de Andrés: solo esos dos colores, nunca uno de en medio).
 * `u` (0..1) es dónde va la partícula en el recorrido morado → amarillo. Fuera de la franja central
 * es morada (0) o amarilla (1); dentro, cada una elige su lado con su umbral fijo, así se intercalan,
 * y se apaga un poco hacia el centro de la franja: se ve un desvanecido de puntitos, no una mezcla.
 */
const FRANJA = 0.2
function disolver(u: number, umbral: number): { lado: 0 | 1; alfa: number } {
  if (u <= 0.5 - FRANJA) return { lado: 0, alfa: 1 }
  if (u >= 0.5 + FRANJA) return { lado: 1, alfa: 1 }
  const s = (u - (0.5 - FRANJA)) / (2 * FRANJA) // 0..1 dentro de la franja
  return { lado: s > umbral ? 1 : 0, alfa: 1 - 0.45 * (1 - Math.abs(2 * s - 1)) }
}
const suavizar = (x: number) => x * x * (3 - 2 * x)

/** @param escala  0.6 = nacen al 60 % del radio y crecen con su bloque (que entra de 0.6 a 1); 1 = ya en su lugar. */
function generarParticulas(R: number, capas: number, cx: number, cy: number, escala: number): Particula[] {
  const lista: Particula[] = []
  const base = tamBase(R)
  for (let c = 0; c < capas; c++) {
    const capa = CAPAS[c]
    const r = R * capa.radio
    const s = base * capa.tam
    const n = Math.max(12, Math.floor((2 * Math.PI * r) / (s * 2 * capa.espacio)))
    for (let k = 0; k < n; k++) {
      const ang = (k / n) * Math.PI * 2 + Math.random() * ((Math.PI * 2) / n) * 0.5
      const x = cx + Math.cos(ang) * r * escala
      const y = cy + Math.sin(ang) * r * escala
      lista.push({ capa: c, ang, jitter: (Math.random() - 0.5) * s * 1.6, fase: Math.random() * 6.283, x, y, vx: 0, vy: 0, brillo: 0, umbral: Math.random() })
    }
  }
  return lista
}

function crearPolvo(ancho: number, alto: number): Polvo {
  return {
    x: Math.random() * ancho,
    y: Math.random() * alto,
    vx: (Math.random() - 0.5) * 14,
    vy: (Math.random() - 0.5) * 14,
    s: 0.6 + Math.random() * 1.3,
    a: 0.15 + Math.random() * 0.35,
    fase: Math.random() * 6.283,
    tono: Math.random(),
  }
}

/**
 * Cada anillo se enciende o se apaga solo según su bloque: oculto con `inert` (el Dashboard cuando
 * estás en otra pantalla) o saliéndose (`data-saliendo`, p. ej. el Resumen al irte) → se apaga.
 */
export function CampoEsferas({ modo, reducido }: { modo: ModoEsferas; reducido: boolean }) {
  const lienzoRef = useRef<HTMLCanvasElement>(null)
  const modoRef = useRef(modo)
  const reducidoRef = useRef(reducido)

  useEffect(() => {
    modoRef.current = modo
    reducidoRef.current = reducido
  }, [modo, reducido])

  useEffect(() => {
    const lienzo = lienzoRef.current
    if (!lienzo) return
    let pintor: Pintor | null = crearPintor(lienzo)
    if (!pintor) return

    const anillos = new Map<HTMLElement, Anillo>()
    const puntero = { x: -9999, y: -9999, activo: false }
    const incl = { x: 0, y: 0, ox: 0, oy: 0 }
    let polvo: Polvo[] = []
    let ancho = 0
    let alto = 0
    let t = 0
    let ultimo = performance.now()
    let raf = 0
    let semillas = 0

    const redimensionar = () => {
      const dpr = Math.min(2, window.devicePixelRatio || 1)
      ancho = window.innerWidth
      alto = window.innerHeight
      pintor?.redimensionar(ancho, alto, dpr)
      // El polvo se conserva (en el celular la ventana cambia de alto al esconderse la barra de Chrome).
      const n = Math.round(Math.min(80, Math.max(30, (ancho * alto) / 9000)))
      while (polvo.length < n) polvo.push(crearPolvo(ancho, alto))
      polvo.length = n
    }

    const onda = (x: number, y: number) => {
      if (reducidoRef.current) return
      const empujar = (p: { x: number; y: number; vx: number; vy: number }, fuerza: number) => {
        const dx = p.x - x
        const dy = p.y - y
        const d = Math.hypot(dx, dy) || 1
        if (d > ALCANCE_ONDA) return
        const f = (1 - d / ALCANCE_ONDA) * fuerza
        p.vx += (dx / d) * f
        p.vy += (dy / d) * f
      }
      // Solo los anillos que se ven. Los ocultos (Dashboard mientras estás en otra pantalla) están
      // congelados sin fricción: antes cada toque les sumaba velocidad y al volver salían volando.
      anillos.forEach((a) => {
        if (a.vis > 0 && a.objetivo === 1) a.particulas.forEach((p) => empujar(p, FUERZA_ONDA))
      })
      polvo.forEach((p) => empujar(p, FUERZA_ONDA * 6))
    }

    const alMover = (e: PointerEvent) => {
      puntero.x = e.clientX
      puntero.y = e.clientY
      puntero.activo = true
    }
    const alPresionar = (e: PointerEvent) => {
      alMover(e)
      onda(e.clientX, e.clientY)
    }
    const alSoltar = (e: PointerEvent) => {
      if (e.pointerType !== 'mouse') puntero.activo = false
    }
    const alSalir = (e: PointerEvent) => {
      if (!e.relatedTarget) puntero.activo = false
    }
    const alInclinar = (e: DeviceOrientationEvent) => {
      if (e.gamma == null || e.beta == null) return
      incl.ox = Math.max(-1, Math.min(1, e.gamma / 35))
      incl.oy = Math.max(-1, Math.min(1, (e.beta - 45) / 35))
    }
    // Android puede quitarle el GPU a la página (p. ej. al ir a otra app): se recrea al volver.
    const alPerderGPU = (e: Event) => e.preventDefault()
    const alRecuperarGPU = () => {
      pintor = crearPintor(lienzo)
      redimensionar()
    }

    const paso = (ahora: number) => {
      raf = requestAnimationFrame(paso)
      if (!pintor) return
      const lapiz = pintor
      const quieto = reducidoRef.current
      const dt = Math.min(0.05, (ahora - ultimo) / 1000)
      ultimo = ahora
      if (!quieto) t += dt
      const [colA, colB] = PALETAS[modoRef.current]
      const px = puntero.activo && !quieto ? puntero.x : -9999
      const py = puntero.activo && !quieto ? puntero.y : -9999

      // La física está afinada "por cuadro a 60 fps"; k la escala al tiempo real para que
      // se mueva igual en una pantalla de 60 Hz (celular) que en una de 144 Hz (la laptop).
      const k = Math.min(3, dt * 60)
      const suave = (f: number) => 1 - Math.pow(1 - f, k)
      incl.x += (incl.ox - incl.x) * suave(0.06)
      incl.y += (incl.oy - incl.y) * suave(0.06)

      // Paleta mixta: solo morado y amarillo (disolvencia, ver `disolver`); la morada de Movimientos
      // sigue con su degradado continuo de siempre.
      const mixto = modoRef.current === 'mixto'
      lapiz.empezar(colA, colB)

      // ── Polvo de fondo ──
      for (const p of polvo) {
        if (!quieto) {
          const dx = p.x - px
          const dy = p.y - py
          const d2 = dx * dx + dy * dy
          if (d2 < 14400) {
            const d = Math.sqrt(d2) || 1
            p.vx += (dx / d) * (1 - d / 120) * 30 * dt
            p.vy += (dy / d) * (1 - d / 120) * 30 * dt
          }
          p.vx *= Math.pow(0.995, k)
          p.vy *= Math.pow(0.995, k)
          p.x += p.vx * dt
          p.y += p.vy * dt
          if (p.x < -10) p.x = ancho + 10
          if (p.x > ancho + 10) p.x = -10
          if (p.y < -10) p.y = alto + 10
          if (p.y > alto + 10) p.y = -10
        }
        const titilar = quieto ? 1 : 0.6 + 0.4 * Math.sin(t * 1.5 + p.fase)
        lapiz.punto(p.x, p.y, p.s * 4, p.a * titilar, mixto ? (p.tono < 0.5 ? 0 : 1) : p.tono)
      }

      // ── Anillos ──
      const nodos = document.querySelectorAll<HTMLElement>('[data-orb]')
      const vistos = new Set<HTMLElement>()
      const latido = quieto ? 0 : Math.pow(Math.max(0, Math.sin(t * 3.6)), 16) + 0.6 * Math.pow(Math.max(0, Math.sin(t * 3.6 - 0.55)), 16)

      nodos.forEach((el) => {
        // Radio sin la escala de la animación de entrada (offsetWidth), centro con ella (rect).
        const R = el.offsetWidth / 2
        if (R < 2) return
        vistos.add(el)

        // ¿Se ve su bloque? Oculto (inert) o saliéndose (data-saliendo) → el anillo se apaga.
        const saliendo = !!el.closest('[data-saliendo]')
        const meta = saliendo || el.closest('[inert]') ? 0 : 1

        let anillo = anillos.get(el)
        if (!anillo) {
          anillo = {
            R,
            hover: 0,
            nacido: ahora,
            retraso: Number(el.dataset.retraso) || 0,
            arrancado: false,
            semilla: semillas++ * 1.7,
            particulas: [],
            vis: meta,
            objetivo: meta,
            espera: 0,
            reubicar: false,
            cx: NaN,
            cy: NaN,
          }
          anillos.set(el, anillo)
        }
        // Al volver a verse (p. ej. regresar al Dashboard) espera lo mismo que su texto antes de
        // encenderse, y sus partículas aparecen quietas en su lugar.
        if (meta === 1 && anillo.objetivo === 0) {
          anillo.espera = ahora + RETRASO_DASHBOARD * 1000
          anillo.reubicar = true
        }
        anillo.objetivo = meta
        if (quieto) anillo.vis = meta
        else if (anillo.vis < meta && ahora >= anillo.espera) anillo.vis = Math.min(1, anillo.vis + dt / DESVANECER)
        else if (anillo.vis > meta) anillo.vis = Math.max(0, anillo.vis - dt / (saliendo ? SALIDA : DESVANECER))
        // Oculto: se queda como está (sin física ni dibujo) hasta volver.
        if (anillo.vis === 0) return
        // Misma curva que el fade del texto (easeOut ≈ 1 − (1 − p)²), de subida y de bajada.
        const encendido = meta === 1 ? 1 - (1 - anillo.vis) ** 2 : anillo.vis ** 2
        // Espera el mismo retraso que su bloque; así el anillo nace a la vez que el texto.
        const edad = (ahora - anillo.nacido) / 1000 - (quieto ? 0 : anillo.retraso)
        if (edad < 0) return

        const rect = el.getBoundingClientRect()
        const cx = rect.left + rect.width / 2
        const cy = rect.top + rect.height / 2
        const grande = el.dataset.tam === 'lg'
        const capas = grande ? 4 : 3
        const progAttr = el.dataset.progreso
        const progreso = progAttr === undefined ? null : Number(progAttr)

        if (!anillo.arrancado) {
          anillo.arrancado = true
          anillo.R = R
          anillo.particulas = generarParticulas(R, capas, cx, cy, quieto ? 1 : 0.6)
        } else if (Math.abs(R - anillo.R) / anillo.R > 0.15) {
          anillo.R = R
          anillo.particulas = generarParticulas(R, capas, cx, cy, 1)
        } else if (Number.isFinite(anillo.cx) && (cx !== anillo.cx || cy !== anillo.cy)) {
          // El bloque se movió (scroll, reacomodo): las partículas se mueven con él en el mismo
          // cuadro, en vez de perseguirlo con el resorte y quedarse atrás.
          const mx = cx - anillo.cx
          const my = cy - anillo.cy
          for (const p of anillo.particulas) {
            p.x += mx
            p.y += my
          }
        }
        anillo.cx = cx
        anillo.cy = cy
        const reubicar = anillo.reubicar
        anillo.reubicar = false

        const dentro = Math.hypot(puntero.x - cx, puntero.y - cy) < R
        anillo.hover += ((dentro && puntero.activo && !quieto ? 1 : 0) - anillo.hover) * suave(0.08)
        const respiro = anillo.hover * 0.03 + (grande ? latido * 0.025 : 0)
        const vida = (quieto ? 1 : suavizar(Math.min(1, edad / APARECER))) * encendido
        const base = tamBase(R)

        for (const p of anillo.particulas) {
          const capa = CAPAS[p.capa]
          if (!quieto) p.ang += capa.vel * dt * (1 + anillo.hover * 3)
          const r = R * capa.radio * (1 + respiro) + p.jitter + (quieto ? 0 : Math.sin(t * 1.3 + p.fase) * R * 0.012)
          const prof = 1 + p.capa * 0.8
          const hx = cx + Math.cos(p.ang) * r + incl.x * 2 * prof
          const hy = cy + Math.sin(p.ang) * r + incl.y * 2 * prof

          let objetivoBrillo = anillo.hover * 0.35 + (grande ? latido * 0.5 : 0)
          if (reubicar) {
            p.vx = 0
            p.vy = 0
            p.brillo = 0
          }
          if (quieto || reubicar) {
            p.x = hx
            p.y = hy
          } else {
            p.vx += (hx - p.x) * RESORTE * k
            p.vy += (hy - p.y) * RESORTE * k
            const dx = p.x - px
            const dy = p.y - py
            const d2 = dx * dx + dy * dy
            if (d2 < ALCANCE_PUNTERO * ALCANCE_PUNTERO) {
              const d = Math.sqrt(d2) || 1
              const f = 1 - d / ALCANCE_PUNTERO
              p.vx -= (dx / d) * f * f * ATRACCION * k
              p.vy -= (dy / d) * f * f * ATRACCION * k
              objetivoBrillo += f
            }
            const friccion = Math.pow(FRICCION, k)
            p.vx *= friccion
            p.vy *= friccion
            p.x += p.vx * k
            p.y += p.vy * k
            objetivoBrillo += Math.min(1, (Math.abs(p.vx) + Math.abs(p.vy)) * 0.08)
          }
          p.brillo += (Math.min(1.4, objetivoBrillo) - p.brillo) * suave(0.15)

          let tono: number
          let alfa: number
          if (progreso !== null) {
            const frac = ((((p.ang + Math.PI / 2) % (Math.PI * 2)) + Math.PI * 2) % (Math.PI * 2)) / (Math.PI * 2)
            const encendida = frac <= progreso
            tono = encendida ? 1 : 0
            alfa = encendida ? 1 : 0.2 + p.brillo * 0.4
          } else {
            const u = (Math.sin(p.ang + t * 0.25 + anillo.semilla) + 1) / 2
            if (mixto) {
              const d = disolver(u, p.umbral)
              tono = d.lado
              alfa = 0.8 * d.alfa
            } else {
              tono = u
              alfa = 0.8
            }
          }
          const s = base * capa.tam * (1 + p.brillo * 0.7) * 4
          lapiz.punto(p.x, p.y, s, Math.min(1, alfa + p.brillo * 0.5) * vida, tono)
        }
      })

      anillos.forEach((_, el) => {
        if (!vistos.has(el)) anillos.delete(el)
      })
      lapiz.terminar()
    }

    redimensionar()
    window.addEventListener('resize', redimensionar)
    window.addEventListener('pointermove', alMover, { passive: true })
    window.addEventListener('pointerdown', alPresionar, { passive: true })
    window.addEventListener('pointerup', alSoltar, { passive: true })
    window.addEventListener('pointercancel', alSoltar, { passive: true })
    window.addEventListener('pointerout', alSalir, { passive: true })
    window.addEventListener('deviceorientation', alInclinar, { passive: true })
    lienzo.addEventListener('webglcontextlost', alPerderGPU)
    lienzo.addEventListener('webglcontextrestored', alRecuperarGPU)
    raf = requestAnimationFrame(paso)

    return () => {
      cancelAnimationFrame(raf)
      pintor?.destruir()
      window.removeEventListener('resize', redimensionar)
      window.removeEventListener('pointermove', alMover)
      window.removeEventListener('pointerdown', alPresionar)
      window.removeEventListener('pointerup', alSoltar)
      window.removeEventListener('pointercancel', alSoltar)
      window.removeEventListener('pointerout', alSalir)
      window.removeEventListener('deviceorientation', alInclinar)
      lienzo.removeEventListener('webglcontextlost', alPerderGPU)
      lienzo.removeEventListener('webglcontextrestored', alRecuperarGPU)
    }
  }, [])

  return <canvas ref={lienzoRef} className="campo-esferas" aria-hidden="true" />
}
