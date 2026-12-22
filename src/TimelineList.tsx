import { useLayoutEffect, useRef, useState } from 'react'
import type { ReactNode } from 'react'
import { scrollBatch, timelineWindow, type TimelineWindow } from './timeline'
import './TimelineList.css'

type Props<T> = {
  rows: T[]
  targets?: { label: string; index: number }[]
  scope: string
  saved?: TimelineWindow
  change: (next: TimelineWindow) => void
  children: (entry: T, index: number) => ReactNode
}

export function TimelineList<T>({ rows, targets, scope, saved, change, children }: Props<T>) {
  const list = useRef<HTMLDivElement>(null)
  const bar = useRef<HTMLElement>(null)
  const [current, setCurrent] = useState(-1)
  const jump = useRef(false)
  const anchor = useRef<{ node: Element; top: number } | null>(null)
  const range = timelineWindow(scope, rows.length, saved)
  const { start, end } = range

  function load(action: 'previous' | 'next' | number) {
    const first = list.current?.firstElementChild
    if (action === 'previous' && first) anchor.current = { node: first, top: first.getBoundingClientRect().top }
    jump.current = typeof action === 'number'
    change(timelineWindow(scope, rows.length, range, action))
  }

  useLayoutEffect(() => {
    const container = list.current!
    const pane = container.closest('main')!
    const top = () => bar.current?.getBoundingClientRect().bottom ?? pane.getBoundingClientRect().top
    if (jump.current) {
      pane.scrollTop +=
        container.getBoundingClientRect().top - pane.getBoundingClientRect().top - bar.current!.offsetHeight
      jump.current = false
    } else if (anchor.current) {
      // Keep the first visible event stationary when prepending earlier rows.
      pane.scrollTop += anchor.current.node.getBoundingClientRect().top - anchor.current.top
      anchor.current = null
    }
    function highlight() {
      if (!targets) return
      const edge = top() + 2
      let index = -1
      for (const target of targets) {
        if (target.index < 0 || target.index >= end) continue
        if (target.index <= start || container.children[target.index - start].getBoundingClientRect().top <= edge)
          index = target.index
      }
      setCurrent(index)
    }
    highlight()
    let last = pane.scrollTop
    function scroll() {
      const y = pane.scrollTop
      const bounds = container.getBoundingClientRect()
      const action = scrollBatch(
        range,
        rows.length,
        y - last,
        top() - bounds.top,
        bounds.bottom - pane.getBoundingClientRect().bottom,
      )
      if (action) load(action)
      last = y
      highlight()
    }
    pane.addEventListener('scroll', scroll, { passive: true })
    return () => pane.removeEventListener('scroll', scroll)
  })

  return (
    <>
      {targets && (
        <nav ref={bar} aria-label="年代跳轉" className="timeline-eras">
          {targets.map(({ label, index }) => (
            <button
              key={label}
              disabled={index < 0}
              aria-current={index >= 0 && index === current ? 'location' : undefined}
              onClick={() => load(index)}
            >
              {label}
            </button>
          ))}
        </nav>
      )}
      {start > 0 && (
        <button className="timeline-more" onClick={() => load('previous')}>載入較早的事件</button>
      )}
      <div ref={list}>
        {rows.slice(start, end).map((row, i) => children(row, start + i))}
      </div>
      {end < rows.length && (
        <button className="timeline-more" onClick={() => load('next')}>載入更多事件</button>
      )}
    </>
  )
}
