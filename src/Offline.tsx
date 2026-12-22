import { useEffect, useState } from 'react'
import { Check, Download, RefreshCw, Trash2 } from 'lucide-react'
import { volumes, titles } from './shelf'

type Command = 'status' | 'save' | 'remove' | 'update'
type Pack = {
  version: string
  size: number
  baseSize?: number
  sections: string[]
  savedVersion: string
  savedSize: number
  complete: boolean
}
const fmt = (bytes: number) => (bytes ? (bytes / 1_000_000).toFixed(2) + ' MB' : '0 MB')
const title = (part: string) =>
  part === '全部'
    ? '全部書籍'
    : titles[part] || volumes.flatMap((b) => b.packs).find((p) => p.key === part)?.chapter || part + '篇'
const unsupported = '此瀏覽器不支援離線閱讀'
function availability() {
  try {
    if (
      typeof window === 'undefined' ||
      !window.isSecureContext ||
      typeof window.caches?.open !== 'function' ||
      typeof MessageChannel !== 'function' ||
      typeof navigator.serviceWorker?.register !== 'function' ||
      !('ready' in navigator.serviceWorker)
    )
      return unsupported
  } catch {
    // Some privacy settings expose the property but deny access to it.
    return unsupported
  }
  return import.meta.env?.PROD ? '' : '請在正式建置的網站使用離線下載。'
}
const unavailable = availability()
let startup: Promise<ServiceWorkerRegistration> | undefined

export async function readyWorker(service: Pick<ServiceWorkerContainer, 'controller' | 'register' | 'ready'>) {
  // ready never rejects, even when the browser has refused registration.
  const attempt = service.register('./sw.js', { updateViaCache: 'none' })
  if (service.controller) {
    // The existing worker can still serve downloads when the update check fails offline.
    attempt.catch(() => {})
  } else await attempt
  return service.ready
}

export function registerOffline() {
  if (unavailable) return
  startup = readyWorker(navigator.serviceWorker)
  // The library may open long after registration has failed. Keep the rejection for connect().
  startup.catch(() => console.info('此瀏覽器無法啟用離線閱讀。'))
}

async function connect(update: boolean) {
  const registration = await (startup ?? readyWorker(navigator.serviceWorker))
  if (registration.scope !== new URL('./', window.location.href).href) throw Error('scope')
  if (update && navigator.onLine) await registration.update()
  const next = registration.installing || registration.waiting
  if (next && next.state !== 'activated' && next.state !== 'redundant') {
    await new Promise<void>((resolve, reject) => {
      function changed() {
        if (next!.state === 'activated' || next!.state === 'redundant') {
          next!.removeEventListener('statechange', changed)
          if (next!.state === 'activated') resolve()
          else reject(Error('update'))
        }
      }
      next.addEventListener('statechange', changed)
      changed()
    })
  }
  if (!registration.active) throw Error('unavailable')
  return registration.active
}

function send(command: Command, section = ''): Promise<Pack> {
  return new Promise((resolve, reject) => {
    const channel = new MessageChannel()
    let ended = false
    const timer = window.setTimeout(
      () => {
        close()
        reject(Error('timeout'))
      },
      command === 'status' ? 10000 : 120000,
    )
    function close() {
      ended = true
      clearTimeout(timer)
      channel.port1.close()
    }
    channel.port1.onmessage = (e) => {
      close()
      if (e.data?.error) reject(Error(e.data.error))
      else resolve(e.data)
    }
    connect(command === 'update' || command === 'save')
      .then((worker) => {
        if (!ended) worker.postMessage({ type: 'jt-atlas-public', command, section }, [channel.port2])
      })
      .catch((err) => {
        close()
        reject(err)
      })
  })
}

export function explanation(err: unknown) {
  if (['SecurityError', 'NotAllowedError', 'NotSupportedError'].includes((err as Error)?.name))
    return unsupported
  switch ((err as Error)?.message) {
    case 'quota':
      return '裝置空間不足。請先備份私人資料，再釋放儲存空間後重試。'
    case 'integrity':
      return '網站可能正在發布新版，檔案尚未一致。請稍後再試。'
    case 'scope':
      return '請從 JT Atlas 網站首頁進入書庫。'
    case 'timeout':
      return '離線服務尚未回應，請確認網路連線及瀏覽器儲存權限後重試。'
    default:
      return '目前無法處理離線檔案，請確認網路連線、儲存空間及瀏覽器權限後重試。'
  }
}

