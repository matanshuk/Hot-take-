import { useEffect, useMemo, useState, useCallback } from 'react'
import { AXES, MOVED_TO_BANK } from '@/data/banks'
import { CANDIDATES } from '@/data/candidates'
import { PICKED } from '@/data/picked'
import { LANG, t } from './i18n'
import { ON_WEB, httpDb } from './httpdb'
import type { Convinced, Dilemma, Player, Rating, Scores, Trial } from './logic'

// Shared database when the page runs as a claude.ai artifact; this device's storage otherwise.
/* eslint-disable @typescript-eslint/no-explicit-any */
type Db = any
declare global {
  interface Window {
    claude?: { use: (name: string) => Promise<any> }
  }
}

const LS_P = 'mahloket-v3-players'
const LS_C = 'mahloket-v3-convinced'
const LS_D = 'mahloket-v3-dilemmas'
const LS_R = 'mahloket-v3-ratings'
const LS_T = 'mahloket-v3-trials'
const LS_DONE = 'mahloket-v3-discussed'
const LS_E = 'mahloket-v3-events'
const LS_DU = 'mahloket-v3-duels'
const LS_RE = 'mahloket-v3-replies'
const LS_NO = 'mahloket-v3-notes'
const LS_SO = 'mahloket-v3-solo'

/** A friend challenge: someone answered a few dilemmas and sent the link. */
export type Duel = { id: string; from: string; qs: string[]; a: Record<string, number>; lang: string; vid: string; at: number }
/** A friend's answers to a challenge. */
/** A tester's note on one question: what's wrong with it. */
export type Note = { id: string; q: string; tags: string[]; text: string; name: string; lang: string; vid: string; at: number }
/** The owner's decision on a researched candidate question; he/en hold an edited wording. */
export type Review = { id: string; s: 'new' | 'ok' | 'drop'; he?: string; en?: string; at: number }
/** A visitor's answers when playing alone (first visit): one row per device, counts in 'you vs everyone'. */
export type Solo = { id: string; a: Record<string, number>; lang: string; at: number }
export type Reply = { id: string; cid: string; name: string; a: Record<string, number>; vid: string; at: number }

/** Something worth counting for the launch test: an open, a share, a click on a pack that isn't for sale yet... */
export type AppEvent = { id: string; type: string; ref?: string; vid: string; lang: string; at: number }

/** A random id for this browser, so we can see who comes back (no names, nothing personal). */
export const VISITOR = (() => {
  try {
    let v = localStorage.getItem('mahloket-vid')
    if (!v) {
      v = Math.random().toString(36).slice(2, 12)
      localStorage.setItem('mahloket-vid', v)
    }
    return v
  } catch {
    return 'anon'
  }
})()
function readLS<T>(k: string): T[] {
  try {
    const v = JSON.parse(localStorage.getItem(k) || '[]')
    return Array.isArray(v) ? v : []
  } catch {
    return []
  }
}
function writeLS(k: string, v: unknown) {
  try {
    localStorage.setItem(k, JSON.stringify(v))
  } catch {
    /* storage blocked */
  }
}

// rows written by other viewers are untrusted: keep only the fields we expect
function cleanPlayer(id: string, d: any): Player | null {
  if (!d || typeof d.name !== 'string' || !d.scores) return null
  const scores = {} as Scores
  for (const a of AXES) {
    const v = Number(d.scores[a.id])
    scores[a.id] = Number.isFinite(v) ? Math.max(0, Math.min(100, Math.round(v))) : 50
  }
  let answers: Record<string, number> | undefined
  if (d.answers && typeof d.answers === 'object') {
    answers = {}
    for (const [k, v] of Object.entries(d.answers).slice(0, 400)) {
      const n = Number(v)
      if (/^[bc][A-Za-z0-9]{1,40}$/.test(k) && Number.isFinite(n)) answers[k] = Math.max(0, Math.min(100, Math.round(n)))
    }
  }
  return { id, name: d.name.slice(0, 20), scores, createdAt: Number(d.createdAt) || 0, example: !!d.example, ...(answers ? { answers } : {}), ...(typeof d.g === 'string' && /^[A-Za-z0-9]{1,40}$/.test(d.g) ? { g: d.g } : {}), ...(typeof d.src === 'string' && /^[A-Za-z0-9]{4,40}$/.test(d.src) ? { src: d.src } : {}) }
}
function cleanConv(id: string, d: any): Convinced | null {
  if (!d || typeof d.pid !== 'string') return null
  const v = Number(d.value)
  if (!Number.isFinite(v)) return null
  return { id, pid: d.pid, qi: Number(d.qi) || 0, key: typeof d.key === 'string' ? d.key.slice(0, 60) : undefined, value: Math.max(0, Math.min(100, Math.round(v))), at: Number(d.at) || 0, ...(Number.isFinite(Number(d.from)) && d.from !== undefined ? { from: Number(d.from) } : {}), ...(Number.isFinite(Number(d.to)) && d.to !== undefined ? { to: Number(d.to) } : {}) }
}

