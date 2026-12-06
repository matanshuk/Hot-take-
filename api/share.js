// Link previews (WhatsApp, iMessage, Telegram...). Their crawlers don't run JavaScript or see the part after #,
// so challenge and group links go through here: /c/<id> and /g/<id> (see vercel.json).
// Crawlers read the og: tags; people are sent straight on to the app.
import { URL_, TOKEN, redis } from './_redis.js'

const ID = /^[A-Za-z0-9]{4,40}$/
const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c])

const TEXT = {
  he: {
    site: 'שנוי במחלוקת',
    duel: (n) => (n ? `${n} מאתגר אותך: 7 דילמות 🔥` : 'קיבלת אתגר: 7 דילמות 🔥'),
    duelDesc: 'עניתי על 7 דילמות. בוא נראה על מה נתווכח.',
    group: 'הוזמנת לחבורה 🔥',
    groupDesc: 'כל אחד עונה על 12 דילמות בטלפון שלו, ואז מגלים על מה אתם באמת לא מסכימים.',
    go: 'פותחים את האתגר...',
  },
  en: {
    site: 'Hot Take',
    duel: (n) => (n ? `${n} challenged you: 7 hot takes 🔥` : "You've been challenged: 7 hot takes 🔥"),
    duelDesc: "I answered 7 hot takes. Let's see if we can still be friends.",
    group: "You're invited to a Hot Take group 🔥",
    groupDesc: 'Everyone answers 12 dilemmas on their own phone, then you find out what you really disagree about.',
    go: 'Opening...',
  },
}

export default async function handler(req, res) {
  const q = req.query || {}
  const lang = q.lang === 'en' ? 'en' : 'he'
  const T = TEXT[lang]
  const c = typeof q.c === 'string' && ID.test(q.c) ? q.c : null
  const g = typeof q.g === 'string' && ID.test(q.g) ? q.g : null
  let title = T.site
  let desc = T.groupDesc
  let to = `/?lang=${lang}`
  if (c) {
    let from = ''
    try {
      if (URL_ && TOKEN) {
        const row = await redis('HGET', 'c:duels', c)
        if (row) from = String(JSON.parse(row).from || '').slice(0, 20)
      }
    } catch {
      /* the preview still works without the name */
    }
    title = T.duel(from)
    desc = T.duelDesc
    to = `/?lang=${lang}&c=${c}`
  } else if (g) {
    title = T.group
    desc = T.groupDesc
    to = `/?lang=${lang}#g-${g}`
  }
  const host = (req.headers && (req.headers['x-forwarded-host'] || req.headers.host)) || 'hot-take-jade.vercel.app'
  const origin = `https://${host}`
  const image = `${origin}/og-${lang}.png`
  const html = `<!doctype html>
<html lang="${lang}" dir="${lang === 'he' ? 'rtl' : 'ltr'}">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${esc(title)}</title>
<meta name="description" content="${esc(desc)}">
<meta property="og:type" content="website">
<meta property="og:site_name" content="${esc(T.site)}">
<meta property="og:title" content="${esc(title)}">
<meta property="og:description" content="${esc(desc)}">
<meta property="og:image" content="${esc(image)}">
<meta property="og:image:width" content="1200">
<meta property="og:image:height" content="630">
<meta property="og:url" content="${esc(origin + (req.url || '/'))}">
<meta property="og:locale" content="${lang === 'he' ? 'he_IL' : 'en_US'}">
<meta name="twitter:card" content="summary_large_image">
<meta name="twitter:title" content="${esc(title)}">
<meta name="twitter:description" content="${esc(desc)}">
<meta name="twitter:image" content="${esc(image)}">
<meta http-equiv="refresh" content="0; url=${esc(to)}">
<script>location.replace(${JSON.stringify(to)})</script>
</head>
<body style="font-family:system-ui;text-align:center;padding:40px"><a href="${esc(to)}">${esc(T.go)}</a></body>
</html>`
  res.setHeader('content-type', 'text/html; charset=utf-8')
  res.setHeader('cache-control', 'public, max-age=300')
  return res.status(200).send(html)
}
