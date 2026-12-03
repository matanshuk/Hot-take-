import { AXES, DEBATE, PERSONALITY, RETIRED, type AxisId, type Debate, type Weights } from '@/data/banks'
import { LANG, t } from '@/lib/i18n'
import { EN_DATA } from '@/i18n/en-data'

/** Content in the current language (null = Hebrew, the source). */
const TR = LANG === 'en' ? EN_DATA : null
if (TR) AXES.forEach((a) => Object.assign(a, TR.axes[a.id]))
/** A topic's name in the current language (topics are stored by their Hebrew name). */
export const catName = (c: string) => (TR ? (TR.cats[c] ?? c) : c)
/** Built-in dilemmas without a translation are left out in that language. */
const hasText = (i: number) => !TR || !!TR.dilemmas['b' + i]

/** The dilemmas still in play (retired ones only keep counting in old answers). */
const ACTIVE_DEBATE = DEBATE.filter((_, i) => !RETIRED.has(i) && hasText(i))

export type Scores = Record<AxisId, number>
/** answers: dilemma key -> 0 (don't agree at all) .. 100 (fully agree) */
export type Player = { id: string; name: string; scores: Scores; createdAt: number; example?: boolean; answers?: Record<string, number>; g?: string; src?: string }
export type Convinced = { id: string; pid: string; qi: number; key?: string; value: number; at: number; from?: number; to?: number }

export const ANSWERS = [
  { v: 5, label: 'מסכים מאוד' },
  { v: 4, label: 'מסכים במעט' },
  { v: 3, label: 'בסדר או לא בטוח' },
  { v: 2, label: 'לא מסכים במעט' },
  { v: 1, label: 'לא מסכים בכלל' },
]

/** answers: question index -> 1..5. Each question moves every trait it has a weight for. */
export function scoreAnswers(answers: Record<number, number>): Scores {
  const num: Record<string, number> = {}
  const den: Record<string, number> = {}
  PERSONALITY.forEach(([, w], i) => {
    const v = answers[i]
    if (!v) return
    const x = (v - 3) / 2 // -1 .. +1
    for (const k in w) {
      const wk = w[k as AxisId]!
      num[k] = (num[k] || 0) + wk * x
      den[k] = (den[k] || 0) + Math.abs(wk)
    }
  })
  const out = {} as Scores
  for (const a of AXES) out[a.id] = den[a.id] ? Math.round(50 + (50 * num[a.id]) / den[a.id]) : 50
  return out
}

/** Random answers that add up to a strong, coherent personality (not a flat 50 everywhere). */
export function randomAnswers(): Record<number, number> {
  const lean = {} as Record<AxisId, number>
  for (const a of AXES) lean[a.id] = (Math.random() < 0.5 ? -1 : 1) * (0.6 + Math.random() * 0.4)
  const gauss = () => (Math.random() + Math.random() + Math.random() - 1.5) * 1.15
  const out: Record<number, number> = {}
  PERSONALITY.forEach(([, w], i) => {
    let t = 0
    let d = 0
    for (const k in w) {
      t += w[k as AxisId]! * lean[k as AxisId]
      d += Math.abs(w[k as AxisId]!)
    }
    out[i] = Math.max(1, Math.min(5, Math.round(3 + 2 * (t / d) + gauss() * 0.7)))
  })
  return out
}

export function archetype(s: Scores) {
  const r = AXES.slice().sort((a, b) => s[b.id] - s[a.id])
  return { title: LANG === 'he' ? `${r[0].noun} ${r[1].adj}` : `The ${r[1].adj} ${r[0].noun}`, top: r[0], second: r[1], low: r[5] }
}

/** predicted stance on a debate statement: -1 against .. +1 for */
export function predict(s: Scores, w: Debate[2]) {
  let t = 0
  let d = 0
  for (const k in w) {
    const wk = w[k as AxisId]!
    t += (wk * (s[k as AxisId] - 50)) / 50
    d += Math.abs(wk)
  }
  return Math.max(-1, Math.min(1, (t / d) * 1.6))
}

