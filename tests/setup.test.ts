import { expect, it } from 'vitest'
import { initial, dimensions, defaults, restore, validBindings } from '../src/setup'
import { sizes, layoutKeys, type Layout } from '../src/geometry/layout'
import { pose } from '../src/geometry/pose'
import { keycaps } from '../src/geometry/solids'
it.each(Object.keys(sizes) as Layout[])('checks %s layout at both spacing limits', (layout) => {
  for (const spacing of [17, 21]) {
    const s = { ...initial, spacing, layout, cap: 16, height: 26 }
    const keys = layoutKeys(layout, spacing)
    expect(keys.length).toBe({ '60%': 61, '65%': 67, '75%': 81, TKL: 87, 'Full-size': 104 }[layout])
    expect(new Set(keys.map((k) => k.code)).size).toBe(keys.length)
    const b = dimensions(s)
    for (const [i, k] of keys.entries()) {
      expect(Math.abs(k.x) + (spacing * k.units) / 2).toBeLessThan(b.width / 2)
      expect(Math.abs(k.z) + (spacing * k.tall) / 2).toBeLessThan(b.depth / 2)
      for (const other of keys.slice(i + 1)) {
        const gap = Math.max(
          Math.abs(k.x - other.x) - (spacing * (k.units + other.units)) / 2,
          Math.abs(k.z - other.z) - (spacing * (k.tall + other.tall)) / 2,
        )
        if (gap < -1e-6) throw Error(k.code + ' overlaps ' + other.code)
      }
    }
    const m = pose({ pitch: 30, yaw: 70, roll: -15 }, b, 12)
    const caps = keycaps(s)
    caps.applyMatrix4(m.transform)
    caps.computeBoundingBox()
    expect(caps.boundingBox!.min.y).toBeGreaterThan(12)
    expect(m.points.Front.y).toBeCloseTo(m.lift + 12)
  }
})
it('validates storage and resets unavailable bindings', () => {
  expect(restore('{bad')).toEqual(defaults)
  expect(restore(JSON.stringify({ ...defaults, setup: { ...initial, spacing: -1 } }))).toEqual(
    defaults,
  )
  expect(
    validBindings({ ...initial, layout: '60%', four: ['F1', 'KeyA', 'KeyB', 'KeyC'] }).four,
  ).toEqual(initial.four)
  expect(restore(JSON.stringify(defaults))).toEqual(defaults)
})
