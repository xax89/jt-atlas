import test from 'node:test'
import assert from 'node:assert/strict'
import { timelineRows } from '../src/events'
import { allStories } from '../src/model'
import { annual } from '../src/readingIndex'
import { readView, viewHash } from '../src/routes'
import { eraTargets, scrollBatch, timelineWindow } from '../src/timeline'

const rows = timelineRows(allStories, 0, 0)
const targets = eraTargets(rows)
const scope = '#timeline'

test('六段年代跳轉以事件起始年定位，篩選後不跳至別的年代', () => {
  assert.deepEqual(targets.map((t) => t.label), ['史前', '古代', '中世紀', '近代', '20 世紀', '21 世紀'])
  assert.deepEqual(targets.map((t) => rows[t.index].year), [-14000, -3500, 581, 1500, 1903, 2001])
  const dates = [-3501, -3500, 499, 500, 1499, 1500, 1900, 1901, 2000, 2001]
  assert.deepEqual(eraTargets(dates.map((year) => ({ year }))).map((t) => t.index), [0, 1, 3, 5, 7, 9])
  const recent = rows.filter((r) => r.year > 2000)
  assert.deepEqual(eraTargets(recent).map((t) => t.index), [-1, -1, -1, -1, -1, 0])
})

test('議題年表與卷首大事只在往下捲近底部時加載一批，最後一批不會重複', () => {
  for (const count of [rows.length, annual.length]) {
    let range = timelineWindow(scope, count)
    assert.equal(range.end, 24)
    assert.equal(scrollBatch(range, count, 0, 0, 0), undefined)
    assert.equal(scrollBatch(range, count, 10, 0, 500), undefined)
    assert.equal(scrollBatch(range, count, -10, 0, 0), undefined)
    while (range.end < count) {
      const action = scrollBatch(range, count, 30, 0, 100)
      assert.equal(action, 'next')
      const next = timelineWindow(scope, count, range, action)
      assert.equal(next.end, Math.min(range.end + 24, count))
      assert.equal(next.start, 0)
      range = next
    }
    assert.equal(scrollBatch(range, count, 10, 0, 0), undefined)
  }
})

test('跳至最近年代不需先渲染整份年表，仍能上捲、返回及重設篩選', () => {
  const count = rows.length
  const index = targets[5].index
  const jump = timelineWindow(scope, count, undefined, index)
  assert.equal(jump.start, index)
  assert.equal(jump.end - jump.start, 24)
  const action = scrollBatch(jump, count, -50, -25, 1000)
  assert.equal(action, 'previous')
  const previous = timelineWindow(scope, count, jump, action)
  assert.equal(previous.start, index - 24)
  assert.equal(previous.end, jump.end)
  assert.equal(timelineWindow(scope, count, previous), previous)
  assert.equal(viewHash({ ...readView(scope), timelineWindow: previous }), scope)
  assert.deepEqual(timelineWindow('#filtered', 12, previous), { scope: '#filtered', start: 0, end: 12 })
})

test('兩個時點的對照用全形斜線，連續時段保留起迄且原始時間不變', () => {
  const date = (id: string) => rows.find((r) => r.s.id === id)!.t
  assert.equal(date('f-06-3'), '西元前 1776／1776')
  assert.equal(date('d-oil'), '1973／1979')
  assert.equal(date('b-app-01'), '2000／2019')
  assert.equal(date('f-04-4'), '西元前1500–西元1200')
  assert.equal(date('f-15-5'), '1405–1433')
  assert.equal(date('d-24'), '1776')
  assert.equal(allStories.find((s) => s.id === 'f-06-3')!.time[0][0], '西元前1776–西元1776')
})