const AXIS_IDS = AXES.map((a) => a.id)
function cleanDilemma(id: string, d: any): Dilemma | null {
  if (!d || typeof d.text !== 'string' || !d.text.trim()) return null
  if (MOVED_TO_BANK.has(id)) return null
  const w: Dilemma['w'] = {}
  if (d.w && typeof d.w === 'object')
    for (const k of AXIS_IDS) {
      const v = Number(d.w[k])
      if (v === 1 || v === -1) w[k] = v
    }
  return {
    key: 'c' + id,
    cat: typeof d.cat === 'string' ? d.cat.slice(0, 20) : 'של החבורה',
    text: d.text.slice(0, 200),
    w,
    author: typeof d.author === 'string' ? d.author.slice(0, 20) : undefined,
    custom: true,
    createdAt: Number(d.createdAt) || 0,
    ...(typeof d.g === 'string' && /^[A-Za-z0-9]{1,40}$/.test(d.g) ? { g: d.g } : {}),
    // the writer agreed that the app's owner may add it to the app for everyone
    ...(d.ok === true ? { ok: true } : {}),
  }
}
function cleanRating(id: string, d: any): Rating | null {
  const s = Number(d?.stars)
  if (!d || typeof d.key !== 'string' || !(s >= 1 && s <= 5)) return null
  return { id, key: d.key.slice(0, 60), stars: Math.round(s), at: Number(d.at) || 0, ...(typeof d.g === 'string' && /^[A-Za-z0-9]{1,40}$/.test(d.g) ? { g: d.g } : {}) }
}

/** One dilemma a group finished discussing: who was there (people, not group copies). */
export type Discussed = { id: string; key: string; who: string[]; g: string; at: number }
function cleanDiscussed(id: string, d: any): Discussed | null {
  if (!d || typeof d.key !== 'string' || !Array.isArray(d.who) || typeof d.g !== 'string') return null
  const who = d.who.filter((x: unknown) => typeof x === 'string' && /^[A-Za-z0-9]{1,40}$/.test(x)).slice(0, 30)
  if (!who.length) return null
  return { id, key: d.key.slice(0, 60), who, g: d.g.slice(0, 40), at: Number(d.at) || 0 }
}

function cleanTrial(id: string, d: any): Trial | null {
  if (!d || typeof d.key !== 'string' || (d.arm !== 'pred' && d.arm !== 'rand') || (d.mode !== 'known' && d.mode !== 'new')) return null
  const s = Number(d.stars)
  const sp = Number(d.split)
  return {
    id,
    key: d.key.slice(0, 60),
    arm: d.arm,
    mode: d.mode,
    ...(s >= 1 && s <= 5 ? { stars: Math.round(s) } : {}),
    ...(d.split !== undefined && Number.isFinite(sp) ? { split: Math.max(0, Math.min(1, sp)) } : {}),
    n: Math.max(0, Math.min(50, Number(d.n) || 0)),
    at: Number(d.at) || 0,
  }
}

function cleanEvent(id: string, d: any): AppEvent | null {
  if (!d || typeof d.type !== 'string') return null
  return { id, type: d.type.slice(0, 30), ref: typeof d.ref === 'string' ? d.ref.slice(0, 200) : undefined, vid: typeof d.vid === 'string' ? d.vid.slice(0, 20) : '', lang: typeof d.lang === 'string' ? d.lang.slice(0, 5) : '', at: Number(d.at) || 0 }
}

