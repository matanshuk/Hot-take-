// Turns dist/index.html into the artifact page format (no html/head/body wrapper).
import fs from 'node:fs'
const html = fs.readFileSync(fs.existsSync('dist/index.html') ? 'dist/index.html' : 'dist/he.html', 'utf8')
const styles = [...html.matchAll(/<style[^>]*>([\s\S]*?)<\/style>/g)].map((m) => m[1]).join('\n')
const scripts = [...html.matchAll(/<script type="module"[^>]*>([\s\S]*?)<\/script>/g)].map((m) => m[1])
if (!scripts.length) throw new Error('no script found')
const out = `<title>שנוי במחלוקת</title>
<meta name="claude:viewport-fit-sides" content="cover">
<style>${styles}</style>
<div id="root"></div>
<script type="module">${scripts.join('\n')}</script>
`
fs.writeFileSync(process.argv[2] || 'dist/artifact.html', out)
console.log('ok', out.length)
