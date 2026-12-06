import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { AnimatePresence, MotionConfig, motion } from 'motion/react'
import confetti from 'canvas-confetti'
import { Check, RefreshCw, Circle, CircleCheck, Send, Settings, Copy, ChevronLeft as ChevronL, ChevronRight as ChevronR, CircleHelp, Crosshair, Eye, FlaskConical, Flame, Heart, MessageSquarePlus, Plus, Share2, Star, Swords, Trash2, UserPlus, Users, Globe, BarChart3, Volume2, VolumeX, X } from 'lucide-react'
import * as sfx from '@/lib/sfx'
import { Slider as SliderPrimitive } from 'radix-ui'
import { AXES } from '@/data/banks'
import { shiftPct, BUILTIN, CATEGORIES, COUPLE_CATS, DEFAULT_CATS, EXAMPLES, QUICK, QUICK_N, QUIZ, QUIZ_KEYS, archetype, catName, inCats, moreQuestions, testQueue, trialStats, type Arm, didQuiz, matchGroup, matchSolo, matchWord, rankSolo, openness, poolFor, predict, rankDilemmas, ratingStats, scoresFromAnswers, shuffle, varyOrder, withAnswer, type Dilemma, type Mode, type Player, type Scores } from '@/lib/logic'
import { GROUP, JOINED_BY_LINK, VISITOR, knownGroups, nameGroup, newId, switchGroup, useStore } from '@/lib/store'
import { LANG, LANGS, isRTL, joinNames, setLang, t } from '@/lib/i18n'
import { Avatar, Radar } from '@/components/Radar'
import { Gauge } from '@/components/Gauge'
import { ON_WEB } from '@/lib/httpdb'
import { accountName, clientId, isAdmin, loadGoogle, signInWithGoogle, signOut, signedIn, syncAccount } from '@/lib/account'
import { DuelAnswer, DuelHome, DuelNew, DuelView, MetricsScreen, WhatsAppIcon } from './Duel'
import { PlayScreen } from './Play'
import { ReviewScreen } from './Review'

// arrows that point forward/back in the reading direction
export const ChevronFwd = isRTL ? ChevronL : ChevronR
export const ChevronBack = isRTL ? ChevronR : ChevronL

const COLORS = ['#007AFF', '#FF2D55', '#FF9500', '#AF52DE', '#34C759', '#5AC8FA', '#FFCC00', '#FF3B30']

type Screen =
  | { k: 'welcome' }
  | { k: 'invite' }
  | { k: 'group' }
  | { k: 'new' }
  | { k: 'pick' }
  | { k: 'dilemmas' }
  | { k: 'quiz'; name: string; id?: string; rest?: boolean }
  | { k: 'profile'; id: string }
  | { k: 'gauge'; ids: string[]; solo?: string; mode: Mode; cats: string[]; couple?: boolean }
  | { k: 'duel' }
  | { k: 'duelNew'; pre?: Record<string, number> }
  | { k: 'play' }
  | { k: 'duelView'; id: string; fresh?: boolean }
  | { k: 'duelAnswer'; id: string }
  | { k: 'metrics' }
  | { k: 'shared'; ids: string[] }
  | { k: 'groupSettings' }
  | { k: 'review' }
  | { k: 'debate'; ids: string[]; solo?: string; mode: Mode; cats: string[]; couple?: boolean }

// the app's address, for invite links (inside claude.ai the page itself runs on another address)
export const APP_URL = ON_WEB ? location.origin + '/' : 'https://claude.ai/artifact/PNC8pTXX4VQ9Cj7VVvnXER'
const WELCOMED = 'mahloket-welcomed'
/** Test phase: a "problem with this question?" link under every questionnaire question. Set to false for the public launch. */
export const QUESTION_NOTES = true
function lsGet(k: string) {
  try {
    return localStorage.getItem(k)
  } catch {
    return null
  }
}
function lsSet(k: string, v: string) {
  try {
    localStorage.setItem(k, v)
  } catch {
    /* storage blocked */
  }
}

/** Opens the phone's share sheet; falls back to copying the link. Returns what happened. */
// /g/<id> goes through api/share.js first, so the link shows a preview card in WhatsApp and iMessage
export const groupLink = () => (ON_WEB ? `${APP_URL}g/${GROUP}?lang=${LANG}` : `${APP_URL}#g-${GROUP}`)
/** A link that opens these profiles for anyone, without joining the group. */
export const profilesLink = (ids: string[]) => (ON_WEB ? `${APP_URL}?lang=${LANG}#p-${ids.join('.')}` : `${APP_URL}#p-${ids.join('.')}`)
const PROFILES_HASH = /^#p-([A-Za-z0-9]{4,40}(?:\.[A-Za-z0-9]{4,40}){0,19})$/
const INVITE_TEXT = 'בוא תענה על 12 דילמות (2 דקות), ונגלה על מה אנחנו הכי לא מסכימים 🔥'
const shareInvite = () => shareLink(t(INVITE_TEXT), groupLink())
function shareProfiles(ps: Player[]) {
  const text = ps.length === 1 ? t('זה הפרופיל של {name}. בוא תראה, ותעשה אחד משלך 🔥', { name: ps[0].name }) : t('הפרופילים של {names}. בוא תראה איפה אתה נופל ביניהם 🔥', { names: joinNames(ps.map((p) => p.name)) })
  return shareLink(text, profilesLink(ps.map((p) => p.id)))
}
async function shareLink(text: string, APP_URL: string): Promise<'shared' | 'copied' | 'failed'> {
  try {
    if (navigator.share) {
      await navigator.share({ title: t('שנוי במחלוקת'), text, url: APP_URL })
      return 'shared'
    }
  } catch (e) {
    if ((e as Error)?.name === 'AbortError') return 'shared'
  }
  try {
    await navigator.clipboard.writeText(text + '\n' + APP_URL)
    return 'copied'
  } catch {
    return 'failed'
  }
}

export function InviteButton({ className = '', store }: { className?: string; store?: Store }) {
  const [msg, setMsg] = useState<string | null>(null)
  return (
    <div className={'flex flex-col items-center gap-2 ' + className}>
      <button
        type="button"
        onClick={async () => {
          const r = await shareInvite()
          store?.logEvent('invite', r)
          if (r === 'copied') setMsg(t('הקישור הועתק. תדביקו אותו בקבוצה.'))
          else if (r === 'failed') setMsg(groupLink())
          if (r !== 'shared') setTimeout(() => setMsg(null), 5000)
        }}
        className="flex h-[52px] w-full items-center justify-center gap-2 rounded-2xl bg-tint/12 px-6 text-[17px] font-semibold text-tint transition active:scale-[0.98]"
      >
        <Share2 className="size-5" /> {t('הזמנת חברים')}
      </button>
      <a
        href={`https://wa.me/?text=${encodeURIComponent(t(INVITE_TEXT) + '\n' + groupLink())}`}
        target="_blank"
        rel="noopener noreferrer"
        onClick={() => store?.logEvent('invite', 'whatsapp')}
        className="flex h-[52px] w-full items-center justify-center gap-2 rounded-2xl bg-[#25D366] px-6 text-[17px] font-semibold text-white transition active:scale-[0.98]"
      >
        <WhatsAppIcon /> {t('הזמנה בוואטסאפ')}
      </a>
      {msg && <span className="text-center text-[13px] break-all text-muted">{msg}</span>}
    </div>
  )
}

export default function App() {
  const store = useStore()
  const { players } = store
  const [screen, setScreen] = useState<Screen>(() => {
    // deep links: ?metrics, #c-<id> or ?c=<id> (a friend's challenge)
    try {
      const q = new URLSearchParams(location.search)
      if (q.has('metrics') || location.hash === '#metrics') return { k: 'metrics' }
      if (q.has('review')) return { k: 'review' }
      const m = location.hash.match(/^#c-([A-Za-z0-9]{4,40})$/)
      const c = m ? m[1] : q.get('c')
      if (c && /^[A-Za-z0-9]{4,40}$/.test(c)) return { k: 'duelAnswer', id: c }
      const p = location.hash.match(PROFILES_HASH)
      if (p) return { k: 'shared', ids: p[1].split('.') }
    } catch {
      /* no url */
    }
    // a friend opening a group link for the first time lands on their invite, not the generic welcome
    if (JOINED_BY_LINK) return { k: 'invite' }
    // a first-time visitor plays right away: no name, no group, no sign-in
    return lsGet(WELCOMED) ? { k: 'group' } : { k: 'play' }
  })
  // a challenge link opened while the app is already running
  useEffect(() => {
    const on = () => {
      const m = location.hash.match(/^#c-([A-Za-z0-9]{4,40})$/)
      if (m) setScreen({ k: 'duelAnswer', id: m[1] })
      const p = location.hash.match(PROFILES_HASH)
      if (p) setScreen({ k: 'shared', ids: p[1].split('.') })
    }
    window.addEventListener('hashchange', on)
    return () => window.removeEventListener('hashchange', on)
  }, [])
  // count one visit per page load, once the shared database had a moment to connect
  const logRef = useRef(store.logEvent)
  logRef.current = store.logEvent
  useEffect(() => {
    // ?src=tiktok etc. says which post or channel brought this visit
    let src: string | undefined
    try {
      const v = new URLSearchParams(location.search).get('src')
      if (v && /^[a-z0-9_-]{1,30}$/i.test(v)) src = v.toLowerCase()
    } catch {
      /* no url */
    }
    const id = setTimeout(() => logRef.current('open', src), 2500)
    return () => clearTimeout(id)
  }, [])
  const [picked, setPicked] = useState<string[]>([])
  const colorOf = (id: string) => COLORS[Math.max(0, players.findIndex((p) => p.id === id)) % COLORS.length]

  const go = (s: Screen) => {
    confetti.reset()
    setScreen(s)
    window.scrollTo({ top: 0 })
  }
  const tab = screen.k === 'group' || screen.k === 'profile' || screen.k === 'groupSettings' || screen.k === 'shared' ? 'group' : screen.k === 'new' || screen.k === 'pick' || screen.k === 'dilemmas' || screen.k === 'duel' ? screen.k : null

  return (
    <MotionConfig reducedMotion="user">
    <div className="min-h-dvh bg-bg text-fg">
      <AnimatePresence mode="wait">
        <motion.main
          key={screen.k + ('id' in screen ? screen.id : '') + ('ids' in screen && screen.k === 'shared' ? screen.ids.join('.') : '')}
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: -8 }}
          transition={{ duration: 0.22, ease: 'easeOut' }}
          className={tab ? 'pb-28' : ''}
        >
          {screen.k === 'welcome' && (
            <WelcomeScreen
              store={store}
              onFigures={() => {
                lsSet(WELCOMED, '1')
                go({ k: 'duelNew' })
              }}
              onStart={() => {
                lsSet(WELCOMED, '1')
                go(players.length ? { k: 'group' } : { k: 'new' })
              }}
            />
          )}
          {screen.k === 'invite' && (
            <InviteScreen
              store={store}
              colorOf={colorOf}
              onJoin={() => {
                lsSet(WELCOMED, '1')
                go({ k: 'new' })
              }}
              onSkip={() => {
                lsSet(WELCOMED, '1')
                go({ k: 'group' })
              }}
            />
          )}
          {screen.k === 'group' && <GroupScreen store={store} colorOf={colorOf} go={go} />}
          {screen.k === 'new' && <NewScreen onStart={(name) => go({ k: 'quiz', name })} />}
          {screen.k === 'quiz' && (
            <QuizScreen
              store={store}
              name={screen.name}
              skip={screen.rest ? players.find((x) => x.id === screen.id)?.answers : undefined}
              onCancel={() => go(screen.id ? { k: 'profile', id: screen.id } : { k: 'new' })}
              onDone={(answers, manual) => {
                // a retake keeps the player's id and their answers to new dilemmas
                const prev = screen.id ? players.find((x) => x.id === screen.id) : undefined
                const base = prev ?? { id: newId(), name: screen.name, createdAt: Date.now() }
                // finishing the rest keeps every earlier answer; a full retake replaces the questionnaire ones
                const kept = Object.fromEntries(Object.entries(prev?.answers ?? {}).filter(([k]) => screen.rest || !QUIZ_KEYS.has(k)))
                const merged = { ...kept, ...answers }
                const p: Player = manual
                  ? { ...base, scores: manual, answers: kept }
                  : { ...base, answers: merged, scores: scoresFromAnswers(merged, [...BUILTIN, ...store.dilemmas]) }
                store.addPlayer(p)
                go({ k: 'profile', id: p.id })
                setTimeout(() => confetti({ particleCount: 160, spread: 85, origin: { y: 0.25 } }), 400)
              }}
            />
          )}
          {screen.k === 'profile' && <ProfileScreen id={screen.id} store={store} colorOf={colorOf} go={go} />}
          {screen.k === 'dilemmas' && <DilemmasScreen store={store} go={go} />}
          {screen.k === 'duel' && <DuelHome store={store} go={go} />}
          {screen.k === 'duelNew' && <DuelNew store={store} go={go} pre={screen.pre} />}
          {screen.k === 'play' && (
            <PlayScreen
              store={store}
              onChallenge={(pre) => {
                lsSet(WELCOMED, '1')
                store.logEvent('solo_cta', 'duel')
                go({ k: 'duelNew', pre })
              }}
              onGroup={() => {
                lsSet(WELCOMED, '1')
                store.logEvent('solo_cta', 'group')
                go(players.length ? { k: 'group' } : { k: 'new' })
              }}
              onMenu={() => go({ k: 'welcome' })}
            />
          )}
          {screen.k === 'duelView' && <DuelView id={screen.id} fresh={screen.fresh} store={store} go={go} />}
          {screen.k === 'duelAnswer' && <DuelAnswer id={screen.id} store={store} go={go} />}
          {screen.k === 'metrics' && <MetricsScreen store={store} go={go} />}
          {screen.k === 'review' && <ReviewScreen store={store} go={go} />}
          {screen.k === 'shared' && <SharedScreen ids={screen.ids} store={store} go={go} />}
          {screen.k === 'groupSettings' && <GroupSettingsScreen store={store} go={go} />}
          {screen.k === 'pick' && (
            <PickScreen players={players} dilemmas={store.dilemmas} picked={picked} setPicked={setPicked} colorOf={colorOf} onGo={(ids, solo, mode, cats, couple) => {
              store.logEvent('debate_start', ids.slice().sort().join(','))
              go({ k: 'gauge', ids, solo, mode, cats, couple })
            }} go={go} />
          )}
          {screen.k === 'gauge' && (
            <GaugeScreen group={players.filter((p) => screen.ids.includes(p.id))} solo={screen.solo} onBack={() => go({ k: 'pick' })} couple={screen.couple} onNext={() => go({ k: 'debate', ids: screen.ids, solo: screen.solo, mode: screen.mode, cats: screen.cats, couple: screen.couple })} />
          )}
          {screen.k === 'debate' && (
            <DebateScreen group={players.filter((p) => screen.ids.includes(p.id))} solo={screen.solo} mode={screen.mode} cats={screen.cats} couple={screen.couple} colorOf={colorOf} store={store} onBack={() => go({ k: 'pick' })} />
          )}
        </motion.main>
      </AnimatePresence>
      {tab && <TabBar tab={tab} go={go} />}
      <AnimatePresence>
        {store.error && (
          <motion.div initial={{ y: 40, opacity: 0 }} animate={{ y: 0, opacity: 1 }} exit={{ y: 40, opacity: 0 }} className="fixed inset-x-4 bottom-28 z-50 mx-auto max-w-sm rounded-2xl bg-red px-4 py-3 text-center font-semibold text-white shadow-lg">
            {store.error}
          </motion.div>
        )}
      </AnimatePresence>
    </div>
    </MotionConfig>
  )
}

