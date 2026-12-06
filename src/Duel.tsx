import { useEffect, useMemo, useState } from 'react'
import { AnimatePresence, motion } from 'motion/react'
import confetti from 'canvas-confetti'
import { BarChart3, Check, ChevronDown, Copy, Gift, Globe2, Lock, Share2, Swords, X } from 'lucide-react'
import { ALL_BUILTIN, BUILTIN, QUIZ, catName, shuffle, type Dilemma } from '@/lib/logic'
import { EST_AGREE, PICKED, REAL_AFTER } from '@/data/picked'
import { DIR, LANG, isRTL, t } from '@/lib/i18n'
import { ON_WEB } from '@/lib/httpdb'
import { VISITOR, newId, type Duel, type Reply } from '@/lib/store'
import { isAdmin, signedIn, syncAccount } from '@/lib/account'
import { APP_URL, BackButton, GoogleSave, ChevronBack, ChevronFwd, ConvSlider, Group, LargeTitle, Page, PrimaryButton, Row, agreeWord, type Go, type Store } from './App'

/* A friend challenge: answer 7 dilemmas, send a link, the friend answers the same 7,
   and both see where they really disagree, plus where each stands against everyone. */

export const DUEL_N = 7
const ME_COLOR = '#007AFF'
const THEM_COLOR = '#FF9500'
const NAME_KEY = 'mahloket-name'
const MINE_KEY = 'mahloket-my-duels'

const lsGet = (k: string) => {
  try {
    return localStorage.getItem(k)
  } catch {
    return null
  }
}
const lsSet = (k: string, v: string) => {
  try {
    localStorage.setItem(k, v)
  } catch {
    /* storage blocked */
  }
}
const myDuelIds = (): string[] => {
  try {
    const v = JSON.parse(lsGet(MINE_KEY) || '[]')
    return Array.isArray(v) ? v.filter((x) => typeof x === 'string') : []
  } catch {
    return []
  }
}

// on the website the link also carries the language, so a friend sees the challenge in the language it was written in
// /c/<id> goes through api/share.js first, so WhatsApp and iMessage show a real preview card
export const duelLink = (id: string) => (ON_WEB ? `${APP_URL}c/${id}?lang=${LANG}` : `${APP_URL}#c-${id}`)
const textOf = (key: string): Dilemma | undefined => BUILTIN.find((d) => d.key === key) ?? ALL_BUILTIN.find((d) => d.key === key)

/** Sci-fi and "would you take the money" questions: fun to argue about, but they say little about a friend. */
const DUEL_SKIP = new Set(['b22', 'b49', 'b50', 'b51'])

/** Dilemmas a challenge may use: the group questionnaire's, no politics, no fantasy or buyouts. */
export const DUEL_POOL = new Set(QUIZ.filter((d) => d.cat !== 'פוליטיקה' && !DUEL_SKIP.has(d.key) && BUILTIN.some((b) => b.key === d.key)).map((d) => d.key))

/** 7 questions that split people, shuffled. Answers given while playing alone ("pre") come first and aren't asked again. */
function pickQuestions(pre: string[] = []): string[] {
  const first = pre.filter((k) => DUEL_POOL.has(k)).slice(0, DUEL_N)
  const rest = shuffle([...DUEL_POOL].filter((k) => !first.includes(k)))
  return [...first, ...rest].slice(0, DUEL_N)
}

/* ---------- math ---------- */

type Row2 = { key: string; text: string; cat: string; me: number; them: number; gap: number; split: boolean }
function compareAnswers(me: Record<string, number>, them: Record<string, number>, keys: string[]) {
  const rows: Row2[] = []
  for (const k of keys) {
    const d = textOf(k)
    if (!d || me[k] === undefined || them[k] === undefined) continue
    const gap = Math.abs(me[k] - them[k])
    rows.push({ key: k, text: d.text, cat: d.cat, me: me[k], them: them[k], gap, split: gap >= 40 && (me[k] - 50) * (them[k] - 50) < 0 })
  }
  rows.sort((a, b) => b.gap - a.gap)
  const match = rows.length ? Math.round((rows.reduce((s, r) => s + (1 - r.gap / 100), 0) / rows.length) * 100) : 0
  return { rows, match, disagree: rows.filter((r) => r.split).length }
}

/** Every answer anyone gave to this dilemma: group players, challenges, replies and solo play (not this device's own). */
export function allAnswers(store: Store, key: string, skip?: { duel?: string; reply?: string }): number[] {
  const out: number[] = []
  for (const s of store.solos) if (s.id !== VISITOR && s.a[key] !== undefined) out.push(s.a[key])
  for (const p of store.allPlayers) if (!p.example && p.answers?.[key] !== undefined) out.push(p.answers[key])
  for (const d of store.duels) if (d.id !== skip?.duel && d.a[key] !== undefined) out.push(d.a[key])
  for (const r of store.replies) if (r.id !== skip?.reply && r.a[key] !== undefined) out.push(r.a[key])
  return out
}

/**
 * The split for one dilemma: real answers once there are REAL_AFTER of them, before that our estimate
 * (est: true, the screen says so). With no estimate, real answers from 3 on.
 */
export function crowdSplit(store: Store, key: string, skip?: { duel?: string; reply?: string }): { yes: number; n: number; est: boolean } | null {
  const real = allAnswers(store, key, skip).filter((x) => x !== 50)
  const guess = PICKED.find((p) => p.id === key)?.est ?? EST_AGREE[key]
  if (real.length >= REAL_AFTER || (guess === undefined && real.length >= 3)) return { yes: Math.round((real.filter((x) => x > 50).length / real.length) * 100), n: real.length, est: false }
  if (guess !== undefined) return { yes: guess, n: real.length, est: true }
  return null
}

type Crowd = { key: string; text: string; same: number; n: number; est: boolean }
/** For each answer: what share of everyone else is on the same side. Undecided answers don't count. */
function crowdOf(store: Store, mine: Record<string, number>, keys: string[], skip?: { duel?: string; reply?: string }): Crowd[] {
  const out: Crowd[] = []
  for (const k of keys) {
    const v = mine[k]
    const d = textOf(k)
    if (v === undefined || v === 50 || !d) continue
    const split = crowdSplit(store, k, skip)
    if (!split) continue
    out.push({ key: k, text: d.text, same: v > 50 ? split.yes : 100 - split.yes, n: split.n, est: split.est })
  }
  return out.sort((a, b) => a.same - b.same)
}

/* ---------- share ---------- */