function cleanAnswers(x: any): Record<string, number> {
  const out: Record<string, number> = {}
  if (x && typeof x === 'object')
    for (const [k, v] of Object.entries(x).slice(0, 20)) {
      const n = Number(v)
      if (/^[bc][A-Za-z0-9]{1,40}$/.test(k) && Number.isFinite(n)) out[k] = Math.max(0, Math.min(100, Math.round(n)))
    }
  return out
}
function cleanDuel(id: string, d: any): Duel | null {
  if (!d || typeof d.from !== 'string' || !Array.isArray(d.qs)) return null
  const qs = d.qs.filter((k: any) => typeof k === 'string' && /^[bc][A-Za-z0-9]{1,40}$/.test(k)).slice(0, 12)
  return { id, from: d.from.slice(0, 20), qs, a: cleanAnswers(d.a), lang: typeof d.lang === 'string' ? d.lang.slice(0, 5) : 'he', vid: typeof d.vid === 'string' ? d.vid.slice(0, 20) : '', at: Number(d.at) || 0 }
}
function cleanNote(id: string, d: any): Note | null {
  if (!d || typeof d.q !== 'string') return null
  const tags = Array.isArray(d.tags) ? d.tags.filter((x: any) => typeof x === 'string').map((x: string) => x.slice(0, 30)).slice(0, 6) : []
  return { id, q: d.q.slice(0, 41), tags, text: typeof d.text === 'string' ? d.text.slice(0, 600) : '', name: typeof d.name === 'string' ? d.name.slice(0, 20) : '', lang: typeof d.lang === 'string' ? d.lang.slice(0, 5) : 'he', vid: typeof d.vid === 'string' ? d.vid.slice(0, 20) : '', at: Number(d.at) || 0 }
}
function cleanReview(id: string, d: any): Review | null {
  if (!d || !['new', 'ok', 'drop'].includes(d.s)) return null
  const txt = (x: any) => (typeof x === 'string' && x.trim() ? x.trim().slice(0, 200) : undefined)
  return { id, s: d.s, he: txt(d.he), en: txt(d.en), at: Number(d.at) || 0 }
}
function cleanReply(id: string, d: any): Reply | null {
  if (!d || typeof d.cid !== 'string' || typeof d.name !== 'string') return null
  return { id, cid: d.cid.slice(0, 40), name: d.name.slice(0, 20), a: cleanAnswers(d.a), vid: typeof d.vid === 'string' ? d.vid.slice(0, 20) : '', at: Number(d.at) || 0 }
}

function cleanSolo(id: string, d: any): Solo | null {
  if (!d || typeof d.a !== 'object') return null
  return { id, a: cleanAnswers(d.a), lang: typeof d.lang === 'string' ? d.lang.slice(0, 5) : '', at: Number(d.at) || 0 }
}

function adminView() {
  try {
    return localStorage.getItem('mahloket-admin') === '1' && !!localStorage.getItem('mahloket-session')
  } catch {
    return false
  }
}

/* ---------- groups: each group of friends sees only its own profiles ---------- */

