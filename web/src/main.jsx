import React from 'react'
import ReactDOM from 'react-dom/client'
import { GoogleOAuthProvider } from '@react-oauth/google'
import App from './App'
import { initAnalytics } from './utils/analytics'
import './index.css'

const GOOGLE_CLIENT_ID = import.meta.env.VITE_GOOGLE_CLIENT_ID || ''

initAnalytics()

const rootEl = document.getElementById('root')
const appTree = (
  <React.StrictMode>
    <GoogleOAuthProvider clientId={GOOGLE_CLIENT_ID}>
      <App />
    </GoogleOAuthProvider>
  </React.StrictMode>
)

const normalizedPath = window.location.pathname.replace(/\/+$/, '') || '/'
const prerenderedPath = rootEl?.dataset?.prerenderedPath
const hasPrerenderedHtml =
  Boolean(rootEl) &&
  prerenderedPath === normalizedPath &&
  rootEl.innerHTML.trim().length > 0 &&
  rootEl.innerHTML.trim() !== '<!--app-html-->'

if (hasPrerenderedHtml) {
  ReactDOM.hydrateRoot(rootEl, appTree)
} else {
  ReactDOM.createRoot(rootEl).render(appTree)
}
