import { useCallback, useEffect, useReducer, useRef, useState } from 'react'
import { createClient, type Session } from '@supabase/supabase-js'
import { openDB } from 'idb'
import { Check, Cloud, Download, HardDrive, RefreshCw, Upload, X } from 'lucide-react'
import { grades, keys, stamp, unique, type Doc } from './model'
import './account.css'

const url = import.meta.env.VITE_SUPABASE_URL?.trim()
const key = import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY?.trim()
const prefix = 'jt-atlas:' + (url || 'offline') + ':'
const localId = 'device'
const trustedKey = prefix + 'trusted'
const sessionKey = prefix + 'auth'
const returnKey = prefix + 'return'
const shareableHash = (s: string) =>
  /^#(?:event|place|read|cross|supply|page|pages|charts|figures|books|layers|good|metric|from|to|timeline|topics|notes|review|library|graph)(?:=[\w.%,\-]*)?(?:&(?:place|event|figure|books|layers|good|from|to|unknown|metric|figures)=[\w.%,\-]*)*$/.test(
    s,
  )
const pendingEmailKey = prefix + 'email-request'
const implicit =
  typeof location !== 'undefined' && new URLSearchParams(location.hash.slice(1)).has('access_token')
const deviceKey = 'jt-atlas:local-open'
const db = () =>
  openDB('jt-atlas-private', 1, {
    upgrade(database) {
      database.createObjectStore('spaces')
    },
  })
const cacheKey = (id: string) => (id === localId ? localId : prefix + id)

// Sessions normally end with this tab. Keep the PKCE verifier across tabs for
// email callbacks, but persist a session across restarts only after opt-in.
const authStorage = {
  getItem(k: string) {
    return sessionStorage.getItem(k) ?? localStorage.getItem(k)
  },
  setItem(k: string, v: string) {
    const trusted = localStorage.getItem(trustedKey)
    const remember =
      k.endsWith('-code-verifier') || (k === sessionKey && trusted && JSON.parse(v)?.user?.id === trusted)
    if (remember) {
      localStorage.setItem(k, v)
      sessionStorage.removeItem(k)
    } else {
      sessionStorage.setItem(k, v)
      localStorage.removeItem(k)
    }
  },
  removeItem(k: string) {
    localStorage.removeItem(k)
    sessionStorage.removeItem(k)
  },
}
const api =
  url && key && /^https:\/\//.test(url) && key.startsWith('sb_publishable_')
    ? createClient(url, key, {
        auth: { flowType: implicit ? 'implicit' : 'pkce', storage: authStorage, storageKey: sessionKey },
      })
    : null

function empty(id = '', email = '') {
  return {
    id,
    email,
    ready: false,
    trusted: id === localId,
    busy: false,
    error: '',
    storageError: '',
    data: {} as Doc,
    base: {} as Doc,
    conflicts: [] as string[],
    last: 0,
    revision: '',
  }
}
type Space = ReturnType<typeof empty>
const plain = (v: unknown): v is Doc => !!v && typeof v === 'object' && !Array.isArray(v)
const equal = (a: unknown, b: unknown): boolean => {
  if (Object.is(a, b)) return true
  if (Array.isArray(a) && Array.isArray(b)) return a.length === b.length && a.every((v, i) => equal(v, b[i]))
  return (
    plain(a) &&
    plain(b) &&
    keys(a).length === keys(b).length &&
    keys(a).every((k) => Object.hasOwn(b, k) && equal(a[k], b[k]))
  )
}
const pending = (s: Space) => s.id !== localId && (s.conflicts.length > 0 || !equal(s.data, s.base))
function changed(doc: Doc, changes: Doc) {
  const result = { ...doc }
  for (const [k, v] of Object.entries(changes)) {
    if (v == null) delete result[k]
    else result[k] = v
  }
  return result
}

// Treat a card and its deletion flag as one record. A concurrent edit versus
// deletion must surface both versions, even when the two keys differ.
const group = (k: string) => k.replace(/^delete:/, 'card:')
const fields = (k: string) => (k.startsWith('card:') ? [k, 'delete:' + k.slice(5)] : [k])
const part = (d: Doc, k: string) => Object.fromEntries(fields(k).map((f) => [f, d[f] ?? null]))
function reconcile(base: Doc, local: Doc, remote: Doc, unresolved: string[]) {
  const result = { ...local }
  const conflicts: string[] = []
  for (const k of unique([...keys(base), ...keys(local), ...keys(remote)].map(group))) {
    const before = part(base, k),
      here = part(local, k),
      there = part(remote, k)
    if (equal(here, there)) continue
    if (unresolved.includes(k) || (!equal(here, before) && !equal(there, before))) conflicts.push(k)
    else if (equal(here, before)) {
      for (const f of fields(k)) {
        if (there[f] == null) delete result[f]
        else result[f] = there[f]
      }
    }
  }
  return { data: equal(result, local) ? local : result, conflicts }
}

