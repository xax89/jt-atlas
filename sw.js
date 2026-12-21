// JT Atlas · public offline reader
(function service(manifest) {
  const root = new URL(self.registration.scope)
  const local = ['localhost', '127.0.0.1', '[::1]'].includes(root.hostname)
  if (
    root.origin !== self.location.origin ||
    !(root.pathname === '/jt-atlas/' || (local && root.pathname === '/'))
  )
    return

  const prefix = 'jt-atlas:public:v1:' + root.pathname + ':'
  const catalog = prefix + 'catalog'
  const url = (path) => new URL(path, root).href
  const marker = url('__offline_public__')
  const parts = ['政治', '經濟', '社會']
  const pack = (version) => prefix + 'files:' + version
  const get = async () => (await caches.match(marker, { cacheName: catalog }))?.json()
  async function put(record) {
    const cache = await caches.open(catalog)
    await cache.put(
      marker,
      new Response(JSON.stringify(record), { headers: { 'Content-Type': 'application/json' } }),
    )
  }
  async function inspect() {
    const saved = await get()
    if (!saved) return
    const cache = await caches.open(pack(saved.version))
    const names = new Set((await cache.keys()).map((request) => request.url))
    return { ...saved, complete: saved.files.every((path) => names.has(url(path))) }
  }

  // The active version changes only after all public files have passed integrity checks.
  async function install(sections, previous) {
    const id = pack(manifest.version)
    const destination = await caches.open(id)
    const old = previous ? pack(previous.version) : ''
    try {
      for (const file of manifest.files) {
        const path = url(file.name)
        if (old) {
          const cached = await caches.match(path, { cacheName: old })
          if (cached && previous.hashes?.[file.name] === file.hash) {
            if (old !== id) await destination.put(path, cached)
            continue
          }
        }
        const response = await fetch(path, {
          mode: 'same-origin',
          credentials: 'omit',
          cache: 'no-store',
          redirect: 'error',
          referrerPolicy: 'no-referrer',
        })
        if (!response.ok || response.status !== 200 || response.redirected) throw Error('download')
        const digest = new Uint8Array(
          await crypto.subtle.digest('SHA-256', await response.clone().arrayBuffer()),
        )
        const hash = Array.from(digest, (byte) => byte.toString(16).padStart(2, '0')).join('')
        if (hash !== file.hash) throw Error('integrity')
        await destination.put(path, response)
      }
      await put({
        sections,
        version: manifest.version,
        size: manifest.size,
        files: manifest.files.map((file) => file.name),
        hashes: Object.fromEntries(manifest.files.map((file) => [file.name, file.hash])),
      })
    } catch (err) {
      if (id !== old) await caches.delete(id)
      throw err
    }
    if (old && old !== id) await caches.delete(old)
  }

  let requests = Promise.resolve()
  async function handle({ command, section }) {
    const state = await inspect()
    if (command === 'remove' || command === 'save') {
      const target = section === '全部' ? parts : parts.filter((p) => p === section)
      if (!target.length) throw Error('invalid')
      const selected = new Set(state?.sections || [])
      for (const p of target) command === 'save' ? selected.add(p) : selected.delete(p)
      const sections = parts.filter((p) => selected.has(p))
      if (!sections.length) {
        // Keep sibling GitHub Pages projects and private storage untouched.
        for (const name of await caches.keys()) {
          if (name.startsWith(prefix + 'files:')) await caches.delete(name)
        }
        await caches.delete(catalog)
      } else if (command === 'remove' || (state?.complete && state.version === manifest.version)) {
        await put({ ...state, sections })
      } else {
        await install(sections, state)
      }
    } else if (command === 'update' && state && (!state.complete || state.version !== manifest.version)) {
      await install(state.sections, state)
    }
    const after = command === 'status' ? state : await inspect()
    return {
      version: manifest.version,
      size: manifest.size,
      sections: after?.sections || [],
      savedVersion: after?.version || '',
      savedSize: after?.size || 0,
      complete: !!after?.complete,
    }
  }

  self.addEventListener('install', (event) => event.waitUntil(self.skipWaiting()))
  self.addEventListener('activate', (event) => event.waitUntil(self.clients.claim()))
  self.addEventListener('message', (event) => {
    const port = event.ports[0]
    if (!port || !event.source?.url?.startsWith(root.href) || event.data?.type !== 'jt-atlas-public') return
    const run = async () => {
      try {
        port.postMessage(await handle(event.data))
      } catch (err) {
        port.postMessage({
          error:
            err?.name === 'QuotaExceededError'
              ? 'quota'
              : err?.message === 'integrity'
                ? 'integrity'
                : 'download',
        })
      }
    }
    requests = requests.then(run, run)
    event.waitUntil(requests)
  })
  self.addEventListener('fetch', (event) => {
    const req = event.request
    if (
      req.method !== 'GET' ||
      !req.url.startsWith(root.href) ||
      req.headers.has('authorization') ||
      req.headers.has('range') ||
      req.url.includes('?')
    )
      return
    const parsed = new URL(req.url)
    if (
      parsed.hash &&
      !/^#(?:(?:place|event)=[^&;=]+|page=[0-9]{1,3}|pages|charts(?:=[0-9]{1,3})?)$/.test(parsed.hash)
    )
      return
    const path = parsed.pathname.slice(root.pathname.length) || 'index.html'
    // Only same-origin public shell assets are eligible. OAuth callbacks bypass this handler.
    if (
      !manifest.files.some((file) => file.name === path) &&
      !/^assets\/[A-Za-z0-9_.-]+\.(js|css|woff2?|png|svg|webp)$/.test(path)
    )
      return
    event.respondWith(
      (async () => {
        try {
          const saved = await get()
          if (saved?.files.includes(path)) {
            const response = await caches.match(url(path), { cacheName: pack(saved.version) })
            if (response) return response
          }
        } catch {
          /* Network remains usable if local storage has been revoked. */
        }
        return fetch(req)
      })(),
    )
  })
})({"version":"0e8d0463dd523e3a","size":2110328,"files":[{"name":"index.html","hash":"f89b10ee1c40bdfb6939e82789c8b1a6cab03cbed958fdf477a4d92a5a9a99d6","bytes":862},{"name":"manifest.webmanifest","hash":"d9e0b1e714adb3deac5fb9e8cca762efc89296ec82967280d5a39cd9ec4782ff","bytes":325},{"name":"privacy.html","hash":"1ed3ac3444525217a75105d4d35eb58fbbc7093c2469fc7aebbd98ab39b7c848","bytes":4743},{"name":"icon.svg","hash":"21859196251479eb61e0897c78fbcf394ef07565117646951ee14b9f5960f7dc","bytes":428},{"name":"icon-192.png","hash":"80112f725882809b1fd22be4d95c4cdfe6e48b8d192ca4d4e509f8168046571a","bytes":7093},{"name":"icon-512.png","hash":"d8911d9304d5f12c151de14543d728fe2c6b1ae82369d6a046f1653d1e0dcd4d","bytes":21130},{"name":"world.json","hash":"04342cdc1e3016bcd7db1630de95684d67b79fe3c8c460321e87aef469502394","bytes":756420},{"name":"world-atlas-license.txt","hash":"8048290dfdb6e83fbed17e8985c8cfc4ce9da9b842642f3d3e497280790cfa31","bytes":734},{"name":"assets/edition-2020-D58k4yBT.js","hash":"ac09377b846ae5ab706de8487d0e66b0e88266becca2c32964774e99b6e0f6a5","bytes":475122},{"name":"assets/index-Cpg1mBB8.css","hash":"a40cf40f95b336cbc7a3717e8e599ab717badf9b444effab65c2323b21e8c7a5","bytes":51704},{"name":"assets/index-l2Pk5HiH.js","hash":"527e636da838cb365134e668067fca822e9fd8ae0a34a13e8dacc5679e7fcb0c","bytes":791767}]})
