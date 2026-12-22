// Navigation landmarks only. A long period stays at its first recorded year.
const eras = [
  { label: '史前', from: -Infinity },
  { label: '古代', from: -3500 },
  { label: '中世紀', from: 500 },
  { label: '近代', from: 1500 },
  { label: '20 世紀', from: 1901 },
  { label: '21 世紀', from: 2001 },
]

export function eraTargets(rows: { year: number }[]) {
  return eras.map(({ label, from }, i) => ({
    label,
    index: rows.findIndex(({ year }) => year >= from && year < (eras[i + 1]?.from ?? Infinity)),
  }))
}

export type TimelineWindow = { scope: string; start: number; end: number }
const batchSize = 24

// Keep the loaded section in the local view history alongside scroll position.
// A jump starts directly at the target instead of mounting all earlier entries.
export function timelineWindow(
  scope: string,
  count: number,
  prior?: TimelineWindow,
  action?: 'previous' | 'next' | number,
): TimelineWindow {
  if (typeof action === 'number' || !prior || prior.scope !== scope) {
    const start = typeof action === 'number' ? action : 0
    return { scope, start, end: Math.min(count, start + batchSize) }
  }
  if (action === 'previous') return { ...prior, start: Math.max(0, prior.start - batchSize) }
  if (action === 'next') return { ...prior, end: Math.min(count, prior.end + batchSize) }
  return prior
}

// Distances are relative to the scrollable page, not the browser window.
export function scrollBatch(
  range: TimelineWindow,
  count: number,
  movement: number,
  distanceAbove: number,
  distanceBelow: number,
) {
  if (movement < 0 && range.start > 0 && distanceAbove < -4) return 'previous'
  if (movement > 0 && range.end < count && distanceBelow < 360) return 'next'
}
