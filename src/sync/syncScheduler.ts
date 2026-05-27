export type SyncSchedulerStatus = {
  state: 'idle' | 'syncing' | 'error'
  error?: string
}

let worker: Worker | null = null
let status: SyncSchedulerStatus = { state: 'idle' }
const listeners = new Set<(next: SyncSchedulerStatus) => void>()

const broadcastStatus = (next: SyncSchedulerStatus) => {
  status = next
  for (const listener of listeners) {
    listener(status)
  }
}

export const startSyncScheduler = () => {
  if (worker) {
    return
  }

  worker = new Worker(new URL('./sync-worker.ts', import.meta.url), {
    type: 'module',
  })

  worker.addEventListener('message', (event: MessageEvent) => {
    if (event.data?.type === 'SYNC_STATUS') {
      broadcastStatus(event.data.payload as SyncSchedulerStatus)
    }
  })

  worker.addEventListener('error', (event) => {
    broadcastStatus({
      state: 'error',
      error: event.message || 'Sync worker crashed',
    })
  })
}

export const requestManualSync = () => {
  worker?.postMessage({ type: 'TRIGGER_SYNC' })
}

export const subscribeSyncStatus = (
  listener: (next: SyncSchedulerStatus) => void,
) => {
  listeners.add(listener)
  listener(status)

  return () => {
    listeners.delete(listener)
  }
}