/* ---------- shared bits ---------- */

export type Store = ReturnType<typeof useStore>
export type Go = (s: Screen) => void

export function Page({ children }: { children: ReactNode }) {
  return <div className="gutter mx-auto flex max-w-xl flex-col gap-6 pt-[calc(env(safe-area-inset-top,0px)+20px)]">{children}</div>
}
export function LargeTitle({ title, sub, action }: { title: string; sub?: string; action?: ReactNode }) {
  return (
    <header className="flex items-end justify-between gap-3 pt-6">
      <div className="min-w-0">
        <h1 className="text-[34px] leading-tight font-extrabold tracking-tight text-balance">{title}</h1>
        {sub && <p className="mt-1 text-[15px] text-muted">{sub}</p>}
      </div>
      {action}
    </header>
  )
}
export function Group({ children, label, foot }: { children: ReactNode; label?: string; foot?: ReactNode }) {
  return (
    <section className="flex flex-col gap-2">
      {label && <h2 className="px-4 text-[13px] font-medium text-muted">{label}</h2>}
      <div className="overflow-hidden rounded-[20px] bg-card">{children}</div>
      {foot && <div className="px-4 text-[13px] leading-snug text-muted">{foot}</div>}
    </section>
  )
}
export function Row({ children, onClick, last }: { children: ReactNode; onClick?: () => void; last?: boolean }) {
  const cls = 'flex w-full min-h-[52px] items-center gap-3 ps-4 text-start'
  const inner = <div className={'flex min-w-0 flex-1 items-center gap-3 py-2.5 pe-4 ' + (last ? '' : 'border-b border-sep/70')}>{children}</div>
  return onClick ? (
    <button type="button" onClick={onClick} className={cls + ' transition-colors active:bg-fill2'}>
      {inner}
    </button>
  ) : (
    <div className={cls}>{inner}</div>
  )
}
export function PrimaryButton({ children, onClick, disabled, className = '', submit }: { children: ReactNode; onClick?: () => void; disabled?: boolean; className?: string; submit?: boolean }) {
  return (
    <button
      type={submit ? 'submit' : 'button'}
      onClick={onClick}
      disabled={disabled}
      className={'flex h-[52px] items-center justify-center gap-2 rounded-2xl bg-tint-fill px-6 text-[17px] font-semibold text-white transition active:scale-[0.98] active:opacity-80 disabled:bg-fill2 disabled:text-muted ' + className}
    >
      {children}
    </button>
  )
}
export function BackButton({ label, onClick, light }: { label: string; onClick: () => void; light?: boolean }) {
  return (
    <button type="button" onClick={onClick} className={'-ms-2 flex items-center gap-0.5 self-start text-[17px] ' + (light ? 'text-white/80' : 'text-tint')}>
      <ChevronBack className="size-6" strokeWidth={2.4} />
      {label}
    </button>
  )
}

function TabBar({ tab, go }: { tab: 'group' | 'new' | 'pick' | 'dilemmas' | 'duel'; go: Go }) {
  const items = [
    { k: 'group' as const, label: t('החבורה'), Icon: Users },
    { k: 'new' as const, label: t('שחקן חדש'), Icon: UserPlus },
    { k: 'duel' as const, label: t('אתגר'), Icon: Swords },
    { k: 'dilemmas' as const, label: t('דילמות'), Icon: MessageSquarePlus },
    { k: 'pick' as const, label: t('ויכוח'), Icon: Flame },
  ]
  return (
    <nav className="glass fixed inset-x-0 bottom-0 z-40 border-t border-sep/60 pb-[env(safe-area-inset-bottom,0px)]">
      <div className="gutter mx-auto flex max-w-xl justify-around">
        {items.map(({ k, label, Icon }) => (
          <button key={k} type="button" onClick={() => go({ k })} className={'flex min-w-16 flex-col items-center gap-0.5 pt-2 pb-2 text-[11px] font-medium ' + (tab === k ? 'text-tint' : 'text-muted')} aria-current={tab === k ? 'page' : undefined}>
            <Icon className="size-[26px]" strokeWidth={tab === k ? 2.3 : 1.8} />
            {label}
          </button>
        ))}
      </div>
    </nav>
  )
}

/** The group's own link: friends who open it join this group, and it brings you back to it from any phone. */
function GroupLinkCard({ names }: { names: string[] }) {
  const [msg, setMsg] = useState<string | null>(null)
  const [open, setOpen] = useState(false)
  const others = knownGroups().filter((g) => g.id !== GROUP)
  const [, setTick] = useState(0)
  useEffect(() => {
    if (names.length) nameGroup(names.slice(0, 4).join(', '))
    syncAccount().then(() => setTick((x) => x + 1))
  }, [names.join('|')])
  return (
    <Group label={t('הקישור של החבורה')} foot={t('כל מי שפותח את הקישור מצטרף לחבורה ומופיע כאן. שמור אותו כדי לחזור לפרופילים מכל טלפון.')}>
      <div className="flex flex-col gap-3 p-4">
        <button
          type="button"
          onClick={async () => {
            try {
              await navigator.clipboard.writeText(groupLink())
              setMsg(t('הקישור הועתק.'))
            } catch {
              setMsg(t('תעתיק את הקישור מכאן:'))
            }
          }}
          className="flex max-w-full items-center gap-2 rounded-xl bg-fill2 px-3 py-2.5 text-[14px] text-muted"
        >
          <Copy className="size-4 shrink-0" />
          <span dir="ltr" className="truncate select-all">
            {groupLink()}
          </span>
        </button>
        {msg && <span className="text-center text-[13px] text-muted">{msg}</span>}
        <GoogleSave empty={names.length === 0} onChange={() => setTick((x) => x + 1)} />
        <button type="button" onClick={() => setOpen(!open)} className="self-start text-[15px] text-tint">
          {others.length ? t('חבורות אחרות שלך ({n})', { n: others.length }) : t('לפתוח חבורה נוספת')}
        </button>
        {open && (
          <div className="flex flex-col gap-2">
            {others.map((g) => (
              <button key={g.id} type="button" onClick={() => switchGroup(g.id)} className="flex items-center justify-between gap-3 rounded-xl bg-fill2 px-3 py-2.5 text-start text-[15px]">
                <span className="truncate">{g.names || t('חבורה בלי שמות עדיין')}</span>
                <ChevronFwd className="size-4 shrink-0 text-muted" />
              </button>
            ))}
            <button type="button" onClick={() => switchGroup()} className="rounded-xl border border-dashed border-sep px-3 py-2.5 text-[15px] font-semibold text-tint">
              {t('+ חבורה חדשה (למשפחה, לעבודה…)')}
            </button>
          </div>
        )}
      </div>
    </Group>
  )
}

/** Optional: keep your groups on your Google account, so any phone gets them back. Hidden until the site has a Google client id. */
export function GoogleSave({ empty, onChange }: { empty: boolean; onChange: () => void }) {
  const [cid, setCid] = useState('')
  const [signed, setSigned] = useState(signedIn())
  const [err, setErr] = useState<string | null>(null)
  const box = useRef<HTMLDivElement>(null)
  useEffect(() => {
    clientId().then(setCid)
  }, [])
  useEffect(() => {
    if (!cid || signed || !box.current) return
    let gone = false
    loadGoogle().then((ok) => {
      const g = (window as any).google?.accounts?.id
      if (!ok || !g || gone || !box.current) return
      g.initialize({
        client_id: cid,
        callback: async (r: { credential?: string }) => {
          setErr(null)
          const groups = r.credential ? await signInWithGoogle(r.credential) : null
          if (!groups) return setErr(t('ההתחברות נכשלה. נסה שוב.'))
          // a fresh phone with an empty group: jump straight to your most recent saved group
          const other = groups.find((x) => x.id !== GROUP)
          if (empty && other) return switchGroup(other.id)
          setSigned(true)
          onChange()
        },
      })
      g.renderButton(box.current, { theme: 'outline', size: 'large', shape: 'pill', text: 'continue_with', locale: LANG, width: 280 })
    })
    return () => {
      gone = true
    }
  }, [cid, signed])
  if (!cid) return null
  if (signed)
    return (
      <div className="flex items-center justify-between gap-3 rounded-xl bg-green/10 px-3 py-2.5 text-[14px]">
        <span className="min-w-0">{accountName() ? t('החבורות שלך שמורות בחשבון Google של {name}', { name: accountName()! }) : t('החבורות שלך שמורות בחשבון Google')}</span>
        <button
          type="button"
          className="shrink-0 text-tint"
          onClick={async () => {
            await signOut()
            setSigned(false)
          }}
        >
          {t('התנתקות')}
        </button>
      </div>
    )
  return (
    <div className="flex flex-col items-center gap-2 rounded-xl border border-sep/70 px-3 py-3 text-center">
      <span className="text-[14px] text-muted">{t('רוצה לחזור לחבורות שלך מכל טלפון? שמור אותן עם Google. לא חובה.')}</span>
      <div ref={box} className="min-h-[44px]" />
      {err && <span className="text-[13px] text-red">{err}</span>}
      <a href="/privacy.html" target="_blank" rel="noopener" className="text-[12px] text-muted underline">
        {t('מדיניות פרטיות')}
      </a>
    </div>
  )
}

/** Language picker: a small pill with the other languages. Switching reloads the page. */
export function LangSwitch({ className = '' }: { className?: string }) {
  return (
    <div className={'flex items-center gap-1 rounded-full bg-fill2 p-1 text-[13px] font-semibold ' + className}>
      <Globe className="ms-1.5 size-4 text-muted" aria-hidden="true" />
      {LANGS.map((l) => (
        <button key={l.id} type="button" lang={l.id} onClick={() => l.id !== LANG && setLang(l.id)} aria-pressed={l.id === LANG} className={'rounded-full px-2.5 py-1 transition ' + (l.id === LANG ? 'bg-card shadow-sm' : 'text-muted')}>
          {l.name}
        </button>
      ))}
    </div>
  )
}

/* ---------- welcome ---------- */

function WelcomeScreen({ onStart, onFigures, store }: { onStart: () => void; onFigures: () => void; store: Store }) {
  const steps = [
    { t: t('כל אחד עונה על {n} דילמות', { n: QUICK_N }), s: t('בערך 2 דקות. כל אחד יכול לענות בטלפון שלו.') },
    { t: t('מגלים כמה אתם מתאימים'), s: t('מד הלחץ מראה כמה אתם רחוקים, ואז מגיעה הדילמה.') },
    { t: t('מתווכחים ורואים מי זז'), s: t('אחרי כל דיון מסמנים לאן השתכנעתם, והפרופיל מתעדכן.') },
  ]
  return (
    <div className="gutter mx-auto flex min-h-dvh max-w-xl flex-col gap-7 pt-[calc(env(safe-area-inset-top,0px)+16px)] pb-10">
      <LangSwitch className="self-end" />
      <motion.span initial={{ scale: 0.6, rotate: -12, opacity: 0 }} animate={{ scale: 1, rotate: 0, opacity: 1 }} transition={{ type: 'spring', stiffness: 220, damping: 14 }} className="grid size-20 place-items-center self-center rounded-[22px] bg-[#ff9500] text-white shadow-lg">
        <Flame className="size-11" strokeWidth={2.2} />
      </motion.span>
      <header className="text-center">
        <h1 className="text-[34px] leading-[1.15] font-extrabold tracking-tight text-balance">{t('גלו על מה אתם באמת לא מסכימים')}</h1>
        <p className="mx-auto mt-3 max-w-sm text-[17px] leading-snug text-muted text-pretty">{t('האפליקציה לומדת איך כל אחד בחבורה חושב, ומוצאת את הדילמות שיפצלו דווקא אתכם.')}</p>
      </header>
      <ol className="flex flex-col gap-3">
        {steps.map((x, i) => (
          <motion.li key={i} initial={{ opacity: 0, y: 14 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.15 + i * 0.12 }} className="flex items-start gap-4 rounded-[20px] bg-card p-4">
            <span className="tnum grid size-9 shrink-0 place-items-center rounded-full bg-tint/12 text-[17px] font-bold text-tint">{i + 1}</span>
            <span className="min-w-0">
              <span className="block text-[17px] font-semibold">{x.t}</span>
              <span className="block text-[15px] leading-snug text-muted">{x.s}</span>
            </span>
          </motion.li>
        ))}
      </ol>
      <div className="mt-auto flex flex-col gap-3">
        <PrimaryButton onClick={onStart} className="w-full">
          {t('בואו נתחיל')} <ChevronFwd className="size-5" />
        </PrimaryButton>
        <button type="button" onClick={onFigures} className="flex items-center gap-3 rounded-[20px] bg-card p-4 text-start transition active:scale-[0.99]">
          <span className="grid size-12 shrink-0 place-items-center rounded-[14px] bg-[#AF52DE] text-white">
            <Swords className="size-6" />
          </span>
          <span className="min-w-0 flex-1">
            <span className="block text-[17px] font-semibold">{t('לבד? תאתגר חבר')}</span>
            <span className="block text-[14px] text-muted">{t('7 דילמות ושולחים לו קישור. פחות מדקה.')}</span>
          </span>
          <ChevronFwd className="size-5 shrink-0 text-muted" />
        </button>
        <InviteButton store={store} />
      </div>
    </div>
  )
}

/* ---------- invite (a friend opened the group link) ---------- */

