// Stored years are signed calendar years. 0 is reserved for an open filter.
// Never convert "years before present" or imprecise archaeological estimates.
export const formatYear = (year: number) => (year < 0 ? '西元前' + Math.abs(year) : String(year))
export function formatPeriod(ys: number[]) {
  const dates = [...new Set(ys.filter(Boolean))]
  if (!dates.length) return '年代未定'
  if (dates.length === 1) return formatYear(dates[0])
  return dates
    .map((n, i) => (i && dates[0] < 0 ? (n < 0 ? '前' + Math.abs(n) : '西元' + n) : formatYear(n)))
    .join('–')
}
// Show all attested ancient dates but keep each contemporary year reachable.
// Include typed endpoints even when they lie between two recorded dates.
export function yearTicks(observations: number[], lo: number, hi: number) {
  const first = Math.min(...observations),
    last = Math.max(...observations)
  const ticks = new Set([...observations, lo, hi])
  for (let n = Math.max(first, 1800); n <= last; n++) ticks.add(n)
  return [...ticks].filter(Boolean).sort((a, b) => a - b)
}