export function rankDebates(group: Player[]) {
  return ACTIVE_DEBATE.map((q, i) => {
    const ps = group.map((p) => predict(p.scores, q[2]))
    return { i, q, ps, spread: Math.max(...ps) - Math.min(...ps) }
  }).sort((a, b) => b.spread - a.spread)
}

/** -1 (fully against) .. +1 (fully for) from a 0..100 answer */
export const stanceOf = (v: number) => (v - 50) / 50

export function matchPair(a: Player, b: Player) {
  // real answers where both answered; a profile guess only when there's too little overlap
  const common = Object.keys(a.answers ?? {}).filter((k) => b.answers?.[k] !== undefined)
  if (common.length >= 6) {
    const raw = common.reduce((s, k) => s + (1 - Math.abs(a.answers![k] - b.answers![k]) / 100), 0) / common.length
    return Math.round(raw * 100)
  }
  const rows = ACTIVE_DEBATE.map((q) => Math.abs(predict(a.scores, q[2]) - predict(b.scores, q[2])))
  const raw = rows.reduce((s, g) => s + (1 - g / 2), 0) / rows.length
  // two exact opposites land near 0.2 on the raw scale, so stretch it to use the whole 0-100 range
  return Math.round(Math.max(0, Math.min(1, (raw - 0.18) / 0.82)) * 100)
}

export function matchGroup(group: Player[]) {
  const vals: number[] = []
  for (let i = 0; i < group.length; i++) for (let j = i + 1; j < group.length; j++) vals.push(matchPair(group[i], group[j]))
  return vals.length ? Math.round(vals.reduce((a, b) => a + b, 0) / vals.length) : 100
}

export function matchWord(p: number) {
  if (p >= 92) return t('כמעט אותו אדם')
  if (p >= 85) return t('על אותו גל')
  if (p >= 78) return t('מתחיל להיות מעניין')
  if (p >= 70) return t('יש פה לחץ')
  if (p >= 62) return t('זה מתחמם')
  if (p >= 54) return t('זה הולך להתלקח')
  if (p >= 46) return t('הכל מתפרק')
  return t('לא נשאר כלום')
}

/** How far someone moved, as a share of the way to the far opposite end: 80 -> 0 is 100%, 80 -> 50 is 38%. */
export function shiftPct(from: number, to: number) {
  const room = from >= 50 ? from : 100 - from
  return room ? Math.min(100, Math.round((Math.abs(to - from) / room) * 100)) : 0
}

export function openness(pid: string, records: Convinced[]) {
  const mine = records.filter((r) => r.pid === pid)
  if (!mine.length) return null
  return { value: Math.round(mine.reduce((s, r) => s + r.value, 0) / mine.length), count: mine.length }
}

export const EXAMPLES: Omit<Player, 'id' | 'createdAt'>[] = [
  { name: 'נועם', example: true, scores: { open: 82, skeptic: 74, order: 28, care: 55, freedom: 80, logic: 40 } },
  { name: 'יעל', example: true, scores: { open: 60, skeptic: 22, order: 58, care: 84, freedom: 30, logic: 78 } },
  { name: 'איתי', example: true, scores: { open: 35, skeptic: 55, order: 82, care: 38, freedom: 62, logic: 66 } },
]

/* ---------- dilemmas: built-in bank + ones the group adds ---------- */

export type Dilemma = { key: string; cat: string; text: string; w: Weights; author?: string; custom?: boolean; createdAt?: number; g?: string; ok?: boolean; global?: boolean }
export type Rating = { id: string; key: string; stars: number; at: number; g?: string }

/** Every built-in dilemma ever, retired ones included: old answers to them still shape a profile. */
export const ALL_BUILTIN: Dilemma[] = DEBATE.map(([cat, text, w], i) => ({ key: 'b' + i, cat, text: TR ? (TR.dilemmas['b' + i] ?? text) : text, w }))
/** The built-in dilemmas in play. */
export const BUILTIN: Dilemma[] = ALL_BUILTIN.filter((_, i) => !RETIRED.has(i) && hasText(i))
const RETIRED_BUILTIN = ALL_BUILTIN.filter((_, i) => RETIRED.has(i))

