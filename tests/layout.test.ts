import { describe, expect, it } from 'vitest'
import { keys, board, dial, unit } from '../src/geometry/layout'

describe('compact ANSI geometry', () => {
  it('places 81 switches across six rows with a standard key pitch', () => {
    expect(keys).toHaveLength(81)
    expect(Array.from({ length: 6 }, (_, i) => keys.filter((k) => k.row === i).length)).toEqual([
      14, 15, 15, 14, 13, 10,
    ])
    const x = (s: string) => keys.find((k) => k.label === s)!.x
    expect(x('J') - x('F')).toBeCloseTo(3 * 19.05)
    expect(keys.find((k) => k.label === 'Space')?.units).toBe(6.25)
  })
  it('keeps every key inside the rim and clear of all other keys and the dial', () => {
    for (const [i, k] of keys.entries()) {
      expect(Math.abs(k.x) + (k.units * unit) / 2).toBeLessThan(board.width / 2)
      expect(Math.abs(k.z) + unit / 2).toBeLessThan(board.depth / 2)
      for (const other of [...keys.slice(i + 1), { ...dial, units: (dial.radius * 2) / unit }]) {
        const gap = Math.max(
          Math.abs(k.z - other.z) - unit,
          Math.abs(k.x - other.x) - ((k.units + other.units) * unit) / 2,
        )
        expect(gap).toBeGreaterThan(-1e-6)
      }
    }
  })
})
