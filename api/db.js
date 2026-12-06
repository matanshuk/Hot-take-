// Shared rows for the app when it runs on its own website.
// Storage: Upstash Redis (Vercel → Storage → add "Upstash for Redis"; it sets the env vars below).
// One Redis hash per collection: key "c:<collection>", field = row id, value = the row as JSON.

import { URL_, TOKEN, redis } from './_redis.js'
import { isAdminSession } from './_admin.js'

const COLLECTIONS = new Set(['players', 'convinced', 'dilemmas', 'ratings', 'trials', 'events', 'duels', 'replies', 'notes', 'review', 'discussed', 'solo'])
const DELETABLE = new Set(['players', 'dilemmas', 'notes', 'review'])
// everyone reads these (approved questions join the app), only the admin writes or deletes
const ADMIN_WRITE = new Set(['review'])
// anyone can add to these, but only the admin (header x-session) can read or delete them
const PRIVATE = new Set(['events', 'notes'])
const admin = (req) => isAdminSession((req.headers || {})['x-session'])
const ID = /^[A-Za-z0-9_-]{1,60}$/
const MAX_ROW = 8000 // bytes of JSON per row
const MAX_ROWS = 50000 // per collection

export default async function handler(req, res) {
  res.setHeader('cache-control', 'no-store')
  if (!URL_ || !TOKEN) return res.status(503).json({ error: 'no database connected' })
  const q = req.query || {}
  try {
    if (req.method === 'GET') {
      const c = String(q.c || '')
      if (!COLLECTIONS.has(c)) return res.status(400).json({ error: 'bad collection' })
      if (q.probe) return res.status(200).json({ ok: true, rows: [] })
      if (PRIVATE.has(c) && !(await admin(req))) return res.status(403).json({ error: 'admin only' })
      const flat = (await redis('HGETALL', 'c:' + c)) || []
      const rows = []
      for (let i = 0; i + 1 < flat.length; i += 2) {
        try {
          rows.push({ id: flat[i], data: JSON.parse(flat[i + 1]) })
        } catch {
          /* skip a broken row */
        }
      }
      return res.status(200).json({ rows })
    }
    if (req.method === 'POST') {
      const body = typeof req.body === 'string' ? JSON.parse(req.body || '{}') : req.body || {}
      const { c, id, data } = body
      if (ADMIN_WRITE.has(c) && !(await admin(req))) return res.status(403).json({ error: 'admin only' })
      if (!COLLECTIONS.has(c) || !ID.test(String(id)) || !data || typeof data !== 'object' || Array.isArray(data)) return res.status(400).json({ error: 'bad row' })
      const json = JSON.stringify(data)
      if (json.length > MAX_ROW) return res.status(413).json({ error: 'row too big' })
      if ((await redis('HLEN', 'c:' + c)) >= MAX_ROWS) return res.status(507).json({ error: 'collection full' })
      await redis('HSET', 'c:' + c, id, json)
      return res.status(200).json({ ok: true })
    }
    if (req.method === 'DELETE') {
      const c = String(q.c || '')
      const id = String(q.id || '')
      if (!DELETABLE.has(c) || !ID.test(id)) return res.status(400).json({ error: 'not allowed' })
      if ((PRIVATE.has(c) || ADMIN_WRITE.has(c)) && !(await admin(req))) return res.status(403).json({ error: 'admin only' })
      await redis('HDEL', 'c:' + c, id)
      return res.status(200).json({ ok: true })
    }
    res.setHeader('allow', 'GET, POST, DELETE')
    return res.status(405).json({ error: 'method not allowed' })
  } catch (e) {
    return res.status(500).json({ error: String(e && e.message ? e.message : e) })
  }
}