export function ratingStats(ratings: Rating[]) {
  const m: Record<string, { sum: number; n: number }> = {}
  for (const r of ratings) {
    m[r.key] ??= { sum: 0, n: 0 }
    m[r.key].sum += r.stars
    m[r.key].n++
  }
  const out: Record<string, { avg: number; n: number }> = {}
  for (const k in m) out[k] = { avg: m[k].sum / m[k].n, n: m[k].n }
  return out
}

/* ---------- the questionnaire: half the dilemmas; the other half stay new ---------- */

/**
 * The 30 built-in dilemmas everyone answers. Picked greedily so every trait is covered from both
 * directions, preferring dilemmas that clearly measure one trait. Fixed, so everyone gets the same set.
 */
function pickQuiz(n: number, pool: Dilemma[]) {
  const cover = Object.fromEntries(AXES.map((a) => [a.id, { pos: 0, neg: 0 }])) as Record<AxisId, { pos: number; neg: number }>
  const left = pool.slice()
  const out: Dilemma[] = []
  while (out.length < n && left.length) {
    let bi = 0
    let best = -1
    left.forEach((d, i) => {
      const ws = Object.entries(d.w) as [AxisId, number][]
      const tot = ws.reduce((t, [, v]) => t + Math.abs(v), 0)
      const top = Math.max(...ws.map(([, v]) => Math.abs(v)))
      let g = 0
      for (const [k, v] of ws) g += Math.abs(v) / (1 + (v > 0 ? cover[k].pos : cover[k].neg))
      g *= 0.6 + (0.4 * top) / tot
      if (g > best) {
        best = g
        bi = i
      }
    })
    const d = left.splice(bi, 1)[0]
    for (const [k, v] of Object.entries(d.w) as [AxisId, number][]) cover[k][v > 0 ? 'pos' : 'neg'] += Math.abs(v)
    out.push(d)
  }
  return out
}
/** The questionnaire before the 2026-10-31 review. Players who did it keep their profile as it is. */
const OLD_QUIZ: Dilemma[] = pickQuiz(30, ALL_BUILTIN.slice(0, 60))
/** The questionnaire new players get: only dilemmas still in play, from a fixed pool so it never shifts. */
/**
 * Pinned so that retiring a dilemma never reshuffles the questionnaire. This is exactly what
 * pickQuiz(30, ...) chose on 2026-11-01; keep the order (the first 12 are the quick part).
 */
const QUIZ_ORDER = ['b11','b121','b49','b88','b22','b123','b72','b21','b136','b41','b90','b37','b30','b160','b26','b163','b50','b181','b4','b141','b149','b133','b33','b45','b58','b51','b20','b170','b111','b157']
export const QUIZ: Dilemma[] = QUIZ_ORDER.map((k) => ALL_BUILTIN[Number(k.slice(1))])
export const QUIZ_KEYS = new Set(QUIZ.map((d) => d.key))
/** The quick profile: the first 12 picks cover every trait from both sides. The other 18 sharpen it later. */
export const QUICK_N = 12
export const QUICK: Dilemma[] = QUIZ.slice(0, QUICK_N)

export const quizAnswered = (p: Player) => QUIZ.filter((d) => p.answers?.[d.key] !== undefined).length
const oldQuizAnswered = (p: Player) => OLD_QUIZ.filter((d) => p.answers?.[d.key] !== undefined).length
/** Done = the quick part of either questionnaire. Old profiles never look out of date. */
export const didQuiz = (p: Player) => quizAnswered(p) >= QUICK_N || oldQuizAnswered(p) >= QUICK_N

/**
 * "Add more questions" from the profile: first the questionnaire dilemmas this player is missing,
 * then a handful of new ones.
 */
export function moreQuestions(answers: Record<string, number> = {}, extra = 10): Dilemma[] {
  const open = (d: Dilemma) => answers[d.key] === undefined
  const missing = shuffle(QUIZ.filter(open))
  const fresh = shuffle(BUILTIN.filter((d) => open(d) && !QUIZ_KEYS.has(d.key))).slice(0, extra)
  return [...missing, ...fresh]
}

/**
 * The hexagon from real answers: each answered dilemma pulls the traits it's tagged with.
 * Answers to new dilemmas count too, so every discussion quietly sharpens the profile.
 */
