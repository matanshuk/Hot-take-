// Owner only: questions from the market research, to approve, drop or reword.
// Approved ones join the app for everyone (store.dilemmas adds them to every group's pool).
import { useState } from 'react'
import { Check, Pencil, RotateCcw, Trash2 } from 'lucide-react'
import { CANDIDATES, type Candidate } from '@/data/candidates'
import { catName } from '@/lib/logic'
import { t } from '@/lib/i18n'
import { isAdmin } from '@/lib/account'
import type { Review } from '@/lib/store'
import { BackButton, LargeTitle, Page, type Go, type Store } from './App'

type Status = Review['s']

export function ReviewScreen({ store, go }: { store: Store; go: Go }) {
  const [tab, setTab] = useState<Status>('new')
  if (!isAdmin())
    return (
      <Page>
        <BackButton label={t('החבורה')} onClick={() => go({ k: 'group' })} />
        <LargeTitle title={t('שאלות לאישור')} sub={t('המסך הזה פתוח רק לבעלי האפליקציה. מתחברים עם חשבון Google המורשה.')} />
        <button type="button" onClick={() => go({ k: 'metrics' })} className="self-start text-[17px] text-tint">
          {t('להתחברות')}
        </button>
      </Page>
    )
  const by = new Map(store.reviews.map((r) => [r.id, r]))
  const status = (c: Candidate): Status => by.get(c.id)?.s ?? 'new'
  const count = (s: Status) => CANDIDATES.filter((c) => status(c) === s).length
  const list = CANDIDATES.filter((c) => status(c) === tab)
  const tabs: [Status, string][] = [
    ['new', t('לבדיקה ({n})', { n: count('new') })],
    ['ok', t('אושרו ({n})', { n: count('ok') })],
    ['drop', t('נמחקו ({n})', { n: count('drop') })],
  ]
  return (
    <Page>
      <BackButton label={t('מדדי הבדיקה')} onClick={() => go({ k: 'metrics' })} />
      <LargeTitle title={t('שאלות לאישור')} sub={t('{n} שאלות ממחקר שוק: אפליקציות, סרטונים ויראליים, סקרים ושרשורי ויכוח. הניסוח שלנו. מה שתאשר נכנס לאפליקציה לכולם.', { n: CANDIDATES.length })} />
      <div className="sticky top-[env(safe-area-inset-top,0px)] z-10 -mx-1 flex gap-1 rounded-full bg-fill2 p-1 backdrop-blur">
        {tabs.map(([s, label]) => (
          <button key={s} type="button" onClick={() => setTab(s)} aria-pressed={tab === s} className={'flex-1 rounded-full px-2 py-2 text-[14px] font-semibold transition ' + (tab === s ? 'bg-card shadow-sm' : 'text-muted')}>
            {label}
          </button>
        ))}
      </div>
      {!list.length && <p className="rounded-[20px] bg-card px-4 py-6 text-center text-[15px] text-muted">{tab === 'new' ? t('עברת על הכל. כל הכבוד!') : t('אין כאן שאלות.')}</p>}
      {list.map((c) => (
        <CandidateCard key={c.id} c={c} review={by.get(c.id)} store={store} />
      ))}
    </Page>
  )
}

