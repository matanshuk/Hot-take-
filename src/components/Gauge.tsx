import { t } from '@/lib/i18n'
import { useEffect, useRef, useState, type RefObject } from 'react'
import * as sfx from '@/lib/sfx'

/*
  Pressure gauge for the match score. The needle starts at 100 and sinks to `target`.
  Every effect is a continuous function of the current value, so things build up step by step:
  90 trembling · 80 turning red · 70 first cracks · 60 steam · 50 harder shaking, more cracks
  40 fire · 30 breaking apart · 20 and below turning to ash.
*/

const C = 150
const clamp01 = (x: number) => Math.max(0, Math.min(1, x))
const ang = (v: number) => 135 + v * 2.7 // degrees, svg coords (0 = east, clockwise)
const rad = (d: number) => (d * Math.PI) / 180
const polar = (r: number, d: number) => [C + r * Math.cos(rad(d)), C + r * Math.sin(rad(d))]

export function effects(v: number) {
  return {
    // tuned to the range real friends usually land in (about 45-95)
    shake: v <= 97 ? 0.5 + clamp01((97 - v) / 55) ** 1.3 * 11 : 0,
    heat: clamp01((92 - v) / 32),
    cracks: [
      clamp01((85 - v) / 12),
      clamp01((78 - v) / 11),
      clamp01((72 - v) / 10),
      clamp01((66 - v) / 10),
      clamp01((60 - v) / 8),
    ],
    // fire and steam burn out as the dial turns to ash
    steam: clamp01((80 - v) / 18) * (1 - clamp01((46 - v) / 12) * 0.8),
    fire: clamp01((62 - v) / 12) * (1 - clamp01((46 - v) / 10) * 0.92),
    brk: clamp01((54 - v) / 10),
    ash: clamp01((46 - v) / 12),
  }
}

function arc(r: number, a0: number, a1: number) {
  const [x0, y0] = polar(r, a0)
  const [x1, y1] = polar(r, a1)
  return `M${x0} ${y0} A${r} ${r} 0 ${a1 - a0 > 180 ? 1 : 0} 1 ${x1} ${y1}`
}

const CRACKS = [
  'M243 82 L214 104 L206 131 L183 140 M214 104 L232 121',
  'M70 92 L96 112 L101 138 L124 146 M96 112 L82 132 L88 150',
  'M226 226 L204 202 L178 196 L166 172 M204 202 L214 180',
  'M150 23 L146 58 L160 84 L152 112 M146 58 L126 70',
  'M60 210 L92 196 L112 206 L134 168 M92 196 L86 176 M112 206 L120 236',
]

// three jagged wedges the dial breaks into
function wedge(a0: number, a1: number, seed: number) {
  const pts: number[][] = [[C, C]]
  const zig = (a: number, s: number) => {
    const out: number[][] = []
    for (let i = 1; i <= 6; i++) {
      const r = i * 40
      out.push(polar(r, a + (i % 2 ? 7 : -7) * s))
    }
    return out
  }
  pts.push(...zig(a0, seed))
  for (let a = a0; a <= a1; a += 10) pts.push(polar(260, a))
  pts.push(...zig(a1, -seed).reverse())
  return pts.map((p) => p.join(',')).join(' ')
}
const PIECES = [
  { a0: -100, a1: 25, dir: -38 },
  { a0: 25, a1: 145, dir: 85 },
  { a0: 145, a1: 260, dir: 200 },
]

