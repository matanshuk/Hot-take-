import { t } from '@/lib/i18n'
import { motion } from 'motion/react'
import { AXES } from '@/data/banks'
import type { Scores } from '@/lib/logic'

const n = AXES.length
const pt = (i: number, r: number) => {
  const a = -Math.PI / 2 + (i * 2 * Math.PI) / n
  return [Math.cos(a) * r, Math.sin(a) * r]
}
const poly = (r: number) => AXES.map((_, i) => pt(i, r).map((v) => v.toFixed(1)).join(',')).join(' ')
const shape = (s: Scores, R: number) =>
  AXES.map((a, i) => pt(i, Math.max(R * 0.04, (R * s[a.id]) / 100)).map((v) => v.toFixed(1)).join(',')).join(' ')

export function Radar({ series, labels = true }: { series: { scores: Scores; color?: string }[]; labels?: boolean }) {
  const R = 120
  const pad = labels ? 78 : 8
  const single = series.length === 1
  return (
    <svg viewBox={`${-R - pad} ${-R - pad + 6} ${2 * (R + pad)} ${2 * (R + pad) - 12}`} className="mx-auto block w-full max-w-[400px]" role="img" aria-label={t('גרף אישיות')}>
      {[0.25, 0.5, 0.75, 1].map((f) => (
        <polygon key={f} points={poly(R * f)} fill={f === 1 ? 'var(--fill)' : 'none'} stroke="var(--sep)" strokeWidth={f === 1 ? 1.2 : 0.8} />
      ))}
      {AXES.map((_, i) => {
        const [x, y] = pt(i, R)
        return <line key={i} x1={0} y1={0} x2={x} y2={y} stroke="var(--sep)" strokeWidth={0.8} />
      })}
      {series.map((s, k) => (
        <motion.g key={k} initial={{ scale: 0.3, opacity: 0.4 }} animate={{ scale: 1, opacity: 1 }} transition={{ type: 'spring', stiffness: 120, damping: 14, delay: k * 0.08 }}>
          <polygon
            points={shape(s.scores, R)}
            fill={single ? (s.color ?? 'var(--tint)') : s.color + '30'}
            fillOpacity={single ? 0.22 : 1}
            stroke={single ? (s.color ?? 'var(--tint)') : s.color}
            strokeWidth={2.5}
            strokeLinejoin="round"
          />
          {AXES.map((a, i) => {
            const [x, y] = pt(i, Math.max(R * 0.04, (R * s.scores[a.id]) / 100))
            return <circle key={a.id} cx={x} cy={y} r={single ? 5 : 4} fill={single ? a.color : s.color} stroke="var(--card)" strokeWidth={2} />
          })}
        </motion.g>
      ))}
      {labels &&
        AXES.map((a, i) => {
          const [x, y] = pt(i, R + 40)
          return (
            <g key={a.id}>
              <text x={x} y={single ? y - 3 : y + 5} textAnchor="middle" fontSize="15" fontWeight="600" fill="var(--fg)">
                {a.name}
              </text>
              {single && (
                <text x={x} y={y + 17} textAnchor="middle" fontSize="15" fontWeight="700" fill={a.color} style={{ fontVariantNumeric: 'tabular-nums' }}>
                  {series[0].scores[a.id]}
                </text>
              )}
            </g>
          )
        })}
    </svg>
  )
}

export function Avatar({ scores, color, size = 44 }: { scores: Scores; color: string; size?: number }) {
  const R = 40
  return (
    <span className="grid shrink-0 place-items-center rounded-full" style={{ width: size, height: size, background: color + '22' }}>
      <svg viewBox="-46 -46 92 92" style={{ width: size * 0.82, height: size * 0.82 }} aria-hidden="true">
        <polygon points={poly(R)} fill="none" stroke={color} strokeOpacity={0.35} strokeWidth={2} />
        <polygon points={shape(scores, R)} fill={color} fillOpacity={0.85} stroke={color} strokeWidth={2} strokeLinejoin="round" />
      </svg>
    </span>
  )
}
