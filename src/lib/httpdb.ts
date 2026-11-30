/* eslint-disable @typescript-eslint/no-explicit-any */
// The shared database when the app runs on its own website (Vercel).
// Same small shape the store uses from the claude.ai artifact db:
//   collection(name).orderBy(field).onSnapshot(cb, err), collection(name).doc(id).set(body) / .delete()
// Rows live behind /api/db; changes from other people arrive by polling every few seconds.

const POLL_MS = 4000
/** The Google sign-in session, sent so the server can tell the admin apart (events and notes are admin-only to read). */
function auth(): Record<string, string> {
  try {
    const s = localStorage.getItem('mahloket-session')
    return s ? { 'x-session': s } : {}
  } catch {
    return {}
  }
}

type Row = { id: string; data: Record<string, unknown> }
type Listener = { cb: (s: any) => void; order?: string }

const listeners = new Map<string, Set<Listener>>()
const cache = new Map<string, Row[]>()
let timer: ReturnType<typeof setTimeout> | null = null

function snapshot(rows: Row[], order?: string) {
  const list = order ? [...rows].sort((a, b) => (Number(a.data[order]) || 0) - (Number(b.data[order]) || 0)) : rows
  return { docs: list.map((r) => ({ id: r.id, data: () => r.data })) }
}

function emit(name: string) {
  const rows = cache.get(name) ?? []
  for (const l of listeners.get(name) ?? []) l.cb(snapshot(rows, l.order))
}

async function pull(name: string) {
  const r = await fetch('/api/db?c=' + encodeURIComponent(name), { cache: 'no-store', headers: auth() })
  if (!r.ok) throw new Error('db ' + r.status)
  const j = await r.json()
  const rows: Row[] = Array.isArray(j.rows) ? j.rows.filter((x: any) => x && typeof x.id === 'string' && x.data && typeof x.data === 'object') : []
  cache.set(name, rows)
  emit(name)
}

function schedule() {
  if (timer) return
  const tick = async () => {
    timer = null
    if (document.visibilityState !== 'hidden') await Promise.all([...listeners.keys()].map((n) => pull(n).catch(() => {})))
    if (listeners.size) timer = setTimeout(tick, POLL_MS)
  }
  timer = setTimeout(tick, POLL_MS)
}

function collection(name: string, order?: string): any {
  return {
    orderBy: (field: string) => collection(name, field),
    onSnapshot(cb: (s: any) => void, err?: (e: unknown) => void) {
      const l: Listener = { cb, order }
      if (!listeners.has(name)) listeners.set(name, new Set())
      listeners.get(name)!.add(l)
      if (cache.has(name)) cb(snapshot(cache.get(name)!, order))
      pull(name).catch((e) => err?.(e))
      schedule()
      return () => {
        listeners.get(name)?.delete(l)
        if (!listeners.get(name)?.size) listeners.delete(name)
      }
    },
    doc: (id: string) => ({
      async set(body: Record<string, unknown>) {
        const r = await fetch('/api/db', { method: 'POST', headers: { 'content-type': 'application/json', ...auth() }, body: JSON.stringify({ c: name, id, data: body }) })
        if (!r.ok) throw new Error('db ' + r.status)
        const rows = (cache.get(name) ?? []).filter((x) => x.id !== id)
        cache.set(name, [...rows, { id, data: body }])
        emit(name)
      },
      async delete() {
        const r = await fetch('/api/db?c=' + encodeURIComponent(name) + '&id=' + encodeURIComponent(id), { method: 'DELETE', headers: auth() })
        if (!r.ok) throw new Error('db ' + r.status)
        cache.set(name, (cache.get(name) ?? []).filter((x) => x.id !== id))
        emit(name)
      },
    }),
  }
}

/** True when the page is served from its own website rather than inside claude.ai or from a file. */
export const ON_WEB = typeof location !== 'undefined' && (location.protocol === 'https:' || location.hostname === 'localhost') && !/(^|\.)claude(usercontent)?\.(ai|com)$/.test(location.hostname)

/** Connects only if the site's /api/db answers; otherwise the app stays on this device's storage. */
export async function httpDb(): Promise<any | null> {
  if (!ON_WEB) return null
  try {
    const r = await fetch('/api/db?c=players&probe=1', { cache: 'no-store' })
    if (!r.ok) return null
  } catch {
    return null
  }
  return { collection: (n: string) => collection(n) }
}
