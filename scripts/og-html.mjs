// After the build: dist/he.html carries the Hebrew link preview, dist/en.html the English one.
// vercel.json serves en.html for /?lang=en and he.html for every other visit to /. There is no index.html on
// purpose: Vercel serves a real file before any rewrite, so an index.html would always win.
import fs from 'node:fs'
const f = 'dist/index.html'
const src = fs.readFileSync(f, 'utf8')
const tags = (l) => {
  const he = l === 'he'
  const title = he ? 'שנוי במחלוקת · על מה אתם באמת לא מסכימים?' : 'Hot Take · What do you and your friends really disagree on?'
  const desc = he ? 'עונים על כמה דילמות מהבטן ורואים כמה אנשים איתכם. אחר כך מאתגרים חבר.' : 'Answer a few hot takes from the gut, see how many people side with you, then challenge a friend.'
  return [
    `<meta name="description" content="${desc}">`,
    `<meta property="og:type" content="website">`,
    `<meta property="og:site_name" content="${he ? 'שנוי במחלוקת' : 'Hot Take'}">`,
    `<meta property="og:title" content="${title}">`,
    `<meta property="og:description" content="${desc}">`,
    `<meta property="og:image" content="https://hot-take-jade.vercel.app/og-${l}.png">`,
    `<meta property="og:image:width" content="1200">`,
    `<meta property="og:image:height" content="630">`,
    `<meta property="og:locale" content="${he ? 'he_IL' : 'en_US'}">`,
    `<meta name="twitter:card" content="summary_large_image">`,
    `<meta name="twitter:image" content="https://hot-take-jade.vercel.app/og-${l}.png">`,
  ].join('\n    ')
}
const put = (html, l) => html.replace('</title>', '</title>\n    ' + tags(l))
fs.writeFileSync('dist/he.html', put(src, 'he'))
fs.unlinkSync(f)
fs.writeFileSync('dist/en.html', put(src.replace('<html lang="he" dir="rtl">', '<html lang="en" dir="ltr">').replace('<title>שנוי במחלוקת</title>', '<title>Hot Take</title>'), 'en'))
console.log('og tags: he.html, en.html')
