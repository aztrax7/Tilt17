import { it, expect } from 'vitest'
import { bestPitch, byPitch, histogram, pooled, csv, json, comparable } from '../src/analytics'
import { defaults } from '../src/setup'
import { Run, presets } from '../src/timing'
function sample(pitch: number, errors: number[]) {
  const r = new Run(
    { settings: presets.Foundation, profile: defaults, physical: { pitch, yaw: 0, roll: 0 } },
    3000,
  )
  errors.forEach((error, i) => {
    const cue = r.cues[i],
      code = defaults.setup.four[cue.lane]
    r.press(code, r.zero + cue.expected + error)
    r.release(code)
  })
  r.press('KeyX', r.zero + 800)
  return r.finish(16000)!
}
it('pools hits, tracks extras and handles no hits', () => {
  const rows = [sample(2, [-90]), sample(2, [90, 0, 0]), sample(17, [])]
  const groups = byPitch(rows)
  expect(groups[0].mae).toBeCloseTo(45, 10)
  expect(groups[0]).toMatchObject({ hits: 4, runs: 2, extra: 2, total: 32 })
  expect(groups[1]).toMatchObject({ mae: null, sd: null, hits: 0, accuracy: 0 })
  expect(pooled(rows).accuracy).toBeCloseTo(400 / 51)
  expect(
    histogram(rows)
      .filter((x) => x.hits)
      .map((x) => x.hits),
  ).toEqual([1, 2, 1])
  expect(bestPitch(rows)).toBeNull()
})
it('ranks matched trials only and handles ties', () => {
  const a = sample(0, [10, 20]),
    b = sample(17, [8, 11])
  expect(bestPitch([a, b])?.pitch).toBe(17)
  expect(bestPitch([a, sample(17, [-20, 10])])).toBeNull()
  expect(comparable([a, { ...b, bindings: ['A', 'B', 'C', 'D'] }])).toBe(false)
  expect(bestPitch([a, { ...b, settings: presets.Sprint }])).toBeNull()
})
it('exports all misses, hits and extra inputs with original session data', () => {
  const runs = [sample(17, [0, 20])]
  expect(csv(runs, true).split('\r\n')).toHaveLength(18)
  expect(csv(runs, false).split('\r\n')).toHaveLength(2)
  expect(JSON.parse(json(runs)).sessions[0]).toMatchObject(runs[0])
})
