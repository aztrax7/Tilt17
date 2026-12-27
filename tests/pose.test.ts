import { expect, it, describe } from 'vitest'
import { Vector3, Matrix4 } from 'three'
import { board } from '../src/geometry/layout'
import { chassis, keycaps } from '../src/geometry/solids'
import {
  local,
  corners,
  references,
  pose,
  radians,
  degrees,
  flat,
  experiment,
  fixed,
} from '../src/geometry/pose'

describe('desk geometry', () => {
  it('rounds the nominal depth consistently and suppresses negative zero', () => {
    expect(fixed(board.depth)).toBe('136.83')
    expect(fixed(-1e-14, 4)).toBe('0.0000')
  })
  it.each([0, 17, 30, 45, 90])('isolated pitch %d° fixes both front corners', (pitch) => {
    const result = pose({ ...flat, pitch })
    const theta = (pitch * Math.PI) / 180
    expect(radians(pitch)).toBeCloseTo(theta, 12)
    expect(degrees(theta)).toBeCloseTo(pitch, 12)
    expect(result.lift).toBe(0)
    expect(result.rise).toBeCloseTo(board.depth * Math.sin(theta), 9)
    expect(result.projected).toBeCloseTo(board.depth * Math.cos(theta), 9)
    expect(result.normal.distanceTo(new Vector3(0, Math.cos(theta), Math.sin(theta)))).toBeLessThan(
      1e-10,
    )
    for (const name of ['Front left', 'Front right'] as const)
      expect(local[name].distanceTo(result.points[name])).toBeLessThan(1e-10)
  })
  it('matches world-axis matrix multiplication and independently applied rotations', () => {
    const model = pose({ pitch: 17, roll: -12, yaw: 54 })
    const rx = new Matrix4().makeRotationX(radians(17))
    const rz = new Matrix4().makeRotationZ(radians(-12))
    const ry = new Matrix4().makeRotationY(radians(54))
    const product = ry.clone().multiply(rz).multiply(rx)
    for (const name of references) {
      const expected = local[name]
        .clone()
        .sub(local.Front)
        .applyMatrix4(rx)
        .add(local.Front)
        .applyMatrix4(rz)
        .applyMatrix4(ry)
      expected.y += model.lift
      expect(expected.distanceTo(model.points[name])).toBeLessThan(1e-9)
      expect(
        local[name]
          .clone()
          .applyMatrix4(product)
          .distanceTo(local[name].clone().applyMatrix3(model.rotation)),
      ).toBeLessThan(1e-9)
    }
    expect(model.rotation.determinant()).toBeCloseTo(1, 12)
    expect(model.normal.length()).toBeCloseTo(1, 12)
    expect(model.normal.dot(model.points.Rear.clone().sub(model.points.Front))).toBeCloseTo(0, 10)
    expect(model.rise).toBeCloseTo(board.depth * Math.sin(radians(17)) * Math.cos(radians(-12)), 10)
    expect(Math.hypot(model.projected, model.rise)).toBeCloseTo(board.depth, 10)
    expect(model.projected).toBeGreaterThan(pose(experiment).projected)
  })
  it('checks extreme configurations against rendered vertices and the desk envelope', () => {
    const meshes = [chassis(), keycaps()]
    for (const pitch of [0, 17, 30])
      for (const yaw of [-90, -30, 0, 90])
        for (const roll of [-15, 0, 15]) {
          const m = pose({ pitch, yaw, roll })
          expect(Math.min(...corners.map((n) => m.points[n].y))).toBeCloseTo(0, 9)
          expect(m.lift).toBeGreaterThanOrEqual(0)
          const p = new Vector3()
          for (const mesh of meshes) {
            const vertices = mesh.getAttribute('position')
            let min = Infinity
            for (let i = 0; i < vertices.count; i++)
              min = Math.min(min, p.fromBufferAttribute(vertices, i).applyMatrix4(m.transform).y)
            expect(min).toBeGreaterThanOrEqual(-1e-5)
          }
        }
  })
  it('rotates right toward the rear at positive yaw and raises right at positive roll', () => {
    const yaw = pose({ ...flat, yaw: 90 })
    expect(yaw.points['Front right'].z).toBeCloseTo(-board.width / 2)
    const roll = pose({ ...flat, roll: 15 })
    expect(roll.points['Front right'].y).toBeCloseTo(board.width * Math.sin(Math.PI / 12))
    expect(roll.lift).toBeCloseTo((board.width / 2) * Math.sin(Math.PI / 12))
  })
})