function CandidateCard({ c, review, store }: { c: Candidate; review?: Review; store: Store }) {
  const s: Status = review?.s ?? 'new'
  const he = review?.he ?? c.he
  const en = review?.en ?? c.en
  const edited = !!(review?.he || review?.en)
  const [editing, setEditing] = useState(false)
  const [dHe, setDHe] = useState(he)
  const [dEn, setDEn] = useState(en)
  const save = (next: Status, texts: { he?: string; en?: string } = { he: review?.he, en: review?.en }) => {
    const row = { s: next, he: texts.he, en: texts.en, at: Date.now() }
    store.setReview(c.id, next === 'new' && !row.he && !row.en ? null : row)
  }
  const btn = 'flex h-10 flex-1 items-center justify-center gap-1.5 rounded-xl text-[15px] font-semibold active:scale-[0.98]'
  return (
    <div className="flex flex-col gap-3 rounded-[20px] bg-card p-4">
      <div className="flex flex-wrap items-center gap-1.5 text-[12px]">
        <span className="rounded-full bg-fill2 px-2 py-0.5 font-semibold text-muted">{catName(c.cat)}</span>
        {edited && <span className="rounded-full bg-tint/12 px-2 py-0.5 font-semibold text-tint">{t('נוסח מחדש')}</span>}
        <span className="text-muted">{t('השראה: {src}', { src: c.src.replace(/(\d+%)/g, '\u200f$1') })}</span>
      </div>
      {editing ? (
        <form
          className="flex flex-col gap-2"
          onSubmit={(e) => {
            e.preventDefault()
            const nHe = dHe.trim() && dHe.trim() !== c.he ? dHe.trim() : undefined
            const nEn = dEn.trim() && dEn.trim() !== c.en ? dEn.trim() : undefined
            save(s, { he: nHe, en: nEn })
            setEditing(false)
          }}
        >
          <label className="text-[13px] font-medium text-muted" htmlFor={'he-' + c.id}>
            {t('עברית')}
          </label>
          <textarea id={'he-' + c.id} dir="rtl" value={dHe} onChange={(e) => setDHe(e.target.value)} maxLength={200} rows={3} className="w-full resize-none rounded-xl bg-fill2 px-3 py-2.5 text-[16px] leading-snug outline-none focus:ring-2 focus:ring-tint/40" />
          <label className="text-[13px] font-medium text-muted" htmlFor={'en-' + c.id}>
            English
          </label>
          <textarea id={'en-' + c.id} dir="ltr" value={dEn} onChange={(e) => setDEn(e.target.value)} maxLength={200} rows={3} className="w-full resize-none rounded-xl bg-fill2 px-3 py-2.5 text-[16px] leading-snug outline-none focus:ring-2 focus:ring-tint/40" />
          <div className="flex gap-2">
            <button type="submit" className={btn + ' bg-tint-fill text-white'}>
              {t('שמירת הניסוח')}
            </button>
            <button
              type="button"
              className={btn + ' bg-fill2'}
              onClick={() => {
                setDHe(he)
                setDEn(en)
                setEditing(false)
              }}
            >
              {t('ביטול')}
            </button>
          </div>
          {edited && (
            <button
              type="button"
              className="self-start text-[13px] text-tint"
              onClick={() => {
                setDHe(c.he)
                setDEn(c.en)
              }}
            >
              {t('לחזור לניסוח המקורי')}
            </button>
          )}
        </form>
      ) : (
        <div className="flex flex-col gap-1">
          <p dir="rtl" className="text-[18px] leading-snug font-bold">
            {he}
          </p>
          <p dir="ltr" className="text-[14px] leading-snug text-muted">
            {en}
          </p>
        </div>
      )}
      {!editing && (
        <div className="flex gap-2">
          {s === 'new' && (
            <>
              <button type="button" onClick={() => save('ok')} className={btn + ' bg-green text-white'}>
                <Check className="size-4" /> {t('אישור')}
              </button>
              <button type="button" onClick={() => setEditing(true)} className={btn + ' bg-fill2'}>
                <Pencil className="size-4" /> {t('עריכה')}
              </button>
              <button type="button" onClick={() => save('drop')} className={btn + ' bg-red/10 text-red'}>
                <Trash2 className="size-4" /> {t('מחיקה')}
              </button>
            </>
          )}
          {s === 'ok' && (
            <>
              <span className="flex flex-1 items-center gap-1.5 text-[14px] font-semibold text-green">
                <Check className="size-4" /> {t('באפליקציה')}
              </span>
              <button type="button" onClick={() => setEditing(true)} className={btn + ' max-w-28 bg-fill2'}>
                <Pencil className="size-4" /> {t('עריכה')}
              </button>
              <button type="button" onClick={() => save('new')} className={btn + ' max-w-32 bg-fill2'}>
                <RotateCcw className="size-4" /> {t('ביטול אישור')}
              </button>
            </>
          )}
          {s === 'drop' && (
            <button type="button" onClick={() => save('new')} className={btn + ' bg-fill2'}>
              <RotateCcw className="size-4" /> {t('שחזור')}
            </button>
          )}
        </div>
      )}
    </div>
  )
}
