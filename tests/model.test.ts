import { describe, expect, it } from 'vitest'
import { chassis, keycaps, atlasSize } from '../src/geometry/solids'
import { board, keys } from '../src/geometry/layout'
import { framing, fov, boundZoom, angles } from '../src/geometry/camera'
import { Vector3 } from 'three'

describe('rendered keyboard', () => {
  it('matches the real dimensions and rests on the desk plane', () => {
    const body = chassis()
    body.computeBoundingBox()
    const bounds = body.boundingBox!
    const size = bounds.getSize(new Vector3())
    expect(bounds.min.y).toBe(0)
    expect(size.x).toBeCloseTo(board.width)
    expect(size.z).toBeCloseTo(board.depth)
    expect(size.y).toBeCloseTo(board.height)
  })
  it('assigns each key an atlas cell and finite indexed geometry', () => {
    expect(keys.length).toBeLessThan(atlasSize ** 2)
    for (const geo of [chassis(), keycaps()]) {
      for (const name of ['position', 'normal', 'uv', 'color']) {
        const data = geo.getAttribute(name)
        expect(data.count).toBe(geo.getAttribute('position').count)
        expect(data.array.every(Number.isFinite)).toBe(true)
      }
      expect(geo.index!.array.every((v) => v < geo.getAttribute('position').count)).toBe(true)
    }
  })
})
describe('camera framing', () => {
  it.each([0.6, 1, 1.5, 2, 3])('fits the chassis in both projections at aspect %s', (aspect) => {
    const { distance, span } = framing(aspect)
    expect(2 * distance * Math.tan((fov * Math.PI) / 360)).toBeCloseTo(span)
    expect(span * aspect).toBeGreaterThan(board.width)
    expect(span).toBeGreaterThan(board.depth)
  })
  it('clamps zoom, with every preset on or above the horizon', () => {
    expect([-1, 100, 999].map(boundZoom)).toEqual([50, 100, 200])
    expect(Object.values(angles).every((v) => v[1] >= 0)).toBe(true)
  })
})
