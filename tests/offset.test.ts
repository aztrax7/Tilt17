import { expect, it } from 'vitest'
import { Taps, outputTime } from '../src/offset'
function trial(errors: number[]) {
  const run = new Taps()
  errors.forEach((e, i) => run.tap(2000 + i * 500 + e))
  return run
}
for (const shift of [-75, 0, 32])
  it('recovers ' + shift + ' ms despite warmup, misses and outliers', () => {
    const run = trial([135, ...Array(16).fill(shift)])
    run.tap(500)
    run.tap(2500)
    expect(run.result()).toMatchObject({ offset: shift, count: 17, mad: 0, extras: 1 })
  })
it('rejects sparse, erratic, drifting and duplicate inputs', () => {
  for (const errors of [
    Array(15).fill(5),
    Array.from({ length: 20 }, (_, i) => (i % 2 ? 60 : -60)),
    Array.from({ length: 20 }, (_, i) => i * 5),
  ])
    expect(trial(errors).result().offset).toBeNull()
  const r = trial(Array(20).fill(0))
  for (let i = 0; i < 4; i++) r.tap(2010)
  expect(r.result().offset).toBeNull()
})
it('maps output clock and rejects stale or missing timestamps', () => {
  expect(outputTime({ contextTime: 2, performanceTime: 1000 }, 1020)).toBe(2020)
  expect(outputTime({ contextTime: 2, performanceTime: 1000 }, 1500)).toBeNull()
  expect(outputTime({}, 50)).toBeNull()
})