function validate(raw: unknown): Doc {
  if (!plain(raw)) throw Error('資料格式錯誤。')
  for (const [name, v] of Object.entries(raw)) {
    const type = name.split(':')[0],
      id = name.slice(type.length + 1)
    const has = (...props: string[]) => plain(v) && props.every((p) => typeof v[p] === 'string')
    if (v == null) continue
    const ok =
      name === 'last'
        ? typeof v === 'string'
        : id &&
          name.startsWith(type + ':') &&
          (type === 'note'
            ? has('story', 'title', 'body', 'tag') && (v as Doc).id === id
            : type === 'card'
              ? has('story', 'q', 'a', 'kind', 'place', 'tag') &&
                (v as Doc).id === id &&
                plain(v) &&
                ['citation', 'origin', 'explanation', 'sourceVersion'].every(
                  (k) => v[k] === undefined || typeof v[k] === 'string',
                ) &&
                (v.refs === undefined || (Array.isArray(v.refs) && v.refs.every((k) => typeof k === 'string')))
              : type === 'override'
                ? grades.some((g) => g === v)
                : type === 'rate'
                  ? plain(v) && grades.some((g) => g === v.grade) && typeof v.date === 'number' && v.card === id
                  : type === 'trail'
                    ? plain(v) &&
                      typeof v.date === 'number' &&
                      has('id', 'place') &&
                      (v.tab === undefined || typeof v.tab === 'number') &&
                      ['kind', 'needle', 'card', 'story', 'note', 'mode', 'focus', 'when'].every(
                        (k) => v[k] === undefined || typeof v[k] === 'string',
                      )
                    : type === 'label'
                      ? typeof v === 'string' || (Array.isArray(v) && v.every((t) => typeof t === 'string'))
                      : ['star', 'hide', 'read', 'delete'].includes(type)
                        ? typeof v === 'boolean'
                        : type === 'pref' || type === 'history')
    if (!ok) throw Error('欄位格式不符，請檢查 ' + name.slice(0, 48))
  }
  return changed({}, raw)
}

function download(data: Doc) {
  const backup = { format: 'jt-atlas', version: 1, exportedAt: new Date().toISOString(), data }
  const href = URL.createObjectURL(new Blob([JSON.stringify(backup, null, 2)], { type: 'application/json' }))
  const a = document.createElement('a')
  a.href = href
  a.download = 'JT-Atlas-' + backup.exportedAt.slice(0, 10) + '.json'
  a.click()
  setTimeout(() => URL.revokeObjectURL(href), 30000)
}

class Account {
  space = empty()
  authError = ''
  notify = () => {}
  message = (_message: string) => {}
  private timer: number | undefined
  private suspended = new Map<string, Space>()
  private writes = Promise.resolve()
  private lastWrite = new WeakMap<Space, object>()
  private signingOut = false

  private save(s: Space) {
    if (!s.trusted || !s.id || !s.ready) return
    const snapshot = { data: s.data, base: s.base, conflicts: s.conflicts, last: s.last, revision: s.revision }
    this.lastWrite.set(s, snapshot)
    this.writes = this.writes
      .then(async () => {
        if (this.lastWrite.get(s) !== snapshot) return
        const database = await db()
        try {
          if (!s.trusted || this.lastWrite.get(s) !== snapshot) return
          await database.put('spaces', snapshot, cacheKey(s.id))
          if (s.storageError) {
            s.storageError = ''
            this.notify()
          }
        } finally {
          database.close()
        }
      })
      .catch(() => {
        s.storageError = '本機儲存失敗，請檢查可用空間並先匯出備份。'
        this.message(s.storageError)
        this.notify()
      })
  }

  private async removeCache(s: Space) {
    s.trusted = false
    await this.writes
    const database = await db()
    try {
      await database.delete('spaces', cacheKey(s.id))
    } finally {
      database.close()
    }
  }

