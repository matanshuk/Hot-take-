// First visit (often from TikTok or Reels): no name, no group, no sign-in. A strong dilemma right away,
// then "you vs everyone", and after a few answers an invitation to challenge a friend or open a group.
import { useState } from 'react'
import { AnimatePresence, motion } from 'motion/react'
import { Flame, Swords, Users } from 'lucide-react'
import { BUILTIN, catName, shuffle, type Dilemma } from '@/lib/logic'
import { t } from '@/lib/i18n'
import { DEFAULT_STARTERS, PICKED } from '@/data/picked'
import { DUEL_N, crowdSplit } from './Duel'
import { ChevronFwd, ConvSlider, LangSwitch, PrimaryButton, agreeWord, type Store } from './App'

const LS_KEY = 'mahloket-solo'
/** After this many answers the invitation to play with friends shows up. */
const CTA_AFTER = 3

function readMine(): Record<string, number> {
  try {
    const v = JSON.parse(localStorage.getItem(LS_KEY) || '{}')
    return v && typeof v === 'object' ? v : {}
  } catch {
    return {}
  }
}

/** The fixed opening questions: the owner's picks marked "start", else the built-in default list. */
export function starterKeys(): string[] {
  const marked = PICKED.filter((p) => p.start).sort((a, b) => a.start! - b.start!)
  return marked.length ? marked.map((p) => p.id) : DEFAULT_STARTERS
}

