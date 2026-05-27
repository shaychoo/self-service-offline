import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './index.css'
import App from './App.tsx'
import { initializeDatabase } from './db.ts'
import { registerServiceWorker } from './sw/register.ts'
import { startSyncScheduler } from './sync/syncScheduler.ts'

const root = createRoot(document.getElementById('root')!)

const bootstrap = async () => {
  await initializeDatabase()
  await registerServiceWorker()
  startSyncScheduler()
}

root.render(
  <StrictMode>
    <App />
  </StrictMode>,
)

void bootstrap().catch((error) => {
  console.error('Application bootstrap failed:', error)
})
