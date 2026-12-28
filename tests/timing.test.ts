import { it, expect } from 'vitest'
import { Run, pattern, presets, summarize, capacity } from '../src/timing'
import { defaults } from '../src/setup'
const trial = { settings: presets.Standard, profile: defaults, physical: defaults.angles }
const make = () => new Run(trial, 3000)
it('regenerates the same lanes and targets for a matched comparison', () => {
  const a = make()
  expect(pattern({ ...trial.settings })).toEqual(a.cues)
  expect(pattern({ ...trial.settings, seed: 18 })).not.toEqual(a.cues)
  expect(a.cues).toEqual(new Run({ ...trial, physical: { pitch: 0, yaw: 0, roll: 0 } }, 8000).cues)
})
it.each(Object.values(presets))('keeps $count targets in the configured time', (s) => {
  const cues = pattern(s)
  expect(cues).toHaveLength(s.count)
  expect(cues[0].expected).toBe(0)
  expect(cues.at(-1)!.expected + 90).toBeLessThan(s.seconds * 1000)
  expect(cues.every((c, i) => !i || c.expected - cues[i - 1].expected >= 199.999)).toBe(true)
  expect(() => pattern({ ...s, count: capacity(s) + 1 })).toThrow()
})
it('matches window edges, ignores held repeats, and counts additional inputs separately', () => {
  const r = make()
  const code = trial.profile.setup.four[r.cues[0].lane]
  expect(r.press('KeyX', 2960)).toBe('wrong key')
  expect(r.press(code, 2910)).toBe(-90)
  expect(r.press(code, 3000, true)).toBeUndefined()
  expect(r.press(code, 3000)).toBeUndefined()
  r.release(code)
  expect(r.press(code, 3020)).toBe('duplicate')
  r.release(code)
  expect(r.press(code, 3091)).toBe('outside window')
  expect(r.extras).toHaveLength(3)
  expect(r.cues[0].absolute).toBe(90)
  expect(r.finish(22999)).toBeNull()
  const result = r.finish(23000)!
  expect(summarize(result).misses).toBe(35)
  expect(r.finish(23001)).toBeNull()
})
it('scores signed and absolute error, median, SD and RMS from hits only', () => {
  const r = make()
  ;[-30, 10, 20, 0].forEach((error, i) => {
    const cue = r.cues[i],
      code = trial.profile.setup.four[cue.lane]
    r.press(code, r.zero + cue.expected + error)
    r.release(code)
  })
  const s = summarize(r)
  expect(s).toMatchObject({ hits: 4, misses: 32, mae: 15, median: 15, bias: 0 })
  expect(s.rms).toBeCloseTo(Math.sqrt(350))
  expect(s.sd).toBeCloseTo(Math.sqrt(350))
  expect(s.accuracy).toBeCloseTo(400 / 36)
})
it('rejects interrupted runs and provides no timing estimate without hits', () => {
  const r = make()
  r.cancel()
  expect(r.finish(99999)).toBeNull()
  expect(summarize(r)).toMatchObject({ mae: null, accuracy: 0, missRate: 100 })
  expect(summarize({ cues: [], extras: [] })).toMatchObject({ mae: null, accuracy: null })
  expect(summarize({ cues: [{ ...r.cues[0], error: NaN }], extras: [] }).hits).toBe(0)
})
