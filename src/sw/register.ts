export const registerServiceWorker = async () => {
  if (!('serviceWorker' in navigator)) {
    return
  }

  if (import.meta.env.DEV) {
    const registrations = await navigator.serviceWorker.getRegistrations()
    await Promise.all(registrations.map((registration) => registration.unregister()))

    const cacheKeys = await caches.keys()
    await Promise.all(cacheKeys.map((cacheKey) => caches.delete(cacheKey)))
    return
  }

  const registration = await navigator.serviceWorker.register('/sw.js')

  if (registration.installing || registration.waiting) {
    await navigator.serviceWorker.ready
  }

  const loadedAssetUrls = Array.from(
    document.querySelectorAll('script[src], link[rel="stylesheet"][href]'),
  )
    .map((element) => {
      if (element instanceof HTMLScriptElement) {
        return element.src
      }

      if (element instanceof HTMLLinkElement) {
        return element.href
      }

      return null
    })
    .filter((value): value is string => Boolean(value))

  const urlsToCache = [window.location.pathname, ...loadedAssetUrls]
  registration.active?.postMessage({
    type: 'CACHE_URLS',
    payload: urlsToCache,
  })
}
