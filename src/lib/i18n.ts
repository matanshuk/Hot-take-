// Languages. The language is read once when the page loads; switching saves it and reloads,
// so every string (even ones built when a module loads) comes out in the new language.
// Adding a language = a new dictionary in src/i18n (keyed by the Hebrew source text) + an entry in LANGS.
import { EN_UI } from '@/i18n/en'

export type Lang = 'he' | 'en'
export const LANGS: { id: Lang; name: string; dir: 'rtl' | 'ltr' }[] = [
  { id: 'he', name: 'עברית', dir: 'rtl' },
  { id: 'en', name: 'English', dir: 'ltr' },
]
const KEY = 'mahloket-lang'
const DICTS: Partial<Record<Lang, Record<string, string>>> = { en: EN_UI }

function detect(): Lang {
  try {
    const u = new URLSearchParams(location.search).get('lang')
    if (u && LANGS.some((l) => l.id === u)) return u as Lang
  } catch {
    /* no url */
  }
  try {
    const s = localStorage.getItem(KEY)
    if (s && LANGS.some((l) => l.id === s)) return s as Lang
  } catch {
    /* storage blocked */
  }
  const nav = (typeof navigator !== 'undefined' && navigator.language) || 'en'
  return nav.toLowerCase().startsWith('he') || nav.toLowerCase().startsWith('iw') ? 'he' : 'en'
}

export const LANG: Lang = detect()
export const DIR = LANGS.find((l) => l.id === LANG)!.dir
export const isRTL = DIR === 'rtl'

export function setLang(l: Lang) {
  try {
    localStorage.setItem(KEY, l)
  } catch {
    /* storage blocked */
  }
  location.reload()
}

/** Translate a Hebrew source string. {name} placeholders are filled from vars. Missing = Hebrew. */
export function t(he: string, vars?: Record<string, string | number>): string {
  const d = DICTS[LANG]
  let s = d ? (d[he] ?? he) : he
  if (vars) s = s.replace(/\{(\w+)\}/g, (_, k) => String(vars[k] ?? ''))
  return s
}

/** "A, B and C" in the current language. */
export function joinNames(n: string[]) {
  if (n.length <= 1) return n.join('')
  return LANG === 'he' ? n.slice(0, -1).join(', ') + ' ו' + n[n.length - 1] : n.slice(0, -1).join(', ') + ' and ' + n[n.length - 1]
}