const GID = /^[A-Za-z0-9]{4,40}$/
const LS_G = 'mahloket-group'
const LS_GS = 'mahloket-groups'
export type KnownGroup = { id: string; at: number; names?: string }
export function knownGroups(): KnownGroup[] {
  try {
    const v = JSON.parse(localStorage.getItem(LS_GS) || '[]')
    return Array.isArray(v) ? v.filter((g) => g && GID.test(g.id)) : []
  } catch {
    return []
  }
}
function rememberGroup(id: string, names?: string) {
  try {
    const list = knownGroups().filter((g) => g.id !== id)
    const prev = knownGroups().find((g) => g.id === id)
    localStorage.setItem(LS_GS, JSON.stringify([{ id, at: Date.now(), names: names ?? prev?.names }, ...list].slice(0, 20)))
  } catch {
    /* storage blocked */
  }
}
/** True when this page load came from a group link to a group this device hadn't seen before. */
let invitedHere = false
/** The group this device is looking at. A #g-<id> link joins that group; inside claude.ai everyone shares "main". */
export const GROUP: string = (() => {
  const m = typeof location !== 'undefined' ? location.hash.match(/^#g-([A-Za-z0-9]{4,40})$/) : null
  if (m && !knownGroups().some((k) => k.id === m[1])) invitedHere = true
  let g: string | null = null
  try {
    g = m ? m[1] : localStorage.getItem(LS_G)
  } catch {
    g = m ? m[1] : null
  }
  if (!g || !GID.test(g)) g = ON_WEB ? Date.now().toString(36) + Math.random().toString(36).slice(2, 10) : 'main'
  try {
    localStorage.setItem(LS_G, g)
  } catch {
    /* storage blocked */
  }
  rememberGroup(g)
  if (m) {
    try {
      history.replaceState(null, '', location.pathname + location.search)
    } catch {
      /* not allowed */
    }
  }
  return g
})()
export const JOINED_BY_LINK = invitedHere
/** Switch this device to another group (or a new one) and reload. */
export function switchGroup(id?: string) {
  const g = id && GID.test(id) ? id : Date.now().toString(36) + Math.random().toString(36).slice(2, 10)
  try {
    localStorage.setItem(LS_G, g)
  } catch {
    /* storage blocked */
  }
  rememberGroup(g)
  location.reload()
}
/** Adds groups saved on the account (from another phone) to this device's list. */
export function mergeKnownGroups(list: KnownGroup[]) {
  try {
    const m = new Map<string, KnownGroup>()
    for (const g of [...knownGroups(), ...list]) {
      if (!g || !GID.test(g.id)) continue
      const prev = m.get(g.id)
      m.set(g.id, prev ? { id: g.id, at: Math.max(prev.at, g.at || 0), names: g.names || prev.names } : g)
    }
    localStorage.setItem(LS_GS, JSON.stringify([...m.values()].sort((a, b) => b.at - a.at).slice(0, 20)))
  } catch {
    /* storage blocked */
  }
}
export const nameGroup = (names: string) => rememberGroup(GROUP, names)
const inGroup = (x: { g?: string }) => (x.g ?? 'main') === GROUP

export const newId = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 8)

