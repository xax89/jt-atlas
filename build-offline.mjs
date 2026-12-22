import { createHash } from 'node:crypto'
import { readdir, readFile, writeFile } from 'node:fs/promises'
import { resolve } from 'node:path'

// Ship only explicitly public Vite output. Do not cache runtime requests or user data.
const dist = resolve('dist')
const leaf = [
  'index.html',
  'manifest.webmanifest',
  'privacy.html',
  'icon.svg',
  'icon-192.png',
  'icon-512.png',
  'world.json',
  'world-atlas-license.txt',
]
const assets = (await readdir(resolve(dist, 'assets')))
  .sort()
  .filter((file) => /^[A-Za-z0-9_.-]+\.(js|css|woff2?|png|svg|webp)$/.test(file))
  .map((file) => 'assets/' + file)
if (!assets.some((name) => name.endsWith('.js'))) throw Error('No Vite JavaScript assets found')
const sha = (bytes) => createHash('sha256').update(bytes).digest('hex')
const chapterFiles = (await readdir(resolve(dist, 'chapters')))
  .filter((name) => /^[a-j]-\d{3}-[a-f0-9]{12}\.json$/.test(name))
  .sort()
  .map((name) => 'chapters/' + name)
const files = await Promise.all(
  [...leaf, ...assets, ...chapterFiles].map(async (name) => {
    const bytes = await readFile(resolve(dist, name))
    return {
      name,
      hash: sha(bytes),
      bytes: bytes.length,
      section: name.startsWith('chapters/') ? name.split('/')[1].slice(0, 5) : '',
    }
  }),
)
const manifest = {
  version: sha(JSON.stringify(files)).slice(0, 16),
  size: files.reduce((sum, file) => sum + file.bytes, 0),
  files,
}

function service(manifest) {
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
  const core = ['政治', '經濟', '社會']
  const parts = [...core, ...manifest.files.map((f) => f.section).filter(Boolean)]
  const pack = (version) => prefix + 'files:' + version
  const bucket = (s) => s.bucket || pack(s.version)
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
    const cache = await caches.open(bucket(saved))
    const names = new Set((await cache.keys()).map((request) => request.url))
    return { ...saved, complete: saved.files.every((path) => names.has(url(path))) }
  }

  // The active version changes only after all public files have passed integrity checks.
  async function install(sections, previous) {
    const files = manifest.files.filter((f) => !f.section || sections.includes(f.section))
    const id = pack(manifest.version) + '-' + (previous?.bucket?.endsWith('-1') ? '2' : '1')
    const destination = await caches.open(id)
    const old = previous ? bucket(previous) : ''
    try {
      for (const file of files) {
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
        bucket: id,
        version: manifest.version,
        size: files.reduce((s, f) => s + f.bytes, 0),
        files: files.map((file) => file.name),
        hashes: Object.fromEntries(files.map((file) => [file.name, file.hash])),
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
      const target =
        section === '全部'
          ? parts
          : section === 'w'
            ? core
            : parts.filter((p) => p === section || (/^[a-j]$/.test(section) && p.startsWith(section + '-')))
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
      } else if (
        state?.complete &&
        state.version === manifest.version &&
        state.sections.join() === sections.join()
      ) {
        return handle({ command: 'status' })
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
      baseSize: manifest.files.filter((f) => !f.section).reduce((s, f) => s + f.bytes, 0),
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
    if (parsed.hash) {
      const keys = parsed.hash.slice(1).split('&')
      const allowed =
        /^(?:(?:place|event|read|cross|supply|good|books|layers|metric|graph)=[a-zA-Z\d_%.,-]{0,400}|(?:from|to)=-?\d{1,8}|(?:figure|unknown)=\d{1,4}|timeline(?:=annual)?|topics|notes(?:=lex)?|review|library|page=\d{1,3}|pages|figures=all|charts(?:=\d{1,3})?)$/
      if (!keys.every((x) => allowed.test(x))) return
    }
    const path = parsed.pathname.slice(root.pathname.length) || 'index.html'
    // Only same-origin public shell assets are eligible. OAuth callbacks bypass this handler.
    if (
      !manifest.files.some((file) => file.name === path) &&
      !/^chapters\/[a-j]-\d{3}-[a-f0-9]{12}\.json$/.test(path) &&
      !/^assets\/[A-Za-z0-9_.-]+\.(js|css|woff2?|png|svg|webp)$/.test(path)
    )
      return
    async function backup() {
      try {
        const saved = await get()
        if (saved?.files.includes(path))
          return await caches.match(url(path), { cacheName: bucket(saved) })
      } catch {
        // A blocked or unreadable public cache must not prevent online access.
      }
    }

    // Only content-addressed URLs can safely be reused across releases.
    if (path.startsWith('assets/') || path.startsWith('chapters/')) {
      event.respondWith(backup().then((saved) => saved || fetch(req)))
      return
    }
    // The document selects the JS and CSS release. Never let a downloaded
    // edition or the browser's HTTP cache pin an online reader to an old site.
    event.respondWith(
      fetch(req, { cache: 'no-store' }).catch(async (error) => {
        const saved = await backup()
        if (saved) return saved
        throw error
      }),
    )
  })
}

await writeFile(
  resolve(dist, 'sw.js'),
  '// JT Atlas · public offline reader\n(' + service.toString() + ')(' + JSON.stringify(manifest) + ')\n',
)
console.log('Offline public pack:', files.length, 'files,', manifest.size, 'bytes,', manifest.version)