function InviteScreen({ store, colorOf, onJoin, onSkip }: { store: Store; colorOf: (id: string) => string; onJoin: () => void; onSkip: () => void }) {
  const ps = store.players
  const shown = ps.slice(0, 6)
  return (
    <div className="gutter mx-auto flex min-h-dvh max-w-xl flex-col gap-7 pt-[calc(env(safe-area-inset-top,0px)+16px)] pb-10">
      <LangSwitch className="self-end" />
      <div className="flex justify-center pt-4">
        {shown.length ? (
          <div className="flex -space-x-3 rtl:space-x-reverse">
            {shown.map((p, i) => (
              <motion.span key={p.id} initial={{ scale: 0.5, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} transition={{ delay: 0.1 + i * 0.08, type: 'spring', stiffness: 260, damping: 16 }} className="rounded-full ring-4 ring-bg">
                <Avatar scores={p.scores} color={colorOf(p.id)} size={64} />
              </motion.span>
            ))}
          </div>
        ) : (
          <span className="grid size-20 place-items-center rounded-[22px] bg-[#ff9500] text-white shadow-lg">
            <Users className="size-10" />
          </span>
        )}
      </div>
      <header className="text-center">
        <h1 className="text-[32px] leading-[1.15] font-extrabold tracking-tight text-balance">
          {ps.length ? (ps.length > 1 ? t('{names} מחכים לך בחבורה', { names: names(ps.slice(0, 4)) + (ps.length > 4 ? t(' ועוד {n}', { n: ps.length - 4 }) : '') }) : t('{names} מחכה לך בחבורה', { names: ps[0].name })) : t('הוזמנת לחבורה')}
        </h1>
        <p className="mx-auto mt-3 max-w-sm text-[17px] leading-snug text-muted text-pretty">
          {t('עונים על {n} דילמות, בערך 2 דקות, ואז רואים על מה אתם באמת לא מסכימים.', { n: QUICK_N })}
        </p>
      </header>
      <div className="mt-auto flex flex-col gap-3">
        <PrimaryButton onClick={onJoin} className="w-full">
          {t('לענות על השאלון שלי')} <ChevronFwd className="size-5" />
        </PrimaryButton>
        <button type="button" onClick={onSkip} className="py-2 text-center text-[16px] text-tint">
          {t('כבר יש לי פרופיל בחבורה')}
        </button>
      </div>
    </div>
  )
}

/* ---------- group ---------- */

function GroupScreen({ store, colorOf, go }: { store: Store; colorOf: (id: string) => string; go: Go }) {
  const { players } = store
  // null: normal list. An array: picking which profiles to send.
  const [sel, setSel] = useState<string[] | null>(null)
  const names = players.map((p) => p.name)
  useEffect(() => {
    if (names.length) nameGroup(names.slice(0, 4).join(', '))
  }, [names.join('|')])
  useEffect(() => {
    syncAccount()
  }, [])
  const toggle = (id: string) => setSel((s) => (s ? (s.includes(id) ? s.filter((x) => x !== id) : [...s, id]) : s))
  const chosen = sel ? players.filter((p) => sel.includes(p.id)) : []
  return (
    <Page>
      <LargeTitle
        title={t('החבורה')}
        sub={players.length ? t('{n} שחקנים', { n: players.length }) : t('כל אחד עונה על השאלון ומקבל פרופיל')}
        action={
          <div className="flex shrink-0 gap-2">
            <button type="button" onClick={() => go({ k: 'groupSettings' })} className="grid size-11 place-items-center rounded-full bg-card text-muted shadow-sm active:scale-95" aria-label={t('הקישור, שמירה וחבורות אחרות')}>
              <Settings className="size-[22px]" />
            </button>
            <button type="button" onClick={() => go({ k: 'new' })} className="grid size-11 place-items-center rounded-full bg-tint-fill text-white shadow-sm active:scale-95" aria-label={t('הוספת שחקן')}>
              <Plus className="size-6" strokeWidth={2.6} />
            </button>
          </div>
        }
      />
      {players.length >= 2 && !sel && (
        <button type="button" onClick={() => go({ k: 'pick' })} className="flex items-center gap-4 rounded-[20px] bg-card p-4 text-start transition active:scale-[0.99] active:bg-fill2">
          <span className="grid size-14 shrink-0 place-items-center rounded-[14px] bg-[#ff9500] text-white">
            <Flame className="size-8" strokeWidth={2.2} />
          </span>
          <span className="min-w-0 flex-1">
            <span className="block text-[13px] font-medium text-muted">{t('מוכנים?')}</span>
            <span className="block text-[20px] leading-tight font-bold">{t('על מה תתווכחו היום?')}</span>
          </span>
          <ChevronFwd className="size-5 shrink-0 text-muted" />
        </button>
      )}
      {players.length ? (
        <section className="flex flex-col gap-2">
          <div className="flex items-center justify-between gap-3 px-4">
            <h2 className="text-[13px] font-medium text-muted">{sel ? t('סמנו את מי לשלוח') : t('שחקנים')}</h2>
            <button type="button" onClick={() => setSel(sel ? null : [])} className="flex items-center gap-1.5 text-[15px] text-tint">
              {sel ? (
                t('ביטול')
              ) : (
                <>
                  <Send className="size-4" /> {t('שליחת פרופילים')}
                </>
              )}
            </button>
          </div>
          <div className="overflow-hidden rounded-[20px] bg-card">
            {players.map((p, i) => (
              <Row key={p.id} onClick={sel ? () => toggle(p.id) : () => go({ k: 'profile', id: p.id })} last={!!sel && i === players.length - 1}>
                <Avatar scores={p.scores} color={colorOf(p.id)} />
                <div className="min-w-0 flex-1">
                  <div className="truncate text-[17px] font-semibold">
                    {p.name}
                    {p.example && <span className="ms-2 rounded-full bg-fill2 px-2 py-0.5 align-middle text-[11px] font-semibold text-muted">{t('דוגמה')}</span>}
                  </div>
                  <div className="truncate text-[15px] text-muted">{archetype(p.scores).title}</div>
                </div>
                {sel ? sel.includes(p.id) ? <CircleCheck className="size-6 shrink-0 text-tint" /> : <Circle className="size-6 shrink-0 text-muted/50" /> : <ChevronFwd className="size-5 shrink-0 text-muted/60" />}
              </Row>
            ))}
            {!sel && (
              <Row onClick={() => go({ k: 'new' })} last>
                <span className="grid size-11 place-items-center rounded-full bg-tint/12 text-tint">
                  <Plus className="size-5" strokeWidth={2.6} />
                </span>
                <span className="text-[17px] text-tint">{t('הוספת שחקן')}</span>
              </Row>
            )}
          </div>
          {sel && (
            <div className="flex flex-col gap-2 pt-2">
              <SendProfiles players={chosen} store={store} primary label={chosen.length ? t('שליחת {n} פרופילים', { n: chosen.length }) : t('סמנו לפחות אחד')} onSent={() => setTimeout(() => setSel(null), 1500)} />
              <p className="px-4 text-center text-[13px] text-muted">{t('מי שמקבל את הקישור רואה רק את הפרופילים האלה, ויכול להוסיף אותם לחבורה שלו.')}</p>
            </div>
          )}
        </section>
      ) : (
        <div className="flex flex-col items-center gap-4 rounded-[24px] bg-card px-6 py-10 text-center">
          <span className="grid size-16 place-items-center rounded-full bg-tint/12 text-tint">
            <Users className="size-8" />
          </span>
          <div>
            <h2 className="text-[20px] font-bold">{t('עוד אין אף אחד בחבורה')}</h2>
            <p className="mt-1 text-[15px] text-muted">{t('כל אחד ממלא שאלון קצר ומקבל פרופיל אישיות משלו.')}</p>
          </div>
          <PrimaryButton onClick={() => go({ k: 'new' })} className="w-full max-w-xs">
            <UserPlus className="size-5" /> {t('הוספת שחקן ראשון')}
          </PrimaryButton>
          <button type="button" className="text-[15px] text-tint" onClick={() => EXAMPLES.forEach((e, i) => store.addPlayer({ ...e, id: newId(), createdAt: Date.now() + i }))}>
            {t('או להוסיף 3 שחקני דוגמה')}
          </button>
        </div>
      )}
      {!sel && (
        <>
          <div className="flex flex-col gap-2">
            <InviteButton store={store} />
            <p className="px-4 text-center text-[13px] leading-snug text-muted">{store.shared ? t('כל חבר שפותח את הקישור עונה אצלו, ומופיע כאן אצל כולם.') : t('כרגע הפרופילים נשמרים רק במכשיר הזה.')}</p>
          </div>
          <button type="button" onClick={() => go({ k: 'duelNew' })} className="flex items-center gap-3 rounded-[20px] bg-card px-4 py-3 text-start transition active:scale-[0.99] active:bg-fill2">
            <span className="grid size-10 shrink-0 place-items-center rounded-[12px] bg-[#AF52DE] text-white">
              <Swords className="size-5" />
            </span>
            <span className="min-w-0 flex-1 text-[16px] font-semibold">{t('אתגר חבר: על מה אתם לא מסכימים?')}</span>
            <ChevronFwd className="size-5 shrink-0 text-muted" />
          </button>
        </>
      )}
    </Page>
  )
}

/** Sends a link to just these profiles (share sheet, or copies it). */
function SendProfiles({ players, store, label, primary, onSent }: { players: Player[]; store: Store; label: string; primary?: boolean; onSent?: () => void }) {
  const [msg, setMsg] = useState<string | null>(null)
  const send = async () => {
    if (!players.length) return
    const r = await shareProfiles(players)
    store.logEvent('profile_share', String(players.length) + ':' + r)
    if (r === 'copied') setMsg(t('הקישור הועתק. תדביק אותו בוואטסאפ.'))
    else if (r === 'failed') setMsg(profilesLink(players.map((p) => p.id)))
    if (r !== 'failed') onSent?.()
    if (r !== 'shared') setTimeout(() => setMsg(null), 5000)
  }
  return (
    <div className="flex flex-col items-center gap-1">
      {primary ? (
        <PrimaryButton onClick={send} disabled={!players.length} className="w-full">
          <Send className="size-5" /> {label}
        </PrimaryButton>
      ) : (
        <button type="button" onClick={send} className="mt-1 flex items-center gap-2 rounded-full bg-tint/12 px-4 py-2 text-[15px] font-semibold text-tint active:scale-[0.97]">
          <Send className="size-4" /> {label}
        </button>
      )}
      {msg && <span className="text-center text-[13px] break-all text-muted">{msg}</span>}
    </div>
  )
}

/** Opened from a profiles link (#p-<id>.<id>): see them, add them to your own group. */
function SharedScreen({ ids, store, go }: { ids: string[]; store: Store; go: Go }) {
  const found = ids.map((id) => store.allPlayers.find((p) => p.id === id)).filter((p): p is Player => !!p)
  const [waited, setWaited] = useState(false)
  const [added, setAdded] = useState<string[]>([])
  const logRef = useRef(store.logEvent)
  logRef.current = store.logEvent
  useEffect(() => {
    const a = setTimeout(() => setWaited(true), 8000)
    const b = setTimeout(() => logRef.current('profile_open', String(ids.length)), 2500)
    return () => {
      clearTimeout(a)
      clearTimeout(b)
    }
  }, [])
  const same = (a: Player, b: Player) => a.name === b.name && JSON.stringify(a.scores) === JSON.stringify(b.scores)
  const inMine = (p: Player) => p.g === GROUP || added.includes(p.id) || store.players.some((m) => m.src === p.id || (p.src && m.src === p.src) || same(m, p))
  const leave = (s: Screen) => {
    try {
      history.replaceState(null, '', location.pathname + location.search)
    } catch {
      /* no history */
    }
    go(s)
  }
  const color = (i: number) => COLORS[i % COLORS.length]
  return (
    <Page>
      <BackButton label={t('החבורה שלי')} onClick={() => leave({ k: 'group' })} />
      <LargeTitle title={found.length === 1 ? t('הפרופיל של {name}', { name: found[0].name }) : t('שלחו לך פרופילים')} sub={found.length ? t('ככה הם רואים את העולם. איפה אתה ביניהם?') : undefined} />
      {!found.length && (
        <div className="rounded-[24px] bg-card px-6 py-10 text-center text-[15px] text-muted">
          {waited ? t('לא מצאנו את הפרופילים האלה. אולי הם נמחקו.') : t('טוען…')}
        </div>
      )}
      {found.length > 1 && (
        <div className="rounded-[24px] bg-card px-2 py-4">
          <Radar series={found.map((p, i) => ({ scores: p.scores, color: color(i) }))} />
          <div className="mt-2 flex flex-wrap justify-center gap-x-4 gap-y-1 px-3 text-[14px]">
            {found.map((p, i) => (
              <span key={p.id} className="flex items-center gap-1.5">
                <span className="size-2.5 rounded-full" style={{ background: color(i) }} />
                {p.name}
              </span>
            ))}
          </div>
        </div>
      )}
      {found.map((p, i) => {
        const ar = archetype(p.scores)
        return (
          <div key={p.id} className="flex flex-col gap-3 rounded-[24px] bg-card p-4">
            <div className="flex items-center gap-3">
              <Avatar scores={p.scores} color={color(i)} size={56} />
              <div className="min-w-0 flex-1">
                <div className="truncate text-[20px] font-bold">{p.name}</div>
                <div className="truncate text-[16px] font-semibold" style={{ color: color(i) }}>
                  {ar.title}
                </div>
              </div>
            </div>
            {found.length === 1 && <Radar series={[{ scores: p.scores, color: color(i) }]} />}
            <p className="text-[15px] text-muted">{t('הכי חזק ב{a} וב{b}, הכי פחות ב{c}', { a: ar.top.name, b: ar.second.name, c: ar.low.name })}</p>
            {inMine(p) ? (
              <span className="flex items-center gap-1.5 text-[15px] font-semibold text-green">
                <Check className="size-4" /> {t('נמצא בחבורה שלך')}
              </span>
            ) : (
              <button
                type="button"
                onClick={() => {
                  const { example: _e, ...rest } = p
                  void _e
                  // linked to the original, so the copy keeps up when they answer more questions
                  store.addPlayer({ ...rest, id: newId(), g: GROUP, createdAt: Date.now(), src: p.src ?? p.id })
                  setAdded((a) => [...a, p.id])
                }}
                className="flex h-11 items-center justify-center gap-2 rounded-xl bg-tint/12 text-[16px] font-semibold text-tint active:scale-[0.98]"
              >
                <UserPlus className="size-5" /> {t('הוספה לחבורה שלי')}
              </button>
            )}
          </div>
        )
      })}
      {found.length > 0 && (
        <PrimaryButton onClick={() => leave(store.players.length ? { k: 'group' } : { k: 'new' })} className="w-full">
          {store.players.length ? t('לחבורה שלי') : t('לעשות פרופיל משלי ולהשוות')}
        </PrimaryButton>
      )}
    </Page>
  )
}

/** Everything that used to crowd the group page: the group link, Google save, other groups, language. */
function GroupSettingsScreen({ store, go }: { store: Store; go: Go }) {
  return (
    <Page>
      <BackButton label={t('החבורה')} onClick={() => go({ k: 'group' })} />
      <LargeTitle title={t('הקישור, שמירה וחבורות אחרות')} />
      <GroupLinkCard names={store.players.map((p) => p.name)} />
      <Group label={t('שפה')}>
        <div className="p-3">
          <LangSwitch className="w-fit" />
        </div>
      </Group>
      <button type="button" onClick={() => go({ k: 'welcome' })} className="flex items-center justify-center gap-1.5 text-[15px] text-tint">
        <CircleHelp className="size-4" /> {t('איך זה עובד?')}
      </button>
    </Page>
  )
}

/* ---------- new player + quiz ---------- */

function NewScreen({ onStart }: { onStart: (name: string) => void }) {
  const [name, setName] = useState('')
  return (
    <Page>
      <LargeTitle title={t('שחקן חדש')} sub={t('{n} דילמות, בערך 2 דקות. לכל אחת מסמנים על קו כמה אתה מסכים.', { n: QUICK_N })} />
      <form
        className="flex flex-col gap-4"
        onSubmit={(e) => {
          e.preventDefault()
          if (name.trim()) onStart(name.trim())
        }}
      >
        <Group label={t('איך קוראים לך?')} foot={t('תענה מהבטן. ככל שתהיה כן יותר, הוויכוחים יהיו טובים יותר.')}>
          <label className="flex min-h-[52px] items-center px-4">
            <input id="new-name" value={name} onChange={(e) => setName(e.target.value)} maxLength={20} placeholder={t('השם שלך')} autoComplete="off" className="w-full bg-transparent text-[17px] outline-none placeholder:text-muted/70" />
          </label>
        </Group>
        <button type="submit" disabled={!name.trim()} className="flex h-[52px] items-center justify-center rounded-2xl bg-tint-fill text-[17px] font-semibold text-white transition active:scale-[0.98] disabled:bg-fill2 disabled:text-muted">
          {t('בוא נתחיל')}
        </button>
      </form>
      <Group label={t('מה מודדים')}>
        {AXES.map((a, i) => (
          <Row key={a.id} last={i === AXES.length - 1}>
            <span className="size-3 shrink-0 rounded-full" style={{ background: a.color }} />
            <span className="w-24 shrink-0 text-[17px] font-medium">{a.name}</span>
            <span className="min-w-0 text-[14px] text-muted">
              {t('{low} או {high}', { low: a.low, high: a.high })}
            </span>
          </Row>
        ))}
      </Group>
    </Page>
  )
}

export const agreeWord = (v: number) => (v < 15 ? t('לא מסכים בכלל') : v < 40 ? t('לא מסכים') : v <= 60 ? t('באמצע') : v <= 85 ? t('מסכים') : t('מסכים לגמרי'))

function QuizScreen({ store, name, skip, onCancel, onDone }: { store: Store; name: string; skip?: Record<string, number>; onCancel: () => void; onDone: (answers: Record<string, number>, manual?: Scores) => void }) {
  // quick profile first (12), then the other 18 for whoever wants a sharper hexagon.
  // "skip" = finishing a quick profile later: only the dilemmas this player hasn't answered.
  const rest = !!skip
  // picked once: the shared db refreshes every few seconds and hands us a new answers object, which used to
  // reshuffle the list mid-quiz, so the question on screen jumped ("skipped") on its own
  const [order] = useState(() => (skip ? moreQuestions(skip) : [...shuffle(QUICK), ...shuffle(QUIZ.slice(QUICK_N))]))
  const [idx, setIdx] = useState(0)
  const [ans, setAns] = useState<Record<string, number>>({})
  const [confirmExit, setConfirmExit] = useState(false)
  const [manual, setManual] = useState(false)
  const [checkpoint, setCheckpoint] = useState(false)
  const d = order[idx]
  const inQuick = !rest && idx < QUICK_N
  const total = inQuick ? QUICK_N : order.length
  const v = d ? ans[d.key] : undefined

  const advance = (val: number) => {
    const next = { ...ans, [d.key]: val }
    setAns(next)
    if (!rest && idx + 1 === QUICK_N) setCheckpoint(true)
    else if (idx + 1 < order.length) setIdx(idx + 1)
    else onDone(next)
  }

  if (manual) return <ManualScreen name={name} onBack={() => setManual(false)} onDone={(sc) => onDone({}, sc)} />
  if (!d)
    return (
      <Page>
        <BackButton label={t('חזרה')} onClick={onCancel} />
        <p className="text-muted">{t('כבר ענית על כל השאלון.')}</p>
      </Page>
    )
  if (checkpoint)
    return (
      <div className="gutter mx-auto flex min-h-dvh max-w-xl flex-col items-center justify-center gap-6 py-10 text-center">
        <motion.span initial={{ scale: 0.5, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} transition={{ type: 'spring', stiffness: 260, damping: 15 }} className="grid size-20 place-items-center rounded-full bg-green text-white">
          <Check className="size-11" strokeWidth={3} />
        </motion.span>
        <div>
          <h1 className="text-[28px] leading-tight font-extrabold tracking-tight">{t('{name}, הפרופיל שלך מוכן', { name })}</h1>
          <p className="mx-auto mt-2 max-w-sm text-[17px] leading-snug text-muted text-pretty">
            {t('אפשר כבר להתווכח. עוד {n} דילמות יעשו את המשושה מדויק יותר, ואפשר להשלים אותן גם אחר כך מהפרופיל.', { n: QUIZ.length - QUICK_N })}
          </p>
        </div>
        <div className="flex w-full max-w-sm flex-col gap-2">
          <PrimaryButton className="w-full" onClick={() => onDone(ans)}>
            {t('לראות את הפרופיל')}
          </PrimaryButton>
          <button
            type="button"
            className="py-2 text-[17px] text-tint"
            onClick={() => {
              setCheckpoint(false)
              setIdx(QUICK_N)
            }}
          >
            {t('להמשיך עוד {n}', { n: QUIZ.length - QUICK_N })}
          </button>
          <button type="button" className="py-1 text-[15px] text-muted" onClick={() => setCheckpoint(false)}>
            {t('חזרה לשאלה הקודמת')}
          </button>
        </div>
      </div>
    )

  return (
    <div className="gutter mx-auto flex min-h-dvh max-w-xl flex-col gap-5 pt-[calc(env(safe-area-inset-top,0px)+16px)] pb-8">
      <div className="flex items-center justify-between">
        {confirmExit ? (
          <div className="flex items-center gap-3 text-[15px]">
            <span className="text-muted">{t('לצאת? התשובות לא יישמרו')}</span>
            <button type="button" className="font-semibold text-red" onClick={onCancel}>
              {t('יציאה')}
            </button>
            <button type="button" className="text-tint" onClick={() => setConfirmExit(false)}>
              {t('ביטול')}
            </button>
          </div>
        ) : (
          <button type="button" onClick={() => (Object.keys(ans).length ? setConfirmExit(true) : onCancel())} className="grid size-9 place-items-center rounded-full bg-fill2 text-muted" aria-label={t('יציאה')}>
            <X className="size-5" strokeWidth={2.4} />
          </button>
        )}
        <span className="flex items-center gap-3">
          {idx > 0 && !confirmExit && (
            <button type="button" onClick={() => setIdx(idx - 1)} className="flex items-center gap-0.5 rounded-full bg-fill2 py-1.5 ps-2 pe-3 text-[15px] font-medium text-tint">
              <ChevronBack className="size-4" strokeWidth={2.4} /> {t('הקודמת')}
            </button>
          )}
          <span className="tnum text-[15px] font-medium text-muted">
            {inQuick ? idx + 1 : rest ? idx + 1 : idx + 1 - QUICK_N} / {inQuick || rest ? total : total - QUICK_N}
          </span>
        </span>
      </div>
      <div className="h-1.5 overflow-hidden rounded-full bg-fill2">
        <motion.div className="h-full rounded-full bg-tint" initial={{ width: 0 }} animate={{ width: `${((inQuick || rest ? idx : idx - QUICK_N) / (inQuick || rest ? total : total - QUICK_N)) * 100}%` }} transition={{ type: 'spring', stiffness: 140, damping: 22 }} />
      </div>
      <div className="text-[15px] font-medium text-muted">{inQuick || rest ? t('{name}, כמה אתה מסכים?', { name }) : t('{name}, עוד קצת דיוק לפרופיל', { name })}</div>
      <AnimatePresence mode="wait">
        <motion.div key={d.key} initial={{ opacity: 0, x: -30 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: 30 }} transition={{ type: 'spring', stiffness: 300, damping: 30 }} className="flex flex-col gap-6">
          <div className="flex flex-col gap-3">
            <span className="w-fit rounded-full bg-fill2 px-2.5 py-1 text-[13px] font-semibold text-muted">{catName(d.cat)}</span>
            <h1 className="min-h-[3.8em] text-[28px] leading-[1.25] font-bold tracking-tight text-balance">{d.text}</h1>
          </div>
          <div className="flex flex-col gap-2 rounded-[20px] bg-card px-4 pt-4 pb-3">
            <div className="text-center text-[20px] font-bold" style={{ color: v === undefined ? 'var(--muted)' : 'var(--tint)' }}>
              {v === undefined ? t('גרור את העיגול') : agreeWord(v)}
            </div>
            <ConvSlider value={v} rest={50} label={t('כמה אתה מסכים')} agree color="var(--tint)" onChange={(x) => setAns((a) => ({ ...a, [d.key]: x }))} />
            <div className="flex justify-between text-[12px] text-muted ltr:flex-row-reverse">
              <span>{t('מסכים לגמרי')}</span>
              <span>{t('לא מסכים בכלל')}</span>
            </div>
          </div>
          <div className="flex flex-col gap-2">
            <PrimaryButton className="w-full" disabled={v === undefined} onClick={() => advance(v!)}>
              {idx + 1 < (inQuick ? QUICK_N : order.length) ? t('הבאה') : t('סיום')}
              <ChevronFwd className="size-5" />
            </PrimaryButton>
            <button type="button" onClick={() => advance(50)} className="py-2 text-[15px] text-tint">
              {t('אין לי דעה')}
            </button>
            {QUESTION_NOTES && <QuestionNote key={d.key} q={d.key} name={name} store={store} />}
          </div>
        </motion.div>
      </AnimatePresence>
      <div className="mt-auto flex items-center justify-center pt-4">
        <button type="button" className="text-[13px] text-muted underline-offset-2 hover:underline" onClick={() => setManual(true)}>
          {t('הכנסת ערכים ידנית')}
        </button>
      </div>
    </div>
  )
}

type Scores6 = Scores

const NOTE_TAGS = ['לא ברורה', 'אין תשובה שמתאימה לי', 'מוטה לצד אחד', 'פוגענית', 'טעות בכתיב או בתרגום']

/** Test phase: tell us what's wrong with this question. Saved to the shared "notes" list (read in ?metrics). */
function QuestionNote({ q, name, store }: { q: string; name: string; store: Store }) {
  const [open, setOpen] = useState(false)
  const [tags, setTags] = useState<string[]>([])
  const [text, setText] = useState('')
  const [sent, setSent] = useState(false)
  if (sent) return <p className="flex items-center justify-center gap-1.5 py-1 text-[14px] text-green"><Check className="size-4" /> {t('תודה! ההערה נשמרה.')}</p>
  if (!open)
    return (
      <button type="button" onClick={() => setOpen(true)} className="flex items-center justify-center gap-1.5 py-1 text-[13px] text-muted">
        <MessageSquarePlus className="size-4" /> {t('יש בעיה בשאלה? כתוב לנו')}
      </button>
    )
  const toggle = (x: string) => setTags((cur) => (cur.includes(x) ? cur.filter((y) => y !== x) : [...cur, x]))
  return (
    <form
      className="flex flex-col gap-3 rounded-[20px] bg-card p-4"
      onSubmit={(e) => {
        e.preventDefault()
        if (!tags.length && !text.trim()) return
        store.addNote({ id: newId(), q, tags, text: text.trim().slice(0, 600), name: name.slice(0, 20), lang: LANG, vid: VISITOR, at: Date.now() })
        setSent(true)
      }}
    >
      <div className="flex items-center justify-between">
        <span className="text-[15px] font-semibold">{t('מה הבעיה בשאלה?')}</span>
        <button type="button" onClick={() => setOpen(false)} className="grid size-8 place-items-center rounded-full bg-fill2 text-muted" aria-label={t('סגירה')}>
          <X className="size-4" />
        </button>
      </div>
      <div className="flex flex-wrap gap-2">
        {NOTE_TAGS.map((x) => (
          <button key={x} type="button" onClick={() => toggle(x)} aria-pressed={tags.includes(x)} className={'rounded-full px-3 py-1.5 text-[14px] font-medium transition ' + (tags.includes(x) ? 'bg-tint-fill text-white' : 'bg-fill2 text-fg')}>
            {t(x)}
          </button>
        ))}
      </div>
      <textarea id="question-note" value={text} onChange={(e) => setText(e.target.value)} maxLength={600} rows={3} placeholder={t('משהו להוסיף? (לא חובה)')} className="w-full resize-none rounded-xl bg-fill2 px-3 py-2.5 text-[16px] outline-none placeholder:text-muted focus:ring-2 focus:ring-tint/40" />
      <PrimaryButton submit className="h-11 w-full text-[16px]" disabled={!tags.length && !text.trim()}>
        {t('שליחת ההערה')}
      </PrimaryButton>
    </form>
  )
}

function ManualScreen({ name, onBack, onDone }: { name: string; onBack: () => void; onDone: (s: Scores6) => void }) {
  const [vals, setVals] = useState<Scores6>(() => Object.fromEntries(AXES.map((a) => [a.id, 50])) as Scores6)
  const set = (id: keyof Scores6, raw: string) => {
    const n = Math.round(Number(raw))
    setVals((v) => ({ ...v, [id]: Number.isFinite(n) ? Math.max(0, Math.min(100, n)) : 0 }))
  }
  return (
    <div className="gutter mx-auto flex min-h-dvh max-w-xl flex-col gap-5 pt-[calc(env(safe-area-inset-top,0px)+16px)] pb-8">
      <BackButton label={t('חזרה לשאלון')} onClick={onBack} />
      <LargeTitle title={name} sub={t('הכנס לכל תכונה מספר בין 0 ל־100. המשושה מתעדכן תוך כדי.')} />
      <div className="rounded-[24px] bg-card px-2 py-4">
        <Radar series={[{ scores: vals }]} />
      </div>
      <div className="overflow-hidden rounded-[20px] bg-card">
        {AXES.map((a, i) => (
          <div key={a.id} className={'flex flex-col gap-2 px-4 py-3 ' + (i < AXES.length - 1 ? 'border-b border-sep/70' : '')}>
            <div className="flex items-center gap-3">
              <span className="size-3 shrink-0 rounded-full" style={{ background: a.color }} />
              <label htmlFor={'m-' + a.id} className="text-[17px] font-medium">{a.name}</label>
              <input
                id={'m-' + a.id}
                type="number"
                inputMode="numeric"
                min={0}
                max={100}
                value={vals[a.id]}
                onFocus={(e) => e.target.select()}
                onChange={(e) => set(a.id, e.target.value)}
                className="tnum ms-auto w-[72px] rounded-xl bg-fill2 px-3 py-1.5 text-center text-[17px] font-semibold outline-none focus:ring-2 focus:ring-tint"
              />
            </div>
            <input type="range" min={0} max={100} value={vals[a.id]} onChange={(e) => set(a.id, e.target.value)} aria-label={a.name} className="w-full" style={{ accentColor: a.color }} />
            <div className="flex justify-between text-[12px] text-muted">
              <span>{a.low}</span>
              <span>{a.high}</span>
            </div>
          </div>
        ))}
      </div>
      <button type="button" onClick={() => onDone(vals)} className="flex h-[52px] items-center justify-center rounded-2xl bg-tint text-[17px] font-semibold text-white transition active:scale-[0.98]">
        {t('שמירת השחקן')}
      </button>
    </div>
  )
}

/* ---------- profile ---------- */

function Ring({ value, size = 120, color = '#34c759' }: { value: number; size?: number; color?: string }) {
  const r = 46
  const c = 2 * Math.PI * r
  return (
    <svg viewBox="0 0 120 120" style={{ width: size, height: size }} aria-hidden="true">
      <circle cx="60" cy="60" r={r} fill="none" stroke={color} strokeOpacity={0.2} strokeWidth={14} />
      <motion.circle cx="60" cy="60" r={r} fill="none" stroke={color} strokeWidth={14} strokeLinecap="round" transform="rotate(-90 60 60)" strokeDasharray={c} initial={{ strokeDashoffset: c }} animate={{ strokeDashoffset: c * (1 - value / 100) }} transition={{ duration: 1.2, ease: 'easeOut' }} />
    </svg>
  )
}

function ProfileScreen({ id, store, colorOf, go }: { id: string; store: Store; colorOf: (id: string) => string; go: Go }) {
  const p = store.players.find((x) => x.id === id)
  const [confirm, setConfirm] = useState(false)
  if (!p)
    return (
      <Page>
        <BackButton label={t('החבורה')} onClick={() => go({ k: 'group' })} />
        <p className="text-muted">{t('השחקן הזה כבר לא בחבורה.')}</p>
      </Page>
    )
  const ar = archetype(p.scores)
  const op = openness(p.id, store.convinced)
  const all = [...BUILTIN, ...store.dilemmas]
  const answered = all.filter((d) => p.answers?.[d.key] !== undefined)
  const strongAns = answered.sort((a, b) => Math.abs(p.answers![b.key] - 50) - Math.abs(p.answers![a.key] - 50))[0]
  const strongest = BUILTIN.map((d) => ({ q: [d.cat, d.text, d.w] as const, v: predict(p.scores, d.w) })).sort((a, b) => Math.abs(b.v) - Math.abs(a.v))[0]
  const quizDone = didQuiz(p)
  // added from someone's link and still following their original profile
  const linked = !!p.src && store.allPlayers.some((x) => x.id === p.src)
  return (
    <Page>
      <BackButton label={t('החבורה')} onClick={() => go({ k: 'group' })} />
      <header className="flex flex-col items-center gap-2 text-center">
        <Avatar scores={p.scores} color={colorOf(p.id)} size={84} />
        <h1 className="text-[34px] leading-tight font-extrabold tracking-tight">{p.name}</h1>
        <div className="text-[22px] font-bold" style={{ color: colorOf(p.id) }}>{ar.title}</div>
        <p className="text-[15px] text-muted">
          {t('הכי חזק ב{a} וב{b}, הכי פחות ב{c}', { a: ar.top.name, b: ar.second.name, c: ar.low.name })}
        </p>
        <SendProfiles players={[p]} store={store} label={t('שליחת הפרופיל')} />
      </header>
      <div className="rounded-[24px] bg-card px-2 py-4">
        <Radar series={[{ scores: p.scores, color: colorOf(p.id) }]} />
      </div>
      <div className="grid grid-cols-2 gap-3 max-[420px]:grid-cols-1">
        <div className="rounded-[20px] bg-card p-4">
          <div className="text-[13px] font-semibold" style={{ color: ar.top.color }}>
            {ar.top.high}
          </div>
          <p className="mt-1 text-[15px] leading-snug">{ar.top.hiText}</p>
        </div>
        <div className="rounded-[20px] bg-card p-4">
          <div className="text-[13px] font-semibold" style={{ color: ar.low.color }}>
            {ar.low.low}
          </div>
          <p className="mt-1 text-[15px] leading-snug">{ar.low.loText}</p>
        </div>
      </div>
      <div className="flex items-center gap-5 rounded-[24px] bg-card p-5">
        <div className="relative shrink-0">
          <Ring value={op ? op.value : 0} />
          <div className="absolute inset-0 grid place-items-center text-center">
            <span className="tnum text-[26px] font-extrabold">{op ? `${op.value}%` : '–'}</span>
          </div>
        </div>
        <div className="min-w-0">
          <div className="text-[13px] font-semibold text-green">{t('פתיחות לשינוי')}</div>
          <div className="text-[20px] leading-tight font-bold">{!op ? t('עוד לא התווכח') : op.value >= 60 ? t('משתכנע בקלות') : op.value >= 30 ? t('פתוח, אבל צריך לשכנע') : t('קשה לזוז ממנו')}</div>
          <p className="mt-1 text-[14px] text-muted">{op ? t('ממוצע של כמה השתכנע ב-{n} דיונים', { n: op.count }) : t('אחרי כל דיון מסמנים כמה השתכנעת, וזה מצטבר כאן.')}</p>
        </div>
      </div>
      <Group label={t('הממדים')}>
        {AXES.map((a, i) => (
          <Row key={a.id} last={i === AXES.length - 1}>
            <div className="flex w-full flex-col gap-1.5 py-1">
              <div className="flex items-baseline justify-between">
                <span className="text-[17px] font-semibold">{a.name}</span>
                <span className="tnum text-[17px] font-bold" style={{ color: a.color }}>
                  {p.scores[a.id]}
                </span>
              </div>
              <div className="h-2 overflow-hidden rounded-full bg-fill2">
                <motion.div className="h-full rounded-full" style={{ background: a.color }} initial={{ width: 0 }} animate={{ width: `${p.scores[a.id]}%` }} transition={{ duration: 0.9, delay: i * 0.05, ease: 'easeOut' }} />
              </div>
              <div className="flex justify-between text-[12px] text-muted">
                <span>{a.low}</span>
                <span>{a.high}</span>
              </div>
            </div>
          </Row>
        ))}
      </Group>
      {strongAns ? (
        <Group label={t('הדעה הכי חזקה שלך')}>
          <div className="p-4">
            <p className="text-[19px] leading-snug font-bold">{strongAns.text}</p>
            <p className="mt-1 text-[15px] text-muted">
              {t('סימנת {v} מתוך 100: {w}.', { v: p.answers![strongAns.key], w: agreeWord(p.answers![strongAns.key]) })}
            </p>
          </div>
        </Group>
      ) : (
        <Group label={t('הדעה הכי חזקה, לפי הפרופיל')}>
          <div className="p-4">
            <p className="text-[19px] leading-snug font-bold">{strongest.q[1]}</p>
            <p className="mt-1 text-[15px] text-muted">{strongest.v > 0 ? t('כנראה בעד, ובתוקף.') : t('כנראה נגד, ובתוקף.')}</p>
          </div>
        </Group>
      )}
      {linked ? (
        <Group foot={t('אפשר להוסיף שאלות רק מהטלפון של {name} עצמו.', { name: p.name })}>
          <div className="flex items-start gap-3 p-4">
            <RefreshCw className="mt-0.5 size-5 shrink-0 text-tint" />
            <p className="text-[15px] leading-snug">{t('הפרופיל הזה הגיע מקישור, והוא מתעדכן לבד בכל פעם ש{name} עונה על עוד שאלות.', { name: p.name })}</p>
          </div>
        </Group>
      ) : (
        <Group foot={quizDone ? t('ענית על {n} דילמות. כל תשובה על שאלה חדשה מעדכנת את המשושה.', { n: answered.length }) : t('הפרופיל הזה לא בנוי מתשובות לדילמות, אז אי אפשר לשחק איתו ב"שאלות שאנחנו מכירים".')}>
          {quizDone && moreQuestions(p.answers, 1).length > 0 && (
            <Row onClick={() => go({ k: 'quiz', name: p.name, id: p.id, rest: true })}>
              <span className="flex-1 text-[17px] text-tint">{t('להוסיף עוד שאלות')}</span>
              <span className="text-[15px] text-muted">{t('לפרופיל מדויק יותר')}</span>
            </Row>
          )}
          <Row onClick={() => go({ k: 'quiz', name: p.name, id: p.id })} last>
            <span className="text-[17px] text-tint">{quizDone ? t('לענות על השאלון מחדש') : t('לענות על שאלון הדילמות')}</span>
          </Row>
        </Group>
      )}
      <Group>
        {confirm ? (
          <div className="flex items-center justify-between gap-3 px-4 py-3">
            <span className="text-[15px]">{t('למחוק את {name}?', { name: p.name })}</span>
            <div className="flex gap-4">
              <button type="button" className="text-[17px] text-tint" onClick={() => setConfirm(false)}>
                {t('ביטול')}
              </button>
              <button
                type="button"
                className="text-[17px] font-semibold text-red"
                onClick={() => {
                  store.removePlayer(p.id)
                  go({ k: 'group' })
                }}
              >
                {t('מחיקה')}
              </button>
            </div>
          </div>
        ) : (
          <Row onClick={() => setConfirm(true)} last>
            <Trash2 className="size-5 text-red" />
            <span className="text-[17px] text-red">{t('מחיקת שחקן')}</span>
          </Row>
        )}
      </Group>
    </Page>
  )
}

/* ---------- pick participants ---------- */

function PickScreen({ players, dilemmas, picked, setPicked, colorOf, onGo, go }: { players: Player[]; dilemmas: Dilemma[]; picked: string[]; setPicked: (v: string[]) => void; colorOf: (id: string) => string; onGo: (ids: string[], solo: string | undefined, mode: Mode, cats: string[], couple?: boolean) => void; go: Go }) {
  const sel = picked.filter((id) => players.some((p) => p.id === id))
  const [mode, setMode] = useState<'all' | 'solo' | 'couple'>('all')
  const [topics, setTopicsRaw] = useState<string[]>(() => {
    try {
      const v = JSON.parse(lsGet('mahloket-cats') || 'null')
      const ok = Array.isArray(v) ? v.filter((c) => CATEGORIES.includes(c)) : []
      return ok.length ? ok : DEFAULT_CATS
    } catch {
      return DEFAULT_CATS
    }
  })
  const setTopics = (v: string[]) => {
    setTopicsRaw(v)
    lsSet('mahloket-cats', JSON.stringify(v))
  }
  const cats = mode === 'couple' ? COUPLE_CATS : topics
  const [solo, setSolo] = useState<string | null>(null)
  // everyone starts selected; once someone taps the list, it's theirs
  const touched = useRef(false)
  const pick = (v: string[]) => {
    touched.current = true
    setPicked(v)
  }
  useEffect(() => {
    if (!touched.current && sel.length === 0 && players.length >= 2) setPicked(players.map((p) => p.id))
  }, [players.length]) // eslint-disable-line react-hooks/exhaustive-deps
  const [showTopics, setShowTopics] = useState(false)
  const toggle = (id: string) => pick(sel.includes(id) ? sel.filter((x) => x !== id) : [...sel, id])
  const [qmode, setQmode] = useState<Mode>('known')
  const selP = players.filter((p) => sel.includes(p.id))
  const missing = selP.filter((p) => !didQuiz(p))
  const list = [...BUILTIN, ...dilemmas].filter((d) => inCats(d, cats))
  const knownCount = selP.length >= 2 ? poolFor('known', selP, list).length : 0
  const newCount = selP.length >= 2 ? poolFor('new', selP, list).length : 0
  const soloOk = mode === 'solo' && solo && sel.includes(solo) && sel.length >= 3
  const poolOk = qmode === 'new' ? newCount > 0 : knownCount > 0
  const ready = (mode === 'all' ? sel.length >= 2 : mode === 'couple' ? sel.length === 2 : soloOk) && poolOk
  const start = () => {
    sfx.unlock()
    if (mode === 'all') onGo(sel, undefined, qmode, cats)
    else if (mode === 'couple') onGo(sel, undefined, qmode, cats, true)
    else if (soloOk) onGo(sel, solo!, qmode, cats)
  }
  const soloName = players.find((p) => p.id === solo)?.name
  return (
    <Page>
      <LargeTitle title={t('ויכוח')} sub={mode === 'all' ? t('בחרו 2 או יותר, ונבדוק כמה אתם מסכימים') : mode === 'couple' ? t('בחרו את שניכם, ונמצא את מה שעוד לא דיברתם עליו') : t('בחרו 3 או יותר, וסמנו מי יעמוד לבד מול כולם')} />
      {players.length < 2 ? (
        <div className="flex flex-col items-center gap-4 rounded-[24px] bg-card px-6 py-10 text-center">
          <Flame className="size-10 text-[#ff9500]" />
          <p className="text-[17px]">{t('צריך לפחות שני שחקנים בחבורה כדי להתווכח.')}</p>
          <PrimaryButton onClick={() => go({ k: 'new' })}>
            <UserPlus className="size-5" /> {t('הוספת שחקן')}
          </PrimaryButton>
        </div>
      ) : (
        <>
          <div className="flex rounded-[10px] bg-fill2 p-0.5" role="tablist">
            {(
              [
                ['all', t('כולם יחד')],
                ['couple', t('זוגות')],
                ['solo', t('אחד נגד כולם')],
              ] as const
            ).map(([m, label]) => (
              <button key={m} type="button" role="tab" aria-selected={mode === m} onClick={() => setMode(m)} className={'flex-1 rounded-[8px] py-1.5 text-[15px] font-semibold transition ' + (mode === m ? 'bg-card shadow-sm' : 'text-muted')}>
                {label}
              </button>
            ))}
          </div>
          <div className="flex flex-col gap-2">
            <div className="flex rounded-[10px] bg-fill2 p-0.5" role="tablist" aria-label={t('איזה שאלות')}>
              {(
                [
                  ['known', t('שאלות שאנחנו מכירים')],
                  ['new', t('שאלות חדשות')],
                ] as const
              ).map(([m, label]) => (
                <button key={m} type="button" role="tab" aria-selected={qmode === m} onClick={() => setQmode(m)} className={'flex-1 rounded-[8px] py-1.5 text-[15px] font-semibold transition ' + (qmode === m ? 'bg-card shadow-sm' : 'text-muted')}>
                  {label}
                </button>
              ))}
            </div>
            <p className="px-4 text-[13px] text-muted">
              {qmode === 'known'
                ? missing.length
                  ? missing.length > 1 ? t('{names} עוד לא ענו על שאלון הדילמות, אז אין שאלות שכולכם מכירים. אפשר לענות עליו מהפרופיל.', { names: names(missing) }) : t('{names} עוד לא ענה על שאלון הדילמות, אז אין שאלות שכולכם מכירים. אפשר לענות עליו מהפרופיל.', { names: names(missing) })
                  : t('דילמות שכולכם כבר עניתם עליהן. מתחילים מאלה שבהן התשובות שלכם הכי רחוקות.')
                : t('דילמות שעוד לא עניתם עליהן. האפליקציה מנחשת לפי המשושים איזו תלהיט הכי הרבה.')}
            </p>
          </div>
          <Group
            label={t('משתתפים')}
            foot={mode === 'solo' ? t('לוחצים על הכוונת כדי לבחור מי עומד לבד. האפליקציה תחפש דילמות שבהן הוא כנראה בצד אחד וכל השאר בצד השני.') : undefined}
          >
            <div className="flex items-center gap-4 border-b border-sep/70 px-4 py-2.5 text-[15px]">
              <span className="flex-1 text-muted">{t('{n} מתוך {m} נבחרו', { n: sel.length, m: players.length })}</span>
              {sel.length < players.length && (
                <button type="button" className="text-tint" onClick={() => pick(players.map((p) => p.id))}>
                  {t('לבחור את כולם')}
                </button>
              )}
              {sel.length > 0 && (
                <button type="button" className="text-tint" onClick={() => pick([])}>
                  {t('לנקות')}
                </button>
              )}
            </div>
            {players.map((p, i) => {
              const on = sel.includes(p.id)
              const isSolo = mode === 'solo' && solo === p.id
              return (
                <div key={p.id} className={'flex items-center ' + (i < players.length - 1 ? 'border-b border-sep/70' : '') + (isSolo ? ' bg-[#ff2d55]/8' : '')}>
                  <button type="button" onClick={() => toggle(p.id)} className="flex min-h-[60px] min-w-0 flex-1 items-center gap-3 ps-4 text-start active:bg-fill2">
                    <span className={'grid size-6 shrink-0 place-items-center rounded-full border-2 transition ' + (on ? 'border-tint bg-tint text-white' : 'border-sep')} aria-hidden="true">
                      {on && <Check className="size-4" strokeWidth={3} />}
                    </span>
                    <Avatar scores={p.scores} color={colorOf(p.id)} size={40} />
                    <div className="min-w-0 flex-1">
                      <div className="truncate text-[17px] font-semibold">{p.name}</div>
                      <div className="truncate text-[14px] text-muted">{isSolo ? t('עומד לבד מול כולם') : archetype(p.scores).title}</div>
                    </div>
                  </button>
                  {mode === 'solo' && (
                    <button
                      type="button"
                      aria-label={t('{name} לבד מול כולם', { name: p.name })}
                      aria-pressed={isSolo}
                      onClick={() => {
                        setSolo(isSolo ? null : p.id)
                        if (!on) pick([...sel, p.id])
                      }}
                      className={'me-3 grid size-10 shrink-0 place-items-center rounded-full transition ' + (isSolo ? 'bg-[#ff2d55] text-white' : 'bg-fill2 text-muted')}
                    >
                      <Crosshair className="size-5" />
                    </button>
                  )}
                </div>
              )
            })}
          </Group>
          {mode === 'couple' ? (
            <div className="flex items-start gap-3 rounded-[20px] bg-[#ff2d55]/10 p-4">
              <Heart className="mt-0.5 size-6 shrink-0 fill-[#ff2d55] text-[#ff2d55]" />
              <p className="text-[15px] leading-snug">
                <span className="font-semibold">{t('הדברים שעוד לא דיברתם עליהם.')}</span> דילמות על זוגיות, כסף, משפחה ועוד כמה פיקנטיות, מסודרות לפי איפה שאתם הכי רחוקים.
              </p>
            </div>
          ) : (
            <Group label={t('נושאים')} foot={showTopics && !topics.includes('פוליטיקה') ? t('פוליטיקה כבויה כברירת מחדל. אפשר להדליק אותה.') : undefined}>
              <button type="button" aria-expanded={showTopics} onClick={() => setShowTopics(!showTopics)} className="flex min-h-[52px] w-full items-center gap-3 px-4 text-start active:bg-fill2">
                <span className="min-w-0 flex-1 truncate text-[15px] text-muted">
                  {topics.length === CATEGORIES.length ? t('כל הנושאים') : topics.map(catName).join(', ')}
                </span>
                <span className="shrink-0 text-[15px] text-tint">{showTopics ? t('סגירה') : t('שינוי')}</span>
              </button>
              {showTopics && (
              <div className="flex flex-wrap gap-2 border-t border-sep/70 p-3">
                {CATEGORIES.map((c) => {
                  const on = topics.includes(c)
                  return (
                    <button key={c} type="button" aria-pressed={on} onClick={() => setTopics(on ? (topics.length > 1 ? topics.filter((x) => x !== c) : topics) : [...topics, c])} className={'rounded-full px-3 py-1.5 text-[15px] font-medium transition ' + (on ? 'bg-tint text-white' : 'bg-fill2 text-muted')}>
                      {catName(c)}
                    </button>
                  )
                })}
                <button type="button" onClick={() => setTopics(topics.length === CATEGORIES.length ? DEFAULT_CATS : CATEGORIES)} className="px-2 py-1.5 text-[15px] text-tint">
                  {topics.length === CATEGORIES.length ? t('ברירת מחדל') : t('הכל')}
                </button>
              </div>
              )}
            </Group>
          )}
          <div className="glass sticky bottom-[calc(env(safe-area-inset-bottom,0px)+72px)] -mx-2 rounded-3xl p-2">
            <PrimaryButton className={'w-full ' + (mode === 'solo' || mode === 'couple' ? '!bg-[#ff2d55]' : '')} disabled={!ready} onClick={start}>
              {mode === 'couple' && sel.length !== 2
                ? t('בחרו בדיוק 2')
                : !poolOk && sel.length >= 2
                ? qmode === 'known'
                  ? t('אין שאלות שכולכם עניתם עליהן')
                  : t('אין שאלות חדשות בנושאים האלה')
                : mode === 'couple'
                  ? t('{names}: מה עוד לא דיברתם', { names: names(selP) })
                : mode === 'all'
                ? sel.length < 2
                  ? t('בחרו לפחות 2')
                  : t('בדיקת התאמה ({n})', { n: sel.length })
                : sel.length < 3
                  ? t('בחרו לפחות 3')
                  : !soloOk
                    ? t('סמנו מי עומד לבד')
                    : t('{name} נגד כולם', { name: soloName ?? '' })}
            </PrimaryButton>
          </div>
        </>
      )}
    </Page>
  )
}

/* ---------- pressure gauge ---------- */

function names(group: Player[]) {
  const n = group.map((p) => p.name)
  return joinNames(n)
}

function GaugeScreen({ group, solo, couple, onBack, onNext }: { group: Player[]; solo?: string; couple?: boolean; onBack: () => void; onNext: () => void }) {
  const soloP = group.find((p) => p.id === solo)
  const others = group.filter((p) => p.id !== solo)
  const pct = useMemo(() => (soloP ? matchSolo(soloP, others) : matchGroup(group)), [group, soloP, others])
  const shakeRef = useRef<HTMLDivElement>(null)
  const [sound, setSound] = useState(sfx.soundOn())
  const [done, setDone] = useState(false)
  const [skip, setSkip] = useState(0)
  const glow = pct >= 85 ? '#30d158' : pct >= 72 ? '#ff9f0a' : pct >= 58 ? '#ff453a' : '#ff2d55'
  return (
    <div ref={shakeRef} className="relative min-h-dvh overflow-hidden bg-black text-white" style={{ colorScheme: 'dark' }}>
      <motion.div className="pointer-events-none absolute inset-0" animate={{ opacity: done ? 0.9 : 0.5 }} transition={{ duration: 1.5 }} style={{ background: `radial-gradient(70% 50% at 50% 55%, ${glow}55, transparent 70%)` }} />
      <div className="gutter relative mx-auto flex min-h-dvh max-w-xl flex-col pt-[calc(env(safe-area-inset-top,0px)+16px)] pb-[calc(env(safe-area-inset-bottom,0px)+24px)]">
        <div className="flex items-center justify-between">
          <BackButton label={t('חזרה')} onClick={onBack} light />
          <button
            type="button"
            onClick={() => {
              sfx.unlock()
              sfx.setSoundOn(!sound)
              setSound(!sound)
            }}
            className="grid size-10 place-items-center rounded-full bg-white/12 text-white/80"
            aria-label={sound ? t('השתקה') : t('הפעלת צלילים')}
          >
            {sound ? <Volume2 className="size-5" /> : <VolumeX className="size-5" />}
          </button>
        </div>
        <div className="mt-4 text-center">
          <div className="text-[13px] font-semibold tracking-wide text-white/55">{soloP ? t('כמה {name} מסכים עם כל השאר', { name: soloP.name }) : couple ? t('כמה אתם באמת על אותו גל') : group.length > 2 ? t('ממוצע ההתאמה של כל הזוגות') : t('מד ההתאמה')}</div>
          <h1 className="mt-1 text-[28px] leading-tight font-extrabold tracking-tight text-balance">{soloP ? t('{a} נגד {b}', { a: soloP.name, b: names(others) }) : names(group)}</h1>
        </div>
        <div className="flex flex-1 items-center" onClick={() => setSkip((s) => s + 1)}>
          <Gauge target={pct} skip={skip} shakeRef={shakeRef} onDone={() => setDone(true)} />
        </div>
        <div className="flex min-h-[132px] flex-col items-center justify-end gap-4">
          {done && (
            <motion.div initial={{ opacity: 0, y: 16, scale: 0.96 }} animate={{ opacity: 1, y: 0, scale: 1 }} className="text-center">
              <div className="tnum text-[44px] leading-none font-extrabold">{pct}%</div>
              <div className="mt-1 text-[20px] font-semibold" style={{ color: glow }}>
                {matchWord(pct)}
              </div>
            </motion.div>
          )}
          <button type="button" onClick={onNext} className={'h-[54px] w-full max-w-sm rounded-2xl text-[17px] font-semibold active:scale-[0.98] ' + (done ? 'bg-white text-black' : 'bg-white/14 text-white')}>
            {t('המשך לדילמה')}
          </button>
        </div>
      </div>
    </div>
  )
}

/* ---------- one dilemma at a time ---------- */

export function ConvSlider({ value, onChange, color, label = t('כמה השתכנעת'), rest = 0, agree = false }: { value: number | undefined; onChange: (v: number) => void; color: string; label?: string; rest?: number; agree?: boolean }) {
  return (
    <SliderPrimitive.Root dir={agree || !isRTL ? 'ltr' : 'rtl'} min={0} max={100} step={5} value={[value ?? rest]} onValueChange={([v]) => onChange(v)} className="relative flex h-8 w-full touch-none items-center select-none">
      <SliderPrimitive.Track className="relative h-1.5 w-full grow overflow-hidden rounded-full bg-fill2">
        <SliderPrimitive.Range className="absolute h-full rounded-full" style={{ background: value === undefined || rest === 50 ? 'transparent' : color }} />
      </SliderPrimitive.Track>
      <SliderPrimitive.Thumb aria-label={label} style={rest === 50 && value !== undefined ? { background: color } : undefined} className="block size-7 rounded-full bg-white shadow-[0_2px_8px_rgba(0,0,0,.25),0_0_0_0.5px_rgba(0,0,0,.08)] outline-none focus-visible:ring-4 focus-visible:ring-tint/40" />
    </SliderPrimitive.Root>
  )
}

function Stars({ value, onChange, size = 34 }: { value: number; onChange?: (v: number) => void; size?: number }) {
  return (
    <div className="flex gap-1" dir="ltr" role={onChange ? 'radiogroup' : undefined} aria-label={t('דירוג')}>
      {[1, 2, 3, 4, 5].map((s) => {
        const on = s <= Math.round(value)
        const icon = <Star style={{ width: size, height: size }} className={on ? 'fill-[#ffcc00] text-[#ffcc00]' : 'text-sep'} strokeWidth={1.6} />
        return onChange ? (
          <motion.button key={s} type="button" whileTap={{ scale: 0.8 }} onClick={() => onChange(s)} role="radio" aria-checked={s === value} aria-label={t('{n} כוכבים', { n: s })} className="p-0.5">
            {icon}
          </motion.button>
        ) : (
          <span key={s}>{icon}</span>
        )
      })}
    </div>
  )
}

// dilemmas shown on this device, newest first, so the next session starts somewhere else
const SEEN_KEY = 'mahloket-seen'
function readSeen(): string[] {
  try {
    const v = JSON.parse(localStorage.getItem(SEEN_KEY) || '[]')
    return Array.isArray(v) ? v.filter((x) => typeof x === 'string') : []
  } catch {
    return []
  }
}
function markSeen(key: string) {
  try {
    localStorage.setItem(SEEN_KEY, JSON.stringify([key, ...readSeen().filter((x) => x !== key)].slice(0, 30)))
  } catch {
    /* storage blocked */
  }
}

/** The person behind a profile: a copy added from a link counts as its original. */
const personOf = (p: Player) => p.src ?? p.id

const STAR_WORDS = ['', t('משעמם'), t('ככה ככה'), t('סבבה'), t('דיון טוב'), t('ריב אגדי')]

function DebateScreen({ group: groupIn, solo, mode, cats, couple, colorOf, store, onBack }: { group: Player[]; solo?: string; mode: Mode; cats: string[]; couple?: boolean; colorOf: (id: string) => string; store: Store; onBack: () => void }) {
  // in "one against everyone" the solo player is listed first
  const soloP = groupIn.find((p) => p.id === solo)
  const group = soloP ? [soloP, ...groupIn.filter((p) => p.id !== solo)] : groupIn
  // freeze the order when the session starts, so new ratings don't reshuffle the queue mid-game
  // outside "one against everyone", every turn is secretly either the ranking's pick or a random one (see testQueue)
  const [{ queue: ranked, arms }] = useState(() => {
    const list = [...BUILTIN, ...store.dilemmas].filter((d) => inCats(d, cats))
    const varied = varyOrder(soloP ? rankSolo(soloP, group.slice(1), list, store.ratings, mode) : rankDilemmas(group, list, store.ratings, mode), readSeen())
    // dilemmas these same people already discussed go to the back; someone new in the room makes them fresh again
    const here = group.map(personOf)
    const done = new Set(store.discussed.filter((x) => here.every((id) => x.who.includes(id))).map((x) => x.key))
    const fresh = varied.filter((x) => !done.has(x.d.key))
    const stale = varied.filter((x) => done.has(x.d.key))
    if (soloP) return { queue: [...fresh, ...stale], arms: {} as Record<string, Arm> }
    // the hidden test's random pick must stay inside each part, or an old dilemma can jump to the front
    const a = testQueue(fresh)
    const b = testQueue(stale)
    return { queue: [...a.queue, ...b.queue], arms: { ...b.arms, ...a.arms } }
  })
  const [k, setK] = useState(0)
  const [conv, setConv] = useState<Record<string, number>>({})
  const [stars, setStars] = useState(0)
  const [saved, setSaved] = useState(0)
  const [shown, setShown] = useState(false)
  const [pos, setPos] = useState<Record<string, number>>({})
  const r = ranked.length ? ranked[k % ranked.length] : undefined
  useEffect(() => {
    if (r) markSeen(r.d.key)
  }, [r])
  useEffect(() => {
    setConv({})
    setPos({})
    setShown(false)
    setStars(0)
  }, [k])


  const next = () => {
    if (!r) return
    // a stance on a new dilemma becomes a real answer: it moves the dilemma to "known" and refines the hexagon
    const all = [...BUILTIN, ...store.dilemmas]
    // a profile added from a link follows its original, so the answer goes to the original
    const save = (pid: string, v: number) => {
      const cur = store.players.find((x) => x.id === pid)
      if (!cur) return
      const orig = cur.src ? store.allPlayers.find((x) => x.id === cur.src) : undefined
      store.addPlayer(withAnswer(orig ?? cur, r.d.key, v, all))
    }
    for (const [pid, v] of Object.entries(pos)) save(pid, v)
    // "known" mode: where they stand after the discussion replaces their answer; how far they moved feeds openness
    const qi = r.d.custom || r.d.global ? -1 : Number(r.d.key.slice(1))
    const rows = Object.entries(conv).map(([pid, to]) => {
      const from = group.find((p) => p.id === pid)?.answers?.[r.d.key] ?? 50
      if (to !== from) save(pid, to)
      return { pid, qi, key: r.d.key, value: shiftPct(from, to), from, to, at: Date.now() }
    })
    if (rows.length) store.addConvinced(rows)
    if (stars) store.addRating(r.d.key, stars)
    store.addDiscussed(r.d.key, group.map(personOf))
    const arm = arms[r.d.key]
    const vals = Object.values(pos)
    const split = vals.length >= 2 ? (Math.max(...vals) - Math.min(...vals)) / 100 : undefined
    if (arm && (stars || split !== undefined)) store.addTrial({ key: r.d.key, arm, mode, n: group.length, at: Date.now(), ...(stars ? { stars } : {}), ...(split !== undefined ? { split } : {}) })
    if (rows.length || stars || Object.keys(pos).length) setSaved((s) => s + 1)
    setK(k + 1)
    window.scrollTo({ top: 0, behavior: 'smooth' })
  }
  if (group.length < 2 || !r)
    return (
      <Page>
        <BackButton label={t('חזרה')} onClick={onBack} />
        <p className="text-muted">{group.length < 2 ? t('צריך לפחות שני משתתפים.') : mode === 'known' ? t('אין דילמות שכולכם עניתם עליהן.') : t('עניתם כבר על כל הדילמות. אפשר להוסיף חדשות בלשונית דילמות.')}</p>
      </Page>
    )
  const known = mode === 'known'
  // anonymous spread (3+ people): how many earlier dots sit within a few percent of each one
  const anonStack = group.map((_, j) => group.slice(0, j).filter((__, i) => Math.abs((r.ps[i] as number) - (r.ps[j] as number)) < 0.08).length)
  return (
    <Page>
      <div className="flex items-center justify-between">
        <BackButton label={t('סיום')} onClick={onBack} />
        <span className="tnum text-[15px] text-muted">
          {t('דילמה {n}', { n: k + 1 })}
          {saved > 0 && ' · ' + t('{n} נשמרו', { n: saved })}
        </span>
      </div>
      <AnimatePresence mode="wait">
        <motion.div key={k} initial={{ opacity: 0, y: 24, scale: 0.98 }} animate={{ opacity: 1, y: 0, scale: 1 }} exit={{ opacity: 0, y: -16 }} transition={{ type: 'spring', stiffness: 260, damping: 28 }} className="flex flex-col gap-6">
          <section className="relative overflow-hidden rounded-[28px] p-6 text-white shadow-lg ring-1 ring-white/10" style={{ background: '#1c1c1e' }}>
            <div className="relative flex flex-col gap-4">
              <div className="flex flex-wrap items-center gap-2 text-[13px] font-semibold text-white/60">
                <span className="rounded-full bg-white/12 px-2.5 py-1">{catName(r.d.cat)}</span>
                {r.d.custom && <span className="rounded-full bg-[#ffcc00]/20 px-2.5 py-1 text-[#ffd60a]">{r.d.author ? t('נכתבה על ידי {name}', { name: r.d.author }) : t('דילמה של החבורה')}</span>}
                {soloP && <span className="rounded-full bg-[#ff2d55]/25 px-2.5 py-1 text-[#ff6482]">{t('{name} לבד מול כולם', { name: soloP.name })}</span>}
                {couple && (
                  <span className="flex items-center gap-1 rounded-full bg-[#ff2d55]/25 px-2.5 py-1 text-[#ff6482]">
                    <Heart className="size-3.5 fill-current" /> {t('מצב זוגות')}
                  </span>
                )}
                {!known && <span className="rounded-full bg-[#5ac8fa]/20 px-2.5 py-1 text-[#64d2ff]">{t('שאלה חדשה')}</span>}
                {r.rating && (
                  <span className="flex items-center gap-1">
                    <Star className="size-3.5 fill-[#ffcc00] text-[#ffcc00]" />
                    {r.rating.avg.toFixed(1)}
                  </span>
                )}
              </div>
              <h1 className="text-[28px] leading-[1.25] font-extrabold tracking-tight text-balance">{r.d.text}</h1>
            </div>
          </section>

          {known && !shown && group.length >= 3 && (
            // 3 or more: everyone first sees how spread out the room is, without names; the names come on tap
            <motion.div initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} transition={{ type: 'spring', stiffness: 260, damping: 24 }}>
              <Group label={t('ככה התפזרתם. מי זה מי?')}>
                <div className="flex flex-col gap-3 p-4">
                  <div className="flex justify-between text-[12px] font-semibold text-muted ltr:flex-row-reverse">
                    <span>{t('מסכים')}</span>
                    <span>{t('לא מסכים')}</span>
                  </div>
                  <div className="relative mx-2.5 my-3 h-2 rounded-full bg-fill2" style={{ marginTop: 12 + 18 * Math.max(0, ...anonStack) }}>
                    <span className="absolute top-1/2 h-4 w-px -translate-y-1/2 bg-sep" style={{ left: '50%' }} />
                    {group.map((p, j) => (
                      <motion.span
                        key={p.id}
                        className="absolute top-1/2 block size-6 rounded-full border-[3px] border-card bg-fg/75 shadow"
                        // people who answered almost the same stack up, so every answer stays visible
                        style={{ translateX: '-50%', translateY: `calc(-50% - ${anonStack[j] * 18}px)` }}
                        initial={{ left: '50%', scale: 0 }}
                        animate={{ left: `${((1 + (r.ps[j] as number)) / 2) * 100}%`, scale: 1 }}
                        transition={{ type: 'spring', stiffness: 260, damping: 20, delay: 0.1 + j * 0.06 }}
                      />
                    ))}
                  </div>
                </div>
              </Group>
            </motion.div>
          )}

          {known && !shown && (
            <PrimaryButton onClick={() => setShown(true)} className="h-[60px] w-full text-[19px]">
              <Eye className="size-6" strokeWidth={2.2} />
              {group.length >= 3 ? t('לחשוף שמות') : t('חשיפה')}
            </PrimaryButton>
          )}

          {(!known || shown) && (
          <motion.div
            className="flex flex-col gap-6 overflow-hidden"
            initial={known ? { height: 0, opacity: 0 } : false}
            animate={{ height: 'auto', opacity: 1 }}
            transition={{ height: { type: 'spring', stiffness: 260, damping: 30 }, opacity: { duration: 0.2 } }}
          >
          {known && (
              <motion.div initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} transition={{ type: 'spring', stiffness: 200, damping: 22 }}>
                <Group label={t('איפה כל אחד סימן בשאלון')}>
                  <div className="flex flex-col gap-4 p-4">
                    <div className="flex justify-between text-[12px] font-semibold text-muted ltr:flex-row-reverse">
                      <span>{t('מסכים')}</span>
                      <span>{t('לא מסכים')}</span>
                    </div>
                    {group.map((p, j) => (
                      <motion.div key={p.id} className="grid grid-cols-[72px_1fr_32px] items-center gap-3" initial={{ opacity: 0, x: 20 }} animate={{ opacity: 1, x: 0 }} transition={{ duration: 0.25, delay: Math.min(j * 0.05, 0.3) }}>
                        <span className={'truncate text-[15px] font-semibold ' + (soloP && j === 0 ? 'text-[#ff2d55]' : '')}>{p.name}</span>
                        <div className="relative h-1.5 rounded-full bg-fill2">
                          <span className="absolute top-1/2 h-3 w-px -translate-y-1/2 bg-sep" style={{ left: '50%' }} />
                          <motion.span className="absolute top-1/2 block size-5 rounded-full border-[3px] border-card shadow" style={{ background: colorOf(p.id), translateX: '-50%', translateY: '-50%' }} initial={{ left: '50%', scale: 0 }} animate={{ left: `${((1 + (r.ps[j] as number)) / 2) * 100}%`, scale: 1 }} transition={{ type: 'spring', stiffness: 380, damping: 26, delay: Math.min(0.05 + j * 0.05, 0.35) }} />
                        </div>
                        <span className="tnum text-[14px] font-semibold text-muted">{p.answers?.[r.d.key]}</span>
                      </motion.div>
                    ))}
                  </div>
                </Group>
              </motion.div>
          )}

          {!known && (
            <Group label={t('אחרי הדיון: איפה אתה עומד?')} foot={t('נשמר כתשובה שלך. הדילמה עוברת לשאלות שאתם מכירים, והמשושה מתעדכן.')}>
              {group.map((p, j) => (
                <div key={p.id} className={'flex flex-col gap-1 px-4 py-3 ' + (j < group.length - 1 ? 'border-b border-sep/70' : '')}>
                  <div className="flex items-center justify-between">
                    <span className="flex items-center gap-2 text-[17px] font-semibold">
                      <span className="size-2.5 rounded-full" style={{ background: colorOf(p.id) }} />
                      {p.name}
                    </span>
                    <span className="text-[15px] font-semibold" style={{ color: pos[p.id] === undefined ? 'var(--muted)' : colorOf(p.id) }}>
                      {pos[p.id] === undefined ? '–' : agreeWord(pos[p.id])}
                    </span>
                  </div>
                  <ConvSlider value={pos[p.id]} rest={50} label={t('איפה {name} עומד', { name: p.name })} agree color={colorOf(p.id)} onChange={(v) => setPos((c) => ({ ...c, [p.id]: v }))} />
                  <div className="flex justify-between text-[12px] text-muted ltr:flex-row-reverse">
                    <span>{t('מסכים לגמרי')}</span>
                    <span>{t('לא מסכים בכלל')}</span>
                  </div>
                </div>
              ))}
            </Group>
          )}

          {known && (
          <Group label={t('אחרי הדיון: לאן השתכנעת?')} foot={t('גוררים את העיגול למקום שבו אתה עומד עכשיו. הקו הקטן הוא התשובה הקודמת. התשובה בפרופיל מתעדכנת, וגודל התזוזה נכנס למדד הפתיחות לשינוי.')}>
            {group.map((p, j) => {
              const from = p.answers?.[r.d.key] ?? 50
              const to = conv[p.id]
              const moved = to !== undefined && to !== from
              return (
                <div key={p.id} className={'flex flex-col gap-1 px-4 py-3 ' + (j < group.length - 1 ? 'border-b border-sep/70' : '')}>
                  <div className="flex items-center justify-between gap-3">
                    <span className="flex min-w-0 items-center gap-2 text-[17px] font-semibold">
                      <span className="size-2.5 shrink-0 rounded-full" style={{ background: colorOf(p.id) }} />
                      <span className="truncate">{p.name}</span>
                    </span>
                    {to === undefined ? (
                      <button type="button" onClick={() => setConv((c) => ({ ...c, [p.id]: from }))} className="shrink-0 rounded-full bg-fill2 px-3 py-1 text-[13px] font-semibold text-muted">
                        {t('לא זזתי')}
                      </button>
                    ) : (
                      <span className="text-end text-[14px] font-semibold" style={{ color: moved ? colorOf(p.id) : 'var(--muted)' }}>
                        {moved ? agreeWord(to) : t('לא זז')}
                        <span className="tnum block text-[12px] text-muted">{moved ? t('{a} ← {b} · השתכנע {n}%', { a: from, b: to, n: shiftPct(from, to) }) : t('השתכנע 0%')}</span>
                      </span>
                    )}
                  </div>
                  <div className="relative" dir="ltr">
                    <span aria-hidden="true" className="pointer-events-none absolute top-1/2 z-10 h-4 w-0.5 -translate-x-1/2 -translate-y-1/2 rounded-full bg-muted" style={{ left: `calc(14px + (100% - 28px) * ${from / 100})` }} />
                    <ConvSlider value={to ?? from} rest={50} agree label={t('איפה {name} עומד אחרי הדיון', { name: p.name })} color={colorOf(p.id)} onChange={(v) => setConv((c) => ({ ...c, [p.id]: v }))} />
                  </div>
                  <div className="flex justify-between text-[12px] text-muted ltr:flex-row-reverse">
                    <span>{t('מסכים לגמרי')}</span>
                    <span>{t('לא מסכים בכלל')}</span>
                  </div>
                </div>
              )
            })}
          </Group>

          )}

          <Group label={t('איך היה הדיון?')} foot={t('דילמות עם דירוג גבוה יופיעו מוקדם יותר בפעם הבאה, ונמוכות יירדו למטה.')}>
            <div className="flex flex-col items-center gap-1 p-4">
              <Stars value={stars} onChange={setStars} />
              <span className="h-5 text-[15px] font-semibold text-muted">{STAR_WORDS[stars]}</span>
            </div>
          </Group>

          <PrimaryButton onClick={next} className="w-full">
            {Object.keys(conv).length || Object.keys(pos).length || stars ? t('שמירה והדילמה הבאה') : t('הדילמה הבאה')}
            <ChevronFwd className="size-5" />
          </PrimaryButton>
          </motion.div>
          )}
        </motion.div>
      </AnimatePresence>
      <div className="h-8" />
    </Page>
  )
}

