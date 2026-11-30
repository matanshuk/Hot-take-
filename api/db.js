// Shared rows for the app when it runs on its own website.
// Storage: Upstash Redis (Vercel → Storage → add "Upstash for Redis"; it sets the env vars below).
// One Redis hash per collection: key "c:<collection>", field = row id, value = the row as JSON.

const URL_ = process.env.KV_REST_API_URL || process.env.UPSTASH_REDIS_REST_URL
const TOKEN = process.env.KV_REST_API_TOKEN || process.env.UPSTASH_REDIS_REST_TOKEN

const COLLECTIONS = new Set(['players', 'convinced', 'dilemmas', 'ratings', 'trials', 'events', 'duels', 'replies'])
const DELETABLE = new Set(['players', 'dilemmas'])
const ID = /^[A-Za-z0-9_-]{1,60}$/
const MAX_ROW = 8000 // bytes of JSON per row
const MAX_ROWS = 50000 // per collection

async function redis(...cmd) {
  const r = await fetch(URL_, { method: 'POST', headers: { Authorization: `Bearer ${TOKEN}`, 'content-type': 'application/json' }, body: JSON.stringify(cmd) })
  const j = await r.json()
  if (!r.ok || j.error) throw new Error(j.error || 'redis ' + r.status)
  return j.result
}

export default async function handler(req, res) {
  res.setHeader('cache-control', 'no-store')
  if (!URL_ || !TOKEN) return res.status(503).json({ error: 'no database connected' })
  const q = req.query || {}
  try {
    if (req.method === 'GET') {
      const c = String(q.c || '')
      if (!COLLECTIONS.has(c)) return res.status(400).json({ error: 'bad collection' })
      if (q.probe) return res.status(200).json({ ok: true, rows: [] })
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
      await redis('HDEL', 'c:' + c, id)
      return res.status(200).json({ ok: true })
    }
    res.setHeader('allow', 'GET, POST, DELETE')
    return res.status(405).json({ error: 'method not allowed' })
  } catch (e) {
    return res.status(500).json({ error: String(e && e.message ? e.message : e) })
  }
}
