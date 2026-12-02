// Optional "save with Google" (see README for setup): remembers which groups a Google account belongs to,
// so the same person gets their groups back on any phone or browser.
//
// GET  /api/auth                      -> { clientId }            (empty when Google sign-in isn't set up)
// POST /api/auth { credential, groups } -> { session, name, groups }   sign in with a Google ID token
// POST /api/auth { session, groups }    -> { name, groups }            sync this device's groups
// POST /api/auth { session, logout }    -> { ok }
//
// Env: GOOGLE_CLIENT_ID (the OAuth "Web application" client id from Google Cloud).
// Redis: "u:<google sub>" hash {name, groups(JSON)}; "s:<session>" -> sub, expires after a year.

import crypto from 'node:crypto'
import { URL_, TOKEN, redis } from './_redis.js'
import { isAdminEmail } from './_admin.js'

const CLIENT_ID = process.env.GOOGLE_CLIENT_ID || process.env.VITE_GOOGLE_CLIENT_ID || '1094319315285-1fuj9bj32fp1s0ol8074h5s49gklr4o2.apps.googleusercontent.com'
const GID = /^[A-Za-z0-9]{4,40}$/
const YEAR = 60 * 60 * 24 * 365

function cleanGroups(list) {
  if (!Array.isArray(list)) return []
  const out = []
  for (const g of list.slice(0, 30)) {
    if (!g || !GID.test(String(g.id))) continue
    out.push({ id: String(g.id), at: Number(g.at) || 0, ...(typeof g.names === 'string' ? { names: g.names.slice(0, 120) } : {}) })
  }
  return out
}

/** Union by id; the newest "at" and any known names win. */
function merge(a, b) {
  const m = new Map()
  for (const g of [...a, ...b]) {
    const prev = m.get(g.id)
    m.set(g.id, prev ? { id: g.id, at: Math.max(prev.at, g.at), names: g.names || prev.names } : g)
  }
  return [...m.values()].sort((x, y) => y.at - x.at).slice(0, 30)
}

async function verifyGoogle(credential) {
  const r = await fetch('https://oauth2.googleapis.com/tokeninfo?id_token=' + encodeURIComponent(credential))
  if (!r.ok) return null
  const t = await r.json()
  const okIss = t.iss === 'accounts.google.com' || t.iss === 'https://accounts.google.com'
  if (!okIss || t.aud !== CLIENT_ID || !t.sub || Number(t.exp) * 1000 < Date.now()) return null
  const verified = t.email_verified === true || t.email_verified === 'true'
  // the email is only compared with the admin hash, never stored
  return { sub: String(t.sub), name: String(t.given_name || t.name || '').slice(0, 40), admin: verified && isAdminEmail(t.email) }
}

async function load(sub) {
  const flat = (await redis('HGETALL', 'u:' + sub)) || []
  const o = {}
  for (let i = 0; i + 1 < flat.length; i += 2) o[flat[i]] = flat[i + 1]
  let groups = []
  try {
    groups = cleanGroups(JSON.parse(o.groups || '[]'))
  } catch {
    /* broken row */
  }
  return { name: o.name || '', groups }
}

export default async function handler(req, res) {
  res.setHeader('cache-control', 'no-store')
  if (req.method === 'GET') return res.status(200).json({ clientId: URL_ && TOKEN ? CLIENT_ID : '' })
  if (req.method !== 'POST') return res.status(405).json({ error: 'method not allowed' })
  if (!URL_ || !TOKEN || !CLIENT_ID) return res.status(503).json({ error: 'sign-in not set up' })
  try {
    const body = typeof req.body === 'string' ? JSON.parse(req.body || '{}') : req.body || {}
    const groups = cleanGroups(body.groups)

    if (body.credential) {
      const who = await verifyGoogle(String(body.credential))
      if (!who) return res.status(401).json({ error: 'bad sign-in' })
      const saved = await load(who.sub)
      const all = merge(saved.groups, groups)
      const name = who.name || saved.name
      await redis('HSET', 'u:' + who.sub, 'name', name, 'groups', JSON.stringify(all))
      if (who.admin) await redis('SET', 'admin:' + who.sub, '1')
      else await redis('DEL', 'admin:' + who.sub)
      const session = crypto.randomBytes(24).toString('base64url')
      await redis('SET', 's:' + session, who.sub, 'EX', YEAR)
      return res.status(200).json({ session, name, groups: all, admin: who.admin })
    }

    const session = String(body.session || '')
    if (!/^[A-Za-z0-9_-]{20,64}$/.test(session)) return res.status(400).json({ error: 'no session' })
    if (body.logout) {
      await redis('DEL', 's:' + session)
      return res.status(200).json({ ok: true })
    }
    const sub = await redis('GET', 's:' + session)
    if (!sub) return res.status(401).json({ error: 'signed out' })
    const saved = await load(sub)
    const all = merge(saved.groups, groups)
    if (groups.length) await redis('HSET', 'u:' + sub, 'groups', JSON.stringify(all))
    const admin = String(await redis('GET', 'admin:' + sub)) === '1'
    return res.status(200).json({ name: saved.name, groups: all, admin })
  } catch (e) {
    return res.status(500).json({ error: String(e && e.message ? e.message : e) })
  }
}