export function scoresFromAnswers(answers: Record<string, number>, list: Dilemma[]): Scores {
  const num: Record<string, number> = {}
  const den: Record<string, number> = {}
  for (const d of [...list, ...RETIRED_BUILTIN]) {
    const v = answers[d.key]
    if (v === undefined) continue
    const x = stanceOf(v)
    for (const k in d.w) {
      const wk = d.w[k as AxisId]!
      num[k] = (num[k] || 0) + wk * x
      den[k] = (den[k] || 0) + Math.abs(wk)
    }
  }
  const out = {} as Scores
  for (const a of AXES) out[a.id] = den[a.id] ? Math.round(50 + (50 * num[a.id]) / den[a.id]) : 50
  return out
}

/** Record one answer; the hexagon is rebuilt only for players whose profile comes from the questionnaire. */
export function withAnswer(p: Player, key: string, v: number, list: Dilemma[]): Player {
  const answers = { ...(p.answers ?? {}), [key]: v }
  const next = { ...p, answers }
  return didQuiz(next) ? { ...next, scores: scoresFromAnswers(answers, list) } : next
}

export type Mode = 'known' | 'new'
export type Ranked = { d: Dilemma; ps: (number | null)[]; spread: number; score: number; rating?: { avg: number; n: number } }

/** known: dilemmas everyone in the group answered. new: everything someone in the group hasn't answered yet. */
export function poolFor(mode: Mode, group: Player[], list: Dilemma[]) {
  const allAnswered = (d: Dilemma) => group.every((p) => p.answers?.[d.key] !== undefined)
  return list.filter((d) => (mode === 'known' ? allAnswered(d) : !allAnswered(d)))
}

/* ---------- topics ---------- */

export const CATEGORIES = [...new Set(ACTIVE_DEBATE.map((d) => d[0]))]
/** Politics is opt-in: the group asked for less of it. */
export const DEFAULT_CATS = CATEGORIES.filter((c) => c !== 'פוליטיקה')
export const COUPLE_CATS = ['זוגיות', 'יחסים', 'כסף', 'משפחה', 'פיקנטי']
/** Group-written dilemmas always stay in, whatever topics are picked. */
export const inCats = (d: Dilemma, cats: string[]) => d.custom || cats.includes(d.cat)

/* ---------- the hidden test: does the prediction beat a random pick? ---------- */

export type Arm = 'pred' | 'rand'
/**
 * Each turn flips a coin: "pred" takes the best remaining dilemma by the ranking, "rand" takes any remaining
 * one at random. Players can't tell which is which; the star ratings and the real split decide who wins.
 */
export function testQueue<T extends { d: { key: string } }>(ordered: T[]): { queue: T[]; arms: Record<string, Arm> } {
  const left = ordered.slice()
  const queue: T[] = []
  const arms: Record<string, Arm> = {}
  while (left.length) {
    const arm: Arm = Math.random() < 0.5 ? 'pred' : 'rand'
    const i = arm === 'pred' ? 0 : Math.floor(Math.random() * left.length)
    const [r] = left.splice(i, 1)
    arms[r.d.key] = arm
    queue.push(r)
  }
  return { queue, arms }
}

export type Trial = { id: string; key: string; arm: Arm; mode: Mode; stars?: number; split?: number; n: number; at: number }

export function trialStats(trials: Trial[]) {
  const out = { pred: { stars: [] as number[], split: [] as number[] }, rand: { stars: [] as number[], split: [] as number[] } }
  for (const t of trials) {
    if (t.stars) out[t.arm].stars.push(t.stars)
    if (t.split !== undefined && t.mode === 'new') out[t.arm].split.push(t.split)
  }
  const avg = (a: number[]) => (a.length ? a.reduce((x, y) => x + y, 0) / a.length : null)
  return {
    pred: { stars: avg(out.pred.stars), nStars: out.pred.stars.length, split: avg(out.pred.split), nSplit: out.pred.split.length },
    rand: { stars: avg(out.rand.stars), nStars: out.rand.stars.length, split: avg(out.rand.split), nSplit: out.rand.split.length },
  }
}

