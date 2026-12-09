import http from 'node:http'
import process from 'node:process'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'
import { defineConfig, loadEnv } from 'vite'

// The site's own address, for the link preview of the home page (WhatsApp, Facebook… need a full
// https:// address for the picture): VITE_SITE_URL if set, otherwise Vercel's production address.
function siteUrlPlugin(env) {
  const vercel = process.env.VERCEL_PROJECT_PRODUCTION_URL
  const url = (env.VITE_SITE_URL || (vercel ? `https://${vercel}` : '')).trim().replace(/\/+$/, '')
  return {
    name: 'site-url',
    transformIndexHtml: (html) => html.replaceAll('%SITE_URL%', url),
  }
}

// When the API is on another address (VITE_API_URL, e.g. Render), the browser starts connecting to it
// while the page's code is still downloading, so the invitation's details arrive sooner
function apiPreconnectPlugin(env) {
  let origin = ''
  try {
    origin = env.VITE_API_URL ? new URL(env.VITE_API_URL).origin : ''
  } catch {
    origin = ''
  }
  return {
    name: 'api-preconnect',
    transformIndexHtml: (html) => (origin ? html.replace('</title>', `</title>\n    <link rel="preconnect" href="${origin}" crossorigin />`) : html),
  }
}

// https://vite.dev/config/
export default defineConfig(({ mode }) => ({
  plugins: [react(), tailwindcss(), siteUrlPlugin(loadEnv(mode, process.cwd(), 'VITE_')), apiPreconnectPlugin(loadEnv(mode, process.cwd(), 'VITE_'))],
  server: {
    // Calls to /api/... from the React app are forwarded to the Express server,
    // so the client can use relative URLs like fetch("/api/auth/login").
    // (the browser tests in e2e/ run their own API on another port: VITE_API_PROXY)
    // A fresh connection per request: reusing an idle one the API had just closed made the
    // occasional request fail with ECONNRESET (worked on the second try).
    proxy: {
      '/api': {
        target: process.env.VITE_API_PROXY || 'http://localhost:5000',
        changeOrigin: true,
        agent: new http.Agent({ keepAlive: false }),
      },
    },
  },
}))