export function PlayScreen({ store, onChallenge, onGroup, onMenu }: { store: Store; onChallenge: (pre: Record<string, number>) => void; onGroup: () => void; onMenu: () => void }) {
  const all = [...BUILTIN, ...store.dilemmas.filter((d) => d.global)]
  const byKey = new Map(all.map((d) => [d.key, d]))
  // fixed openers first, then the rest of the non-political pool in a random order, picked once
  const [queue] = useState<string[]>(() => {
    const first = starterKeys()
    const rest = shuffle(BUILTIN.filter((d) => d.cat !== 'פוליטיקה' && !first.includes(d.key)).map((d) => d.key))
    return [...first, ...rest]
  })
  const [mine, setMine] = useState<Record<string, number>>(readMine)
  const [skipped, setSkipped] = useState<string[]>([])
  const [v, setV] = useState<number | undefined>(undefined)
  const [shown, setShown] = useState<string | null>(null)
  const nextKey = queue.find((k) => byKey.has(k) && mine[k] === undefined && !skipped.includes(k))
  const key = shown ?? nextKey
  const d: Dilemma | undefined = key ? byKey.get(key) : undefined
  const answered = Object.keys(mine).filter((k) => mine[k] !== 50).length
  const starters = starterKeys().filter((k) => byKey.has(k))
  const starterIdx = key ? starters.indexOf(key) : -1

  const lock = (val: number) => {
    if (!d) return
    const next = { ...mine, [d.key]: val }
    setMine(next)
    try {
      localStorage.setItem(LS_KEY, JSON.stringify(next))
    } catch {
      /* storage blocked */
    }
    store.saveSolo(next)
    store.logEvent('solo_answer', d.key)
    setShown(d.key)
  }
  const skip = () => {
    if (!d) return
    setSkipped((s) => [...s, d.key])
    setV(undefined)
  }
  const next = () => {
    setShown(null)
    setV(undefined)
    window.scrollTo({ top: 0, behavior: 'smooth' })
  }

  return (
    <div className="gutter mx-auto flex min-h-dvh max-w-xl flex-col gap-5 pt-[calc(env(safe-area-inset-top,0px)+16px)] pb-10">
      <div className="flex items-center justify-between gap-3">
        <span className="flex items-center gap-2 text-[17px] font-extrabold tracking-tight">
          <span className="grid size-8 place-items-center rounded-[10px] bg-[#ff9500] text-white">
            <Flame className="size-5" strokeWidth={2.4} />
          </span>
          {t('שנוי במחלוקת')}
        </span>
        <LangSwitch />
      </div>
      {answered === 0 && !shown && <p className="-mt-1 text-[16px] leading-snug text-muted">{t('תענה מהבטן, ותראה כמה אנשים איתך.')}</p>}

      <AnimatePresence mode="wait">
        {!d ? (
          <motion.div key="done" initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="flex flex-col gap-4">
            <h1 className="text-[28px] leading-tight font-extrabold tracking-tight">{t('ענית על הכל!')}</h1>
            <Invite answered={answered} pre={mine} onChallenge={onChallenge} onGroup={onGroup} />
          </motion.div>
        ) : shown ? (
          <motion.div key={'r' + d.key} initial={{ opacity: 0, y: 14 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }} transition={{ type: 'spring', stiffness: 260, damping: 26 }} className="flex flex-col gap-5">
            <Result store={store} d={d} me={mine[d.key]} />
            {answered >= CTA_AFTER ? (
              <>
                <Invite answered={answered} pre={mine} onChallenge={onChallenge} onGroup={onGroup} />
                <button type="button" onClick={next} className="py-2 text-[17px] font-medium text-tint">
                  {t('עוד שאלה')}
                </button>
              </>
            ) : (
              <PrimaryButton className="w-full" onClick={next}>
                {t('השאלה הבאה')} <ChevronFwd className="size-5" />
              </PrimaryButton>
            )}
          </motion.div>
        ) : (
          <motion.div key={'q' + d.key} initial={{ opacity: 0, x: -24 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: 24 }} transition={{ type: 'spring', stiffness: 300, damping: 30 }} className="flex flex-col gap-6">
            <div className="flex flex-col gap-3">
              <span className="flex items-center gap-2">
                <span className="w-fit rounded-full bg-fill2 px-2.5 py-1 text-[13px] font-semibold text-muted">{catName(d.cat)}</span>
                {starterIdx >= 0 && <span className="tnum text-[13px] font-medium text-muted">{starterIdx + 1} / {starters.length}</span>}
              </span>
              <h1 className="min-h-[3.8em] text-[30px] leading-[1.22] font-extrabold tracking-tight text-balance">{d.text}</h1>
            </div>
            <div className="flex flex-col gap-2 rounded-[20px] bg-card px-4 pt-4 pb-3">
              <div className="text-center text-[20px] font-bold" style={{ color: v === undefined ? 'var(--muted)' : 'var(--tint)' }}>
                {v === undefined ? t('גרור את העיגול') : agreeWord(v)}
              </div>
              <ConvSlider value={v} rest={50} label={t('כמה אתה מסכים')} agree color="var(--tint)" onChange={setV} />
              <div className="flex justify-between text-[12px] text-muted ltr:flex-row-reverse">
                <span>{t('מסכים לגמרי')}</span>
                <span>{t('לא מסכים בכלל')}</span>
              </div>
            </div>
            <div className="flex flex-col gap-2">
              <PrimaryButton className="w-full" disabled={v === undefined || v === 50} onClick={() => lock(v!)}>
                {t('לראות מי איתי')} <ChevronFwd className="size-5" />
              </PrimaryButton>
              <button type="button" onClick={skip} className="py-2 text-[15px] text-tint">
                {t('דלג על השאלה')}
              </button>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      <button type="button" onClick={onMenu} className="mt-auto pt-6 text-center text-[14px] text-muted">
        {t('כבר יש לכם חבורה? לתפריט')}
      </button>
    </div>
  )
}

/** "You vs everyone" for one dilemma: what share of everyone else is on your side. */
function Result({ store, d, me }: { store: Store; d: Dilemma; me: number }) {
  const split = crowdSplit(store, d.key)
  const agreeSide = me > 50
  const pctYes = split?.yes ?? 0
  const withMe = agreeSide ? pctYes : 100 - pctYes
  const line = !split ? t('אתה מהראשונים שעונים על זה. עוד כמה תשובות ותראה איפה אתה עומד.') : withMe < 35 ? t('דעת מיעוט. על זה שווה להתווכח.') : withMe > 65 ? t('רוב האנשים איתך.') : t('הדעות כמעט חצויות.')
  return (
    <div className="flex flex-col gap-4 rounded-[24px] bg-card p-5">
      <span className="text-[15px] font-medium text-muted">{d.text}</span>
      {split ? (
        <div className="flex items-baseline gap-2">
          <motion.span className="tnum text-[56px] leading-none font-extrabold tracking-tight" style={{ color: withMe < 35 ? '#ff2d55' : 'var(--tint)' }} initial={{ scale: 0.6, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} transition={{ type: 'spring', stiffness: 300, damping: 16 }}>
            {withMe}%
          </motion.span>
          <span className="text-[19px] font-bold">{t('איתך')}</span>
        </div>
      ) : (
        <span className="text-[24px] font-extrabold">{agreeWord(me)}</span>
      )}
      {split && (
        <div className="flex flex-col gap-1.5">
          {/* agree sits on the right in both languages, like the slider */}
          <div className="flex h-3 overflow-hidden rounded-full bg-fill2 ltr:flex-row-reverse">
            <motion.div className="h-full bg-tint" initial={{ width: 0 }} animate={{ width: `${pctYes}%` }} transition={{ duration: 0.6, ease: 'easeOut' }} />
            <motion.div className="h-full bg-[#ff9500]" initial={{ width: 0 }} animate={{ width: `${100 - pctYes}%` }} transition={{ duration: 0.6, ease: 'easeOut' }} />
          </div>
          <div className="flex justify-between text-[13px] font-semibold ltr:flex-row-reverse">
            <span className="text-tint">
              {t('מסכימים')} {pctYes}%{agreeSide ? ' · ' + t('אתה') : ''}
            </span>
            <span className="text-[#ff9500]">
              {t('לא מסכימים')} {100 - pctYes}%{!agreeSide ? ' · ' + t('אתה') : ''}
            </span>
          </div>
          {/* until REAL_AFTER real answers the split is an estimate: no answer count is shown then */}
          {!split.est && <span className="tnum text-[13px] text-muted">{t('מתוך {n} שענו', { n: split.n })}</span>}
        </div>
      )}
      <p className="text-[16px] leading-snug font-medium text-pretty">{line}</p>
    </div>
  )
}

function Invite({ pre, onChallenge, onGroup }: { answered?: number; pre: Record<string, number>; onChallenge: (pre: Record<string, number>) => void; onGroup: () => void }) {
  return (
    <div className="flex flex-col gap-3 rounded-[24px] bg-tint/8 p-5">
      <div>
        <h2 className="text-[22px] leading-tight font-extrabold tracking-tight text-balance">{t('ועכשיו: על מה אתה והחברים שלך לא מסכימים?')}</h2>
        <p className="mt-1 text-[15px] leading-snug text-muted">{t('שולחים לחבר {n} דילמות, על חלק כבר ענית, ורואים מי חושב מה.', { n: DUEL_N })}</p>
      </div>
      <PrimaryButton className="w-full" onClick={() => onChallenge(pre)}>
        <Swords className="size-5" /> {t('לאתגר חבר')}
      </PrimaryButton>
      <button type="button" onClick={onGroup} className="flex h-[52px] w-full items-center justify-center gap-2 rounded-2xl bg-card text-[17px] font-semibold text-tint transition active:scale-[0.98]">
        <Users className="size-5" /> {t('לפתוח חבורה עם החברים')}
      </button>
    </div>
  )
}
