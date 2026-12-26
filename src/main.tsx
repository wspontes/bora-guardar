import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './index.css'
import App from './App.tsx'

// O root render será feito no App.tsx que já lida com auth check

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
)

// Register Service Worker for PWA after React is mounted
setTimeout(() => {
  if ('serviceWorker' in navigator) {
    navigator.serviceWorker.register('/service-worker.ts')
      .then((registration) => {
        console.log('Service Worker registrado com sucesso:', registration.scope)
      })
      .catch((error) => {
        console.error('Falha ao registrar Service Worker:', error)
      })
  }
}, 1000)