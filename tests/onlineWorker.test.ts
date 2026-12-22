import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import test from 'node:test'
import { runInNewContext } from 'node:vm'

const scope = 'https://xax89.github.io/jt-atlas/'
const prefix = 'jt-atlas:public:v1:/jt-atlas/:'
const oldFiles = ['index.html', 'assets/index-old.js']
// Run the same self-contained function the build embeds in sw.js, without requiring dist.
const source = readFileSync('build-offline.mjs', 'utf8').match(/^function service\(manifest\) \{[\s\S]*?^\}/m)?.[0]
assert(source, '找不到離線服務程式')

type WorkerHandlers = {
  activate: (event: { waitUntil: (job: Promise<unknown>) => void }) => void
  fetch: (event: { request: Request; respondWith: (response: Promise<Response>) => void }) => void
}

function worker() {
  const requests: Request[] = []
  const reads: string[] = []
  const forbidden = () => {
    reads.push('unexpected storage access')
    throw Error('Only reading the public offline pack is allowed')
  }
  const indexedDB = { open: forbidden, deleteDatabase: forbidden, databases: forbidden }
  const handlers = {} as WorkerHandlers
  let online = true
  runInNewContext(`(${source})(manifest)`, {
    URL, Request, Response, indexedDB,
    manifest: { version: 'new', files: [{ name: 'index.html' }] },
    self: {
      registration: { scope },
      location: new URL('sw.js', scope),
      clients: { claim: async () => {}, matchAll: async () => [] },
      indexedDB,
      addEventListener<K extends keyof WorkerHandlers>(type: K, fn: WorkerHandlers[K]) {
        handlers[type] = fn
      },
    },
    caches: {
      open: forbidden, delete: forbidden, keys: forbidden,
      async match(url: string, { cacheName }: { cacheName: string }) {
        reads.push(cacheName)
        // The first public packs did not have a bucket or per-file hashes.
        if (url === scope + '__offline_public__' && cacheName === prefix + 'catalog')
          return Response.json({ version: 'old', files: oldFiles, sections: ['政治'] })
        if (cacheName === prefix + 'files:old') {
          if (url === scope + 'index.html') return new Response('從台灣出發')
          if (url === scope + 'assets/index-old.js') return new Response('old script')
        }
      },
    },
    async fetch(input: RequestInfo, init?: RequestInit) {
      requests.push(new Request(input, init))
      if (!online) throw new TypeError('Failed to fetch')
      return new Response(requests.at(-1)?.url.endsWith('.js') ? 'new script' : '從世界地圖探索六大洲')
    },
  })
  function dispatch(path: string, init?: RequestInit) {
    const request = new Request(new URL(path, scope), init)
    if (request.method === 'GET' && !path.startsWith('assets/'))
      Object.defineProperty(request, 'mode', { value: 'navigate' })
    let result: Promise<Response> | undefined
    handlers.fetch({ request, respondWith: (response) => (result = response) })
    return result?.then((r) => r.text())
  }
  async function activate() {
    const jobs: Promise<unknown>[] = []
    handlers.activate({ waitUntil: (job) => jobs.push(job) })
    await Promise.all(jobs)
  }
  return { dispatch, activate, requests, reads, connect: (value: boolean) => (online = value) }
}

test('舊離線包不遮蔽新版首頁或事件頁，斷線後重連也會重新取得最新版', async () => {
  const w = worker()
  await w.activate()
  for (const path of ['', 'index.html', '#event=g2']) {
    assert.equal(await w.dispatch(path), '從世界地圖探索六大洲')
  }
  assert.equal(w.requests.length, 3)
  assert(w.requests.every((r) => ['no-store', 'reload', 'no-cache'].includes(r.cache)))
  assert.deepEqual(w.reads, [])

  w.connect(false)
  assert.equal(await w.dispatch(''), '從台灣出發')
  w.connect(true)
  assert.equal(await w.dispatch(''), '從世界地圖探索六大洲')
  assert.deepEqual(w.reads, [prefix + 'catalog', prefix + 'files:old'])
})

test('斷線時仍能取得舊首頁引用的程式，連線時新版程式不會誤用舊檔', async () => {
  const w = worker()
  w.connect(false)
  assert.equal(await w.dispatch('assets/index-old.js'), 'old script')
  w.connect(true)
  assert.equal(await w.dispatch('assets/index-new.js'), 'new script')
  assert.deepEqual(w.requests.map((r) => r.url), [scope + 'assets/index-new.js'])
})

test('版本參數、登入、私人資料與其他網站請求都不由公開檔案快取處理', () => {
  const w = worker()
  const paths = ['?v=new', '?code=test', '#access_token=test', 'private.json', '../other/', 'https://example.org/']
  for (const path of paths) assert.equal(w.dispatch(path), undefined, path)
  assert.equal(w.dispatch('', { method: 'POST' }), undefined)
  assert.equal(w.dispatch('', { headers: { Authorization: 'Bearer test' } }), undefined)
  assert.equal(w.dispatch('', { headers: { Range: 'bytes=0-10' } }), undefined)
  assert.deepEqual(w.requests, [])
  assert.deepEqual(w.reads, [])
})
