import React from 'react'
import ReactDOM from 'react-dom/client'
import App from './App.jsx'
import './index.css'
import { clearSession } from './utils/auth'

// Le serveur refuse la session (401 : compte supprime, token invalide) alors
// que le token local n'est pas encore expire : sans cela toutes les pages
// affichaient des tableaux vides et des zeros, sans jamais deconnecter.
const fetchNatif = window.fetch.bind(window)
window.fetch = async (...args) => {
  const reponse = await fetchNatif(...args)
  if (reponse.status === 401) {
    const url = typeof args[0] === 'string' ? args[0] : args[0]?.url || ''
    const apiUrl = import.meta.env.VITE_APP_API_BASE_URL || ''
    const versNotreApi = apiUrl ? url.startsWith(apiUrl) : url.includes('/api/')
    if (versNotreApi && !url.includes('/api/user/login')) {
      clearSession()
      if (window.location.pathname !== '/') window.location.href = '/'
    }
  }
  return reponse
}

ReactDOM.createRoot(document.getElementById('root')).render(
  <React.StrictMode>
    <App />
  </React.StrictMode>
)
