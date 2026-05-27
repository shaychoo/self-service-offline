const CACHE_NAME = 'self-service-offline-v2'
const CORE_FILES = ['/', '/index.html', '/manifest.webmanifest', '/favicon.svg']

const extractAssetUrls = (htmlText) => {
  const matches = htmlText.matchAll(/(?:src|href)=["']([^"']+)["']/g)
  const assetUrls = []

  for (const match of matches) {
    const assetUrl = match[1]

    if (!assetUrl.startsWith('/')) {
      continue
    }

    if (assetUrl.startsWith('/api/')) {
      continue
    }

    assetUrls.push(assetUrl)
  }

  return [...new Set(assetUrls)]
}

const installAppShell = async () => {
  const cache = await caches.open(CACHE_NAME)
  await Promise.allSettled(CORE_FILES.map((url) => cache.add(url)))

  const indexResponse = await fetch('/index.html', { cache: 'no-store' })
  const indexHtml = await indexResponse.text()
  const assetUrls = extractAssetUrls(indexHtml)

  if (assetUrls.length > 0) {
    await Promise.allSettled(assetUrls.map((url) => cache.add(url)))
  }
}

const readFromCache = async (request) => {
  const exact = await caches.match(request)
  if (exact) {
    return exact
  }

  const byPathname = await caches.match(new URL(request.url).pathname)
  if (byPathname) {
    return byPathname
  }

  return caches.match(request, { ignoreSearch: true })
}

const cacheFirst = async (request) => {
  const cached = await readFromCache(request)
  if (cached) {
    return cached
  }

  try {
    const networkResponse = await fetch(request)

    if (networkResponse.ok) {
      const cache = await caches.open(CACHE_NAME)
      await cache.put(request, networkResponse.clone())
    }

    return networkResponse
  } catch {
    const fallback = await readFromCache(request)
    if (fallback) {
      return fallback
    }

    // Return an explicit offline response instead of throwing, to avoid blank screens.
    return new Response('', { status: 503, statusText: 'Offline and not cached' })
  }
}

const navigationFallback = async (request) => {
  try {
    const networkResponse = await fetch(request)

    if (networkResponse.ok) {
      const cache = await caches.open(CACHE_NAME)
      await cache.put('/index.html', networkResponse.clone())
    }

    return networkResponse
  } catch {
    return (
      (await caches.match('/index.html')) ||
      (await caches.match('/')) ||
      new Response('Offline', { status: 503, statusText: 'Offline' })
    )
  }
}

const cacheExplicitUrls = async (urls) => {
  const cache = await caches.open(CACHE_NAME)
  const sameOriginUrls = urls.filter((url) => {
    try {
      return new URL(url, self.location.origin).origin === self.location.origin
    } catch {
      return false
    }
  })

  if (sameOriginUrls.length > 0) {
    await cache.addAll([...new Set(sameOriginUrls)])
  }
}

self.addEventListener('install', (event) => {
  event.waitUntil(installAppShell())
  self.skipWaiting()
})

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys().then((keys) =>
      Promise.all(
        keys
          .filter((key) => key !== CACHE_NAME)
          .map((key) => caches.delete(key)),
      ),
    ),
  )

  self.clients.claim()
})

self.addEventListener('fetch', (event) => {
  const requestUrl = new URL(event.request.url)

  if (requestUrl.origin !== self.location.origin) {
    return
  }

  if (requestUrl.pathname.startsWith('/api/')) {
    event.respondWith(fetch(event.request))
    return
  }

  if (event.request.mode === 'navigate') {
    event.respondWith(navigationFallback(event.request))
    return
  }

  event.respondWith(cacheFirst(event.request))
})

self.addEventListener('message', (event) => {
  if (event.data?.type !== 'CACHE_URLS') {
    return
  }

  event.waitUntil(cacheExplicitUrls(event.data.payload || []))
})