const duelText = (from: string) => t('{name} כאן. עניתי על 7 דילמות, בוא נראה על מה נתווכח 🔥', { name: from })
const whatsapp = (text: string, url: string) => `https://wa.me/?text=${encodeURIComponent(text + '\n' + url)}`

async function shareLink(id: string, from: string): Promise<'shared' | 'copied' | 'failed'> {
  const url = duelLink(id)
  const text = duelText(from)
  try {
    if (navigator.share) {
      await navigator.share({ title: t('שנוי במחלוקת'), text, url })
      return 'shared'
    }
  } catch (e) {
    if ((e as Error)?.name === 'AbortError') return 'shared'
  }
  try {
    await navigator.clipboard.writeText(text + '\n' + url)
    return 'copied'
  } catch {
    return 'failed'
  }
}

export function WhatsAppIcon() {
  return (
    <svg viewBox="0 0 24 24" className="size-5" fill="currentColor" aria-hidden="true">
      <path d="M12 2a10 10 0 0 0-8.6 15.1L2 22l5-1.3A10 10 0 1 0 12 2Zm0 18.2a8.2 8.2 0 0 1-4.2-1.2l-.3-.2-3 .8.8-2.9-.2-.3A8.2 8.2 0 1 1 12 20.2Zm4.5-6.1c-.2-.1-1.5-.7-1.7-.8-.2-.1-.4-.1-.6.1l-.8 1c-.1.2-.3.2-.5.1a6.7 6.7 0 0 1-3.3-2.9c-.3-.4.2-.4.7-1.3.1-.2 0-.3 0-.4l-.8-1.8c-.2-.5-.4-.4-.6-.4h-.5a1 1 0 0 0-.7.3 3 3 0 0 0-.9 2.2 5.2 5.2 0 0 0 1.1 2.7 11.8 11.8 0 0 0 4.5 4c1.7.7 2.3.8 3.2.6.5-.1 1.5-.6 1.7-1.2.2-.6.2-1.1.2-1.2-.1-.1-.3-.2-.5-.3Z" />
    </svg>
  )
}

function ShareLinkButton({ duel, store }: { duel: Duel; store: Store }) {
  const [msg, setMsg] = useState<string | null>(null)
  return (
    <div className="flex flex-col items-center gap-2">
      <PrimaryButton
        className="w-full"
        onClick={async () => {
          const r = await shareLink(duel.id, duel.from)
          store.logEvent('duel_send', duel.id + ':' + r)
          setMsg(r === 'copied' ? t('הקישור הועתק. תדביק אותו בוואטסאפ.') : r === 'failed' ? t('תעתיק את הקישור מכאן:') : null)
        }}
      >
        <Share2 className="size-5" /> {t('לשלוח לחבר')}
      </PrimaryButton>
      <a
        href={whatsapp(duelText(duel.from), duelLink(duel.id))}
        target="_blank"
        rel="noopener noreferrer"
        onClick={() => store.logEvent('duel_send', duel.id + ':whatsapp')}
        className="flex h-[52px] w-full items-center justify-center gap-2 rounded-2xl bg-[#25D366] text-[17px] font-semibold text-white transition active:scale-[0.98]"
      >
        <WhatsAppIcon /> {t('לשלוח בוואטסאפ')}
      </a>
      {msg && <span className="text-center text-[13px] text-muted">{msg}</span>}
      <button
        type="button"
        onClick={async () => {
          try {
            await navigator.clipboard.writeText(duelLink(duel.id))
            setMsg(t('הקישור הועתק.'))
          } catch {
            setMsg(t('תעתיק את הקישור מכאן:'))
          }
        }}
        className="flex max-w-full items-center gap-1.5 rounded-full bg-fill2 px-3 py-1.5 text-[13px] text-muted"
      >
        <Copy className="size-3.5 shrink-0" />
        <span dir="ltr" className="truncate select-all">
          {duelLink(duel.id)}
        </span>
      </button>
    </div>
  )
}

/* ---------- the questions, one at a time ---------- */

function Ask({ keys, color, badge, onDone, onExit }: { keys: string[]; color: string; badge: string; onDone: (a: Record<string, number>) => void; onExit: () => void }) {
  const [idx, setIdx] = useState(0)
  const [ans, setAns] = useState<Record<string, number>>({})
  const k = keys[idx]
  const d = k ? textOf(k) : undefined
  const v = k ? ans[k] : undefined
  const next = (val: number) => {
    const all = { ...ans, [k]: val }
    setAns(all)
    if (idx + 1 < keys.length) setIdx(idx + 1)
    else onDone(all)
  }
  if (!d) return null
  return (
    <div className="gutter mx-auto flex min-h-dvh max-w-xl flex-col gap-5 pt-[calc(env(safe-area-inset-top,0px)+16px)] pb-8">
      <div className="flex items-center justify-between">
        <button type="button" onClick={onExit} className="grid size-9 place-items-center rounded-full bg-fill2 text-muted" aria-label={t('יציאה')}>
          <X className="size-5" strokeWidth={2.4} />
        </button>
        <span className="flex items-center gap-2 text-[15px] font-medium text-muted">
          {idx > 0 && (
            <button type="button" onClick={() => setIdx(idx - 1)} className="flex items-center gap-0.5 rounded-full bg-fill2 py-1.5 ps-2 pe-3 font-medium text-tint">
              <ChevronBack className="size-4" strokeWidth={2.4} /> {t('הקודמת')}
            </button>
          )}
          <span className="max-w-[9rem] truncate">{badge}</span>
          <span className="tnum">
            {idx + 1} / {keys.length}
          </span>
        </span>
      </div>
      <div className="h-1.5 overflow-hidden rounded-full bg-fill2">
        <motion.div className="h-full rounded-full" style={{ background: color }} animate={{ width: `${(idx / keys.length) * 100}%` }} />
      </div>
      <AnimatePresence mode="wait">
        <motion.div key={k} initial={{ opacity: 0, x: isRTL ? -30 : 30 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: isRTL ? 30 : -30 }} className="flex flex-col gap-6">
          <div className="flex flex-col gap-3">
            <span className="w-fit rounded-full bg-fill2 px-2.5 py-1 text-[13px] font-semibold text-muted">{catName(d.cat)}</span>
            <h1 className="min-h-[3.8em] text-[28px] leading-[1.25] font-bold tracking-tight text-balance">{d.text}</h1>
          </div>
          <div className="flex flex-col gap-2 rounded-[20px] bg-card px-4 pt-4 pb-3">
            <div className="text-center text-[20px] font-bold" style={{ color: v === undefined ? 'var(--muted)' : color }}>
              {v === undefined ? t('גרור את העיגול') : agreeWord(v)}
            </div>
            <ConvSlider value={v} rest={50} label={t('כמה אתה מסכים')} agree color={color} onChange={(x) => setAns((a) => ({ ...a, [k]: x }))} />
            <div className="flex justify-between text-[12px] text-muted ltr:flex-row-reverse">
              <span>{t('מסכים לגמרי')}</span>
              <span>{t('לא מסכים בכלל')}</span>
            </div>
          </div>
          <div className="flex flex-col gap-2">
            <PrimaryButton className="w-full" disabled={v === undefined} onClick={() => next(v!)}>
              {idx + 1 < keys.length ? t('הבאה') : t('לתוצאה')}
              <ChevronFwd className="size-5" />
            </PrimaryButton>
            <button type="button" onClick={() => next(50)} className="py-2 text-[15px] text-tint">
              {t('אין לי דעה')}
            </button>
          </div>
        </motion.div>
      </AnimatePresence>
    </div>
  )
}