/* ---------- the group's own dilemmas ---------- */

const CATS = ['של החבורה', ...CATEGORIES]

function TestCard({ store }: { store: Store }) {
  const ts = useMemo(() => trialStats(store.trials), [store.trials])
  const n = ts.pred.nStars + ts.rand.nStars
  const row = (label: string, a: number | null, b: number | null, fmt: (x: number) => string, na: number, nb: number) => (
    <div className="grid grid-cols-[1fr_auto_auto] items-baseline gap-x-4 gap-y-0.5 px-4 py-3">
      <span className="text-[15px] font-semibold">{label}</span>
      <span className="tnum text-end text-[17px] font-bold text-tint">{a === null ? '–' : fmt(a)}</span>
      <span className="tnum text-end text-[17px] font-bold text-muted">{b === null ? '–' : fmt(b)}</span>
      <span />
      <span className="tnum text-end text-[12px] text-muted">{t('{n} דיונים', { n: na })}</span>
      <span className="tnum text-end text-[12px] text-muted">{t('{n} דיונים', { n: nb })}</span>
    </div>
  )
  const enough = ts.pred.nStars >= 10 && ts.rand.nStars >= 10
  const verdict = !enough ? t('צריך לפחות 10 דיונים מדורגים מכל סוג. עד עכשיו: {n}.', { n }) : (ts.pred.stars ?? 0) - (ts.rand.stars ?? 0) >= 0.3 ? t('הניבוי מנצח: הדילמות שהאפליקציה בוחרת מקבלות דירוג גבוה יותר.') : (ts.rand.stars ?? 0) - (ts.pred.stars ?? 0) >= 0.3 ? t('דווקא הבחירה האקראית מנצחת. הניבוי צריך שיפור.') : t('בינתיים אין הבדל ברור בין הניבוי לבחירה אקראית.')
  return (
    <Group
      label={t('הבדיקה: האם הניבוי עובד?')}
      foot={t('בכל ויכוח, חלק מהדילמות נבחרות לפי הפרופילים וחלק באקראי, בלי שרואים מה זה מה. כאן משווים ביניהם. הפיצול נמדד לפי איפה כל אחד סימן אחרי דיון על שאלה חדשה.')}
    >
      <div className="flex items-center gap-3 border-b border-sep/70 px-4 py-3">
        <FlaskConical className="size-5 shrink-0 text-tint" />
        <span className="text-[15px] leading-snug">{verdict}</span>
      </div>
      <div className="grid grid-cols-[1fr_auto_auto] gap-x-4 px-4 pt-2 text-[12px] font-semibold text-muted">
        <span />
        <span className="text-end">{t('לפי הניבוי')}</span>
        <span className="text-end">{t('אקראי')}</span>
      </div>
      {row(t('דירוג ממוצע'), ts.pred.stars, ts.rand.stars, (x) => x.toFixed(1) + '★', ts.pred.nStars, ts.rand.nStars)}
      {row(t('כמה התפצלתם'), ts.pred.split, ts.rand.split, (x) => Math.round(x * 100) + '%', ts.pred.nSplit, ts.rand.nSplit)}
    </Group>
  )
}

