// A guest's invitation page (/i/<token>) asks the server for the invitation as soon as the site's
// first script runs, instead of after the page's own code has downloaded: on a slow phone
// connection that's a second or more sooner. GuestInvite picks the answer up (once).

import { api } from './api'

let early = null

export function startEarlyInvite() {
  const m = window.location.pathname.match(/^\/i\/([^/]+)\/?$/)
  if (!m) return
  const token = decodeURIComponent(m[1])
  const started = Date.now()
  // Keep the outcome (not a rejected promise), so an unused failure isn't reported as unhandled
  const outcome = api(`/invite/${encodeURIComponent(token)}`).then(
    (data) => ({ data }),
    (error) => ({ error }),
  )
  early = { token, started, outcome }
}

// The early request for this link, if there is one; null otherwise (then GuestInvite asks itself)
export function takeEarlyInvite(token) {
  if (!early || early.token !== token) return null
  const found = early
  early = null
  return found
}
