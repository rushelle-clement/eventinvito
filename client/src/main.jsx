import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { BrowserRouter } from 'react-router-dom'
import './index.css'
import App from './App.jsx'
import { AuthProvider } from './context/AuthContext.jsx'
import { startEarlyInvite } from './lib/earlyInvite'

// A guest's link: ask for the invitation now, while the page's code is still downloading
startEarlyInvite()

// After a deploy, a page opened earlier asks for the old build's files, which are gone: instead of
// a white page, reload once to get the new build (at most once a minute, so it can never loop)
window.addEventListener('vite:preloadError', (event) => {
  try {
    const last = Number(sessionStorage.getItem('ei-reloaded-at')) || 0
    if (Date.now() - last < 60000) return
    sessionStorage.setItem('ei-reloaded-at', String(Date.now()))
  } catch {
    // no storage (private mode in some browsers): still reload, the browser's own cache stops a loop
  }
  event.preventDefault()
  window.location.reload()
})

createRoot(document.getElementById('root')).render(
  <StrictMode>
    <BrowserRouter>
      <AuthProvider>
        <App />
      </AuthProvider>
    </BrowserRouter>
  </StrictMode>,
)