/** Own dilemmas a group may add for free. */
const FREE_OWN = 3
const OWN_PACK = 20

/** After the free ones: a 20-question pack. No payments yet, so the button measures demand (event own_pack_want). */
function OwnPackCard({ store }: { store: Store }) {
  const [step, setStep] = useState<'card' | 'soon' | 'thanks'>('card')
  return (
    <div className="flex flex-col gap-3 rounded-[24px] bg-card p-5">
      <span className="grid size-12 place-items-center rounded-[14px] bg-[#AF52DE] text-white">
        <Plus className="size-7" />
      </span>
      <h2 className="text-[22px] leading-tight font-extrabold tracking-tight">{t('השתמשתם ב-{n} הדילמות החינמיות', { n: FREE_OWN })}</h2>
      {step === 'card' && (
        <>
          <p className="text-[16px] leading-snug text-muted">{t('רוצים עוד? חבילה של {n} דילמות משלכם לחבורה, פעם אחת ולתמיד.', { n: OWN_PACK })}</p>
          <PrimaryButton
            className="w-full"
            onClick={() => {
              store.logEvent('own_pack_click')
              setStep('soon')
            }}
          >
            {t('{n} דילמות נוספות · {price}', { n: OWN_PACK, price: t('₪9.90') })}
          </PrimaryButton>
        </>
      )}
      {step === 'soon' && (
        <>
          <p className="text-[16px] leading-snug text-muted">{t('התשלום באפליקציה עוד לא פתוח. רוצים שנודיע לכם ברגע שאפשר?')}</p>
          <PrimaryButton
            className="w-full"
            onClick={() => {
              store.logEvent('own_pack_want')
              setStep('thanks')
            }}
          >
            {t('כן, תודיעו לנו')}
          </PrimaryButton>
        </>
      )}
      {step === 'thanks' && <p className="text-[16px] leading-snug">{t('תודה! בינתיים אפשר למחוק דילמה ישנה כדי לפנות מקום לחדשה.')}</p>}
    </div>
  )
}

