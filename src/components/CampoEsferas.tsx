// Un solo <canvas> a pantalla completa que dibuja:
//  · anillos de microesferas alrededor de cada elemento con [data-orb]
//    (capas: adentro esferas grandes, afuera cada vez más chicas)
//  · polvo de fondo
// Reacciona al mouse/toque (atrae, brilla, onda expansiva al hacer clic),
// a la inclinación del celular y respeta prefers-reduced-motion.
import { useEffect, useRef } from 'react'

export type ModoEsferas = 'mixto' | 'morado'

type RGB = [number, number, number]
const MORADO: RGB = [168, 85, 247]
const AMARILLO: RGB = [250, 204, 21]
const VIOLETA: RGB = [109, 40, 217]
const FUCSIA: RGB = [217, 70, 239]
const PASOS = 20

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
}

interface Anillo {
  R: number // radio con el que se generaron las partículas
  hover: number
  nacido: number
  semilla: number
  particulas: Particula[]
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

const mezclar = (a: RGB, b: RGB, t: number) => a.map((v, i) => Math.round(v + (b[i] - v) * t)).join(',')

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

const paleta = (a: RGB, b: RGB) => Array.from({ length: PASOS }, (_, i) => crearSprite(mezclar(a, b, i / (PASOS - 1))))

/**
 * Opacidad real del elemento (multiplica la de sus ancestros), para que el anillo se desvanezca con su bloque.
 * Lee solo el estilo en línea (ahí escribe Framer Motion sus animaciones): getComputedStyle en cada
 * cuadro obligaba al navegador a recalcular estilos a media transición y tiraba los FPS en el celular.
 */
function opacidadEfectiva(el: HTMLElement): number {
  let o = 1
  for (let n: HTMLElement | null = el; n && n !== document.body; n = n.parentElement) {
    const v = n.style.opacity
    if (v !== '') o *= Number(v)
    if (o < 0.01) return 0
  }
  return o
}

const tamBase = (R: number) => Math.min(4.2, Math.max(1.9, R / 40))

function generarParticulas(R: number, capas: number, cx: number, cy: number, desdeCentro: boolean): Particula[] {
  const lista: Particula[] = []
  const base = tamBase(R)
  for (let c = 0; c < capas; c++) {
    const capa = CAPAS[c]
    const r = R * capa.radio
    const s = base * capa.tam
    const n = Math.max(12, Math.floor((2 * Math.PI * r) / (s * 2 * capa.espacio)))
    for (let k = 0; k < n; k++) {
      const ang = (k / n) * Math.PI * 2 + Math.random() * ((Math.PI * 2) / n) * 0.5
      const x = desdeCentro ? cx + (Math.random() - 0.5) * 8 : cx + Math.cos(ang) * r
      const y = desdeCentro ? cy + (Math.random() - 0.5) * 8 : cy + Math.sin(ang) * r
      lista.push({ capa: c, ang, jitter: (Math.random() - 0.5) * s * 1.6, fase: Math.random() * 6.283, x, y, vx: 0, vy: 0, brillo: 0 })
    }
  }
  return lista
}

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
    const ctx = lienzo?.getContext('2d')
    if (!lienzo || !ctx) return

    const sprites = { mixto: paleta(MORADO, AMARILLO), morado: paleta(VIOLETA, FUCSIA) }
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
      lienzo.width = Math.round(ancho * dpr)
      lienzo.height = Math.round(alto * dpr)
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
      const n = Math.round(Math.min(80, Math.max(30, (ancho * alto) / 9000)))
      polvo = Array.from({ length: n }, () => ({
        x: Math.random() * ancho,
        y: Math.random() * alto,
        vx: (Math.random() - 0.5) * 14,
        vy: (Math.random() - 0.5) * 14,
        s: 0.6 + Math.random() * 1.3,
        a: 0.15 + Math.random() * 0.35,
        fase: Math.random() * 6.283,
        tono: Math.floor(Math.random() * PASOS),
      }))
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
      anillos.forEach((a) => a.particulas.forEach((p) => empujar(p, FUERZA_ONDA)))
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

    const paso = (ahora: number) => {
      raf = requestAnimationFrame(paso)
      const quieto = reducidoRef.current
      const dt = Math.min(0.05, (ahora - ultimo) / 1000)
      ultimo = ahora
      if (!quieto) t += dt
      const pal = sprites[modoRef.current]
      const px = puntero.activo && !quieto ? puntero.x : -9999
      const py = puntero.activo && !quieto ? puntero.y : -9999

      // La física está afinada "por cuadro a 60 fps"; k la escala al tiempo real para que
      // se mueva igual en una pantalla de 60 Hz (celular) que en una de 144 Hz (la laptop).
      const k = Math.min(3, dt * 60)
      const suave = (f: number) => 1 - Math.pow(1 - f, k)
      incl.x += (incl.ox - incl.x) * suave(0.06)
      incl.y += (incl.oy - incl.y) * suave(0.06)

      ctx.clearRect(0, 0, ancho, alto)
      ctx.globalCompositeOperation = 'lighter'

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
        const s = p.s * 4
        ctx.globalAlpha = p.a * titilar
        ctx.drawImage(pal[p.tono], p.x - s, p.y - s, s * 2, s * 2)
      }