  async enter(id: string, email = '') {
    const previous = this.space
    if (previous.id === id) {
      if (id && id !== localId) this.schedule()
      return
    }
    clearTimeout(this.timer)
    if (previous.id && !this.signingOut && pending(previous)) {
      this.suspended.set(previous.id, { ...previous, busy: false })
    }
    const saved = this.suspended.get(id)
    const s = (this.space = saved ? { ...saved, email } : empty(id, email))
    this.suspended.delete(id)
    this.notify()
    if (!id) return
    if (id === localId) sessionStorage.setItem(deviceKey, 'yes')
    else sessionStorage.removeItem(deviceKey)
    s.trusted = id === localId || localStorage.getItem(trustedKey) === id
    if (s.trusted && !saved) {
      try {
        await this.writes
        const database = await db()
        const cache = await database.get('spaces', cacheKey(id))
        database.close()
        if (this.space !== s) return
        if (cache) {
          s.data = validate(cache.data)
          s.base = validate(cache.base)
          s.last = cache.last
          s.revision = cache.revision
          s.conflicts = cache.conflicts
          s.ready = true
        }
      } catch {
        s.storageError = '無法開啟本機資料，請檢查瀏覽器的儲存權限。'
        this.notify()
        return
      }
    }
    if (id === localId) s.ready = true
    this.notify()
    if (id !== localId) void this.sync()
  }

  schedule(delay = 850) {
    if (!this.space.id || this.space.id === localId) return
    clearTimeout(this.timer)
    this.timer = window.setTimeout(() => void this.sync(), delay)
  }

  change(s: Space, diff: Doc) {
    if (s !== this.space || !s.ready || !s.id || this.signingOut) return
    const next = changed(s.data, diff)
    if (equal(next, s.data)) return
    s.data = next
    this.save(s)
    this.notify()
    this.schedule()
  }

  async sync() {
    const s = this.space
    if (!api || !s.id || s.id === localId || s.busy || this.signingOut || (s.storageError && !s.ready)) return
    clearTimeout(this.timer)
    if (!navigator.onLine) {
      s.error = s.trusted ? '目前離線，連線後將再同步。' : '目前離線。變更只在此分頁，請保持開啟或先匯出。'
      this.notify()
      return
    }
    s.busy = true
    s.error = ''
    this.notify()
    try {
      for (let attempt = 0; attempt < 3; attempt++) {
        const { data: row, error } = await api
          .from('jt_atlas')
          .select('payload,revision')
          .eq('user_id', s.id)
          .maybeSingle()
        if (this.space !== s) return
        if (error) throw error
        const fresh = validate(row?.payload ?? {})
        const merged = reconcile(s.base, s.data, fresh, s.conflicts)
        s.data = merged.data
        s.base = fresh
        s.revision = row?.revision ?? ''
        s.conflicts = merged.conflicts
        s.ready = true
        this.save(s)
        this.notify()
        if (s.conflicts.length) {
          this.message('同一筆資料有兩個版本，請到帳號面板處理。')
          return
        }
        if (!pending(s)) break
        // Supabase returns zero rows on a failed compare-and-swap. Read
        // again so a simultaneous save never silently replaces other edits.
        const payload = s.data,
          revision = stamp()
        const result = s.revision
          ? await api
              .from('jt_atlas')
              .update({ payload, revision })
              .eq('user_id', s.id)
              .eq('revision', s.revision)
              .select('revision')
              .maybeSingle()
          : await api
              .from('jt_atlas')
              .insert({ user_id: s.id, payload, revision })
              .select('revision')
              .maybeSingle()
        if (s !== this.space) return
        if (result.error && result.error.code !== '23505') throw result.error
        if (result.data?.revision === revision) {
          s.base = payload
          s.revision = revision
          break
        }
        if (attempt === 2) throw Error('conflict')
      }
      s.last = Date.now()
      if (pending(s)) this.schedule()
    } catch {
      if (s !== this.space) return
      s.error = '尚未同步成功。請檢查網路、登入狀態及雲端設定，再按「立即同步」。'
      if (!s.trusted && pending(s)) s.error += ' 請勿關閉分頁，先匯出備份。'
    } finally {
      s.busy = false
      if (this.space === s) {
        this.save(s)
        this.notify()
      }
    }
  }

