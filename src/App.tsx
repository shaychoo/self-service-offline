import { useEffect, useState } from 'react'
import './App.css'
import { db, type CompanyRecord, type SyncMeta } from './db.ts'
import { API_PROVIDER } from './config.ts'
import {
  requestManualSync,
  subscribeSyncStatus,
  type SyncSchedulerStatus,
} from './sync/syncScheduler.ts'

function App() {
  const [recordCount, setRecordCount] = useState(0)
  const [previewRecords, setPreviewRecords] = useState<CompanyRecord[]>([])
  const [syncMeta, setSyncMeta] = useState<SyncMeta | null>(null)
  const [schedulerStatus, setSchedulerStatus] = useState<SyncSchedulerStatus>({
    state: 'idle',
  })

  useEffect(() => {
    let disposed = false

    const refresh = async () => {
      const [count, meta, firstRecords] = await Promise.all([
        db.records.count(),
        db.syncMeta.get('primary'),
        db.records.orderBy('id').limit(10).toArray(),
      ])

      if (disposed) {
        return
      }

      setRecordCount(count)
      setSyncMeta(meta ?? null)
      setPreviewRecords(firstRecords)
    }

    const intervalId = window?.setInterval(refresh, 3000)
    void refresh()

    return () => {
      disposed = true
      window?.clearInterval(intervalId)
    }
  }, [])

  useEffect(() => subscribeSyncStatus(setSchedulerStatus), [])

  const lastSyncText = syncMeta?.lastSuccessfulSync
    ? new Date(syncMeta.lastSuccessfulSync).toLocaleString()
    : 'No successful sync yet'

  const syncStateText = (() => {
    if (schedulerStatus.state === 'syncing') {
      return 'Sync in progress'
    }

    if (schedulerStatus.state === 'error') {
      return schedulerStatus.error ?? 'Sync error'
    }

    return 'Idle'
  })()

  return (
    <main className="app-shell">
      <header>
        <h1>Self-Service Offline</h1>
        <p>Local-first application shell with background sync infrastructure.</p>
        <p>Active data provider: {API_PROVIDER}</p>
      </header>

      <section className="card-grid">
        <article className="card">
          <h2>Data Snapshot</h2>
          <p className="value">{recordCount.toLocaleString()}</p>
          <p className="meta">Records currently available in local IndexedDB.</p>
        </article>

        <article className="card">
          <h2>Sync Status</h2>
          <p className="value">{syncStateText}</p>
          <p className="meta">Last successful sync: {lastSyncText}</p>
        </article>
      </section>

      <section className="actions">
        <button
          type="button"
          onClick={() => requestManualSync()}
          disabled={schedulerStatus.state === 'syncing'}
        >
          {schedulerStatus.state === 'syncing' ? 'Syncing...' : 'Run Manual Sync'}
        </button>
      </section>

      <section className="table-section">
        <h2>First 10 Records</h2>
        <div className="table-wrap">
          <table>
            <thead>
              <tr>
                <th>ID</th>
                <th>Synced At</th>
                <th>Payload Preview</th>
              </tr>
            </thead>
            <tbody>
              {previewRecords.length === 0 ? (
                <tr>
                  <td colSpan={3}>No records yet. Run sync to load data.</td>
                </tr>
              ) : (
                previewRecords.map((record) => (
                  <tr key={record.id}>
                    <td>{record.id}</td>
                    <td>{new Date(record.syncedAt).toLocaleString()}</td>
                    <td>
                      {typeof record.payload.title === 'string'
                        ? record.payload.title
                        : JSON.stringify(record.payload).slice(0, 80)}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </section>
    </main>
  )
}

export default App
