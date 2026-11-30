import { useMemo, useState } from 'react'
import { AnimatePresence, motion } from 'motion/react'
import confetti from 'canvas-confetti'
import { BarChart3, Flag, Gift, Lock, Share2, Swords, X } from 'lucide-react'
import { FIGURES, type Figure } from '@/data/figures'
import { ALL_BUILTIN, BUILTIN, catName, scoresFromAnswers, withAnswer, type Player } from '@/lib/logic'
import { LANG, DIR, isRTL, t } from '@/lib/i18n'
import { newId } from '@/lib/store'
import { APP_URL, BackButton, ChevronFwd, ConvSlider, Group, InviteButton, LargeTitle, Page, PrimaryButton, Row, agreeWord, type Go, type Store } from './App'

const ME = 'mahloket-me'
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

const fname = (f: Figure) => f.name[LANG] ?? f.name.en
const ftag = (f: Figure) => f.tagline[LANG] ?? f.tagline.en
const fquote = (q: { he: string; en: string }) => q[LANG] ?? q.en
const initials = (f: Figure) =>
  fname(f)
    .split(/\s+/)
    .map((w) => w[0])
    .slice(0, 2)
    .join('')
const textOf = (key: string) => ALL_BUILTIN.find((d) => d.key === key)
/** Stances whose dilemma exists in this language. */
const stancesOf = (f: Figure) => f.stances.filter((s) => BUILTIN.some((d) => d.key === s.key))

export function FigureBadge({ f, size = 56 }: { f: Figure; size?: number }) {
  return (
    <span className="grid shrink-0 place-items-center rounded-full font-extrabold text-white shadow-sm" style={{ width: size, height: size, background: f.color, fontSize: size * 0.36 }} aria-hidden="true">
      {initials(f)}
    </span>
  )
}

/* ---------- result math ---------- */

export type Compare = { key: string; text: string; cat: string; me: number; them: number; gap: number; split: boolean; quote: string; source: string }
export function compare(p: Player, f: Figure): { rows: Compare[]; match: number; disagree: number } {
  const rows: Compare[] = []
  for (const s of stancesOf(f)) {
    const me = p.answers?.[s.key]
    const d = textOf(s.key)
    if (me === undefined || !d) continue
    const gap = Math.abs(me - s.v)
    // a real disagreement: on opposite sides of the middle, and far apart
    const split = gap >= 40 && (me - 50) * (s.v - 50) < 0
    rows.push({ key: s.key, text: d.text, cat: d.cat, me, them: s.v, gap, split, quote: fquote(s.quote), source: s.source })
  }
  rows.sort((a, b) => b.gap - a.gap)
  const match = rows.length ? Math.round((rows.reduce((t, r) => t + (1 - r.gap / 100), 0) / rows.length) * 100) : 0
  return { rows, match, disagree: rows.filter((r) => r.split).length }
}

/* ---------- list ---------- */

