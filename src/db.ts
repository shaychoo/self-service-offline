import Dexie, { type Table } from 'dexie'

export type CompanyRecord = {
  id: string
  payload: Record<string, unknown>
  syncedAt: number
}

export type SyncMeta = {
  key: 'primary'
  lastSuccessfulSync: number | null
  currentStatus: 'idle' | 'syncing' | 'error'
  retryCount: number
  lastError: string | null
  datasetVersion: string | null
}

export type SyncLog = {
  id: string
  createdAt: number
  level: 'info' | 'error'
  message: string
}

class SelfServiceDatabase extends Dexie {
  records!: Table<CompanyRecord, string>
  stagingRecords!: Table<CompanyRecord, string>
  syncMeta!: Table<SyncMeta, string>
  syncLogs!: Table<SyncLog, string>

  constructor() {
    super('self-service-offline')

    this.version(1).stores({
      records: 'id, syncedAt',
      stagingRecords: 'id, syncedAt',
      syncMeta: 'key',
      syncLogs: 'id, createdAt, level',
    })
  }
}

export const db = new SelfServiceDatabase()

export const initializeDatabase = async () => {
  await db.open()

  const existingMeta = await db.syncMeta.get('primary')
  if (!existingMeta) {
    await db.syncMeta.put({
      key: 'primary',
      lastSuccessfulSync: null,
      currentStatus: 'idle',
      retryCount: 0,
      lastError: null,
      datasetVersion: null,
    })
  }
}