function Dial({ v, fx, uid }: { v: number; fx: ReturnType<typeof effects>; uid: string }) {
  const ticks = []
  for (let t = 0; t <= 100; t += 5) {
    const major = t % 10 === 0
    const [x0, y0] = polar(major ? 114 : 118, ang(t))
    const [x1, y1] = polar(126, ang(t))
    ticks.push(<line key={t} x1={x0} y1={y0} x2={x1} y2={y1} stroke="#1c1c1e" strokeWidth={major ? 2.4 : 1.2} strokeLinecap="round" />)
    if (t % 20 === 0) {
      const [tx, ty] = polar(97, ang(t))
      ticks.push(
        <text key={'n' + t} x={tx} y={ty + 4} textAnchor="middle" fontSize="12" fontWeight="600" fill="#3a3a3c">
          {t}
        </text>,
      )
    }
  }
  const needleA = ang(v)
  return (
    <g>
      <circle cx={C} cy={C} r={148} fill={`url(#bezel-${uid})`} />
      <circle cx={C} cy={C} r={137} fill="#1c1c1e" />
      <circle cx={C} cy={C} r={131} fill={`url(#face-${uid})`} />
      <circle cx={C} cy={C} r={131} fill="#ff3b30" opacity={fx.heat * 0.42} />
      <path d={arc(108, ang(0), ang(55))} stroke="#ff3b30" strokeWidth={9} fill="none" />
      <path d={arc(108, ang(55), ang(75))} stroke="#ff9500" strokeWidth={9} fill="none" />
      <path d={arc(108, ang(75), ang(100))} stroke="#34c759" strokeWidth={9} fill="none" />
      {ticks}
      <text x={C} y={196} textAnchor="middle" fontSize="11" fontWeight="600" letterSpacing="2" fill="#636366">
        {t('MATCH · התאמה')}
      </text>
      <rect x={C - 44} y={206} width={88} height={36} rx={9} fill="#1c1c1e" />
      <text x={C} y={232} textAnchor="middle" fontSize="24" fontWeight="700" fill={fx.heat > 0.5 ? '#ff6961' : '#30d158'} style={{ fontVariantNumeric: 'tabular-nums' }}>
        {Math.round(v)}%
      </text>
      {CRACKS.map((d, i) =>
        fx.cracks[i] > 0 ? (
          <g key={i}>
            <path d={d} pathLength={1} strokeDasharray="1 1" strokeDashoffset={1 - fx.cracks[i]} stroke="#ffffff" strokeWidth={3.2} fill="none" opacity={0.7} strokeLinejoin="round" strokeLinecap="round" />
            <path d={d} pathLength={1} strokeDasharray="1 1" strokeDashoffset={1 - fx.cracks[i]} stroke="#1c1c1e" strokeWidth={1.4} fill="none" strokeLinejoin="round" strokeLinecap="round" />
          </g>
        ) : null,
      )}
      <g transform={`rotate(${needleA} ${C} ${C})`}>
        <polygon points={`${C - 22},${C - 4} ${C + 112},${C} ${C - 22},${C + 4}`} fill="#ff3b30" />
      </g>
      <circle cx={C} cy={C} r={11} fill="#2c2c2e" />
      <circle cx={C} cy={C} r={4} fill="#8e8e93" />
      <ellipse cx={C - 18} cy={C - 70} rx={92} ry={44} fill="#ffffff" opacity={0.22} />
    </g>
  )
}

type P = { x: number; y: number; vx: number; vy: number; r: number; life: number; max: number; kind: 'steam' | 'fire' | 'ash' | 'ember' }

type Shard = { x: number; y: number; vx: number; vy: number; rot: number; vr: number; pts: number[][]; life: number; max: number }

