import assert from 'node:assert/strict'
import test from 'node:test'
import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import Offline, { explanation, readyWorker, registerOffline } from '../src/Offline'

test('沒有離線 API 時直接顯示不支援，不會進入處理狀態或顯示下載按鈕', () => {
  registerOffline()
  const html = renderToStaticMarkup(createElement(Offline))
  assert.match(html, /aria-busy="false"/)
  assert.match(html, /role="status"[^>]*>此瀏覽器不支援離線閱讀</)
  assert.doesNotMatch(html, /正在處理|<button/)
})

test('瀏覽器拒絕註冊時不等待永遠未就緒的服務，網路或空間錯誤仍可分辨', async () => {
  const denied = new DOMException('denied', 'SecurityError')
  const worker = {
    controller: null,
    register: async () => {
      throw denied
    },
    get ready(): Promise<ServiceWorkerRegistration> {
      throw Error('拒絕註冊後不應存取 ready')
    },
  }
  await assert.rejects(readyWorker(worker), (err) => explanation(err) === '此瀏覽器不支援離線閱讀')
  assert.match(explanation(Error('timeout')), /尚未回應/)
  assert.match(explanation(Error('quota')), /空間不足/)
})

test('正常註冊與離線重開既有版本都能取得就緒的服務', async () => {
  const registration = {} as ServiceWorkerRegistration
  const ready = Promise.resolve(registration)
  const register = async (script: string | URL, options?: RegistrationOptions) => {
    assert.equal(script, './sw.js')
    assert.equal(options?.updateViaCache, 'none')
    return registration
  }
  assert.equal(await readyWorker({ controller: null, register, ready }), registration)
  const existing = {
    controller: {} as ServiceWorker,
    register: async () => {
      throw new TypeError('offline')
    },
    ready,
  }
  assert.equal(await readyWorker(existing), registration)
})
