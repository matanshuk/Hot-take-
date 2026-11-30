// Optional sign-in with Google: keeps the list of your groups on your account,
// so a new phone or browser gets them back. Playing never requires it.
import { ON_WEB } from './httpdb'
import { knownGroups, mergeKnownGroups, type KnownGroup } from './store'

const LS_S = 'mahloket-session'
const LS_N = 'mahloket-account-name'
const LS_A = 'mahloket-admin'
const get = (k: string) => {
  try {
    return localStorage.getItem(k)
  } catch {
    return null
  }
}
const set = (k: string, v: string | null) => {
  try {
    if (v === null) localStorage.removeItem(k)
    else localStorage.setItem(k, v)
  } catch {
    /* storage blocked */
  }
}

export const accountName = () => get(LS_N)
export const signedIn = () => !!get(LS_S)
/** Signed in with the owner's Google account: may see the test metrics. The server checks again on every read. */
export const isAdmin = () => get(LS_A) === '1' && signedIn()

let clientIdP: Promise<string> | null = null
/** The Google client id, or '' when sign-in isn't set up on this site. */
export function clientId(): Promise<string> {
  if (!ON_WEB) return Promise.resolve('')
  clientIdP ??= fetch('/api/auth', { cache: 'no-store' })
    .then((r) => (r.ok ? r.json() : { clientId: '' }))
    .then((j) => (typeof j.clientId === 'string' ? j.clientId : ''))
    .catch(() => '')
  return clientIdP
}

let gsiP: Promise<boolean> | null = null
export function loadGoogle(): Promise<boolean> {
  gsiP ??= new Promise((res) => {
    if ((window as any).google?.accounts?.id) return res(true)
    const s = document.createElement('script')
    s.src = 'https://accounts.google.com/gsi/client'
    s.async = true
    s.onload = () => res(true)
    s.onerror = () => res(false)
    document.head.appendChild(s)
  })
  return gsiP
}

async function post(body: unknown) {
  const r = await fetch('/api/auth', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) })
  const j = await r.json().catch(() => ({}))
  return { ok: r.ok, status: r.status, j }
}

/** Sign in with the ID token Google's button hands us. Returns the account's groups. */
export async function signInWithGoogle(credential: string): Promise<KnownGroup[] | null> {
  const { ok, j } = await post({ credential, groups: knownGroups() })
  if (!ok || typeof j.session !== 'string') return null
  set(LS_S, j.session)
  set(LS_N, typeof j.name === 'string' ? j.name : '')
  set(LS_A, j.admin === true ? '1' : null)
  const groups = Array.isArray(j.groups) ? (j.groups as KnownGroup[]) : []
  mergeKnownGroups(groups)
  return groups
}

/** Send this device's groups to the account and pull the account's groups in. Quiet when signed out. */
export async function syncAccount(): Promise<void> {
  const session = get(LS_S)
  if (!session || !ON_WEB) return
  try {
    const { ok, status, j } = await post({ session, groups: knownGroups() })
    if (status === 401) {
      set(LS_S, null)
      set(LS_N, null)
      set(LS_A, null)
      return
    }
    if (ok) set(LS_A, j.admin === true ? '1' : null)
    if (ok && Array.isArray(j.groups)) mergeKnownGroups(j.groups)
  } catch {
    /* offline */
  }
}

export async function signOut() {
  const session = get(LS_S)
  set(LS_S, null)
  set(LS_N, null)
  set(LS_A, null)
  if (session) await post({ session, logout: true }).catch(() => {})
}