  resolve(s: Space, k: string, choice: Doc) {
    if (this.space !== s || s.busy) return
    s.data = changed(s.data, choice)
    s.conflicts = s.conflicts.filter((f) => f !== k)
    this.save(s)
    this.notify()
    if (!s.conflicts.length) this.schedule(50)
  }

  async trust(s: Space) {
    if (s.busy || pending(s) || !s.ready || this.space !== s || !s.last || s.error) return
    try {
      const token = authStorage.getItem(sessionKey)
      if (s.trusted) {
        localStorage.removeItem(trustedKey)
        if (token) authStorage.setItem(sessionKey, token)
        await this.removeCache(s)
      } else {
        if (
          !window.confirm(
            '只在自己的裝置啟用。此瀏覽器將保留登入狀態、私人筆記及卡片，能操作裝置的人也可能看到。',
          )
        )
          return
        localStorage.setItem(trustedKey, s.id)
        if (token) authStorage.setItem(sessionKey, token)
        s.trusted = true
        this.save(s)
        await this.writes
      }
      this.notify()
    } catch {
      this.message('無法變更裝置信任設定，請檢查儲存權限。')
    }
  }

  async leave(s: Space) {
    if (this.space !== s || s.busy || this.signingOut) return
    if (s.id === localId) {
      if (s.storageError && !window.confirm('上次儲存失敗，離開會遺失變更。確定已備份並離開？')) return
      await this.writes
      sessionStorage.removeItem(deviceKey)
      await this.enter('')
      return
    }
    if (pending(s) && !window.confirm('還有待同步資料。取消後可先同步或匯出備份。仍要登出並移除此機的草稿？'))
      return
    this.signingOut = true
    try {
      const result = await api?.auth.signOut({ scope: 'local' })
      if (result?.error) this.message('本機已登出。離線期間無法確認雲端工作階段已撤銷。')
      localStorage.removeItem(trustedKey)
      authStorage.removeItem(sessionKey)
      this.suspended.delete(s.id)
      await this.enter('')
      await this.removeCache(s)
    } catch {
      this.message('請檢查網路與瀏覽器儲存權限，確認已登出及移除本機資料。')
    } finally {
      this.signingOut = false
    }
  }

  async erase(s: Space) {
    if (s !== this.space || !s.ready || s.busy) return
    const local = s.id === localId
    if (
      !window.confirm(
        local
          ? '將清除這台裝置的單機資料。已先匯出需要的備份嗎？'
          : '將清除帳號中的筆記、卡片、自評、偏好與足跡，其他裝置同步後也會移除。已先匯出備份嗎？',
      )
    )
      return
    if (window.prompt('輸入「清除」再次確認。') !== '清除') return
    s.busy = true
    this.notify()
    const original = s.data
    try {
      if (!local && api && s.revision) {
        const result = await api
          .from('jt_atlas')
          .delete()
          .eq('user_id', s.id)
          .eq('revision', s.revision)
          .select('user_id')
          .maybeSingle()
        if (result.error || !result.data) throw Error('stale')
      }
      if (s !== this.space) return
      s.base = {}
      s.data =
        s.data === original
          ? {}
          : Object.fromEntries(Object.entries(s.data).filter(([k, v]) => !equal(original[k], v)))
      s.conflicts = []
      s.revision = ''
      s.last = Date.now()
      this.save(s)
      await this.writes
      if (!s.storageError) this.message('已清除個人資料。')
    } catch {
      this.message('未能清除資料，請先同步並確認最新內容。')
    } finally {
      s.busy = false
      this.notify()
    }
  }