export default function Offline() {
  const [pack, setPack] = useState<Pack>()
  const [waiting, setWaiting] = useState(!unavailable)
  const [confirm, setConfirm] = useState('')
  const [message, report] = useState(unavailable)
  const [reload, setReload] = useState(false)
  const saved = !!pack?.sections.length
  const changed = saved && pack?.version !== pack?.savedVersion
  useEffect(() => {
    if (unavailable) return
    let live = true
    send('status')
      .then((info) => {
        if (live) setPack(info)
      })
      .catch((err) => {
        if (live) report(explanation(err))
      })
      .finally(() => {
        if (live) setWaiting(false)
      })
    return () => {
      live = false
    }
  }, [])
  async function act(command: Command, section = '') {
    setConfirm('')
    if (command === 'update' && !navigator.onLine) {
      report('需要連線才能檢查是否有新版。')
      return
    }
    setWaiting(true)
    report('')
    try {
      const result = await send(command, section)
      setPack(result)
      if (command === 'remove') {
        report(
          result.sections.length
            ? '已移除選取項目，保留其他下載和共用索引。'
            : '已移除此裝置上的公開離線檔案。',
        )
      } else if (command === 'save' || command === 'update') {
        const refreshed =
          pack &&
          (pack.version !== result.savedVersion ||
            (!!pack.savedVersion && pack.savedVersion !== result.savedVersion))
        if (refreshed) setReload(true)
        report(
          refreshed
            ? '已更新離線檔案。請先儲存編輯內容，再重新載入。'
            : command === 'save'
              ? '已加入離線清單，可在此裝置閱讀。'
              : pack?.complete
                ? '離線檔案已是最新版本。'
                : '已重新下載缺少的檔案。',
        )
      }
    } catch (err) {
      report(explanation(err))
    } finally {
      setWaiting(false)
    }
  }

  if (unavailable || message === unsupported) {
    return (
      <section aria-label="離線閱讀" aria-busy={false} style={{ marginBlock: '1.5rem', lineHeight: 1.65 }}>
        <h3>離線閱讀</h3>
        <p role="status" className="muted">
          {message}
        </p>
      </section>
    )
  }
  return (
    <section aria-label="離線閱讀" aria-busy={waiting} style={{ marginBlock: '1.5rem', lineHeight: 1.65 }}>
      <h3>離線閱讀</h3>
      <p>連線時會自動載入新版網站。以下下載只供離線閱讀，依需要選擇書籍或章節。</p>
      <p className="muted">
        首筆下載包含共用地圖、2020
        年版、書目摘要與卡庫。其他書籍的詳細內容及圖表依勾選章節下載。移除最後一項會清除共用檔案，私人資料不受影響。
      </p>
      {pack && (
        <>
          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              gap: 10,
              flexWrap: 'wrap',
              marginBlock: 14,
            }}
          >
            <div>
              <b>
                全套 {fmt(pack.size)} · 共用 {fmt(pack.baseSize || 0)}
              </b>{' '}
              · 可下載版本 {pack.version.slice(0, 8)}
              <div className="muted">
                {saved
                  ? '離線副本 ' +
                    pack.savedVersion.slice(0, 8) +
                    ' · ' +
                    (pack.complete ? fmt(pack.savedSize) : '檔案不完整，請更新')
                  : '本機尚未下載'}
                {changed && ' · 離線檔案可更新'}
              </div>
            </div>
            {saved && (
              <button
                type="button"
                className="btn"
                disabled={waiting || !!confirm}
                onClick={() => act('update')}
              >
                <RefreshCw size={15} />
                {changed || !pack.complete ? '更新檔案' : '檢查並更新'}
              </button>
            )}
          </div>
          {['全部', 'w', ...volumes.map((v) => v.code)].map((part) => {
            const chapters = volumes.find((b) => b.code === part)?.packs || []
            const allKeys = ['政治', '經濟', '社會', ...volumes.flatMap((b) => b.packs.map((p) => p.key))]
            const wanted =
              part === '全部' ? allKeys : part === 'w' ? allKeys.slice(0, 3) : chapters.map((x) => x.key)
            const count = wanted.filter((k) => pack.sections.includes(k)).length
            const added = count === wanted.length
            const pending = chapters
              .filter((x) => !pack.sections.includes(x.key))
              .reduce((s, x) => s + x.bytes, 0)
            const remove = count > 0
            const amount =
              part === '全部'
                ? fmt(pack.size)
                : part === 'w'
                  ? '共用檔案'
                  : count + ' / ' + wanted.length + ' 章 · ' + fmt(pending)
            return (
              <div key={part} style={{ borderTop: '1px solid var(--line)', paddingBlock: 10 }}>
                <div
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    gap: 8,
                    flexWrap: 'wrap',
                  }}
                >
                  <div>
                    <strong>{title(part)}</strong>　
                    <small className="muted">
                      {added ? (
                        <>
                          <Check size={14} style={{ verticalAlign: 'middle' }} />{' '}
                          {pack.complete ? '已下載' : '待修復'}
                        </>
                      ) : (
                        amount
                      )}
                    </small>
                  </div>
                  <div style={{ display: 'flex', gap: 7, flexWrap: 'wrap' }}>
                    {!added && (
                      <button
                        type="button"
                        className={'btn' + (part === '全部' ? ' primary' : '')}
                        disabled={waiting || !!confirm}
                        onClick={() => act('save', part)}
                      >
                        <Download size={15} />
                        {saved && !changed && pack.complete ? '加入清單' : '下載'}
                        {title(part)}
                      </button>
                    )}
                    {remove && (
                      <button
                        type="button"
                        className="btn"
                        disabled={waiting || !!confirm}
                        onClick={() => setConfirm(part)}
                        aria-label={'移除' + title(part)}
                      >
                        <Trash2 size={15} />
                        {part === '全部' ? '全部移除' : '移除'}
                      </button>
                    )}
                  </div>
                </div>
                {!!chapters.length && (
                  <details className="pack-chapters">
                    <summary>
                      選擇章節 · {count} / {wanted.length}
                    </summary>
                    {chapters.map((c) => {
                      const included = pack.sections.includes(c.key)
                      return (
                        <div key={c.key} className="row between">
                          <span>
                            {c.chapter} <small>{fmt(c.bytes)}</small>
                          </span>
                          {confirm === c.key ? (
                            <span className="row">
                              <button className="text-btn" onClick={() => setConfirm('')}>
                                取消
                              </button>
                              <button className="text-btn" onClick={() => act('remove', c.key)}>
                                確認移除
                              </button>
                            </span>
                          ) : (
                            <button
                              className="text-btn"
                              disabled={waiting || !!confirm}
                              onClick={() => (included ? setConfirm(c.key) : act('save', c.key))}
                            >
                              {included ? '已下載 · 移除' : '下載本章'}
                            </button>
                          )}
                        </div>
                      )
                    })}
                  </details>
                )}
                {confirm === part && (
                  <div role="alert" style={{ marginTop: 12 }}>
                    <p>
                      {part === '全部' || pack.sections.length === count
                        ? '從這台裝置移除所有公開離線檔案？重新下載需要網路。'
                        : '將' + title(part) + '從本機清單移除？其他篇章仍會保留共用檔案。'}{' '}
                      私人資料不受影響。
                    </p>
                    <div style={{ display: 'flex', gap: 8 }}>
                      <button type="button" className="btn" onClick={() => setConfirm('')}>
                        取消
                      </button>
                      <button
                        type="button"
                        className="btn"
                        style={{ color: 'var(--rust)' }}
                        onClick={() => act('remove', part)}
                      >
                        確認移除
                      </button>
                    </div>
                  </div>
                )}
              </div>
            )
          })}
        </>
      )}
      <div role="status" aria-live="polite" style={{ marginBlock: 12 }}>
        {waiting ? '正在處理離線檔案…' : message}
      </div>
      {!pack && !waiting && (
        <button
          type="button"
          className="btn"
          onClick={() => {
            registerOffline()
            act('status')
          }}
        >
          重新檢查
        </button>
      )}
      {reload && (
        <button type="button" className="btn" onClick={() => window.location.reload()}>
          重新載入
        </button>
      )}
      <details style={{ marginBlock: 15 }}>
        <summary style={{ cursor: 'pointer', color: 'var(--green)' }}>如何安裝到手機或電腦？</summary>
        <ul style={{ paddingInlineStart: 22 }}>
          <li>iPhone 或 iPad 可在 Safari 點「分享」，選「加入主畫面」。</li>
          <li>Android 可在瀏覽器選單選「安裝應用程式」或「加到主畫面」。</li>
          <li>電腦可使用瀏覽器網址列或選單的安裝功能。Mac 的 Safari 可從「檔案」選「加入 Dock」。</li>
        </ul>
        <p className="muted">
          安裝後請從新圖示開啟，在書庫確認下載狀態。不同瀏覽器與安裝版本可能各自儲存檔案。清除瀏覽資料後需要重新下載。
        </p>
      </details>
    </section>
  )
}
