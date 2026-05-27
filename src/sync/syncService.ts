import { fetchDatasetChunk } from '../api.ts'
import { MAX_SYNC_RETRIES } from '../config.ts'
import { db, type CompanyRecord } from '../db.ts'

const delay = (ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms))

const setMeta = async (
  status: 'idle' | 'syncing' | 'error',
  options?: Partial<{
    retryCount: number
    lastError: string | null
    lastSuccessfulSync: number | null
    datasetVersion: string | null
  }>,
) => {
  const currentMeta =
    (await db.syncMeta.get('primary')) ?? {
      key: 'primary' as const,
      lastSuccessfulSync: null,
      currentStatus: 'idle' as const,
      retryCount: 0,
      lastError: null,
      datasetVersion: null,
    }

  await db.syncMeta.put({
    ...currentMeta,
    currentStatus: status,
    retryCount: options?.retryCount ?? currentMeta.retryCount,
    lastError: options?.lastError ?? currentMeta.lastError,
    lastSuccessfulSync: options?.lastSuccessfulSync ?? currentMeta.lastSuccessfulSync,
    datasetVersion: options?.datasetVersion ?? currentMeta.datasetVersion,
  })
}

const copyStagingToActive = async () => {
  const stagedRecords = await db.stagingRecords.toArray()

  await db.transaction('rw', db.records, db.stagingRecords, async () => {
    await db.records.clear()
    if (stagedRecords.length > 0) {
      await db.records.bulkPut(stagedRecords)
    }
    await db.stagingRecords.clear()
  })
}

export const runFullRefreshSync = async () => {
  await setMeta('syncing', { lastError: null })

  let cursor: string | null = null
  let datasetVersion: string | null = null

  try {
    await db.stagingRecords.clear()

    while (true) {
      const chunk = await fetchDatasetChunk(cursor)
      datasetVersion = chunk.datasetVersion

      const normalizedChunk: CompanyRecord[] = chunk.items.map((record) => ({
        ...record,
        syncedAt: Date.now(),
      }))

      if (normalizedChunk.length > 0) {
        await db.stagingRecords.bulkPut(normalizedChunk)
      }

      if (!chunk.nextCursor) {
        break
      }

      cursor = chunk.nextCursor
    }

    await copyStagingToActive()

    await setMeta('idle', {
      lastError: null,
      retryCount: 0,
      lastSuccessfulSync: Date.now(),
      datasetVersion,
    })

    await db.syncLogs.add({
      id: crypto.randomUUID(),
      createdAt: Date.now(),
      level: 'info',
      message: 'Full refresh sync completed successfully',
    })

    return
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Unknown sync error'

    const existing = await db.syncMeta.get('primary')
    const nextRetryCount = (existing?.retryCount ?? 0) + 1

    await setMeta('error', {
      retryCount: nextRetryCount,
      lastError: message,
    })

    await db.syncLogs.add({
      id: crypto.randomUUID(),
      createdAt: Date.now(),
      level: 'error',
      message,
    })

    if (nextRetryCount < MAX_SYNC_RETRIES) {
      const retryDelay = Math.min(30_000, 2 ** nextRetryCount * 1_000)
      await delay(retryDelay)
      await runFullRefreshSync()
      return
    }

    throw error
  }
}
