# Self-Service Offline POC

Offline-first internal web application prototype built with React + Vite.

This POC now supports two backend providers:
- `dummy`: imports data from JSONPlaceholder for a working demo.
- `real`: calls your real API endpoint contract.

Provider selection is environment-driven so you can switch without code changes.

## Quick Start

Install dependencies:

```bash
npm install
```

Run with dummy backend (default):

```bash
npm run dev
```

Run with explicit dummy config:

```bash
VITE_API_PROVIDER=dummy npm run dev
```

Run with a local JSONPlaceholder-compatible API:

```bash
npm run dummy-api
```

In a second terminal:

```bash
VITE_API_PROVIDER=dummy VITE_DUMMY_API_BASE_URL=http://127.0.0.1:3001 npm run dev
```

Run with real API:

```bash
VITE_API_PROVIDER=real VITE_API_BASE_URL=https://your-api-host npm run dev
```

Build:

```bash
npm run build
```

Preview the production build locally:

```bash
npm run preview
```

## Environment Variables

- `VITE_API_PROVIDER`
  - `dummy` (default)
  - `real`
- `VITE_API_BASE_URL`
  - Used by real provider.
  - Default: `/api`
- `VITE_DUMMY_API_BASE_URL`
  - Used by dummy provider.
  - Default: `https://jsonplaceholder.typicode.com`
  - Local example: `http://127.0.0.1:3001`
- `VITE_DUMMY_RESOURCE`
  - JSONPlaceholder resource for POC import.
  - Default: `posts`
- `VITE_DUMMY_CHUNK_SIZE`
  - Simulated pagination chunk size.
  - Default: `10`

## Data Import Behavior

For local testing, this repo includes seed data at `mock/jsonplaceholder/db.json` and serves it through `json-server`.

Dummy provider maps JSONPlaceholder posts into local records:
- Record id: `post_<id>`
- Payload: `userId`, `title`, `body`, and provider metadata
- Sync uses chunked cursor simulation so the same full-refresh loop is exercised.

Real provider keeps the existing dataset contract:

```ts
type DatasetChunkResponse = {
  items: Array<{
    id: string
    payload: Record<string, unknown>
    syncedAt: number
  }>
  nextCursor: string | null
  datasetVersion: string
}
```

## Implementation Notes

- IndexedDB is the source of truth for UI reads.
- Sync writes to staging tables and swaps into active records.
- A dedicated worker orchestrates refresh and retry logic.
- Service worker caches the app shell and discovered built JS/CSS assets for offline boot.

## Offline Behavior

The app is designed to keep working with the latest successfully synced data even when there is no network connection.

Expected behavior offline:
- The app shell should still open from cache.
- IndexedDB data from the last successful sync should still render.
- New sync attempts should fail gracefully without clearing existing data.

Recommended offline test flow:

```bash
npm run build
npm run preview
```

Then:
- Open the preview URL while online.
- Run a manual sync once.
- Disconnect the network or use the browser's offline mode.
- Reopen the app and verify the cached UI loads and the previously synced records are still visible.
