import { useEffect, useState } from 'react'
import { Check, Download, RefreshCw, Trash2 } from 'lucide-react'
import { categories } from './model'

type Command = 'status' | 'save' | 'remove' | 'update'
type Pack = {
  version: string
  size: number
  sections: string[]
  savedVersion: string
  savedSize: number
  complete: boolean
}
const fmt = (bytes: number) => (bytes ? (bytes / 1_000_000).toFixed(2) + ' MB' : '0 MB')
const title = (part: string) => (part === '全部' ? '整本書' : part + '篇')
const enabled =
  import.meta.env.PROD &&
  typeof navigator !== 'undefined' &&
  'serviceWorker' in navigator &&
  typeof window !== 'undefined' &&
  window.isSecureContext

async function connect(update: boolean) {
  const registration = await navigator.serviceWorker.ready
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

function explanation(err: unknown) {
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
  const [waiting, setWaiting] = useState(enabled)
  const [confirm, setConfirm] = useState('')
  const [message, report] = useState('')
  const [reload, setReload] = useState(false)
  const saved = !!pack?.sections.length
  const changed = saved && pack?.version !== pack?.savedVersion
  useEffect(() => {
    if (!enabled) return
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
            ? '已移除清單項目，其他篇章仍共用這份檔案。'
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
            ? '已下載新版。請先儲存編輯內容，再重新載入。'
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

  return (
    <section aria-label="離線閱讀" aria-busy={waiting} style={{ marginBlock: '1.5rem', lineHeight: 1.65 }}>
      <h3>離線閱讀</h3>
      <p>2020 年版 · 公開事件、地圖、書頁與圖表、索引、詞條與題庫</p>
      <p className="muted">
        各篇共用一份完整資料包，第一次下載後，加選其他篇章只會更新清單。移除最後一篇才會釋放空間。這裡不會儲存私人筆記、作答或登入資料。
      </p>
      {!enabled && (
        <p className="muted">
          {import.meta.env.PROD
            ? '請用支援離線儲存的瀏覽器，從 HTTPS 網址開啟。'
            : '請在正式建置的網站使用離線下載。'}
        </p>
      )}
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
              <b>共用檔案 {fmt(pack.size)}</b> · 版本 {pack.version.slice(0, 8)}
              <div className="muted">
                {saved
                  ? '本機版本 ' +
                    pack.savedVersion.slice(0, 8) +
                    ' · ' +
                    (pack.complete ? fmt(pack.savedSize) : '檔案不完整，請更新')
                  : '本機尚未下載'}
                {changed && ' · 有新版本'}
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
          {categories.map((part) => {
            const added =
              part === '全部' ? pack.sections.length === categories.length - 1 : pack.sections.includes(part)
            const remove = added || (part === '全部' && saved)
            const amount = saved && !changed && pack.complete ? '共用已下載檔案' : fmt(pack.size)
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
                {confirm === part && (
                  <div role="alert" style={{ marginTop: 12 }}>
                    <p>
                      {part === '全部' || pack.sections.length === 1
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
      {enabled && !pack && !waiting && (
        <button type="button" className="btn" onClick={() => act('status')}>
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
