import { useLayoutEffect, useRef } from 'react'
import type { RefObject } from 'react'
import { init, readView, viewHash } from './routes'
import type { View } from './routes'

function signingIn() {
  const hash = new URLSearchParams(location.hash.slice(1))
  return (
    hash.has('access_token') ||
    hash.has('error_description') ||
    new URLSearchParams(location.search).has('code')
  )
}

function index(): number | undefined {
  const i = history.state?.jtAtlas
  return Number.isSafeInteger(i) && i >= 0 ? i : undefined
}

// Only a counter is written to history.state. Cache previous views in this
// document, so Back can restore filters and scroll without sharing them.
export function useAtlasHistory(
  view: View,
  update: (v: View) => void,
  pane: RefObject<HTMLElement | null>,
  identity: string,
  reset: () => void,
) {
  const cache = useRef(new Map<number, View>())
  const pointer = useRef(index() ?? 0)
  const current = useRef('')
  const replacing = useRef(true)
  const replace = () => {
    replacing.current = true
  }
  useLayoutEffect(() => {
    cache.current.clear()
  }, [identity])
  useLayoutEffect(() => {
    if (signingIn()) return
    const url = location.pathname + viewHash(view)
    const prev = cache.current.get(pointer.current)
    const localChange =
      prev &&
      ((view.mode === 'mine' && (view.note !== prev.note || view.story !== prev.story)) ||
        (view.tab === 4 && view.card !== prev.card))
    if (!replacing.current && (current.current !== url || localChange)) {
      pointer.current++
      history.pushState({ jtAtlas: pointer.current }, '', url)
    } else if (index() !== pointer.current || location.pathname + location.hash !== url) {
      history.replaceState({ jtAtlas: pointer.current }, '', url)
    }
    replacing.current = false
    current.current = url
    const key = pointer.current
    const views = cache.current
    views.set(key, view)
    if (views.size > 80) views.delete(views.keys().next().value!)
    // The timeline's keyed <main> can be detached before layout cleanup.
    // Track its last position while it still has a rendered scroll area.
    const timeline = view.tab === 2 ? pane.current : null
    let offset = timeline?.scrollTop ?? view.offset
    const track = () => {
      if (timeline?.isConnected) offset = timeline.scrollTop
    }
    timeline?.addEventListener('scroll', track, { passive: true })
    const remember = () => {
      track()
      if (views.has(key)) views.set(key, { ...view, offset: timeline ? offset : pane.current?.scrollTop ?? view.offset })
    }
    const navigate = () => {
      if (signingIn()) return
      const next = index()
      if (next === pointer.current && current.current === location.pathname + location.hash) return
      remember()
      // Manual hash navigation triggers popstate and hashchange on some engines.
      const target = next ?? pointer.current + 1
      const prior = next === undefined ? undefined : views.get(next)
      pointer.current = target
      current.current = location.pathname + location.hash
      if (next === undefined) history.replaceState({ jtAtlas: target }, '', current.current)
      replace()
      reset()
      update(prior && viewHash(prior) === location.hash ? { ...prior } : readView(location.hash))
    }
    window.addEventListener('popstate', navigate)
    window.addEventListener('hashchange', navigate)
    return () => {
      timeline?.removeEventListener('scroll', track)
      window.removeEventListener('popstate', navigate)
      window.removeEventListener('hashchange', navigate)
      remember()
    }
  }, [view, identity])
  function back() {
    if ((index() ?? 0) > 0) history.back()
    else {
      replace()
      reset()
      update({ ...init })
    }
  }
  return { back, replace }
}