export function useStore() {
  const [db, setDb] = useState<Db | null>(null)
  const [players, setPlayers] = useState<Player[]>(() => readLS<Player>(LS_P))
  const [convinced, setConvinced] = useState<Convinced[]>(() => readLS<Convinced>(LS_C))
  const [dilemmas, setDilemmas] = useState<Dilemma[]>(() => readLS<any>(LS_D).map((d) => cleanDilemma(String(d.key).slice(1), d)).filter(Boolean) as Dilemma[])
  const [ratings, setRatings] = useState<Rating[]>(() => readLS<Rating>(LS_R))
  const [trials, setTrials] = useState<Trial[]>(() => readLS<Trial>(LS_T))
  const [discussedAll, setDiscussed] = useState<Discussed[]>(() => readLS<Discussed>(LS_DONE))
  const [events, setEvents] = useState<AppEvent[]>(() => readLS<AppEvent>(LS_E))
  const [duels, setDuels] = useState<Duel[]>(() => readLS<Duel>(LS_DU))
  const [replies, setReplies] = useState<Reply[]>(() => readLS<Reply>(LS_RE))
  const [solos, setSolos] = useState<Solo[]>(() => readLS<Solo>(LS_SO))
  const [notes, setNotes] = useState<Note[]>(() => readLS<Note>(LS_NO))
  const [reviews, setReviews] = useState<Review[]>([])
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    let unsubs: (() => void)[] = []
    let alive = true
    ;(async () => {
      try {
        const d = (window.claude?.use ? await window.claude.use('db') : null) ?? (await httpDb())
        if (!d || !alive) return
        setDb(d)
        unsubs.push(
          d.collection('players').orderBy('createdAt').onSnapshot(
            (s: any) => setPlayers(s.docs.map((x: any) => cleanPlayer(x.id, x.data())).filter(Boolean)),
            () => {},
          ),
        )
        unsubs.push(
          d.collection('convinced').onSnapshot(
            (s: any) => setConvinced(s.docs.map((x: any) => cleanConv(x.id, x.data())).filter(Boolean)),
            () => {},
          ),
        )
        unsubs.push(
          d.collection('dilemmas').orderBy('createdAt').onSnapshot(
            (s: any) => setDilemmas(s.docs.map((x: any) => cleanDilemma(x.id, x.data())).filter(Boolean)),
            () => {},
          ),
        )
        unsubs.push(
          d.collection('discussed').onSnapshot(
            (s: any) => setDiscussed(s.docs.map((x: any) => cleanDiscussed(x.id, x.data())).filter(Boolean)),
            () => {},
          ),
        )
        unsubs.push(
          d.collection('trials').onSnapshot(
            (s: any) => setTrials(s.docs.map((x: any) => cleanTrial(x.id, x.data())).filter(Boolean)),
            () => {},
          ),
        )
        unsubs.push(
          d.collection('review').onSnapshot(
            (s: any) => setReviews(s.docs.map((x: any) => cleanReview(x.id, x.data())).filter(Boolean)),
            () => {},
          ),
        )
        // only the admin may read these; everyone else would just get refused
        if (adminView()) unsubs.push(
          d.collection('events').onSnapshot(
            (s: any) => setEvents(s.docs.map((x: any) => cleanEvent(x.id, x.data())).filter(Boolean)),
            () => {},
          ),
        )
        unsubs.push(
          d.collection('duels').onSnapshot(
            (s: any) => setDuels(s.docs.map((x: any) => cleanDuel(x.id, x.data())).filter(Boolean)),
            () => {},
          ),
        )
        unsubs.push(
          d.collection('solo').onSnapshot(
            (s: any) => setSolos(s.docs.map((x: any) => cleanSolo(x.id, x.data())).filter(Boolean)),
            () => {},
          ),
        )
        unsubs.push(
          d.collection('replies').onSnapshot(
            (s: any) => setReplies(s.docs.map((x: any) => cleanReply(x.id, x.data())).filter(Boolean)),
            () => {},
          ),
        )
        // only the admin may read these; everyone else would just get refused
        if (adminView()) unsubs.push(
          d.collection('notes').onSnapshot(
            (s: any) => setNotes(s.docs.map((x: any) => cleanNote(x.id, x.data())).filter(Boolean)),
            () => {},
          ),
        )
        unsubs.push(
          d.collection('ratings').onSnapshot(
            (s: any) => setRatings(s.docs.map((x: any) => cleanRating(x.id, x.data())).filter(Boolean)),
            () => {},
          ),
        )
      } catch {
        /* stay on device storage */
      }
    })()
    return () => {
      alive = false
      unsubs.forEach((u) => u())
      unsubs = []
    }
  }, [])

  const flash = (m: string) => {
    setError(m)
    setTimeout(() => setError(null), 3500)
  }

  const addPlayer = useCallback(
    async (p0: Player) => {
      const p = { ...p0, g: p0.g ?? GROUP }
      setPlayers((cur) => {
        const next = cur.some((x) => x.id === p.id) ? cur.map((x) => (x.id === p.id ? p : x)) : [...cur, p]
        if (!db) writeLS(LS_P, next)
        return next
      })
      if (db) {
        const { id, ...body } = p
        try {
          await db.collection('players').doc(id).set(body)
        } catch {
          flash(t('השמירה נכשלה. נסה שוב בעוד רגע.'))
        }
      }
    },
    [db],
  )

  const removePlayer = useCallback(
    async (id: string) => {
      setPlayers((cur) => {
        const next = cur.filter((x) => x.id !== id)
        if (!db) writeLS(LS_P, next)
        return next
      })
      if (db) {
        try {
          await db.collection('players').doc(id).delete()
        } catch {
          flash(t('המחיקה נכשלה.'))
        }
      }
    },
    [db],
  )

  const addConvinced = useCallback(
    async (rows: Omit<Convinced, 'id'>[]) => {
      const withIds = rows.map((r) => ({ ...r, id: newId() }))
      setConvinced((cur) => {
        const next = [...cur, ...withIds]
        if (!db) writeLS(LS_C, next)
        return next
      })
      if (db) {
        for (const { id, ...body } of withIds) {
          try {
            await db.collection('convinced').doc(id).set(body)
          } catch {
            flash(t('לא הצלחנו לשמור את המדד.'))
          }
        }
      }
    },
    [db],
  )

  const addDilemma = useCallback(
    async (d: { text: string; cat: string; w: Dilemma['w']; author?: string; ok?: boolean }) => {
      const id = newId()
      const body = { ...d, createdAt: Date.now(), g: GROUP }
      const local = cleanDilemma(id, body)!
      setDilemmas((cur) => {
        const next = [...cur, local]
        if (!db) writeLS(LS_D, next)
        return next
      })
      if (db) {
        try {
          await db.collection('dilemmas').doc(id).set(body)
        } catch {
          flash(t('לא הצלחנו לשמור את הדילמה.'))
        }
      }
    },
    [db],
  )

  const removeDilemma = useCallback(
    async (key: string) => {
      setDilemmas((cur) => {
        const next = cur.filter((x) => x.key !== key)
        if (!db) writeLS(LS_D, next)
        return next
      })
      if (db) {
        try {
          await db.collection('dilemmas').doc(key.slice(1)).delete()
        } catch {
          flash(t('המחיקה נכשלה.'))
        }
      }
    },
    [db],
  )

  const addRating = useCallback(
    async (key: string, stars: number) => {
      const r = { id: newId(), key, stars, at: Date.now(), g: GROUP }
      setRatings((cur) => {
        const next = [...cur, r]
        if (!db) writeLS(LS_R, next)
        return next
      })
      if (db) {
        const { id, ...body } = r
        try {
          await db.collection('ratings').doc(id).set(body)
        } catch {
          flash(t('לא הצלחנו לשמור את הדירוג.'))
        }
      }
    },
    [db],
  )

  const addTrial = useCallback(
    async (t: Omit<Trial, 'id'>) => {
      const row = { ...t, id: newId() }
      setTrials((cur) => {
        const next = [...cur, row]
        if (!db) writeLS(LS_T, next)
        return next
      })
      if (db) {
        const { id, ...body } = row
        try {
          await db.collection('trials').doc(id).set(body)
        } catch {
          /* the test is optional; never bother the players about it */
        }
      }
    },
    [db],
  )

  /** Marks a dilemma as done for these people, so the same people don't get it again. */
  const addDiscussed = useCallback(
    async (key: string, who: string[]) => {
      const row: Discussed = { id: newId(), key, who: [...new Set(who)].sort(), g: GROUP, at: Date.now() }
      setDiscussed((cur) => {
        const next = [...cur, row]
        if (!db) writeLS(LS_DONE, next.slice(-500))
        return next
      })
      if (db) {
        const { id, ...body } = row
        try {
          await db.collection('discussed').doc(id).set(body)
        } catch {
          /* only affects ordering next time */
        }
      }
    },
    [db],
  )
  const discussed = useMemo(() => discussedAll.filter((x) => x.g === GROUP), [discussedAll])

  const logEvent = useCallback(
    async (type: string, ref?: string) => {
      const row: AppEvent = { id: newId(), type, vid: VISITOR, lang: LANG, at: Date.now(), ...(ref ? { ref } : {}) }
      setEvents((cur) => {
        const next = [...cur, row]
        if (!db) writeLS(LS_E, next.slice(-500))
        return next
      })
      if (db) {
        const { id, ...body } = row
        try {
          await db.collection('events').doc(id).set(body)
        } catch {
          /* counting is optional */
        }
      }
    },
    [db],
  )

  const addDuel = useCallback(
    async (row: Duel) => {
      setDuels((cur) => {
        const next = [...cur, row]
        if (!db) writeLS(LS_DU, next)
        return next
      })
      if (db) {
        const { id, ...body } = row
        try {
          await db.collection('duels').doc(id).set(body)
        } catch {
          flash(t('לא הצלחנו לשמור את האתגר.'))
        }
      }
    },
    [db],
  )

  // the visitor's solo answers: one row per device, rewritten as they answer more
  const saveSolo = useCallback(
    async (a: Record<string, number>) => {
      const row: Solo = { id: VISITOR, a, lang: LANG, at: Date.now() }
      setSolos((cur) => {
        const next = [...cur.filter((x) => x.id !== VISITOR), row]
        if (!db) writeLS(LS_SO, next)
        return next
      })
      if (db) {
        const { id, ...body } = row
        try {
          await db.collection('solo').doc(id).set(body)
        } catch {
          /* the answer still shows on this device */
        }
      }
    },
    [db],
  )

  const addNote = useCallback(
    async (row: Note) => {
      setNotes((cur) => {
        const next = [...cur, row]
        if (!db) writeLS(LS_NO, next)
        return next
      })
      if (db) {
        const { id, ...body } = row
        try {
          await db.collection('notes').doc(id).set(body)
        } catch {
          flash(t('ההערה לא נשמרה. נסה שוב.'))
        }
      }
    },
    [db],
  )
  const removeNote = useCallback(
    async (id: string) => {
      setNotes((cur) => {
        const next = cur.filter((x) => x.id !== id)
        if (!db) writeLS(LS_NO, next)
        return next
      })
      if (db) {
        try {
          await db.collection('notes').doc(id).delete()
        } catch {
          flash(t('המחיקה נכשלה.'))
        }
      }
    },
    [db],
  )

  /** Owner only (the server checks): approve / drop / edit a researched question, or reset it with null. */
  const setReview = useCallback(
    async (id: string, row: Omit<Review, 'id'> | null) => {
      setReviews((cur) => [...cur.filter((x) => x.id !== id), ...(row ? [{ id, ...row }] : [])])
      if (!db) return
      try {
        if (row) await db.collection('review').doc(id).set(JSON.parse(JSON.stringify(row)))
        else await db.collection('review').doc(id).delete()
      } catch {
        flash(t('השמירה נכשלה. נסה שוב בעוד רגע.'))
      }
    },
    [db],
  )
  // approved candidates join every group's pool, in the viewer's language
  const approved = useMemo(() => {
    const by = new Map(reviews.map((r) => [r.id, r]))
    return CANDIDATES.flatMap((c): Dilemma[] => {
      const r = by.get(c.id)
      if (r?.s !== 'ok') return []
      const text = LANG === 'he' ? (r.he ?? c.he) : LANG === 'en' ? (r.en ?? c.en) : ''
      return text ? [{ key: 'c' + c.id, cat: c.cat, text, w: c.w, global: true }] : []
    }).concat(
      // the owner's own picks are always in, no review step
      PICKED.flatMap((p): Dilemma[] => {
        const text = LANG === 'he' ? p.he : LANG === 'en' ? p.en : ''
        return text ? [{ key: p.id, cat: p.cat, text, w: p.w ?? {}, global: true }] : []
      }),
    )
  }, [reviews])

  const addReply = useCallback(
    async (row: Reply) => {
      setReplies((cur) => {
        const next = [...cur, row]
        if (!db) writeLS(LS_RE, next)
        return next
      })
      if (db) {
        const { id, ...body } = row
        try {
          await db.collection('replies').doc(id).set(body)
        } catch {
          flash(t('לא הצלחנו לשמור את התשובות.'))
        }
      }
    },
    [db],
  )

  // a profile added from someone's link ("src") follows the original: new answers there show up here by themselves
  const groupPlayers = useMemo(() => {
    const byId = new Map(players.map((p) => [p.id, p]))
    return players.filter(inGroup).map((p) => {
      const o = p.src ? byId.get(p.src) : undefined
      return o ? { ...p, name: o.name, scores: o.scores, answers: { ...(p.answers ?? {}), ...(o.answers ?? {}) } } : p
    })
  }, [players])
  return { players: groupPlayers, allPlayers: players, dilemmas: [...dilemmas.filter(inGroup), ...approved], allDilemmas: dilemmas, reviews, setReview, duels, replies, solos, saveSolo, addDuel, addReply, notes, addNote, removeNote, events, logEvent, db: !!db, trials, addTrial, discussed, addDiscussed, convinced, ratings, addPlayer, removePlayer, addConvinced, addDilemma, removeDilemma, addRating, shared: !!db, error }
}