function NameForm({ title, sub, cta, onGo, back }: { title: string; sub: string; cta: string; onGo: (name: string) => void; back?: () => void }) {
  const [name, setName] = useState(() => lsGet(NAME_KEY) ?? '')
  const ok = name.trim().length > 0
  const submit = () => {
    if (!ok) return
    lsSet(NAME_KEY, name.trim())
    onGo(name.trim())
  }
  return (
    <Page>
      {back && <BackButton label={t('חזרה')} onClick={back} />}
      <header className="flex flex-col items-center gap-3 pt-4 text-center">
        <span className="grid size-20 place-items-center rounded-[22px] text-white shadow-lg" style={{ background: `linear-gradient(140deg, ${ME_COLOR}, ${THEM_COLOR})` }}>
          <Swords className="size-10" />
        </span>
        <h1 className="text-[32px] leading-tight font-extrabold tracking-tight text-balance">{title}</h1>
        <p className="max-w-sm text-[17px] leading-snug text-muted text-pretty">{sub}</p>
      </header>
      <form
        className="flex flex-col gap-4"
        onSubmit={(e) => {
          e.preventDefault()
          submit()
        }}
      >
        <Group label={t('איך קוראים לך?')}>
          <label className="flex min-h-[52px] items-center px-4">
            <input id="duel-name" value={name} onChange={(e) => setName(e.target.value)} maxLength={20} placeholder={t('השם שלך')} autoComplete="off" className="w-full bg-transparent text-[17px] outline-none placeholder:text-muted/70" />
          </label>
        </Group>
        <PrimaryButton className="w-full" disabled={!ok} onClick={submit}>
          <Swords className="size-5" /> {cta}
        </PrimaryButton>
      </form>
    </Page>
  )
}

/* ---------- home tab ---------- */

export function DuelHome({ store, go }: { store: Store; go: Go }) {
  const mine = myDuelIds()
  const duels = store.duels.filter((d) => mine.includes(d.id) || d.vid === VISITOR).sort((a, b) => b.at - a.at)
  return (
    <Page>
      <LargeTitle title={t('אתגר חבר')} sub={t('ענה על 7 דילמות ושלח קישור. כשהחבר עונה, שניכם רואים על מה אתם באמת לא מסכימים, ואיפה כל אחד מכם נגד כולם.')} />
      <PrimaryButton className="w-full" onClick={() => go({ k: 'duelNew' })}>
        <Swords className="size-5" /> {t('אתגר חדש')}
      </PrimaryButton>
      {duels.length > 0 && (
        <Group label={t('האתגרים שלך')}>
          {duels.map((d, i) => {
            const n = store.replies.filter((r) => r.cid === d.id).length
            return (
              <Row key={d.id} last={i === duels.length - 1} onClick={() => go({ k: 'duelView', id: d.id })}>
                <div className="min-w-0 flex-1">
                  <div className="truncate text-[17px] font-semibold">{new Date(d.at).toLocaleDateString(LANG === 'he' ? 'he-IL' : 'en-US', { day: 'numeric', month: 'short' })}</div>
                  <div className="truncate text-[14px] text-muted">{n ? store.replies.filter((r) => r.cid === d.id).map((r) => r.name).join(', ') : t('עוד אף אחד לא ענה')}</div>
                </div>
                <span className={'tnum shrink-0 rounded-full px-2.5 py-1 text-[13px] font-semibold ' + (n ? 'bg-tint/12 text-tint' : 'bg-fill2 text-muted')}>{t('{n} ענו', { n })}</span>
                <ChevronFwd className="size-5 shrink-0 text-muted/60" />
              </Row>
            )
          })}
        </Group>
      )}
      <PackDoors store={store} />
    </Page>
  )
}

/* ---------- create ---------- */

export function DuelNew({ store, go, pre }: { store: Store; go: Go; pre?: Record<string, number> }) {
  const [name, setName] = useState<string | null>(null)
  const keys = useMemo(() => pickQuestions(Object.keys(pre ?? {})), [pre])
  const have = keys.filter((k) => pre?.[k] !== undefined)
  const ask = keys.filter((k) => pre?.[k] === undefined)
  const sub = have.length
    ? t('כבר ענית על {a} מתוך 7. עוד {b} ושולחים לחבר, והוא עונה על אותן שאלות.', { a: have.length, b: ask.length })
    : t('קודם אתה עונה על 7 דילמות. אחר כך שולחים לחבר, והוא עונה על אותן שאלות.')
  const finish = (from: string, got: Record<string, number>) => {
    const a = { ...Object.fromEntries(have.map((k) => [k, pre![k]])), ...got }
    const row: Duel = { id: newId(), from, qs: keys, a, lang: LANG, vid: VISITOR, at: Date.now() }
    store.addDuel(row)
    lsSet(MINE_KEY, JSON.stringify([...myDuelIds(), row.id].slice(-50)))
    store.logEvent('duel_create', row.id)
    go({ k: 'duelView', id: row.id, fresh: true })
  }
  if (!name)
    return (
      <NameForm
        title={t('אתגר חבר')}
        sub={sub}
        cta={ask.length ? t('בוא נתחיל') : t('ליצור את האתגר')}
        onGo={(n) => (ask.length ? setName(n) : finish(n, {}))}
        back={() => go({ k: 'duel' })}
      />
    )
  return <Ask keys={ask} color={ME_COLOR} badge={name} onExit={() => go({ k: 'duel' })} onDone={(got) => finish(name, got)} />
}

/* ---------- the creator's view: link + replies ---------- */