  connect() {
    let active = true
    const auth = api?.auth.onAuthStateChange((event, session: Session | null) => {
      // Avoid re-entering the auth client from inside its own callback.
      window.setTimeout(() => {
        if (!active || this.signingOut) return
        if (session) {
          // A magic link can return in another tab. Only the tab that
          // requested this email should adopt its broadcast session.
          const own = authStorage.getItem(sessionKey)
          const intent = sessionStorage.getItem(pendingEmailKey)
          if (!own && intent && event === 'SIGNED_IN') {
            const request = JSON.parse(intent)
            if (request.email === session.user.email?.toLowerCase() && Date.now() - request.at < 3600000) {
              sessionStorage.removeItem(pendingEmailKey)
              void api?.auth.setSession({
                access_token: session.access_token,
                refresh_token: session.refresh_token,
              })
            }
            return
          }
          if (!own || JSON.parse(own)?.user?.id !== session.user.id) return
          this.authError = ''
          void this.enter(session.user.id, session.user.email)
          const route = sessionStorage.getItem(returnKey)
          if (route && shareableHash(route)) location.hash = route
          sessionStorage.removeItem(returnKey)
          sessionStorage.removeItem(pendingEmailKey)
        } else if (event === 'INITIAL_SESSION') {
          if (
            implicit ||
            new URLSearchParams(location.search).has('code') ||
            location.hash.includes('error_description=')
          ) {
            history.replaceState(null, '', location.pathname)
            this.authError = '無法完成登入。請在寄送登入信的同一瀏覽器開啟最新連結，或重新寄送。'
            this.message(this.authError)
          }
          if (sessionStorage.getItem(deviceKey)) void this.enter(localId)
        } else if (event === 'SIGNED_OUT' && this.space.id !== localId) {
          authStorage.removeItem(sessionKey)
          void this.enter('')
        }
      }, 0)
    })
    if (!api && sessionStorage.getItem(deviceKey)) void this.enter(localId)
    const refresh = () => {
      if (document.visibilityState === 'visible' && !this.space.conflicts.length) this.schedule(150)
    }
    const warn = (e: BeforeUnloadEvent) => {
      const s = this.space
      if (s.storageError || (pending(s) && !s.trusted) || this.suspended.size) {
        e.preventDefault()
        e.returnValue = true
      }
    }
    const timer = window.setInterval(refresh, 45000)
    window.addEventListener('online', refresh)
    window.addEventListener('offline', refresh)
    window.addEventListener('beforeunload', warn)
    document.addEventListener('visibilitychange', refresh)
    return () => {
      active = false
      auth?.data.subscription.unsubscribe()
      clearTimeout(this.timer)
      clearInterval(timer)
      window.removeEventListener('online', refresh)
      window.removeEventListener('offline', refresh)
      window.removeEventListener('beforeunload', warn)
      document.removeEventListener('visibilitychange', refresh)
    }
  }
}

