import assert from 'node:assert/strict'
import test from 'node:test'
import { setImmediate } from 'node:timers/promises'
import { watchSiteUpdates } from '../src/siteUpdates'

function tab(hash = '', search = '', onLine = true) {
  const navigations: string[] = []
  const checks: string[] = []
  const navigator = { onLine }
  const document = Object.assign(new EventTarget(), {
    visibilityState: 'visible',
    querySelector: () => ({ src: 'https://example.org/jt-atlas/assets/index-old.js' }),
  })
  const page = Object.assign(new EventTarget(), {
    navigator, document,
    location: { hash, search, pathname: '/jt-atlas/', replace: (url: string) => navigations.push(url) },
    async fetch(url: string, options: RequestInit) {
      checks.push(url)
      assert.equal(options.credentials, 'omit')
      assert.equal(options.referrerPolicy, 'no-referrer')
      assert.equal(options.cache, 'no-store')
      return new Response('<script type="module" crossorigin src="./assets/index-next.js"></script>')
    },
  })
  watchSiteUpdates(page as unknown as Window)
  return { page, checks, navigations }
}

test('開啟一般網站就會檢查首頁版本，不必先切換分頁或重新連線', async () => {
  const { checks, navigations } = tab()
  await setImmediate()
  assert.deepEqual(checks, ['./index.html?check'])
  assert.deepEqual(navigations, ['/jt-atlas/?v=index-next'])
})

test('恢復連線時更新尚未操作的地圖，保留原本事件，檢查請求不帶瀏覽位置', async () => {
  const { page, checks, navigations } = tab('#event=g2', '', false)
  page.document.dispatchEvent(new Event('visibilitychange'))
  assert.deepEqual(checks, [])
  page.navigator.onLine = true
  page.dispatchEvent(new Event('online'))
  await setImmediate()
  assert.deepEqual(checks, ['./index.html?check'])
  assert.deepEqual(navigations, ['/jt-atlas/?v=index-next#event=g2'])
})

test('切回分頁時只在發現新版時更新，檢查失敗則繼續閱讀', async () => {
  const { page, navigations } = tab('', '', false)
  page.navigator.onLine = true
  const next = page.fetch
  const resume = async () => {
    page.document.dispatchEvent(new Event('visibilitychange'))
    await setImmediate()
  }
  page.fetch = async () => { throw new TypeError('offline') }
  await resume()
  page.fetch = async () => new Response('<script type="module" src="./assets/index-old.js"></script>')
  await resume()
  assert.deepEqual(navigations, [])
  page.fetch = next
  await resume()
  assert.deepEqual(navigations, ['/jt-atlas/?v=index-next'])
})

test('檢查中若開始輸入、收藏或切換頁面就停止更新，不中斷任何編輯', async () => {
  for (const type of ['input', 'click', 'pointerdown', 'keydown', 'popstate', 'hashchange']) {
    const { page, checks, navigations } = tab()
    page.dispatchEvent(new Event(type))
    await setImmediate()
    page.dispatchEvent(new Event('online'))
    await setImmediate()
    assert.equal(checks.length, 1)
    assert.deepEqual(navigations, [], type)
  }
})

test('私人頁面、登入回呼與已經指定版本的網址不觸發自動跳轉', async () => {
  for (const hash of ['#notes', '#review', '#library', '#access_token=example', '?code=example', '?v=index-next']) {
    const { page, checks, navigations } = hash.startsWith('?') ? tab('', hash) : tab(hash)
    page.dispatchEvent(new Event('online'))
    await setImmediate()
    assert.deepEqual(checks, [])
    assert.deepEqual(navigations, [])
  }
})