export function DuelView({ id, fresh, store, go }: { id: string; fresh?: boolean; store: Store; go: Go }) {
  const duel = store.duels.find((d) => d.id === id)
  const replies = store.replies.filter((r) => r.cid === id).sort((a, b) => b.at - a.at)
  const [open, setOpen] = useState<string | null>(null)
  if (!duel)
    return (
      <Page>
        <BackButton label={t('אתגר חבר')} onClick={() => go({ k: 'duel' })} />
        <p className="text-center text-muted">{t('האתגר לא נמצא.')}</p>
      </Page>
    )
  const crowd = crowdOf(store, duel.a, duel.qs, { duel: duel.id })
  return (
    <Page>
      <BackButton label={t('אתגר חבר')} onClick={() => go({ k: 'duel' })} />
      <LargeTitle title={fresh ? t('האתגר מוכן') : t('האתגר שלך')} sub={t('שלח את הקישור לחבר אחד או לכל הקבוצה. כל מי שעונה יופיע כאן.')} />
      <ShareLinkButton duel={duel} store={store} />
      <Group label={t('מי ענה')} foot={replies.length ? undefined : t('ברגע שמישהו יענה תראה כאן על מה אתם לא מסכימים.')}>
        {replies.length === 0 && (
          <Row last>
            <span className="text-[17px] text-muted">{t('עוד אף אחד')}</span>
          </Row>
        )}
        {replies.map((r, i) => {
          const c = compareAnswers(duel.a, r.a, duel.qs)
          return (
            <div key={r.id} className={i < replies.length - 1 ? 'border-b border-sep/70' : ''}>
              <button type="button" onClick={() => setOpen(open === r.id ? null : r.id)} className="flex min-h-[56px] w-full items-center gap-3 px-4 py-2 text-start">
                <div className="min-w-0 flex-1">
                  <div className="truncate text-[17px] font-semibold">{r.name}</div>
                  <div className="text-[14px] text-muted">{c.disagree ? t('{d} מחלוקות', { d: c.disagree }) : t('אין מחלוקת אמיתית')}</div>
                </div>
                <span dir="ltr" className="tnum text-[17px] font-bold">{c.match}%</span>
                <ChevronDown className={'size-5 text-muted transition ' + (open === r.id ? 'rotate-180' : '')} />
              </button>
              {open === r.id && <Rows rows={c.rows} me={duel.from} them={r.name} />}
            </div>
          )
        })}
      </Group>
      <CrowdBlock crowd={crowd} who={duel.from} />
    </Page>
  )
}

/* ---------- the friend: answer a challenge ---------- */