function Login({ account, close }: { account: Account; close: () => void }) {
  const [email, setEmail] = useState('')
  const [code, setCode] = useState('')
  const [sent, setSent] = useState(false)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [google, setGoogle] = useState<'checking' | 'enabled' | 'disabled' | 'unknown'>('checking')
  useEffect(() => {
    if (!api) return
    const ctrl = new AbortController()
    const timeout = window.setTimeout(() => ctrl.abort(), 8000)
    let active = true
    fetch(url.replace(/\/+$/, '') + '/auth/v1/settings', {
      headers: { apikey: key },
      signal: ctrl.signal,
      cache: 'no-store',
    })
      .then(async (response) => {
        if (!response.ok) throw Error()
        const { external } = await response.json()
        if (active)
          setGoogle(external?.google === true ? 'enabled' : external?.google === false ? 'disabled' : 'unknown')
      })
      .catch(() => {
        if (active) setGoogle('unknown')
      })
      .finally(() => clearTimeout(timeout))
    return () => {
      active = false
      ctrl.abort()
      clearTimeout(timeout)
    }
  }, [])
  async function login(method: 'google' | 'email' | 'verify') {
    if (!api || busy) return
    setBusy(true)
    setError('')
    const redirectTo = location.origin + location.pathname
    if (shareableHash(location.hash)) sessionStorage.setItem(returnKey, location.hash)
    else sessionStorage.removeItem(returnKey)
    try {
      const result =
        method === 'google'
          ? await api.auth.signInWithOAuth({ provider: 'google', options: { redirectTo } })
          : method === 'email'
            ? await api.auth.signInWithOtp({ email: email.trim(), options: { emailRedirectTo: redirectTo } })
            : await api.auth.verifyOtp({ email: email.trim(), token: code.trim(), type: 'email' })
      if (result.error) throw result.error
      if (method === 'email') {
        sessionStorage.setItem(
          pendingEmailKey,
          JSON.stringify({ email: email.trim().toLowerCase(), at: Date.now() }),
        )
        setSent(true)
      }
      if (method === 'verify') close()
    } catch {
      setError(
        method === 'verify'
          ? '驗證失敗，請檢查代碼或重新寄送。'
          : '登入服務暫時無法使用。請確認網路與登入方式，稍後再試。',
      )
    } finally {
      setBusy(false)
    }
  }
  return (
    <>
      <p>訪客可以直接閱讀。登入後可保存個人筆記、卡片和自評，並在手機與電腦同步。</p>
      <p className="muted">
        選用 Google 登入時，Supabase 會取得你的基本個人資料與信箱，用於驗證身分與管理私人空間。
        <a href="./privacy.html" target="_blank" rel="noreferrer">
          隱私權與資料管理
        </a>
      </p>
      {api ? (
        <>
          {google === 'enabled' ? (
            <button className="btn primary ja-wide" disabled={busy} onClick={() => void login('google')}>
              使用 Google 登入
            </button>
          ) : (
            <p className="ja-info">
              {google === 'disabled'
                ? 'Google 登入尚未啟用，請使用電子信箱登入。'
                : google === 'checking'
                  ? '正在確認 Google 登入設定。'
                  : '暫時無法確認 Google 登入設定。'}
            </p>
          )}
          {account.authError && <p role="alert">{account.authError}</p>}
          <details open={google !== 'enabled' || sent}>
            <summary>使用電子信箱登入</summary>
            <p>請在這台裝置的同一個瀏覽器開啟信中的登入連結，再回到此分頁。</p>
            <form
              onSubmit={(e) => {
                e.preventDefault()
                void login('email')
              }}
            >
              <label>
                電子信箱
                <input
                  type="email"
                  autoComplete="email"
                  required
                  placeholder="you@example.com"
                  value={email}
                  onChange={(e) => {
                    setEmail(e.target.value)
                    setSent(false)
                    setCode('')
                  }}
                />
              </label>
              <button className="btn primary" type="submit" disabled={busy}>
                {sent ? '重新寄送' : '寄送登入信'}
              </button>
            </form>
            {sent && (
              <form
                onSubmit={(e) => {
                  e.preventDefault()
                  void login('verify')
                }}
              >
                <p>登入信已送出。若信中提供驗證碼，也可直接在下方輸入。</p>
                <label>
                  信箱驗證碼
                  <input
                    required
                    inputMode="numeric"
                    autoComplete="one-time-code"
                    value={code}
                    onChange={(e) => setCode(e.target.value)}
                  />
                </label>
                <button className="btn primary" disabled={busy} type="submit">
                  驗證登入
                </button>
              </form>
            )}
          </details>
        </>
      ) : (
        <p className="ja-info">此版本尚未設定雲端登入，可先選擇單機使用。</p>
      )}
      {error && <p role="alert">{error}</p>}
      <section>
        <h3>
          <HardDrive size={18} />
          單機空間
        </h3>
        <p>
          資料只存於此瀏覽器，不會同步。這台裝置的其他使用者也能開啟。清除網站資料會移除內容，請定期匯出備份。
        </p>
        <button
          className="btn"
          disabled={busy}
          onClick={async () => {
            await account.enter(localId)
            if (account.space.ready) close()
          }}
        >
          開啟單機空間
        </button>
      </section>
    </>
  )
}