function DilemmasScreen({ store, go }: { store: Store; go: Go }) {
  const [text, setText] = useState('')
  const [cat, setCat] = useState(CATS[0])
  const [author, setAuthor] = useState<string>('')
  const [w, setW] = useState<Partial<Record<string, 1 | -1>>>({})
  const [confirm, setConfirm] = useState<string | null>(null)
  const [justAdded, setJustAdded] = useState(false)
  const [ok, setOk] = useState(false)
  const stats = useMemo(() => ratingStats(store.ratings), [store.ratings])
  // "yours" means this group's own ratings, not everyone's
  const mine = useMemo(() => ratingStats(store.ratings.filter((r) => r.g === GROUP)), [store.ratings])
  const all = [...store.dilemmas, ...BUILTIN]
  const top = all
    .filter((d) => mine[d.key])
    .sort((a, b) => mine[b.key].avg - mine[a.key].avg || mine[b.key].n - mine[a.key].n)
    .slice(0, 5)

  // 3 own dilemmas per group are free; more come in a paid pack (payments aren't open yet: a demand test)
  const own = store.dilemmas.filter((d) => d.custom && !d.global).length
  const locked = own >= FREE_OWN && !isAdmin()
  const submit = () => {
    if (!text.trim() || locked) return
    store.addDilemma({ text: text.trim(), cat, w: w as Dilemma['w'], author: author || undefined, ...(ok ? { ok: true } : {}) })
    setText('')
    setW({})
    setOk(false)
    setJustAdded(true)
    setTimeout(() => setJustAdded(false), 2500)
  }

  return (
    <Page>
      <LargeTitle title={t('דילמות')} sub={t('תוסיפו דילמות משלכם. הן ייכנסו לתור יחד עם השאר.')} />
      {locked ? (
        <OwnPackCard store={store} />
      ) : (
      <form
        className="flex flex-col gap-4"
        onSubmit={(e) => {
          e.preventDefault()
          submit()
        }}
      >
        <Group label={t('דילמה חדשה')} foot={t('כתבו משפט שאפשר להסכים או לא להסכים איתו. למשל: מותר לקרוא יומן של אח קטן אם דואגים לו.')}>
          <label className="block p-4">
            <textarea id="dil-text" value={text} onChange={(e) => setText(e.target.value)} maxLength={200} rows={3} placeholder={t('המשפט שיגרום לריב...')} className="w-full resize-none bg-transparent text-[17px] leading-snug outline-none placeholder:text-muted/70" />
          </label>
        </Group>

        <Group label={t('נושא')}>
          <div className="flex flex-wrap gap-2 p-3">
            {CATS.map((c) => (
              <button key={c} type="button" onClick={() => setCat(c)} className={'rounded-full px-3 py-1.5 text-[15px] font-medium transition ' + (cat === c ? 'bg-tint text-white' : 'bg-fill2')}>
                {catName(c)}
              </button>
            ))}
          </div>
        </Group>

        <Group label={t('מי יסכים עם זה יותר? (לא חובה)')} foot={t('ככה האפליקציה יכולה לנחש מי בעד ומי נגד, ולבחור את הדילמה לחבורה הנכונה.')}>
          {AXES.map((a, i) => {
            const v = w[a.id]
            const seg = (val: 1 | -1 | 0, label: string) => (
              <button
                type="button"
                onClick={() => setW((cur) => ({ ...cur, [a.id]: val === 0 ? undefined : val }))}
                className={'flex-1 rounded-[7px] px-1 py-1.5 text-[13px] font-medium whitespace-nowrap transition ' + ((v ?? 0) === val ? 'bg-card shadow-sm' : 'text-muted')}
              >
                {label}
              </button>
            )
            return (
              <Row key={a.id} last={i === AXES.length - 1}>
                <div className="flex w-full flex-col gap-2 py-0.5">
                <div className="flex items-center gap-2">
                  <span className="size-2.5 shrink-0 rounded-full" style={{ background: a.color }} />
                  <span className="text-[15px] font-medium">{a.name}</span>
                </div>
                <div className="flex w-full gap-0.5 rounded-[9px] bg-fill2 p-0.5">
                  {seg(1, a.high)}
                  {seg(0, t('לא קשור'))}
                  {seg(-1, a.low)}
                </div>
                </div>
              </Row>
            )
          })}
        </Group>

        {store.players.length > 0 && (
          <Group label={t('מי כתב? (לא חובה)')}>
            <div className="flex flex-wrap gap-2 p-3">
              {store.players.map((p) => (
                <button key={p.id} type="button" onClick={() => setAuthor(author === p.name ? '' : p.name)} className={'rounded-full px-3 py-1.5 text-[15px] font-medium transition ' + (author === p.name ? 'bg-tint-fill text-white' : 'bg-fill2')}>
                  {p.name}
                </button>
              ))}
            </div>
          </Group>
        )}

        <label htmlFor="dil-ok" className="flex cursor-pointer items-start gap-3 rounded-[20px] bg-card p-4">
          <input id="dil-ok" type="checkbox" checked={ok} onChange={(e) => setOk(e.target.checked)} className="mt-0.5 size-5 shrink-0 accent-[var(--tint-fill)]" />
          <span className="text-[15px] leading-snug">
            {t('אני מאשר להוסיף את הדילמה הזו לאפליקציה, כדי שגם אחרים יענו עליה')}
            <span className="mt-0.5 block text-[13px] text-muted">{t('לא חובה. אם תאשר, ייתכן שננסח אותה קצת אחרת, ולא נציג את השם שלך.')}</span>
          </span>
        </label>

        <button type="submit" disabled={!text.trim()} className="flex h-[52px] items-center justify-center gap-2 rounded-2xl bg-tint-fill text-[17px] font-semibold text-white transition active:scale-[0.98] disabled:bg-fill2 disabled:text-muted">
          {justAdded ? (
            <>
              <Check className="size-5" /> {t('נוספה לתור')}
            </>
          ) : (
            <>
              <Plus className="size-5" /> {t('הוספת דילמה')}
            </>
          )}
        </button>
        <p className="tnum text-center text-[13px] text-muted">{isAdmin() ? t('{n} דילמות משלכם (בלי הגבלה בחשבון שלך)', { n: own }) : t('{n} מתוך {m} דילמות משלכם בחינם', { n: own, m: FREE_OWN })}</p>
      </form>
      )}

      <Group label={t('של החבורה ({n})', { n: store.dilemmas.filter((d) => !d.global).length })} foot={store.dilemmas.some((d) => !d.global) ? undefined : t('עוד לא נוספו דילמות. הראשונה שתוסיפו תיכנס לתור הבא.')}>
        {store.dilemmas
          .filter((d) => !d.global)
          .slice()
          .reverse()
          .map((d, i, arr) => (
            <div key={d.key} className={'flex flex-col gap-1.5 px-4 py-3 ' + (i < arr.length - 1 ? 'border-b border-sep/70' : '')}>
              <p className="text-[17px] leading-snug font-semibold">{d.text}</p>
              <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[13px] text-muted">
                <span>{catName(d.cat)}</span>
                {d.author && <span>{t('נכתבה על ידי {name}', { name: d.author })}</span>}
                {stats[d.key] ? (
                  <span className="flex items-center gap-1">
                    <Star className="size-3.5 fill-[#ffcc00] text-[#ffcc00]" />
                    {stats[d.key].avg.toFixed(1)} ({stats[d.key].n})
                  </span>
                ) : (
                  <span>{t('עוד לא דורגה')}</span>
                )}
                <span className="ms-auto">
                  {confirm === d.key ? (
                    <span className="flex gap-3">
                      <button type="button" className="text-tint" onClick={() => setConfirm(null)}>
                        {t('ביטול')}
                      </button>
                      <button
                        type="button"
                        className="font-semibold text-red"
                        onClick={() => {
                          store.removeDilemma(d.key)
                          setConfirm(null)
                        }}
                      >
                        {t('מחיקה')}
                      </button>
                    </span>
                  ) : (
                    <button type="button" className="text-red" onClick={() => setConfirm(d.key)} aria-label={t('מחיקת דילמה')}>
                      <Trash2 className="size-4" />
                    </button>
                  )}
                </span>
              </div>
            </div>
          ))}
      </Group>

      {top.length > 0 && (
        <Group label={t('הדיונים הכי טובים שהיו לכם')}>
          {top.map((d, i) => (
            <Row key={d.key} last={i === top.length - 1}>
              <span className="tnum w-5 shrink-0 text-[17px] font-bold text-muted">{i + 1}</span>
              <span className="min-w-0 flex-1 text-[15px] leading-snug">{d.text}</span>
              <span className="flex shrink-0 items-center gap-1 text-[15px] font-semibold">
                <Star className="size-4 fill-[#ffcc00] text-[#ffcc00]" />
                {mine[d.key].avg.toFixed(1)}
              </span>
            </Row>
          ))}
        </Group>
      )}
      {isAdmin() && <TestCard store={store} />}
      {isAdmin() && (
        <button type="button" onClick={() => go({ k: 'metrics' })} className="flex items-center justify-center gap-1.5 text-[15px] text-tint">
          <BarChart3 className="size-4" /> {t('מדדי הבדיקה')}
        </button>
      )}
      {store.players.length >= 2 && (
        <button type="button" onClick={() => go({ k: 'pick' })} className="text-center text-[17px] text-tint">
          {t('לבחירת משתתפים ולהתחיל להתווכח')}
        </button>
      )}
    </Page>
  )
}