export function FiguresScreen({ store, go }: { store: Store; go: Go }) {
  return (
    <Page>
      <LargeTitle title={t('תתווכח עם…')} sub={t('ענה על כמה דילמות, וגלה על מה אתה לא מסכים עם הוגים מפורסמים. כל עמדה שלהם מגיעה עם ציטוט ומקור.')} />
      <Group>
        {FIGURES.map((f, i) => (
          <Row key={f.id} onClick={() => go({ k: 'figure', id: f.id })} last={i === FIGURES.length - 1}>
            <FigureBadge f={f} size={48} />
            <div className="min-w-0 flex-1">
              <div className="truncate text-[17px] font-semibold">{fname(f)}</div>
              <div className="truncate text-[14px] text-muted">{ftag(f)}</div>
            </div>
            <span className="tnum shrink-0 text-[13px] text-muted">{t('{n} שאלות', { n: stancesOf(f).length })}</span>
            <ChevronFwd className="size-5 shrink-0 text-muted/60" />
          </Row>
        ))}
      </Group>
      <PackDoors store={store} />
      <p className="px-4 text-[12px] leading-snug text-muted">{t('העמדות הן הקריאה שלנו בדברים שהם כתבו ואמרו בפומבי, עם מקור לכל אחת. אין להם שום קשר לאפליקציה.')}</p>
    </Page>
  )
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

/* ---------- argue with one figure ---------- */

export function FigureScreen({ id, store, go }: { id: string; store: Store; go: Go }) {
  const f = FIGURES.find((x) => x.id === id)
  const [meId, setMeId] = useState<string | null>(() => lsGet(ME))
  const me = store.players.find((p) => p.id === meId) ?? null
  const [name, setName] = useState('')
  const [step, setStep] = useState<'who' | 'ask' | 'result'>(() => 'who')
  const [idx, setIdx] = useState(0)
  const [ans, setAns] = useState<Record<string, number>>({})
  const [started, setStarted] = useState(false)
  const stances = useMemo(() => (f ? stancesOf(f) : []), [f])
  if (!f)
    return (
      <Page>
        <BackButton label={t('חזרה')} onClick={() => go({ k: 'figures' })} />
      </Page>
    )
  const todo = stances.filter((s) => me?.answers?.[s.key] === undefined)

  const begin = (who: Player | null) => {
    if (!started) {
      store.logEvent('figure_start', f.id)
      setStarted(true)
    }
    const left = stances.filter((s) => who?.answers?.[s.key] === undefined)
    setAns({})
    setIdx(0)
    setStep(left.length ? 'ask' : 'result')
  }

  const finish = (all: Record<string, number>) => {
    const list = [...BUILTIN, ...store.dilemmas]
    let p: Player
    if (me) {
      p = me
      for (const [k, v] of Object.entries(all)) p = withAnswer(p, k, v, list)
    } else {
      p = { id: newId(), name: name.trim() || t('אורח'), createdAt: Date.now(), answers: all, scores: scoresFromAnswers(all, list) }
      lsSet(ME, p.id)
      setMeId(p.id)
    }
    store.addPlayer(p)
    store.logEvent('figure_done', f.id)
    setStep('result')
    setTimeout(() => confetti({ particleCount: 120, spread: 80, origin: { y: 0.3 } }), 300)
  }

  if (step === 'who')
    return (
      <Page>
        <BackButton label={t('מפורסמים')} onClick={() => go({ k: 'figures' })} />
        <header className="flex flex-col items-center gap-3 text-center">
          <FigureBadge f={f} size={92} />
          <h1 className="text-[34px] leading-tight font-extrabold tracking-tight">{t('תתווכח עם {name}', { name: fname(f) })}</h1>
          <p className="text-[17px] text-muted">
            {ftag(f)} <span className="tnum">({f.years})</span>
          </p>
        </header>
        {me ? (
          <Group foot={todo.length ? t('{n} דילמות, פחות מדקה.', { n: todo.length }) : t('כבר ענית על כל הדילמות של {name}.', { name: fname(f) })}>
            <Row>
              <span className="flex-1 text-[17px]">{t('משחק בתור {name}', { name: me.name })}</span>
              <button
                type="button"
                className="text-[15px] text-tint"
                onClick={() => {
                  lsSet(ME, '')
                  setMeId(null)
                }}
              >
                {t('לא אני')}
              </button>
            </Row>
            <div className="p-3">
              <PrimaryButton className="w-full" onClick={() => begin(me)}>
                <Swords className="size-5" /> {todo.length ? t('בוא נתחיל') : t('לתוצאה')}
              </PrimaryButton>
            </div>
          </Group>
        ) : (
          <form
            className="flex flex-col gap-4"
            onSubmit={(e) => {
              e.preventDefault()
              if (name.trim()) begin(null)
            }}
          >
            <Group label={t('איך קוראים לך?')} foot={t('{n} דילמות, פחות מדקה. תענה מהבטן.', { n: stances.length })}>
              <label className="flex min-h-[52px] items-center px-4">
                <input value={name} onChange={(e) => setName(e.target.value)} maxLength={20} placeholder={t('השם שלך')} autoComplete="off" className="w-full bg-transparent text-[17px] outline-none placeholder:text-muted/70" />
              </label>
            </Group>
            <PrimaryButton className="w-full" disabled={!name.trim()} onClick={() => name.trim() && begin(null)}>
              <Swords className="size-5" /> {t('בוא נתחיל')}
            </PrimaryButton>
            {store.players.length > 0 && (
              <Group label={t('או לשחק בתור')}>
                {store.players.slice(0, 8).map((p, i, a) => (
                  <Row
                    key={p.id}
                    last={i === a.length - 1}
                    onClick={() => {
                      lsSet(ME, p.id)
                      setMeId(p.id)
                    }}
                  >
                    <span className="text-[17px]">{p.name}</span>
                  </Row>
                ))}
              </Group>
            )}
          </form>
        )}
      </Page>
    )

  if (step === 'ask') {
    const left = stances.filter((s) => me?.answers?.[s.key] === undefined)
    const s = left[idx]
    const d = s && textOf(s.key)
    const v = s ? ans[s.key] : undefined
    const next = (val: number) => {
      const all = { ...ans, [s.key]: val }
      setAns(all)
      if (idx + 1 < left.length) setIdx(idx + 1)
      else finish(all)
    }
    if (!s || !d) return null
    return (
      <div className="gutter mx-auto flex min-h-dvh max-w-xl flex-col gap-5 pt-[calc(env(safe-area-inset-top,0px)+16px)] pb-8">
        <div className="flex items-center justify-between">
          <button type="button" onClick={() => setStep('who')} className="grid size-9 place-items-center rounded-full bg-fill2 text-muted" aria-label={t('יציאה')}>
            <X className="size-5" strokeWidth={2.4} />
          </button>
          <span className="flex items-center gap-2 text-[15px] font-medium text-muted">
            <FigureBadge f={f} size={24} />
            <span className="tnum">
              {idx + 1} / {left.length}
            </span>
          </span>
        </div>
        <div className="h-1.5 overflow-hidden rounded-full bg-fill2">
          <motion.div className="h-full rounded-full" style={{ background: f.color }} animate={{ width: `${(idx / left.length) * 100}%` }} />
        </div>
        <AnimatePresence mode="wait">
          <motion.div key={s.key} initial={{ opacity: 0, x: isRTL ? -30 : 30 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: isRTL ? 30 : -30 }} className="flex flex-col gap-6">
            <div className="flex flex-col gap-3">
              <span className="w-fit rounded-full bg-fill2 px-2.5 py-1 text-[13px] font-semibold text-muted">{catName(d.cat)}</span>
              <h1 className="min-h-[3.8em] text-[28px] leading-[1.25] font-bold tracking-tight text-balance">{d.text}</h1>
            </div>
            <div className="flex flex-col gap-2 rounded-[20px] bg-card px-4 pt-4 pb-3">
              <div className="text-center text-[20px] font-bold" style={{ color: v === undefined ? 'var(--muted)' : f.color }}>
                {v === undefined ? t('גרור את העיגול') : agreeWord(v)}
              </div>
              <ConvSlider value={v} rest={50} label={t('כמה אתה מסכים')} agree color={f.color} onChange={(x) => setAns((a) => ({ ...a, [s.key]: x }))} />
              <div className="flex justify-between text-[12px] text-muted ltr:flex-row-reverse">
                <span>{t('מסכים לגמרי')}</span>
                <span>{t('לא מסכים בכלל')}</span>
              </div>
            </div>
            <div className="flex flex-col gap-2">
              <PrimaryButton className="w-full" disabled={v === undefined} onClick={() => next(v!)}>
                {idx + 1 < left.length ? t('הבאה') : t('לתוצאה')}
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

  // result
  const player = me ?? store.players.find((p) => p.id === lsGet(ME))
  if (!player) return null
  return <FigureResult f={f} p={player} store={store} go={go} />
}

function FigureResult({ f, p, store, go }: { f: Figure; p: Player; store: Store; go: Go }) {
  const { rows, match, disagree } = compare(p, f)
  const top = rows[0]
  const [shareMsg, setShareMsg] = useState<string | null>(null)
  const [reported, setReported] = useState(false)
  const headline = disagree === 0 ? t('אין לך אף מחלוקת אמיתית עם {name}', { name: fname(f) }) : t('אתה לא מסכים עם {name} ב־{d} מתוך {n}', { name: fname(f), d: disagree, n: rows.length })
  return (
    <Page>
      <BackButton label={t('מפורסמים')} onClick={() => go({ k: 'figures' })} />
      <motion.section initial={{ opacity: 0, y: 20, scale: 0.97 }} animate={{ opacity: 1, y: 0, scale: 1 }} className="flex flex-col items-center gap-4 rounded-[28px] p-6 text-center text-white shadow-lg" style={{ background: `linear-gradient(160deg, ${f.color}, #1c1c1e 75%)` }}>
        <FigureBadge f={f} size={80} />
        <div className="text-[15px] font-semibold text-white/75">
          {p.name} · {fname(f)}
        </div>
        <h1 className="text-[30px] leading-tight font-extrabold tracking-tight text-balance">{headline}</h1>
        <div className="tnum text-[17px] text-white/80">{t('{n}% התאמה', { n: match })}</div>
      </motion.section>

      {top && (
        <Group label={t('השאלה שהכי שווה להתווכח עליה')}>
          <div className="flex flex-col gap-3 p-4">
            <p className="text-[20px] leading-snug font-bold">{top.text}</p>
            <Dots me={top.me} them={top.them} color={f.color} who={fname(f)} />
            <blockquote className="border-s-4 ps-3 text-[16px] leading-snug italic" style={{ borderColor: f.color }}>
              “{top.quote}”
            </blockquote>
            <cite className="text-[13px] text-muted not-italic">{top.source}</cite>
          </div>
        </Group>
      )}

      <div className="flex flex-col gap-2">
        <PrimaryButton
          className="w-full"
          onClick={async () => {
            const r = await shareResult(f, p, headline, top?.text ?? '', match)
            store.logEvent('share', f.id + ':' + r)
            if (r === 'downloaded') setShareMsg(t('התמונה נשמרה. אפשר להעלות אותה לסטורי.'))
            if (r === 'failed') setShareMsg(t('לא הצלחנו ליצור תמונה במכשיר הזה.'))
          }}
        >
          <Share2 className="size-5" /> {t('לשתף את התוצאה')}
        </PrimaryButton>
        {shareMsg && <p className="text-center text-[13px] text-muted">{shareMsg}</p>}
        <InviteButton store={store} />
      </div>

      <Group label={t('כל הדילמות')} foot={t('הנקודה הצבעונית היא {name}, האפורה היא אתה.', { name: fname(f) })}>
        {rows.map((r, i) => (
          <div key={r.key} className={'flex flex-col gap-2 px-4 py-3 ' + (i < rows.length - 1 ? 'border-b border-sep/70' : '')}>
            <div className="flex items-start gap-2">
              <p className="flex-1 text-[16px] leading-snug font-semibold">{r.text}</p>
              {r.split && <span className="shrink-0 rounded-full bg-red/12 px-2 py-0.5 text-[12px] font-bold text-red">{t('מחלוקת')}</span>}
            </div>
            <Dots me={r.me} them={r.them} color={f.color} who={fname(f)} />
            <p className="text-[14px] leading-snug text-muted italic">“{r.quote}”</p>
            <cite className="text-[12px] text-muted not-italic">{r.source}</cite>
          </div>
        ))}
      </Group>

      <div className="flex flex-col items-center gap-2">
        <button type="button" onClick={() => go({ k: 'figures' })} className="py-2 text-[17px] text-tint">
          {t('להתווכח עם מישהו אחר')}
        </button>
        <button
          type="button"
          disabled={reported}
          onClick={() => {
            store.logEvent('report_quote', f.id)
            setReported(true)
          }}
          className="flex items-center gap-1.5 py-1 text-[13px] text-muted disabled:opacity-60"
        >
          <Flag className="size-3.5" /> {reported ? t('תודה, נבדוק את זה') : t('ציטוט לא מדויק? לדווח')}
        </button>
        <p className="px-4 text-center text-[12px] leading-snug text-muted">{t('העמדות הן הקריאה שלנו בדברים שהם כתבו ואמרו בפומבי, עם מקור לכל אחת. אין להם שום קשר לאפליקציה.')}</p>
      </div>
    </Page>
  )
}

/** Two dots on one line: where you marked it and where they stand. */
function Dots({ me, them, color, who }: { me: number; them: number; color: string; who: string }) {
  // same layout as the answer slider: agree on the right, in every language
  const pos = (v: number) => v
  return (
    <div className="flex flex-col gap-1">
      <div className="relative h-1.5 rounded-full bg-fill2" dir="ltr">
        <span className="absolute top-1/2 h-3 w-px -translate-y-1/2 bg-sep" style={{ left: '50%' }} />
        <motion.span className="absolute top-1/2 block size-4 rounded-full border-2 border-card bg-muted shadow" style={{ translateX: '-50%', translateY: '-50%' }} initial={{ left: '50%' }} animate={{ left: `${pos(me)}%` }} aria-label={t('אתה')} />
        <motion.span className="absolute top-1/2 block size-5 rounded-full border-[3px] border-card shadow" style={{ background: color, translateX: '-50%', translateY: '-50%' }} initial={{ left: '50%' }} animate={{ left: `${pos(them)}%` }} aria-label={who} />
      </div>
      <div className="flex justify-between text-[11px] text-muted ltr:flex-row-reverse">
        <span>{t('מסכים')}</span>
        <span>{t('לא מסכים')}</span>
      </div>
    </div>
  )
}

/* ---------- the share image ---------- */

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

export async function makeShareImage(f: Figure, p: Player, headline: string, question: string, match: number): Promise<Blob | null> {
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
  const g = ctx.createLinearGradient(0, 0, W * 0.4, H)
  g.addColorStop(0, f.color)
  g.addColorStop(0.75, '#1c1c1e')
  ctx.fillStyle = g
  ctx.fillRect(0, 0, W, H)
  ctx.direction = DIR
  ctx.textAlign = 'center'
  ctx.fillStyle = '#fff'
  const font = (w: number, s: number) => `${w} ${s}px Heebo, system-ui, sans-serif`
  // badge
  ctx.beginPath()
  ctx.arc(W / 2, 230, 110, 0, Math.PI * 2)
  ctx.fillStyle = 'rgba(255,255,255,0.18)'
  ctx.fill()
  ctx.fillStyle = '#fff'
  ctx.font = font(800, 92)
  ctx.textBaseline = 'middle'
  ctx.fillText(initials(f), W / 2, 236)
  ctx.textBaseline = 'alphabetic'
  ctx.font = font(600, 38)
  ctx.fillStyle = 'rgba(255,255,255,0.8)'
  ctx.fillText(`${p.name} · ${fname(f)}`, W / 2, 420)
  ctx.fillStyle = '#fff'
  ctx.font = font(800, 78)
  let y = 530
  for (const line of wrap(ctx, headline, W - 160)) {
    ctx.fillText(line, W / 2, y)
    y += 92
  }
  ctx.font = font(600, 40)
  ctx.fillStyle = 'rgba(255,255,255,0.8)'
  ctx.fillText(t('{n}% התאמה', { n: match }), W / 2, y + 10)
  if (question) {
    y += 110
    ctx.fillStyle = 'rgba(255,255,255,0.12)'
    const qLines = (() => {
      ctx.font = font(700, 46)
      return wrap(ctx, question, W - 240).slice(0, 4)
    })()
    const boxH = 110 + qLines.length * 60
    ctx.beginPath()
    ctx.roundRect(80, y, W - 160, boxH, 40)
    ctx.fill()
    ctx.fillStyle = 'rgba(255,255,255,0.7)'
    ctx.font = font(600, 32)
    ctx.fillText(t('השאלה שהכי שווה להתווכח עליה'), W / 2, y + 60)
    ctx.fillStyle = '#fff'
    ctx.font = font(700, 46)
    qLines.forEach((l, i) => ctx.fillText(l, W / 2, y + 125 + i * 60))
  }
  ctx.fillStyle = 'rgba(255,255,255,0.85)'
  ctx.font = font(700, 40)
  ctx.fillText(t('ואתה? על מה אתה לא מסכים איתו?'), W / 2, H - 140)
  ctx.font = font(500, 30)
  ctx.fillStyle = 'rgba(255,255,255,0.6)'
  ctx.fillText(t('שנוי במחלוקת'), W / 2, H - 80)
  return await new Promise((res) => c.toBlob((b) => res(b), 'image/png'))
}

async function shareResult(f: Figure, p: Player, headline: string, question: string, match: number): Promise<'shared' | 'downloaded' | 'failed'> {
  const blob = await makeShareImage(f, p, headline, question, match)
  if (!blob) return 'failed'
  const file = new File([blob], `${f.id}.png`, { type: 'image/png' })
  const text = headline + '\n' + APP_URL
  try {
    if (navigator.canShare?.({ files: [file] })) {
      await navigator.share({ files: [file], text, title: t('שנוי במחלוקת') })
      return 'shared'
    }
  } catch (e) {
    if ((e as Error)?.name === 'AbortError') return 'shared'
  }
  try {
    const dl = await (window as any).claude?.use?.('downloads')
    if (dl) {
      await dl.save({ filename: file.name, data: blob })
      return 'downloaded'
    }
  } catch (e) {
    if ((e as any)?.code === 'declined' || (e as any)?.code === 'not_granted') return 'failed'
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

/* ---------- launch-test numbers ---------- */

export function MetricsScreen({ store, go }: { store: Store; go: Go }) {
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
  const figs = FIGURES.map((f) => [fname(f), ev.filter((e) => e.type === 'figure_done' && e.ref === f.id).length] as const).sort((a, b) => b[1] - a[1])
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
      <Group label={t('מפורסמים')}>
        {stat(t('התחילו'), count('figure_start'))}
        {stat(t('סיימו'), count('figure_done'), pct(count('figure_done'), count('figure_start')))}
        {figs.map(([n, c]) => stat(n, c))}
      </Group>
      <Group label={t('יקנו?')} foot={t('לחיצה על חבילה שעוד לא קיימת, ואז "כן, אני רוצה אותה". היעד: 2% מהמבקרים.')}>
        {packs.map(([id, c, w]) => stat(t(PACKS.find((p) => p.id === id)!.title), `${c} / ${w}`, t('לחיצות / רוצים')))}
        {stat(t('רוצים, מכלל המבקרים'), pct(new Set(ev.filter((e) => e.type === 'pack_want').map((e) => e.vid)).size, visitors.size))}
      </Group>
      <Group label={t('שפות')}>{byLang.map(([l, n]) => stat(l === 'he' ? 'עברית' : 'English', n))}</Group>
      <div className="flex items-center justify-center gap-2 pb-6 text-[13px] text-muted">
        <BarChart3 className="size-4" /> {t('{n} אירועים נספרו', { n: ev.length })}
      </div>
    </Page>
  )
}