function Restore({ account, s }: { account: Account; s: Space }) {
  const picker = useRef<HTMLInputElement>(null)
  const [backup, setBackup] = useState<Doc | null>(null)
  const [replace, setReplace] = useState<string[]>([])
  const [error, setError] = useState('')
  async function load(file: File) {
    setError('')
    setBackup(null)
    setReplace([])
    try {
      const parsed = JSON.parse(await file.text())
      if (parsed?.format !== 'jt-atlas' || parsed.version !== 1) throw Error('備份格式或版本不相容。')
      const contents = validate(parsed.data)
      if (s === account.space) setBackup(contents)
    } catch (e) {
      setError(e instanceof Error && !(e instanceof SyntaxError) ? e.message : '無法讀取 JSON 備份。')
    }
  }
  const items = backup ? unique(keys(backup).map(group)) : []
  const present = (k: string) => fields(k).some((f) => Object.hasOwn(s.data, f))
  const fresh = items.filter((k) => !present(k))
  const clashes = items.filter((k) => present(k) && !equal(part(s.data, k), part(backup!, k)))
  return (
    <section>
      <h3>備份與還原</h3>
      <p>JSON 包含目前空間的私人筆記、卡片、自評、收藏、足跡與偏好。檔案不含登入憑證，請妥善保管。</p>
      <div className="row">
        <button className="btn" onClick={() => download(s.data)}>
          <Download size={16} />
          匯出 JSON
        </button>
        <input
          hidden
          type="file"
          accept="application/json,.json"
          ref={picker}
          onChange={(e) => {
            const file = e.target.files?.[0]
            if (file) void load(file)
            e.target.value = ''
          }}
        />
        <button className="btn" disabled={!!s.conflicts.length} onClick={() => picker.current?.click()}>
          <Upload size={16} />
          匯入備份
        </button>
      </div>
      {error && <p role="alert">{error}</p>}
      {backup && (
        <div className="ja-info">
          <strong>還原前預覽</strong>
          <p>
            新增 {fresh.length} 筆、略過重複 {items.length - fresh.length - clashes.length} 筆、衝突{' '}
            {clashes.length} 筆。只有勾選的衝突會覆蓋目前版本。
          </p>
          {clashes.map((k) => (
            <details key={k}>
              <summary>{k}</summary>
              <Versions local={part(s.data, k)} other={part(backup, k)} source="備份" />
              <label>
                <input
                  type="checkbox"
                  checked={replace.includes(k)}
                  onChange={(e) =>
                    setReplace(e.target.checked ? [...replace, k] : replace.filter((f) => f !== k))
                  }
                />
                使用備份的內容
              </label>
            </details>
          ))}
          <div className="row">
            <button className="btn" onClick={() => setBackup(null)}>
              取消
            </button>
            <button
              className="btn primary"
              disabled={(!fresh.length && !replace.length) || !!s.conflicts.length}
              onClick={() => {
                const selected = [...fresh, ...clashes.filter((k) => replace.includes(k))]
                account.change(s, Object.fromEntries(selected.flatMap((k) => Object.entries(part(backup, k)))))
                setBackup(null)
                account.message('已還原 ' + selected.length + ' 筆資料。')
              }}
            >
              確認還原
            </button>
          </div>
        </div>
      )}
    </section>
  )
}

function Versions({ local, other, source = '雲端' }: { local: unknown; other: unknown; source?: string }) {
  return (
    <div className="ja-pair">
      {[local, other].map((v, i) => (
        <div key={i}>
          <small>{i ? source : '本機'}</small>
          <pre>{v == null ? '已刪除或不存在' : JSON.stringify(v, null, 2)}</pre>
        </div>
      ))}
    </div>
  )
}

function Conflict({ account, s, name }: { account: Account; s: Space; name: string }) {
  const local = s.data[name],
    remote = s.base[name]
  const isNote = name.startsWith('note:')
  const isCard = name.startsWith('card:')
  const deletion = 'delete:' + name.slice(5)
  const show = (d: Doc) => (isCard && d[deletion] ? { 狀態: '已刪除', 內容: d[name] } : d[name])
  const canEdit = (isNote || isCard) && plain(local) && plain(remote)
  const [merge, setMerge] = useState<Doc | null>(null)
  const choose = (diff: Doc) => account.resolve(s, name, diff)
  return (
    <section className="ja-conflict">
      <h3>兩個版本有差異</h3>
      <small>{name}</small>
      <Versions local={show(s.data)} other={show(s.base)} />
      <div className="row">
        <button className="btn" disabled={s.busy} onClick={() => choose(part(s.data, name))}>
          保留本機
        </button>
        <button className="btn" disabled={s.busy} onClick={() => choose(part(s.base, name))}>
          採用雲端
        </button>
        {(isNote || isCard) && plain(local) && (
          <button
            className="btn"
            disabled={s.busy}
            onClick={() => {
              const id = stamp()
              const copy = isNote ? { ...local, id, title: local.title + '（副本）' } : { ...local, id }
              choose({ ...part(s.base, name), [(isNote ? 'note:' : 'card:') + id]: copy })
            }}
          >
            另存本機副本
          </button>
        )}
        {canEdit && (
          <button className="btn" disabled={s.busy} onClick={() => setMerge({ ...local })}>
            手動合併
          </button>
        )}
      </div>
      {merge && (
        <>
          {(isNote ? ['title', 'body', 'tag'] : ['q', 'a', 'tag']).map((k) => (
            <label key={k}>
              {{ title: '標題', body: '內文', q: '題目', a: '答案', tag: '標籤' }[k]}
              <textarea
                rows={['title', 'tag'].includes(k) ? 1 : 4}
                value={String(merge[k] ?? '')}
                onChange={(e) => setMerge({ ...merge, [k]: e.target.value })}
              />
            </label>
          ))}
          <button
            className="btn primary"
            disabled={s.busy}
            onClick={() => choose(isCard ? { [name]: merge, [deletion]: null } : { [name]: merge })}
          >
            套用合併
          </button>
        </>
      )}
    </section>
  )
}

