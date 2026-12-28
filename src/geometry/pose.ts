import { Euler, MathUtils, Matrix3, Matrix4, Quaternion, Vector3 } from 'three'
import { board } from './layout'

export const experiment = { pitch: 17, yaw: 0, roll: 0 }
export const flat = { pitch: 0, yaw: 0, roll: 0 }
export type Angles = typeof experiment
export const limits = { pitch: [0, 30], yaw: [-90, 90], roll: [-15, 15] } as const
export const overlays = {
  axes: 'Coordinate axes',
  normal: 'Surface normal',
  arcs: 'Angle arcs',
  dimensions: 'Dimensions',
  footprint: 'Projected footprint',
  points: 'Reference points',
  pivot: 'Rotation pivots',
  heights: 'Elevations',
}
export type Layer = keyof typeof overlays
export const radians = MathUtils.degToRad
export const degrees = MathUtils.radToDeg
function basePoints(boardSize: typeof board) {
  const board = boardSize
  const halfWidth = board.width / 2
  const halfDepth = board.depth / 2
  return {
    Front: new Vector3(0, 0, halfDepth),
    Rear: new Vector3(0, 0, -halfDepth),
    Center: new Vector3(),
    'Front left': new Vector3(-halfWidth, 0, halfDepth),
    'Front right': new Vector3(halfWidth, 0, halfDepth),
    'Rear right': new Vector3(halfWidth, 0, -halfDepth),
    'Rear left': new Vector3(-halfWidth, 0, -halfDepth),
  }
}
export const local = basePoints(board)
export type Reference = keyof typeof local
export const references = Object.keys(local) as Reference[]
export const corners: Reference[] = ['Front left', 'Front right', 'Rear right', 'Rear left']
const up = new Vector3(0, 1, 0)

// Column vectors, fixed world axes. The rightmost rotation acts first.
// T(lift) Ry Rz T(front) Rx T(-front) applies pitch about the lower front edge.
export function pose(angles: Angles, size = board, elevation = 0) {
  const local = basePoints(size)
  const { pitch, yaw, roll } = angles
  const x = radians(pitch),
    y = radians(yaw),
    z = radians(roll)
  const orientation = new Quaternion().setFromEuler(new Euler(x, y, z, 'YZX'))
  const transform = new Matrix4().makeRotationFromQuaternion(orientation)
  const rotation = new Matrix3().setFromMatrix4(transform)
  const lateral = new Matrix4().makeRotationY(y).multiply(new Matrix4().makeRotationZ(z))
  const pivot = local.Front.clone().applyMatrix4(lateral)
  const translation = pivot.clone().sub(local.Front.clone().applyMatrix3(rotation))
  transform.setPosition(translation)
  // All model vertices lie above the underside within the case envelope.
  // Its four corners bound every possible low point for the control ranges.
  const minimum = Math.min(...corners.map((name) => local[name].clone().applyMatrix4(transform).y))
  const lift = minimum < -1e-10 ? -minimum : 0
  translation.y += lift + elevation
  transform.setPosition(translation)
  const world = (p: Vector3) => p.clone().applyMatrix4(transform)
  const points = Object.fromEntries(references.map((name) => [name, world(local[name])])) as Record<
    Reference,
    Vector3
  >
  const delta = points.Rear.clone().sub(points.Front)
  return {
    angles,
    board: size,
    local,
    elevation,
    transform,
    rotation,
    orientation,
    points,
    lift,
    world,
    lateral,
    rise: delta.y,
    projected: Math.hypot(delta.x, delta.z),
    normal: up.clone().applyMatrix3(rotation),
    footprint: corners.map((name) => points[name].clone().setY(0)),
  }
}
export type Pose = ReturnType<typeof pose>
const formats = new Map<number, Intl.NumberFormat>()
export function fixed(n: number, digits = 2) {
  let format = formats.get(digits)
  if (!format) {
    format = new Intl.NumberFormat('en-US', {
      minimumFractionDigits: digits,
      maximumFractionDigits: digits,
      useGrouping: false,
    })
    formats.set(digits, format)
  }
  const s = format.format(n)
  return Number(s) === 0 ? format.format(0) : s
}
