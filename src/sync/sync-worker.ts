/// <reference lib="webworker" />

import { DAILY_SYNC_INTERVAL_MS } from '../config.ts'
import { runFullRefreshSync } from './syncService.ts'

declare const self: DedicatedWorkerGlobalScope

let syncInProgress = false

const sendStatus = (
  status: { state: 'idle' | 'syncing' | 'error'; error?: string },
) => {
  self.postMessage({
    type: 'SYNC_STATUS',
    payload: status,
  })
}

const runSync = async () => {
  if (syncInProgress) {
    return
  }

  syncInProgress = true
  sendStatus({ state: 'syncing' })

  try {
    await runFullRefreshSync()
    sendStatus({ state: 'idle' })
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Sync failed'
    sendStatus({ state: 'error', error: message })
  } finally {
    syncInProgress = false
  }
}

self.addEventListener('message', (event: MessageEvent) => {
  if (event.data?.type === 'TRIGGER_SYNC') {
    void runSync()
  }
})

void runSync()
setInterval(() => {
  void runSync()
}, DAILY_SYNC_INTERVAL_MS)

export {}