      // ── Anillos ──
      const nodos = document.querySelectorAll<HTMLElement>('[data-orb]')
      const vistos = new Set<HTMLElement>()
      const latido = quieto ? 0 : Math.pow(Math.max(0, Math.sin(t * 3.6)), 16) + 0.6 * Math.pow(Math.max(0, Math.sin(t * 3.6 - 0.55)), 16)

      nodos.forEach((el) => {
        const rect = el.getBoundingClientRect()
        if (rect.width < 4 || el.offsetWidth < 4) return
        vistos.add(el)
        const cx = rect.left + rect.width / 2
        const cy = rect.top + rect.height / 2
        // Radio sin la escala de la animación de entrada: si no, el anillo se regeneraba varias
        // veces mientras el bloque crecía (0.6 → 1) y daba tirones al volver al Dashboard.
        const R = el.offsetWidth / 2
        const grande = el.dataset.tam === 'lg'
        const capas = grande ? 4 : 3
        const progAttr = el.dataset.progreso
        const progreso = progAttr === undefined ? null : Number(progAttr)

        let anillo = anillos.get(el)
        if (!anillo) {
          anillo = { R, hover: 0, nacido: ahora, semilla: semillas++ * 1.7, particulas: generarParticulas(R, capas, cx, cy, !quieto) }
          anillos.set(el, anillo)
        } else if (Math.abs(R - anillo.R) / anillo.R > 0.15) {
          anillo.R = R
          anillo.particulas = generarParticulas(R, capas, cx, cy, false)
        }

        const dentro = Math.hypot(puntero.x - cx, puntero.y - cy) < R
        anillo.hover += ((dentro && puntero.activo && !quieto ? 1 : 0) - anillo.hover) * suave(0.08)
        const respiro = anillo.hover * 0.03 + (grande ? latido * 0.025 : 0)
        const vida = (quieto ? 1 : Math.min(1, (ahora - anillo.nacido) / 700)) * opacidadEfectiva(el)
        const base = tamBase(R)

        for (const p of anillo.particulas) {
          const capa = CAPAS[p.capa]
          if (!quieto) p.ang += capa.vel * dt * (1 + anillo.hover * 3)
          const r = R * capa.radio * (1 + respiro) + p.jitter + (quieto ? 0 : Math.sin(t * 1.3 + p.fase) * R * 0.012)
          const prof = 1 + p.capa * 0.8
          const hx = cx + Math.cos(p.ang) * r + incl.x * 2 * prof
          const hy = cy + Math.sin(p.ang) * r + incl.y * 2 * prof

          let objetivoBrillo = anillo.hover * 0.35 + (grande ? latido * 0.5 : 0)
          if (quieto) {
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

          let sprite: HTMLCanvasElement
          let alfa: number
          if (progreso !== null) {
            const frac = (((p.ang + Math.PI / 2) % (Math.PI * 2)) + Math.PI * 2) % (Math.PI * 2) / (Math.PI * 2)
            const encendida = frac <= progreso
            sprite = encendida ? pal[PASOS - 1] : pal[0]
            alfa = encendida ? 1 : 0.2 + p.brillo * 0.4
          } else {
            const u = (Math.sin(p.ang + t * 0.25 + anillo.semilla) + 1) / 2
            sprite = pal[Math.round(u * (PASOS - 1))]
            alfa = 0.8
          }
          const s = base * capa.tam * (1 + p.brillo * 0.7) * 4
          ctx.globalAlpha = Math.min(1, alfa + p.brillo * 0.5) * vida
          ctx.drawImage(sprite, p.x - s, p.y - s, s * 2, s * 2)
        }
      })

      anillos.forEach((_, el) => {
        if (!vistos.has(el)) anillos.delete(el)
      })
      ctx.globalAlpha = 1
      ctx.globalCompositeOperation = 'source-over'
    }

    redimensionar()
    window.addEventListener('resize', redimensionar)
    window.addEventListener('pointermove', alMover, { passive: true })
    window.addEventListener('pointerdown', alPresionar, { passive: true })
    window.addEventListener('pointerup', alSoltar, { passive: true })
    window.addEventListener('pointercancel', alSoltar, { passive: true })
    window.addEventListener('pointerout', alSalir, { passive: true })
    window.addEventListener('deviceorientation', alInclinar, { passive: true })
    raf = requestAnimationFrame(paso)

    return () => {
      cancelAnimationFrame(raf)
      window.removeEventListener('resize', redimensionar)
      window.removeEventListener('pointermove', alMover)
      window.removeEventListener('pointerdown', alPresionar)
      window.removeEventListener('pointerup', alSoltar)
      window.removeEventListener('pointercancel', alSoltar)
      window.removeEventListener('pointerout', alSalir)
      window.removeEventListener('deviceorientation', alInclinar)
    }
  }, [])

  return <canvas ref={lienzoRef} className="campo-esferas" aria-hidden="true" />
}
