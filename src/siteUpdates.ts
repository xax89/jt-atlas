// A returning tab can be restored without a document request. Only a pristine
// public map can be replaced safely. A blurred editor can still have drafts or
// pending writes, so once the reader interacts we wait for normal navigation.
export function watchSiteUpdates(page: Window) {
  const { location, document, navigator } = page
  const { hash, search } = location
  if (search || (hash && !/^#(?:place|event)=[\w%.-]+$/.test(hash))) return
  const entry = document.querySelector<HTMLScriptElement>('script[type="module"][src^="./assets/index-"]')?.src
  if (!entry) return

  const stop = new AbortController()
  const { signal } = stop
  const active = () =>
    !signal.aborted &&
    document.visibilityState === 'visible' &&
    navigator.onLine &&
    location.hash === hash &&
    !location.search
  let checking = false
  const check = async () => {
    if (checking || !active()) return
    checking = true
    try {
      // Check the public entry point without sending the reader's route.
      const response = await page.fetch('./index.html?check', {
        cache: 'no-store',
        credentials: 'omit',
        referrerPolicy: 'no-referrer',
        redirect: 'error',
        signal,
      })
      if (!response.ok) return
      const next = (await response.text()).match(/<script\b[^>]*\bsrc="\.\/assets\/(index-[\w-]+)\.js"/)?.[1]
      if (next && !entry.endsWith('/' + next + '.js') && active()) {
        stop.abort()
        location.replace(location.pathname + '?v=' + next + hash)
      }
    } catch {
      // Disconnected or interrupted. Keep the current page intact.
    } finally {
      checking = false
    }
  }
  for (const event of ['pointerdown', 'keydown', 'input', 'click', 'wheel', 'hashchange', 'popstate'])
    page.addEventListener(event, () => stop.abort(), { signal, capture: true, passive: true })
  page.addEventListener('online', check, { signal })
  page.addEventListener('pageshow', (event) => {
    if (event.persisted) void check()
  }, { signal })
  document.addEventListener('visibilitychange', check, { signal })
  // GitHub Pages may serve a previously cached document on a fresh visit.
  void check()
}
