export const API_PROVIDER =
	(import.meta.env.VITE_API_PROVIDER as 'dummy' | 'real' | undefined) ?? 'dummy'

export const API_BASE_URL = import.meta.env.VITE_API_BASE_URL ?? '/api'
export const DATASET_ENDPOINT = `${API_BASE_URL}/dataset`

export const DUMMY_API_BASE_URL =
	import.meta.env.VITE_DUMMY_API_BASE_URL ?? 'https://jsonplaceholder.typicode.com'
export const DUMMY_RESOURCE = import.meta.env.VITE_DUMMY_RESOURCE ?? 'posts'
export const DUMMY_CHUNK_SIZE = Math.max(
	1,
	Number(import.meta.env.VITE_DUMMY_CHUNK_SIZE ?? 10),
)

export const DAILY_SYNC_INTERVAL_MS = 24 * 60 * 60 * 1000
export const API_TIMEOUT_MS = 2 * 60 * 1000
export const MAX_SYNC_RETRIES = 3
