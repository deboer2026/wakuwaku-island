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

createRoot(document.getElementById('root')).render(
  <StrictMode>
    <HelmetProvider>
      <BrowserRouter>
        <App />
      </BrowserRouter>
    </HelmetProvider>
  </StrictMode>,
)
