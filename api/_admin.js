// Who may read the test metrics and testers' notes: the owner's Google account.
// Only a SHA-256 of the lowercase email is kept here, so the address itself isn't in the code.
// More admins: env ADMIN_EMAIL_HASHES="hash1,hash2".

import crypto from 'node:crypto'
import { redis } from './_redis.js'

const HASHES = new Set(['e3a737f8b06cfb8e7edb9fa8fbd027719027cf32a20c00a0edaeb93ad8330f9c', ...String(process.env.ADMIN_EMAIL_HASHES || '').split(',').map((s) => s.trim()).filter(Boolean)])

export const isAdminEmail = (email) => !!email && HASHES.has(crypto.createHash('sha256').update(String(email).trim().toLowerCase()).digest('hex'))

/** True when this sign-in session belongs to an admin account. */
export async function isAdminSession(session) {
  if (!/^[A-Za-z0-9_-]{20,64}$/.test(String(session || ''))) return false
  const sub = await redis('GET', 's:' + session)
  if (!sub) return false
  return String(await redis('GET', 'admin:' + sub)) === '1'
}
