import {
  API_PROVIDER,
  API_TIMEOUT_MS,
  DATASET_ENDPOINT,
  DUMMY_API_BASE_URL,
  DUMMY_CHUNK_SIZE,
  DUMMY_RESOURCE,
} from './config.ts'
import type { CompanyRecord } from './db.ts'

export type DatasetChunkResponse = {
  items: CompanyRecord[]
  nextCursor: string | null
  datasetVersion: string
}

type JsonPlaceholderPost = {
  id: number
  userId: number
  title: string
  body: string
}

const withTimeout = async (
  url: string,
  timeoutMs: number,
  init?: RequestInit,
) => {
  const controller = new AbortController()
  const timeoutId = globalThis.setTimeout(() => {
    controller.abort()
  }, timeoutMs)

  try {
    return await fetch(url, {
      method: 'GET',
      headers: {
        Accept: 'application/json',
      },
      ...init,
      signal: controller.signal,
    })
  } finally {
    globalThis.clearTimeout(timeoutId)
  }
}

const normalizeCompanyRecord = (input: {
  id: string
  payload: Record<string, unknown>
}): CompanyRecord => ({
  id: input.id,
  payload: input.payload,
  syncedAt: Date.now(),
})

const fetchFromRealApi = async (
  cursor: string | null,
): Promise<DatasetChunkResponse> => {
  const url = new URL(DATASET_ENDPOINT, globalThis.location.origin)

  if (cursor) {
    url.searchParams.set('cursor', cursor)
  }

  const response = await withTimeout(url.toString(), API_TIMEOUT_MS, {
    credentials: 'include',
  })

  if (!response.ok) {
    throw new Error(`Dataset request failed: ${response.status}`)
  }

  const data = (await response.json()) as DatasetChunkResponse

  if (!Array.isArray(data.items) || typeof data.datasetVersion !== 'string') {
    throw new Error('Invalid dataset response payload')
  }

  return {
    ...data,
    items: data.items.map((record) =>
      normalizeCompanyRecord({
        id: record.id,
        payload: record.payload,
      }),
    ),
  }
}

const fetchFromDummyApi = async (
  cursor: string | null,
): Promise<DatasetChunkResponse> => {
  const url = `${DUMMY_API_BASE_URL}/${DUMMY_RESOURCE}`
  const response = await withTimeout(url, API_TIMEOUT_MS, {
    credentials: 'omit',
  })

  if (!response.ok) {
    throw new Error(`Dummy dataset request failed: ${response.status}`)
  }

  const posts = (await response.json()) as JsonPlaceholderPost[]

  if (!Array.isArray(posts)) {
    throw new Error('Invalid dummy dataset response payload')
  }

  const offset = cursor ? Number(cursor) : 0
  const safeOffset = Number.isFinite(offset) && offset >= 0 ? offset : 0
  const slice = posts.slice(safeOffset, safeOffset + DUMMY_CHUNK_SIZE)
  const nextOffset = safeOffset + DUMMY_CHUNK_SIZE
  const nextCursor = nextOffset < posts.length ? String(nextOffset) : null

  return {
    items: slice.map((post) =>
      normalizeCompanyRecord({
        id: `post_${post.id}`,
        payload: {
          source: 'jsonplaceholder',
          userId: post.userId,
          title: post.title,
          body: post.body,
        },
      }),
    ),
    nextCursor,
    datasetVersion: 'jsonplaceholder-posts-v1',
  }
}

export const fetchDatasetChunk = async (cursor: string | null): Promise<DatasetChunkResponse> => {
  if (API_PROVIDER === 'dummy') {
    return fetchFromDummyApi(cursor)
  }

  return fetchFromRealApi(cursor)
}