/**
 * A player's stance on a dilemma: the real answer when they gave one, otherwise the profile's guess
 * (null when the dilemma has no trait tags to guess from). A real answer always beats a guess, so a
 * "new" dilemma that some of the group already answered is ranked on what they actually said.
 */
export function stanceFor(p: Player, d: Dilemma): number | null {
  const v = p.answers?.[d.key]
  if (v !== undefined) return stanceOf(v)
  return Object.keys(d.w).length ? predict(p.scores, d.w) : null
}

/**
 * Order dilemmas for this group. Known: biggest gap in the real answers. New: biggest predicted split
 * (the guess is only used for ordering, never shown). Both are nudged by the group's star ratings.
 */
export function rankDilemmas(group: Player[], list: Dilemma[], ratings: Rating[], mode: Mode): Ranked[] {
  const stats = ratingStats(ratings)
  const pool = poolFor(mode, group, list)
  const stance = (p: Player, d: Dilemma) => (mode === 'known' ? stanceOf(p.answers![d.key]) : stanceFor(p, d))
  const spreadOf = (ps: (number | null)[]) => Math.max(...(ps as number[])) - Math.min(...(ps as number[]))
  // untagged group dilemmas can't be guessed, so they're placed like a strong (top-quarter) one
  const known = pool.filter((d) => Object.keys(d.w).length).map((d) => spreadOf(group.map((p) => stance(p, d)))).sort((a, b) => b - a)
  const strong = known.length ? known[Math.floor(known.length * 0.25)] : 1
  return pool
    .map((d) => {
      const ps = group.map((p) => stance(p, d))
      const spread = ps.every((x) => x !== null) ? spreadOf(ps) : strong
      const st = stats[d.key]
      const bonus = st ? (st.avg - 3) * 0.3 : d.custom ? 0.15 : 0
      return { d, ps, spread, score: spread + bonus, rating: st }
    })
    .sort((a, b) => b.score - a.score)
}

/**
 * "One against everyone": dilemmas where `solo` stands alone. The score is the smallest gap between
 * solo and anyone else, in solo's direction, so it only ranks high when everyone else is on the other side.
 */
export function rankSolo(solo: Player, others: Player[], list: Dilemma[], ratings: Rating[], mode: Mode): Ranked[] {
  const stats = ratingStats(ratings)
  const stance = (p: Player, d: Dilemma) => (mode === 'known' ? stanceOf(p.answers![d.key]) : stanceFor(p, d))
  return poolFor(mode, [solo, ...others], list)
    .filter((d) => mode === 'known' || [solo, ...others].every((p) => stanceFor(p, d) !== null))
    .map((d) => {
      const pt = stance(solo, d)!
      const po = others.map((p) => stance(p, d)!)
      const dir = pt >= 0 ? 1 : -1
      const margin = Math.min(...po.map((x) => dir * (pt - x)))
      const st = stats[d.key]
      const bonus = st ? (st.avg - 3) * 0.2 : 0
      return { d, ps: [pt, ...po] as (number | null)[], spread: margin, score: margin + bonus, rating: st }
    })
    .sort((a, b) => b.score - a.score)
}

export function matchSolo(solo: Player, others: Player[]) {
  if (!others.length) return 100
  return Math.round(others.reduce((s, o) => s + matchPair(solo, o), 0) / others.length)
}

/** Fair random order (Fisher-Yates). Sorting with Math.random() - 0.5 leaves items near where they started. */
export function shuffle<T>(arr: T[]): T[] {
  const a = arr.slice()
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1))
    ;[a[i], a[j]] = [a[j], a[i]]
  }
  return a
}

/**
 * Make each session's queue different: random jitter on top of the predicted split, and dilemmas seen
 * recently on this device are pushed back. Strong splits still tend to come first.
 */
export function varyOrder<T extends { d: { key: string }; score: number }>(ranked: T[], seen: string[]): T[] {
  const recent = new Map(seen.map((k, i) => [k, i]))
  return ranked
    .map((r) => {
      const age = recent.get(r.d.key)
      const penalty = age === undefined ? 0 : 0.9 * (1 - age / Math.max(seen.length, 1))
      return { r, v: r.score + Math.random() * 0.6 - penalty }
    })
    .sort((a, b) => b.v - a.v)
    .map((x) => x.r)
}
