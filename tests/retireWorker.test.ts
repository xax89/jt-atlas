import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import test from 'node:test'
import { runInNewContext } from 'node:vm'

const source = readFileSync('public/sw.js', 'utf8')
const production = 'https://xax89.github.io/jt-atlas/'
type Handler = (event: { waitUntil(job: Promise<unknown>): void }) => void

async function retire(scope: string, blocked = false) {
  const prefix = 'jt-atlas:public:v1:' + new URL(scope).pathname + ':'
  const legacy = ['catalog', 'files:0e8d0463dd523e3a', 'files:3375d24f8b0f899d-1'].map((key) => prefix + key)
  const keys = [
    ...legacy,
    prefix + 'notes',
    prefix + 'stars',
    prefix + 'catalog-copy',
    prefix + 'files-backup',
    'jt-atlas-private',
    'jt-atlas:public:v1:/sibling/:catalog',
    'another-app',
  ]
  const deleted: string[] = []
  const handlers = new Map<string, Handler>()
  let skipped = 0, unregistered = 0, reads = 0, unsafe = 0
  const forbidden = () => {
    unsafe++
  }
  const caches = {
    async keys() {
      reads++
      if (blocked) throw new Error('Cache storage denied')
      return keys
    },
    async delete(name: string) {
      deleted.push(name)
      return true
    },
  }
  const self = {
    caches,
    location: new URL('sw.js', scope),
    registration: {
      scope,
      async unregister() {
        unregistered++
        return true
      },
    },
    indexedDB: { open: forbidden, deleteDatabase: forbidden },
    clients: { openWindow: forbidden, matchAll: async () => [{ navigate: forbidden, postMessage: forbidden }] },
    async skipWaiting() {
      skipped++
    },
    addEventListener(type: string, handler: Handler) {
      handlers.set(type, handler)
    },
  }
  runInNewContext(source, { ...self, self, URL, fetch: forbidden })
  assert.equal(handlers.has('fetch'), false)
  for (const type of ['install', 'activate']) {
    const jobs: Promise<unknown>[] = []
    handlers.get(type)?.({ waitUntil: (job) => jobs.push(job) })
    await Promise.all(jobs)
  }
  assert.equal(unsafe, 0, '不能讀寫私人資料、傳送請求或重新導向使用中的分頁')
  return { skipped, unregistered, reads, deleted, legacy }
}

test('舊服務只清除本站的公開離線書籍，保留筆記、收藏及其他網站的快取', async () => {
  for (const scope of [production, 'http://localhost:5173/']) {
    const result = await retire(scope)
    assert.equal(result.skipped, 1)
    assert.equal(result.unregistered, 1)
    assert.deepEqual(result.deleted.sort(), result.legacy.sort())
  }
})

test('瀏覽器拒絕存取快取時仍能解除舊服務', async () => {
  const result = await retire(production, true)
  assert.equal(result.unregistered, 1)
  assert.deepEqual(result.deleted, [])
})

test('其他網站路徑或正式網域根目錄不執行清理', async () => {
  for (const scope of ['https://xax89.github.io/', 'https://xax89.github.io/sibling/']) {
    const result = await retire(scope)
    assert.equal(result.reads, 0)
    assert.equal(result.unregistered, 0)
    assert.deepEqual(result.deleted, [])
  }
})