function Panel({ account, close }: { account: Account; close: () => void }) {
  const dialog = useRef<HTMLDialogElement>(null)
  const s = account.space
  const local = s.id === localId
  const state = local
    ? '僅存本機'
    : s.conflicts.length
      ? '需要處理'
      : s.busy
        ? '同步中'
        : pending(s)
          ? '待上傳'
          : s.error || !s.last
            ? '尚未同步'
            : '已同步'
  useEffect(() => {
    const el = dialog.current!
    el.showModal()
    return () => el.close()
  }, [])
  return (
    <dialog
      className="ja-account"
      ref={dialog}
      aria-labelledby="ja-heading"
      onCancel={(e) => {
        e.preventDefault()
        close()
      }}
      onClick={(e) => {
        if (e.target === dialog.current) close()
      }}
    >
      <div className="ja-content">
        <div className="ja-heading">
          <h2 id="ja-heading">{local ? '單機空間' : '帳號與同步'}</h2>
          <button className="btn" aria-label="關閉帳號面板" onClick={close}>
            <X size={18} />
          </button>
        </div>
        {!s.id ? (
          <Login account={account} close={close} />
        ) : (
          <>
            <div className="ja-info" aria-live="polite">
              <h3>
                {local ? <HardDrive size={18} /> : <Cloud size={18} />}
                {state}
              </h3>
              {local ? (
                <p>只存於這台裝置，不會同步。離開後仍可由此瀏覽器再次開啟。</p>
              ) : (
                <>
                  <p>{s.email}</p>
                  <p>最近成功同步　{s.last ? new Date(s.last).toLocaleString('zh-TW') : '尚無紀錄'}</p>
                  {!!s.conflicts.length && (
                    <p>請逐一處理 {s.conflicts.length} 筆差異，兩個版本都會保留至你做出選擇。</p>
                  )}
                  <button className="btn" disabled={s.busy} onClick={() => void account.sync()}>
                    <RefreshCw size={16} />
                    立即同步
                  </button>
                </>
              )}
              {s.error && <p role="alert">{s.error}</p>}
              {s.storageError && <p role="alert">{s.storageError}</p>}
            </div>
            {s.conflicts.map((k) => (
              <Conflict key={k} account={account} s={s} name={k} />
            ))}
            {!local && (
              <section>
                <h3>信任這台裝置</h3>
                <p>
                  {s.trusted
                    ? '此瀏覽器會保留登入狀態和私人資料副本。取消信任會移除本機副本和長期登入狀態，已同步的資料仍在雲端。'
                    : '目前僅在此分頁保留登入狀態與私人資料。完成同步後，可選擇在自己的裝置保留登入和資料副本。'}
                </p>
                <button
                  className="btn"
                  disabled={s.busy || !s.last || pending(s) || !!s.error}
                  onClick={() => void account.trust(s)}
                >
                  {s.trusted && <Check size={16} />}
                  {s.trusted ? '取消信任這台裝置' : '信任這台裝置'}
                </button>
              </section>
            )}
            {s.ready && <Restore account={account} s={s} />}
            <section className="row">
              <button className="btn" disabled={s.busy} onClick={() => void account.leave(s)}>
                {local ? '離開單機空間' : '登出並清除本機副本'}
              </button>
              {s.ready && (
                <button
                  className="btn ja-danger"
                  disabled={s.busy || !!s.conflicts.length || (!local && (!!s.error || pending(s)))}
                  onClick={() => void account.erase(s)}
                >
                  {local ? '清除單機資料' : '清除個人雲端資料'}
                </button>
              )}
            </section>
          </>
        )}
      </div>
    </dialog>
  )
}

export function useAccount(toast: (msg: string) => void) {
  const [account] = useState(() => new Account())
  const [, refresh] = useReducer((v) => v + 1, 0)
  const [opened, setOpened] = useState(false)
  const show = useCallback(() => setOpened(true), [])
  account.notify = refresh
  account.message = toast
  useEffect(() => account.connect(), [account])
  const s = account.space
  const patch = useCallback((changes: Doc) => account.change(s, changes), [account, s])
  const personal = !!s.id && s.ready
  return {
    data: s.data,
    patch,
    personal,
    identity: personal ? s.id : '',
    show,
    panel: opened ? <Panel key={s.id} account={account} close={() => setOpened(false)} /> : null,
  }
}
