import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { BrowserRouter } from 'react-router-dom'
import { HelmetProvider } from 'react-helmet-async'
import './index.css'
import './styles/microinteractions.css'
import './styles/transitions.css'
import App from './App.jsx'

/* 公開で部品の名前が変わった後、開いたままの画面が古い部品を読もうとしたら1回だけ開き直す */
window.addEventListener('vite:preloadError', (event) => {
  try {
    if (Date.now() - Number(sessionStorage.getItem('ww_reload_at') || 0) < 60000) return;
    sessionStorage.setItem('ww_reload_at', String(Date.now()));
    event.preventDefault();
    window.location.reload();
  } catch { /* 印を残せない時は、くり返しを避けるため開き直さない */ }
})

// createRoot owns #root, not the static metadata emitted into <head>.
// Hand off only route-specific entries; keep site identity, card defaults and analytics.
const routeTags = [
  'title', 'link[rel="canonical"]', 'meta[name="description"]', 'meta[name="robots"]',
  ...['title', 'description', 'url', 'image'].map((k) => `meta[property="og:${k}"]`),
  ...['title', 'description'].map((k) => `meta[name="twitter:${k}"]`),
]
// On a direct 404 the lazy client page may still be loading. Keep its exact
// server node until React commits its own noindex or the new page's canonical.
const server404 = document.head.querySelector('meta[name="robots"][content="noindex"]')
document.head.querySelectorAll(routeTags.join(',')).forEach((tag) => {
  if (tag !== server404) tag.remove()
})
if (server404) {
  const handoff = new MutationObserver(() => {
    const hasClient404 = [...document.head.querySelectorAll('meta[name="robots"][content="noindex"]')]
      .some((tag) => tag !== server404)
    if (hasClient404 || document.head.querySelector('link[rel="canonical"]')) {
      handoff.disconnect()
      server404.remove()
    }
  })
  handoff.observe(document.head, { childList: true })
}
const routeSchemas = new Set(['VideoGame', 'BreadcrumbList', 'FAQPage'])
document.head.querySelectorAll('script[type="application/ld+json"]').forEach((tag) => {
  try {
    if (routeSchemas.has(JSON.parse(tag.textContent)['@type'])) tag.remove()
  } catch { /* Leave unrecognised metadata untouched. */ }
})

createRoot(document.getElementById('root')).render(
  <StrictMode>
    <HelmetProvider>
      <BrowserRouter>
        <App />
      </BrowserRouter>
    </HelmetProvider>
  </StrictMode>,
)