export function DuelAnswer({ id, store, go }: { id: string; store: Store; go: Go }) {
  const duel = store.duels.find((d) => d.id === id)
  const [waited, setWaited] = useState(false)
  const [name, setName] = useState<string | null>(null)
  const [reply, setReply] = useState<Reply | null>(null)
  useEffect(() => {
    const tm = setTimeout(() => setWaited(true), 10000)
    return () => clearTimeout(tm)
  }, [])
  useEffect(() => {
    if (duel) store.logEvent('duel_open', duel.id)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [!!duel])
  if (!duel)
    return (
      <Page>
        <div className="flex flex-col items-center gap-4 pt-20 text-center">
          {waited ? (
            <>
              <p className="text-[17px] text-muted">{t('לא מצאנו את האתגר הזה. אולי הקישור נחתך?')}</p>
              <PrimaryButton onClick={() => go({ k: 'duelNew' })}>{t('ליצור אתגר משלך')}</PrimaryButton>
            </>
          ) : (
            <p className="text-[17px] text-muted">{t('טוען את האתגר…')}</p>
          )}
        </div>
      </Page>
    )
  if (reply) return <DuelResult duel={duel} reply={reply} store={store} go={go} />
  if (!name)
    return <NameForm title={t('{name} מאתגר אותך', { name: duel.from })} sub={t('7 דילמות, פחות מדקה. בסוף תראה על מה אתם באמת לא מסכימים.')} cta={t('קבלתי את האתגר')} onGo={setName} />
  return (
    <Ask
      keys={duel.qs}
      color={THEM_COLOR}
      badge={t('{a} נגד {b}', { a: name, b: duel.from })}
      onExit={() => setName(null)}
      onDone={(a) => {
        const row: Reply = { id: newId(), cid: duel.id, name, a, vid: VISITOR, at: Date.now() }
        store.addReply(row)
        store.logEvent('duel_reply', duel.id)
        setReply(row)
        setTimeout(() => confetti({ particleCount: 120, spread: 80, origin: { y: 0.3 } }), 300)
      }}
    />
  )
}

function DuelResult({ duel, reply, store, go }: { duel: Duel; reply: Reply; store: Store; go: Go }) {
  const { rows, match, disagree } = compareAnswers(reply.a, duel.a, duel.qs)
  const top = rows[0]
  const crowd = crowdOf(store, reply.a, duel.qs, { reply: reply.id })
  const [msg, setMsg] = useState<string | null>(null)
  const headline = disagree === 0 ? t('אין לך אף מחלוקת אמיתית עם {name}', { name: duel.from }) : t('אתה לא מסכים עם {name} ב־{d} מתוך {n}', { name: duel.from, d: disagree, n: rows.length })
  return (
    <Page>
      <motion.section initial={{ opacity: 0, y: 20, scale: 0.97 }} animate={{ opacity: 1, y: 0, scale: 1 }} className="flex flex-col items-center gap-3 rounded-[28px] p-6 text-center text-white shadow-lg" style={{ background: `linear-gradient(150deg, ${THEM_COLOR}, ${ME_COLOR} 120%)` }}>
        <div className="text-[15px] font-semibold text-white/80">
          {reply.name} · {duel.from}
        </div>
        <h1 className="text-[30px] leading-tight font-extrabold tracking-tight text-balance">{headline}</h1>
        <div className="tnum text-[17px] text-white/85">{t('{n}% התאמה', { n: match })}</div>
      </motion.section>

      {top && (
        <Group label={t('השאלה שהכי שווה להתווכח עליה')}>
          <div className="flex flex-col gap-3 p-4">
            <p className="text-[20px] leading-snug font-bold">{top.text}</p>
            <Dots me={top.me} them={top.them} meName={reply.name} themName={duel.from} />
          </div>
        </Group>
      )}

      <div className="flex flex-col gap-2">
        <PrimaryButton
          className="w-full"
          onClick={async () => {
            const r = await shareImage({ headline, line: `${reply.name} · ${duel.from}`, question: top?.text ?? '', match, file: 'challenge' })
            store.logEvent('share', 'duel:' + r)
            if (r === 'downloaded') setMsg(t('התמונה נשמרה. אפשר להעלות אותה לסטורי.'))
            if (r === 'failed') setMsg(t('לא הצלחנו ליצור תמונה במכשיר הזה.'))
          }}
        >
          <Share2 className="size-5" /> {t('לשתף את התוצאה')}
        </PrimaryButton>
        {msg && <p className="text-center text-[13px] text-muted">{msg}</p>}
        <button type="button" onClick={() => go({ k: 'duelNew' })} className="flex h-[52px] w-full items-center justify-center gap-2 rounded-2xl bg-tint/12 px-6 text-[17px] font-semibold text-tint transition active:scale-[0.98]">
          <Swords className="size-5" /> {t('עכשיו תורך לאתגר מישהו')}
        </button>
      </div>

      <CrowdBlock crowd={crowd} who={reply.name} />

      <Group label={t('כל הדילמות')}>
        <Rows rows={rows} me={reply.name} them={duel.from} />
      </Group>
    </Page>
  )
}

/* ---------- pieces ---------- */

function Rows({ rows, me, them }: { rows: Row2[]; me: string; them: string }) {
  return (
    <div>
      {rows.map((r, i) => (
        <div key={r.key} className={'flex flex-col gap-2 px-4 py-3 ' + (i < rows.length - 1 ? 'border-b border-sep/70' : '')}>
          <div className="flex items-start gap-2">
            <p className="flex-1 text-[16px] leading-snug font-semibold">{r.text}</p>
            {r.split && <span className="shrink-0 rounded-full bg-red/12 px-2 py-0.5 text-[12px] font-bold text-red">{t('מחלוקת')}</span>}
          </div>
          <Dots me={r.me} them={r.them} meName={me} themName={them} />
        </div>
      ))}
    </div>
  )
}

/** "You against everyone": the question where you're most alone, and how the rest of yours look. */
function CrowdBlock({ crowd, who }: { crowd: Crowd[]; who: string }) {
  if (crowd.length === 0)
    return (
      <Group label={t('אתה נגד כולם')}>
        <div className="flex items-center gap-3 px-4 py-4 text-[15px] text-muted">
          <Globe2 className="size-5 shrink-0" /> {t('עוד מעט מדי אנשים ענו על השאלות האלה. ככל שיותר יענו, תראה כאן איפה אתה במיעוט.')}
        </div>
      </Group>
    )
  const low = crowd[0]
  return (
    <Group label={t('אתה נגד כולם')} foot={crowd.some((c) => c.est) ? t('עד שיש {n} תשובות לשאלה, מוצגת הערכה ראשונית שלנו. אחר כך, התשובות האמיתיות באפליקציה.', { n: REAL_AFTER }) : t('מתוך כל מי שענה על אותן שאלות באפליקציה. מי שסימן "אין לי דעה" לא נספר.')}>
      <div className="flex flex-col gap-2 p-4">
        <span className="text-[13px] font-semibold text-muted">{low.same < 50 ? t('כאן {name} במיעוט', { name: who }) : t('אפילו בשאלה הכי שנויה במחלוקת, רוב האנשים איתך')}</span>
        <p className="text-[18px] leading-snug font-bold">{low.text}</p>
        <p className="text-[15px]">
          <span dir="ltr" className="tnum text-[28px] font-extrabold" style={{ color: low.same < 50 ? '#FF3B30' : '#34C759' }}>
            {low.same}%
          </span>{' '}
          {t('חושבים כמוך')}
        </p>
      </div>
      {crowd.slice(1).map((c) => (
        <div key={c.key} className="flex flex-col gap-1.5 border-t border-sep/70 px-4 py-3">
          <div className="flex items-baseline gap-3">
            <p className="line-clamp-2 flex-1 text-[14px] leading-snug">{c.text}</p>
            <span dir="ltr" className="tnum shrink-0 text-[15px] font-bold">{c.same}%</span>
          </div>
          <div className="h-1.5 overflow-hidden rounded-full bg-fill2">
            <div className="h-full rounded-full" style={{ width: `${c.same}%`, background: c.same < 50 ? '#FF3B30' : '#34C759' }} />
          </div>
        </div>
      ))}
    </Group>
  )
}

/** Two dots on one line: where each of you marked it. Agree is on the right in every language, like the slider. */
function Dots({ me, them, meName, themName }: { me: number; them: number; meName: string; themName: string }) {
  return (
    <div className="flex flex-col gap-1">
      <div className="relative h-1.5 rounded-full bg-fill2" dir="ltr">
        <span className="absolute top-1/2 h-3 w-px -translate-y-1/2 bg-sep" style={{ left: '50%' }} />
        <motion.span className="absolute top-1/2 block size-5 rounded-full border-[3px] border-card shadow" style={{ background: THEM_COLOR, translateX: '-50%', translateY: '-50%' }} initial={{ left: '50%' }} animate={{ left: `${them}%` }} aria-label={themName} />
        <motion.span className="absolute top-1/2 block size-5 rounded-full border-[3px] border-card shadow" style={{ background: ME_COLOR, translateX: '-50%', translateY: '-50%' }} initial={{ left: '50%' }} animate={{ left: `${me}%` }} aria-label={meName} />
      </div>
      <div className="flex justify-between text-[11px] text-muted ltr:flex-row-reverse">
        <span>{t('מסכים')}</span>
        <span>{t('לא מסכים')}</span>
      </div>
      <div className="flex gap-3 text-[12px] font-semibold">
        <span className="flex items-center gap-1" style={{ color: ME_COLOR }}>
          <span className="size-2 rounded-full" style={{ background: ME_COLOR }} /> {meName}
        </span>
        <span className="flex items-center gap-1" style={{ color: THEM_COLOR }}>
          <span className="size-2 rounded-full" style={{ background: THEM_COLOR }} /> {themName}
        </span>
      </div>
    </div>
  )
}

/* ---------- the share image ---------- */

type ShareArgs = { headline: string; line: string; question: string; match: number; file: string }

async function makeShareImage({ headline, line, question, match }: ShareArgs): Promise<Blob | null> {
  try {
    await document.fonts?.ready
  } catch {
    /* fonts api missing */
  }
  const W = 1080
  const H = 1350
  const c = document.createElement('canvas')
  c.width = W
  c.height = H
  const ctx = c.getContext('2d')
  if (!ctx) return null
  const g = ctx.createLinearGradient(0, 0, W * 0.5, H)
  g.addColorStop(0, THEM_COLOR)
  g.addColorStop(0.55, '#c2185b')
  g.addColorStop(1, '#1c1c1e')
  ctx.fillStyle = g
  ctx.fillRect(0, 0, W, H)
  ctx.direction = DIR
  ctx.textAlign = 'center'
  const font = (w: number, s: number) => `${w} ${s}px Heebo, system-ui, sans-serif`
  ctx.font = font(800, 130)
  ctx.fillStyle = '#fff'
  ctx.fillText('VS', W / 2, 300)
  ctx.font = font(600, 40)
  ctx.fillStyle = 'rgba(255,255,255,0.85)'
  ctx.fillText(line, W / 2, 400)
  ctx.fillStyle = '#fff'
  ctx.font = font(800, 76)
  let y = 520
  for (const l of wrap(ctx, headline, W - 160)) {
    ctx.fillText(l, W / 2, y)
    y += 90
  }
  ctx.font = font(600, 40)
  ctx.fillStyle = 'rgba(255,255,255,0.85)'
  ctx.fillText(t('{n}% התאמה', { n: match }), W / 2, y + 10)
  if (question) {
    y += 110
    ctx.font = font(700, 46)
    const qLines = wrap(ctx, question, W - 240).slice(0, 4)
    const boxH = 110 + qLines.length * 60
    ctx.fillStyle = 'rgba(255,255,255,0.14)'
    ctx.beginPath()
    ctx.roundRect(80, y, W - 160, boxH, 40)
    ctx.fill()
    ctx.fillStyle = 'rgba(255,255,255,0.75)'
    ctx.font = font(600, 32)
    ctx.fillText(t('השאלה שהכי שווה להתווכח עליה'), W / 2, y + 60)
    ctx.fillStyle = '#fff'
    ctx.font = font(700, 46)
    qLines.forEach((l, i) => ctx.fillText(l, W / 2, y + 125 + i * 60))
  }
  ctx.fillStyle = 'rgba(255,255,255,0.9)'
  ctx.font = font(700, 40)
  ctx.fillText(t('ואתה? על מה אתה לא מסכים עם החברים שלך?'), W / 2, H - 140)
  ctx.font = font(500, 30)
  ctx.fillStyle = 'rgba(255,255,255,0.6)'
  ctx.fillText(t('שנוי במחלוקת'), W / 2, H - 80)
  return await new Promise((res) => c.toBlob((b) => res(b), 'image/png'))
}

async function shareImage(args: ShareArgs): Promise<'shared' | 'downloaded' | 'failed'> {
  const blob = await makeShareImage(args)
  if (!blob) return 'failed'
  const file = new File([blob], `${args.file}.png`, { type: 'image/png' })
  try {
    if (navigator.canShare?.({ files: [file] })) {
      await navigator.share({ files: [file], text: args.headline + '\n' + APP_URL, title: t('שנוי במחלוקת') })
      return 'shared'
    }
  } catch (e) {
    if ((e as Error)?.name === 'AbortError') return 'shared'
  }
  try {
    const dl = await window.claude?.use?.('downloads')
    if (dl) {
      await dl.save({ filename: file.name, data: blob })
      return 'downloaded'
    }
  } catch (e) {
    const code = (e as { code?: string })?.code
    if (code === 'declined' || code === 'not_granted') return 'failed'
  }
  try {
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = file.name
    document.body.appendChild(a)
    a.click()
    a.remove()
    setTimeout(() => URL.revokeObjectURL(url), 2000)
    return 'downloaded'
  } catch {
    return 'failed'
  }
}

function wrap(ctx: CanvasRenderingContext2D, text: string, max: number) {
  const words = text.split(/\s+/)
  const lines: string[] = []
  let cur = ''
  for (const w of words) {
    const test = cur ? cur + ' ' + w : w
    if (ctx.measureText(test).width > max && cur) {
      lines.push(cur)
      cur = w
    } else cur = test
  }
  if (cur) lines.push(cur)
  return lines
}


/* ---------- the paid-pack test: buttons for packs that don't exist yet ---------- */

const PACKS = [
  { id: 'first-date', title: 'דייט ראשון', sub: '30 שאלות שהופכות דייט ראשון לשיחה אמיתית', color: '#FF2D55' },
  { id: 'family', title: 'ארוחת שישי', sub: 'ויכוחים למשפחה, בלי פוליטיקה קשה', color: '#FF9500' },
  { id: 'spicy', title: 'פיקנטי למסיבה', sub: 'השאלות שאף אחד לא מעז לשאול, מגיל 18', color: '#AF52DE' },
]

export function PackDoors({ store }: { store: Store }) {
  const [open, setOpen] = useState<string | null>(null)
  const [asked, setAsked] = useState(false)
  const pack = PACKS.find((p) => p.id === open)
  return (
    <>
      <Group label={t('חבילות שאלות')} foot={t('חבילות נוספות בדרך.')}>
        {PACKS.map((p, i) => (
          <Row
            key={p.id}
            last={i === PACKS.length - 1}
            onClick={() => {
              store.logEvent('pack_click', p.id)
              setAsked(false)
              setOpen(p.id)
            }}
          >
            <span className="grid size-11 shrink-0 place-items-center rounded-[12px] text-white" style={{ background: p.color }}>
              <Gift className="size-6" />
            </span>
            <div className="min-w-0 flex-1">
              <div className="truncate text-[17px] font-semibold">{t(p.title)}</div>
              <div className="truncate text-[14px] text-muted">{t(p.sub)}</div>
            </div>
            <span className="flex shrink-0 items-center gap-1 rounded-full bg-fill2 px-2.5 py-1 text-[14px] font-semibold">
              <Lock className="size-3.5" /> {t('₪15')}
            </span>
          </Row>
        ))}
      </Group>
      <AnimatePresence>
        {pack && (
          <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} className="fixed inset-0 z-50 grid place-items-end bg-black/40 sm:place-items-center" onClick={() => setOpen(null)}>
            <motion.div initial={{ y: 60 }} animate={{ y: 0 }} exit={{ y: 60 }} onClick={(e) => e.stopPropagation()} className="w-full max-w-md rounded-t-[28px] bg-card p-6 pb-[calc(env(safe-area-inset-bottom,0px)+24px)] sm:rounded-[28px]">
              <div className="flex items-start justify-between gap-3">
                <h2 className="text-[22px] font-bold">{t(pack.title)}</h2>
                <button type="button" onClick={() => setOpen(null)} className="grid size-8 place-items-center rounded-full bg-fill2 text-muted" aria-label={t('סגירה')}>
                  <X className="size-4" />
                </button>
              </div>
              {asked ? (
                <p className="mt-3 text-[17px] leading-snug">{t('תודה! נעדכן כאן באפליקציה ברגע שהחבילה תהיה מוכנה.')}</p>
              ) : (
                <>
                  <p className="mt-3 text-[17px] leading-snug text-muted">{t('החבילה הזאת עוד לא מוכנה. אנחנו בודקים אם יש לה ביקוש לפני שנכתוב אותה. לרצות אותה כשהיא תצא?')}</p>
                  <PrimaryButton
                    className="mt-5 w-full"
                    onClick={() => {
                      store.logEvent('pack_want', pack.id)
                      setAsked(true)
                    }}
                  >
                    {t('כן, אני רוצה אותה')}
                  </PrimaryButton>
                </>
              )}
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </>
  )
}

/* ---------- launch-test numbers ---------- */

/** Every dilemma people wrote, in all groups. "Agreed" = the writer allowed adding it to the app. */
function UserDilemmas({ store }: { store: Store }) {
  const [onlyOk, setOnlyOk] = useState(true)
  const [all, setAll] = useState(false)
  const [copied, setCopied] = useState<string | null>(null)
  const list = [...store.allDilemmas].sort((a, b) => (b.createdAt ?? 0) - (a.createdAt ?? 0))
  const okN = list.filter((d) => d.ok).length
  const rows = onlyOk ? list.filter((d) => d.ok) : list
  const shown = all ? rows : rows.slice(0, 15)
  const chip = (on: boolean, label: string, click: () => void) => (
    <button type="button" onClick={click} aria-pressed={on} className={'rounded-full px-3 py-1.5 text-[14px] font-medium ' + (on ? 'bg-tint-fill text-white' : 'bg-fill2')}>
      {label}
    </button>
  )
  return (
    <Group label={t('דילמות שמשתמשים כתבו ({n})', { n: list.length })} foot={t('"אישר" = הכותב סימן שמותר להוסיף את הדילמה לאפליקציה לכולם.')}>
      <div className="flex gap-2 border-b border-sep/70 px-4 py-3">
        {chip(onlyOk, t('אישרו ({n})', { n: okN }), () => setOnlyOk(true))}
        {chip(!onlyOk, t('כולן ({n})', { n: list.length }), () => setOnlyOk(false))}
      </div>
      {!rows.length && <div className="px-4 py-3 text-[15px] text-muted">{onlyOk ? t('עוד אף אחד לא אישר.') : t('עוד לא נכתבו דילמות.')}</div>}
      {shown.map((d) => (
        <div key={d.key} className="flex flex-col gap-1.5 border-b border-sep/70 px-4 py-3 last:border-0">
          <p className="text-[15px] leading-snug font-semibold">{d.text}</p>
          <div className="flex items-center justify-between gap-3 text-[12px] text-muted">
            <span className="flex flex-wrap items-center gap-1.5">
              <span className={'rounded-full px-2 py-0.5 font-semibold ' + (d.ok ? 'bg-green/12 text-green' : 'bg-fill2')}>{d.ok ? t('אישר') : t('בלי אישור')}</span>
              {[catName(d.cat), d.author, d.createdAt ? new Date(d.createdAt).toLocaleDateString(LANG === 'he' ? 'he-IL' : 'en-GB', { day: 'numeric', month: 'numeric' }) : ''].filter(Boolean).join(' · ')}
            </span>
            <button
              type="button"
              className="flex shrink-0 items-center gap-1 text-[13px] text-tint"
              onClick={async () => {
                try {
                  await navigator.clipboard.writeText(d.text)
                  setCopied(d.key)
                  setTimeout(() => setCopied(null), 1500)
                } catch {
                  /* clipboard blocked */
                }
              }}
            >
              {copied === d.key ? <Check className="size-3.5" /> : <Copy className="size-3.5" />} {copied === d.key ? t('הועתק') : t('העתקה')}
            </button>
          </div>
        </div>
      ))}
      {rows.length > 15 && !all && (
        <button type="button" onClick={() => setAll(true)} className="w-full px-4 py-3 text-start text-[15px] text-tint">
          {t('להציג את כל {n}', { n: rows.length })}
        </button>
      )}
    </Group>
  )
}

/** Testers' notes on questions, newest first. "Handled" deletes one. */
function NotesList({ store }: { store: Store }) {
  const [all, setAll] = useState(false)
  const notes = [...store.notes].sort((a, b) => b.at - a.at)
  const qText = (key: string) => [...ALL_BUILTIN, ...store.dilemmas].find((d) => d.key === key)?.text ?? key
  const shown = all ? notes : notes.slice(0, 10)
  return (
    <Group label={t('הערות על שאלות ({n})', { n: notes.length })} foot={notes.length ? t('"טופל" מוחק את ההערה מהרשימה.') : t('כשמישהו ילחץ "יש בעיה בשאלה?" בשאלון, ההערה תופיע כאן.')}>
      {!notes.length && <div className="px-4 py-3 text-[15px] text-muted">{t('אין הערות עדיין.')}</div>}
      {shown.map((n) => (
        <div key={n.id} className="flex flex-col gap-1.5 border-b border-sep/70 px-4 py-3 last:border-0">
          <p className="text-[15px] leading-snug font-semibold">{qText(n.q)}</p>
          {n.tags.length > 0 && (
            <div className="flex flex-wrap gap-1.5">
              {n.tags.map((x) => (
                <span key={x} className="rounded-full bg-red/10 px-2 py-0.5 text-[12px] font-semibold text-red">
                  {t(x)}
                </span>
              ))}
            </div>
          )}
          {n.text && <p className="text-[15px] leading-snug whitespace-pre-wrap">{n.text}</p>}
          <div className="flex items-center justify-between gap-3 text-[12px] text-muted">
            <span>
              {[n.name, n.lang === 'en' ? 'English' : '', new Date(n.at).toLocaleString(LANG === 'he' ? 'he-IL' : 'en-GB', { day: 'numeric', month: 'numeric', hour: '2-digit', minute: '2-digit' })].filter(Boolean).join(' · ')}
            </span>
            <button type="button" onClick={() => store.removeNote(n.id)} className="flex items-center gap-1 text-[13px] text-tint">
              <Check className="size-3.5" /> {t('טופל')}
            </button>
          </div>
        </div>
      ))}
      {notes.length > 10 && !all && (
        <button type="button" onClick={() => setAll(true)} className="w-full px-4 py-3 text-start text-[15px] text-tint">
          {t('להציג את כל {n}', { n: notes.length })}
        </button>
      )}
    </Group>
  )
}

export function MetricsScreen({ store, go }: { store: Store; go: Go }) {
  const [ok] = useState(isAdmin())
  const [checked, setChecked] = useState(false)
  useEffect(() => {
    // a session from before admin checks existed, or rights that changed: ask the server once
    syncAccount().then(() => (isAdmin() && !ok ? location.reload() : setChecked(true)))
  }, [])
  if (!ok)
    return (
      <Page>
        <BackButton label={t('החבורה')} onClick={() => go({ k: 'group' })} />
        <LargeTitle title={t('מדדי הבדיקה')} sub={t('המסך הזה פתוח רק לבעלי האפליקציה. מתחברים עם חשבון Google המורשה.')} />
        {checked && signedIn() && <p className="rounded-[16px] bg-red/10 px-4 py-3 text-[15px] text-red">{t('החשבון שמחובר עכשיו לא מורשה. אפשר להתנתק ולהתחבר עם החשבון הנכון.')}</p>}
        <GoogleSave empty={false} onChange={() => location.reload()} />
      </Page>
    )
  return <Metrics store={store} go={go} />
}

function Metrics({ store, go }: { store: Store; go: Go }) {
  const ev = store.events
  const count = (type: string) => ev.filter((e) => e.type === type).length
  const day = (at: number) => new Date(at).toISOString().slice(0, 10)
  const visitors = new Map<string, Set<string>>()
  for (const e of ev.filter((e) => e.type === 'open')) {
    if (!visitors.has(e.vid)) visitors.set(e.vid, new Set())
    visitors.get(e.vid)!.add(day(e.at))
  }
  const back = [...visitors.values()].filter((s) => s.size >= 2).length
  const groups = new Map<string, Set<string>>()
  for (const e of ev.filter((e) => e.type === 'debate_start' && e.ref)) {
    if (!groups.has(e.ref!)) groups.set(e.ref!, new Set())
    groups.get(e.ref!)!.add(day(e.at))
  }
  const groupsBack = [...groups.values()].filter((s) => s.size >= 2).length
  const pct = (a: number, b: number) => (b ? Math.round((a / b) * 100) + '%' : '–')
  const byLang = ['he', 'en'].map((l) => [l, new Set(ev.filter((e) => e.lang === l).map((e) => e.vid)).size] as const)
  const packs = ['first-date', 'family', 'spicy'].map((id) => [id, ev.filter((e) => e.type === 'pack_click' && e.ref === id).length, ev.filter((e) => e.type === 'pack_want' && e.ref === id).length] as const)
  const stat = (label: string, value: string | number, sub?: string) => (
    <div className="flex items-baseline justify-between gap-3 border-b border-sep/70 px-4 py-3 last:border-0">
      <span className="text-[15px]">{label}</span>
      <span className="text-end">
        <span className="tnum text-[20px] font-bold">{value}</span>
        {sub && <span className="block text-[12px] text-muted">{sub}</span>}
      </span>
    </div>
  )
  return (
    <Page>
      <BackButton label={t('דילמות')} onClick={() => go({ k: 'dilemmas' })} />
      <LargeTitle title={t('מדדי הבדיקה')} sub={store.db ? t('מכל מי שנכנס לאפליקציה.') : t('רק מהמכשיר הזה (אין חיבור למסד נתונים משותף).')} />
      <button type="button" onClick={() => go({ k: 'review' })} className="flex items-center gap-3 rounded-[20px] bg-card px-4 py-3 text-start active:bg-fill2">
        <span className="min-w-0 flex-1">
          <span className="block text-[17px] font-semibold">{t('שאלות מחקר השוק לאישור')}</span>
          <span className="block text-[13px] text-muted">{t('לאשר, למחוק או לנסח מחדש. מה שמאשרים נכנס לאפליקציה לכולם.')}</span>
        </span>
        <ChevronFwd className="size-5 shrink-0 text-muted" />
      </button>
      <NotesList store={store} />
      <UserDilemmas store={store} />
      <Group label={t('חוזרים?')} foot={t('היעד: 30% מהקבוצות חוזרות תוך שבועיים.')}>
        {stat(t('מבקרים'), visitors.size)}
        {stat(t('חזרו ביום אחר'), back, pct(back, visitors.size))}
        {stat(t('קבוצות ששיחקו'), groups.size)}
        {stat(t('קבוצות שחזרו לשחק'), groupsBack, pct(groupsBack, groups.size))}
      </Group>
      <Group label={t('משתפים?')} foot={t('היעד: לפחות 0.3 הזמנות או שיתופים לכל מבקר.')}>
        {stat(t('שיתופי תוצאה'), count('share'))}
        {stat(t('הזמנות חברים'), count('invite'))}
        {stat(t('לכל מבקר'), visitors.size ? ((count('share') + count('invite')) / visitors.size).toFixed(2) : '–')}
      </Group>
      <Group label={t('אתגר חבר')} foot={t('כמה מהאתגרים שנשלחו קיבלו תשובה מחבר.')}>
        {stat(t('אתגרים שנוצרו'), store.duels.length)}
        {stat(t('נפתחו אצל חבר'), count('duel_open'))}
        {stat(t('חברים שענו'), store.replies.length, pct(new Set(store.replies.map((r) => r.cid)).size, store.duels.length))}
      </Group>
      <Group label={t('יקנו?')} foot={t('לחיצה על חבילה שעוד לא קיימת, ואז "כן, אני רוצה אותה". היעד: 2% מהמבקרים.')}>
        {packs.map(([id, c, w]) => stat(t(PACKS.find((p) => p.id === id)!.title), `${c} / ${w}`, t('לחיצות / רוצים')))}
        {stat(t('רוצים, מכלל המבקרים'), pct(new Set(ev.filter((e) => e.type === 'pack_want').map((e) => e.vid)).size, visitors.size))}
      </Group>
      <Group label={t('מאיפה הגיעו')} foot={t('לפי התג src בקישור, למשל ?src=tiktok.')}>
        {[...new Set(ev.filter((e) => e.type === 'open').map((e) => e.ref ?? '–'))].map((src) => stat(src === '–' ? t('בלי תג') : src, new Set(ev.filter((e) => e.type === 'open' && (e.ref ?? '–') === src).map((e) => e.vid)).size))}
      </Group>
      <Group label={t('שפות')}>{byLang.map(([l, n]) => stat(l === 'he' ? 'עברית' : 'English', n))}</Group>
      <div className="flex items-center justify-center gap-2 pb-6 text-[13px] text-muted">
        <BarChart3 className="size-4" /> {t('{n} אירועים נספרו', { n: ev.length })}
      </div>
    </Page>
  )
}

