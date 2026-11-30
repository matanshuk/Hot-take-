import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './index.css'
import App from './App.tsx'

import { DIR, LANG, t } from './lib/i18n'

document.documentElement.lang = LANG
document.documentElement.dir = DIR
document.title = t('שנוי במחלוקת')

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
)