export function Gauge({ target, onDone, skip, shakeRef }: { target: number; onDone: () => void; skip: number; shakeRef?: RefObject<HTMLElement | null> }) {
  const [v, setV] = useState(100)
  const [jit, setJit] = useState({ x: 0, y: 0, r: 0 })
  const canvas = useRef<HTMLCanvasElement>(null)
  const shardCanvas = useRef<HTMLCanvasElement>(null)
  const svgRef = useRef<SVGSVGElement>(null)
  const vRef = useRef(100)
  const doneRef = useRef(false)
  const uid = useRef(Math.random().toString(36).slice(2, 7)).current

  // skipping jumps to the end value
  useEffect(() => {
    if (skip > 0) {
      vRef.current = target
      setV(target)
    }
  }, [skip, target])

  useEffect(() => {
    const reduce = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches
    const dur = reduce ? 900 : 1600 + (100 - target) * 95
    const start = performance.now()
    let raf = 0
    const parts: P[] = []
    const cv = canvas.current!
    const ctx = cv.getContext('2d')!
    const dpr = Math.min(2, window.devicePixelRatio || 1)
    const W = 360
    const H = 460
    cv.width = W * dpr
    cv.height = H * dpr
    ctx.scale(dpr, dpr)
    // gauge center inside the canvas
    const gx = W / 2
    const gy = 280

    // full-screen layer for flying glass
    const sc = shardCanvas.current!
    const sctx = sc.getContext('2d')!
    const SW = window.innerWidth
    const SH = window.innerHeight
    sc.width = SW * dpr
    sc.height = SH * dpr
    sctx.scale(dpr, dpr)
    const shards: Shard[] = []
    const gaugeCenter = () => {
      const b = svgRef.current?.getBoundingClientRect()
      return b ? { x: b.left + b.width / 2, y: b.top + b.height / 2, r: b.width * (150 / 360) } : { x: SW / 2, y: SH / 2, r: 150 }
    }
    const spawnShards = (n: number, power: number, fromRim: boolean) => {
      const c = gaugeCenter()
      for (let i = 0; i < n; i++) {
        const a = Math.random() * Math.PI * 2
        const r0 = fromRim ? c.r * (0.3 + Math.random() * 0.7) : c.r * Math.random() * 0.8
        const sp = power * (0.4 + Math.random())
        const size = 4 + Math.random() * (fromRim ? 16 : 8)
        const k = 3 + Math.floor(Math.random() * 2)
        const pts = Array.from({ length: k }, (_, j) => {
          const aa = (j / k) * Math.PI * 2 + Math.random() * 0.9
          const rr = size * (0.5 + Math.random() * 0.7)
          return [Math.cos(aa) * rr, Math.sin(aa) * rr]
        })
        shards.push({ x: c.x + Math.cos(a) * r0, y: c.y + Math.sin(a) * r0, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp - power * 0.5, rot: Math.random() * 6, vr: (Math.random() - 0.5) * 0.4, pts, life: 0, max: 70 + Math.random() * 60 })
      }
    }
    const prevCracks = [0, 0, 0, 0, 0]
    let broke = false
    let kick = 0
    let lastTick = 100

    const frame = (now: number) => {
      const t = clamp01((now - start) / dur)
      const eased = t < 0.5 ? 2 * t * t : 1 - (-2 * t + 2) ** 2 / 2
      const cur = Math.min(vRef.current, 100 - (100 - target) * eased)
      vRef.current = cur
      setV(cur)
      if (cur <= target + 0.01 && !doneRef.current) {
        doneRef.current = true
        onDone()
      }
      const fx = effects(cur)
      const s = reduce ? 0 : fx.shake
      setJit({ x: (Math.random() - 0.5) * s, y: (Math.random() - 0.5) * s, r: (Math.random() - 0.5) * s * 0.25 })

      // events: each new crack snaps, the first break shatters the glass
      fx.cracks.forEach((c, i) => {
        if (prevCracks[i] === 0 && c > 0) {
          sfx.crack(0.7 + i * 0.1)
          kick = Math.max(kick, 5 + i)
          if (!reduce) spawnShards(5 + i * 2, 3, false)
        }
        prevCracks[i] = c
      })
      if (!broke && fx.brk > 0.02) {
        broke = true
        sfx.shatter()
        kick = 20
        if (!reduce) spawnShards(55, 9, true)
      }
      if (fx.brk > 0.02 && Math.random() < 0.04 && !reduce) spawnShards(2, 4, true)

      // sound layers follow the same values as the visuals
      sfx.setLayers(fx.steam, fx.fire, clamp01((97 - cur) / 60))
      if (Math.random() < (fx.shake / 11) * 0.03) sfx.creak(0.5 + fx.shake / 22)
      if (Math.random() < fx.fire * 0.3) sfx.pop()
      if (lastTick - cur >= 1 && cur > target + 0.3) {
        lastTick = Math.floor(cur)
        sfx.tick()
      }

      // the whole screen shakes too
      if (shakeRef?.current) {
        // once the needle stops, the screen settles so the buttons are easy to tap
        const a = reduce ? 0 : (doneRef.current ? 0 : s * 0.5) + kick
        shakeRef.current.style.transform = a > 0.05 ? `translate(${(Math.random() - 0.5) * a}px, ${(Math.random() - 0.5) * a}px)` : ''
      }
      kick *= 0.88

      // flying glass
      sctx.clearRect(0, 0, SW, SH)
      for (let i = shards.length - 1; i >= 0; i--) {
        const sh = shards[i]
        sh.life++
        sh.vy += 0.32
        sh.vx *= 0.99
        sh.x += sh.vx
        sh.y += sh.vy
        sh.rot += sh.vr
        const k = sh.life / sh.max
        if (k >= 1 || sh.y > SH + 40) {
          shards.splice(i, 1)
          continue
        }
        sctx.save()
        sctx.translate(sh.x, sh.y)
        sctx.rotate(sh.rot)
        sctx.globalAlpha = 1 - k * k
        sctx.beginPath()
        sh.pts.forEach(([px, py], j) => (j ? sctx.lineTo(px, py) : sctx.moveTo(px, py)))
        sctx.closePath()
        sctx.fillStyle = 'rgba(220,232,255,0.35)'
        sctx.fill()
        sctx.strokeStyle = 'rgba(255,255,255,0.85)'
        sctx.lineWidth = 1
        sctx.stroke()
        sctx.restore()
      }

      // spawn particles
      if (!reduce) {
        const ns = Math.floor(fx.steam * 1.6 + Math.random() * Math.min(1, fx.steam * 3))
        for (let s = 0; s < ns; s++)
          parts.push({ x: gx + (Math.random() - 0.5) * 220, y: gy - 115 + Math.random() * 40, vx: (Math.random() - 0.5) * 0.7, vy: -0.7 - Math.random() * 1.1, r: 10 + Math.random() * 12, life: 0, max: 90 + Math.random() * 60, kind: 'steam' })
        for (let k = 0; k < Math.round(fx.fire * 4); k++) {
          const a = rad(200 + Math.random() * 140)
          parts.push({ x: gx + Math.cos(a) * 150 * (0.6 + Math.random() * 0.45), y: gy + Math.abs(Math.sin(a)) * -10 + 120 - Math.random() * 230 * fx.fire, vx: (Math.random() - 0.5) * 0.8, vy: -1.2 - Math.random() * 2.2, r: 7 + Math.random() * 12, life: 0, max: 34 + Math.random() * 30, kind: 'fire' })
        }
        if (Math.random() < fx.fire * 0.4) parts.push({ x: gx + (Math.random() - 0.5) * 260, y: gy + 60, vx: (Math.random() - 0.5) * 1.5, vy: -2 - Math.random() * 2, r: 1.5, life: 0, max: 80, kind: 'ember' })
        for (let k = 0; k < Math.round(fx.ash * 5); k++)
          parts.push({ x: gx + (Math.random() - 0.5) * 300, y: gy - 150 + Math.random() * 250, vx: (Math.random() - 0.5) * 0.5, vy: 0.4 + Math.random() * 1.2, r: 1 + Math.random() * 2.5, life: 0, max: 120 + Math.random() * 80, kind: 'ash' })
      }

      ctx.clearRect(0, 0, W, H)
      for (let i = parts.length - 1; i >= 0; i--) {
        const p = parts[i]
        p.life++
        p.x += p.vx
        p.y += p.vy
        const k = p.life / p.max
        if (k >= 1) {
          parts.splice(i, 1)
          continue
        }
        const R = Math.max(0.5, p.r)
        if (p.kind === 'steam' || p.kind === 'fire') {
          // soft puffs: radial gradient instead of a hard disc
          let inner: string
          let outer: string
          if (p.kind === 'steam') {
            p.r += 0.45
            ctx.globalCompositeOperation = 'source-over'
            const a = 0.22 * Math.sin(Math.PI * Math.min(1, k * 1.4 + 0.08)) * clamp01(p.y / 90)
            inner = `rgba(240,240,248,${a})`
            outer = 'rgba(240,240,248,0)'
          } else {
            p.r *= 0.975
            ctx.globalCompositeOperation = 'lighter'
            const g = Math.round(200 * (1 - k))
            inner = `rgba(255,${g + 40},${Math.max(0, Math.round(90 * (1 - k * 2.5)))},${0.7 * (1 - k)})`
            outer = `rgba(255,${Math.round(g * 0.4)},0,0)`
          }
          const gr = ctx.createRadialGradient(p.x, p.y, 0, p.x, p.y, R * 1.6)
          gr.addColorStop(0, inner)
          gr.addColorStop(1, outer)
          ctx.fillStyle = gr
          ctx.beginPath()
          ctx.arc(p.x, p.y, R * 1.6, 0, Math.PI * 2)
          ctx.fill()
          continue
        }
        if (p.kind === 'ember') {
          ctx.globalCompositeOperation = 'lighter'
          ctx.fillStyle = `rgba(255,170,60,${1 - k})`
        } else {
          ctx.globalCompositeOperation = 'source-over'
          ctx.fillStyle = `rgba(120,120,128,${0.8 * (1 - k)})`
        }
        ctx.beginPath()
        ctx.arc(p.x, p.y, R, 0, Math.PI * 2)
        ctx.fill()
      }
      ctx.globalCompositeOperation = 'source-over'
      raf = requestAnimationFrame(frame)
    }
    raf = requestAnimationFrame(frame)
    return () => {
      cancelAnimationFrame(raf)
      sfx.stopLayers()
      if (shakeRef?.current) shakeRef.current.style.transform = ''
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [target])

  const fx = effects(v)
  const filter = fx.ash > 0 ? `grayscale(${fx.ash}) brightness(${1 - fx.ash * 0.55}) contrast(${1 + fx.ash * 0.2})` : undefined
  const defs = (
    <defs>
      <linearGradient id={`bezel-${uid}`} x1="0" y1="0" x2="1" y2="1">
        <stop offset="0" stopColor="#f5f5f7" />
        <stop offset=".45" stopColor="#aeaeb2" />
        <stop offset=".55" stopColor="#d1d1d6" />
        <stop offset="1" stopColor="#636366" />
      </linearGradient>
      <radialGradient id={`face-${uid}`} cx=".5" cy=".42" r=".6">
        <stop offset="0" stopColor="#ffffff" />
        <stop offset="1" stopColor="#d8d8de" />
      </radialGradient>
      {PIECES.map((p, i) => (
        <clipPath id={`piece-${uid}-${i}`} key={i}>
          <polygon points={wedge(p.a0, p.a1, i % 2 ? 1 : -1)} />
        </clipPath>
      ))}
    </defs>
  )

  return (
    <div className="relative mx-auto" style={{ width: 360, maxWidth: '100%', aspectRatio: '360 / 460' }}>
      <div
        className="absolute inset-x-0"
        style={{ top: '21.74%', transform: `translate(${jit.x}px, ${jit.y}px) rotate(${jit.r}deg)`, filter }}
      >
        <svg ref={svgRef} viewBox="-30 -30 360 360" className="block w-full overflow-visible" role="img" aria-label={t('אחוז התאמה {n}', { n: Math.round(v) })}>
          {defs}
          {fx.heat > 0 && <circle cx={C} cy={C} r={150} fill="none" stroke="#ff3b30" strokeWidth={14} opacity={fx.heat * 0.35} style={{ filter: 'blur(10px)' }} />}
          {fx.brk <= 0.001 ? (
            <Dial v={v} fx={fx} uid={uid} />
          ) : (
            PIECES.map((p, i) => {
              const d = fx.brk * 46 + fx.ash * 30
              const dx = Math.cos(rad(p.dir)) * d
              const dy = Math.sin(rad(p.dir)) * d + fx.ash * 40
              const rot = (i - 1) * 14 * fx.brk + (i === 1 ? 8 : -6) * fx.ash
              return (
                <g key={i} transform={`translate(${dx} ${dy}) rotate(${rot} ${C} ${C})`} opacity={1 - fx.ash * 0.7}>
                  <g clipPath={`url(#piece-${uid}-${i})`}>
                    <Dial v={v} fx={fx} uid={uid} />
                  </g>
                </g>
              )
            })
          )}
        </svg>
      </div>
      <canvas ref={canvas} className="pointer-events-none absolute inset-0 h-full w-full" />
      <canvas ref={shardCanvas} className="pointer-events-none fixed inset-0 z-30 h-screen w-screen" aria-hidden="true" />
    </div>
  )
}
