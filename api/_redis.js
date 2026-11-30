// Shared Upstash Redis access for the API routes (files starting with _ are not routes on Vercel).
// Vercel can add a custom prefix to these names (e.g. STORAGE_KV_REST_API_URL), so accept any prefix.
const envEnding = (...ends) => {
  for (const end of ends) {
    if (process.env[end]) return process.env[end]
    const k = Object.keys(process.env).find((n) => n.endsWith('_' + end))
    if (k) return process.env[k]
  }
  return undefined
}
export const URL_ = envEnding('KV_REST_API_URL', 'UPSTASH_REDIS_REST_URL')
export const TOKEN = envEnding('KV_REST_API_TOKEN', 'UPSTASH_REDIS_REST_TOKEN')


export async function redis(...cmd) {
  const r = await fetch(URL_, { method: 'POST', headers: { Authorization: `Bearer ${TOKEN}`, 'content-type': 'application/json' }, body: JSON.stringify(cmd) })
  const j = await r.json()
  if (!r.ok || j.error) throw new Error(j.error || 'redis ' + r.status)
  return j.result
}

