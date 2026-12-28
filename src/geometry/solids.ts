import { BufferGeometry, Color, Float32BufferAttribute } from 'three'
import { board as standard, layoutKeys } from './layout'
import { initial, laneKeys } from '../setup'

// Sweep concentric rounded rectangles from skirt to crown. Each profile
// sample is [height, inset on each edge, corner radius, diffuse multiplier].
type Section = [number, number, number, number]
export const atlasSize = 11

export class Loft {
  private positions: number[] = []
  private colors: number[] = []
  private indices: number[] = []
  private uvs: number[] = []

  add(
    x: number,
    z: number,
    width: number,
    depth: number,
    tint: string,
    profile: Section[],
    tile = -1,
    steps = 5,
    closed = false,
  ) {
    const color = new Color(tint)
    const count = 4 * (steps + 1)
    const first = this.positions.length / 3
    const vertex = (dx: number, y: number, dz: number, value: number, print: boolean) => {
      this.positions.push(x + dx, y, z + dz)
      this.colors.push(color.r * value, color.g * value, color.b * value)
      if (print && tile >= 0) {
        this.uvs.push(
          ((tile % atlasSize) + 0.5 + dx / width) / atlasSize,
          1 - (Math.floor(tile / atlasSize) + 0.5 + dz / depth) / atlasSize,
        )
      } else this.uvs.push(0.99, 0.01)
    }
    profile.forEach(([height, inset, radius, light], level) => {
      const base = first + count * level
      for (let q = 0; q < 4; q++) {
        const cx = (q === 0 || q === 3 ? 1 : -1) * (width / 2 - inset - radius)
        const cz = (q < 2 ? 1 : -1) * (depth / 2 - inset - radius)
        for (let j = 0; j <= steps; j++) {
          const angle = ((q + j / steps) * Math.PI) / 2
          vertex(
            cx + radius * Math.cos(angle),
            height,
            cz + radius * Math.sin(angle),
            light,
            level === profile.length - 1,
          )
        }
      }
      if (level)
        for (let i = 0; i < count; i++) {
          const a = base + i,
            b = base + ((i + 1) % count)
          this.indices.push(a - count, a, b, b, b - count, a - count)
        }
    })
    const [top, , , brightness] = profile[profile.length - 1]
    if (closed) {
      // Duplicate the rim so the flat underside has its own downward normals.
      const start = this.positions.length / 3
      for (let i = 0; i < count; i++) {
        const offset = (first + i) * 3
        vertex(
          this.positions[offset] - x,
          profile[0][0],
          this.positions[offset + 2] - z,
          0.62,
          false,
        )
      }
      for (let i = 1; i < count - 1; i++) this.indices.push(start, start + i, start + i + 1)
    }
    const center = this.positions.length / 3
    vertex(0, top, 0, brightness, true)
    for (let i = 0; i < count; i++) {
      const a = first + count * (profile.length - 1)
      this.indices.push(center, a + ((i + 1) % count), a + i)
    }
  }
  get vertices() {
    return this.positions.length / 3
  }
  get triangles() {
    return this.indices.length / 3
  }
  finish() {
    const geometry = new BufferGeometry()
    geometry.setIndex(this.indices)
    geometry.setAttribute('position', new Float32BufferAttribute(this.positions, 3))
    geometry.setAttribute('color', new Float32BufferAttribute(this.colors, 3))
    geometry.setAttribute('uv', new Float32BufferAttribute(this.uvs, 2))
    geometry.computeVertexNormals()
    return geometry
  }
}

export function keycaps(s = initial) {
  const keys = layoutKeys(s.layout, s.spacing),
    unit = s.spacing,
    board = s
  const ranges: { code: string; start: number; end: number }[] = []
  const ends: number[] = []
  const caps = new Loft()
  const lanes = laneKeys(s)
  keys.forEach(({ label, units, x, z, tone, row, code, tall }, i) => {
    const start = caps.vertices
    const top = board.height + s.cap - 9 + [10.7, 10.1, 9.5, 9, 9.4, 9.8][row]
    const w = units * unit - 0.98
    const d = tall * unit - 0.98
    const base = board.height - 1
    caps.add(
      x,
      z,
      w,
      d,
      lanes.includes(code) ? '#42deb0' : s[tone],
      [
        [base, 0.2, 1.8, 0.19],
        [base + 1, 0, 2, 0.33],
        [base + 2.4, 0.06, 2, 0.54],
        [top - 1, 1.33, 1.9, 0.89],
        [top - 0.48, 1.55, 1.8, 0.98],
        [top - 0.13, 1.94, 1.64, 1],
        [top, 2.42, 1.46, 1],
        [top, 2.44, 1.45, 1],
      ],
      i,
    )
    if (lanes.includes(code)) ranges.push({ code, start, end: caps.vertices })
    if (label === 'F' || label === 'J') {
      caps.add(
        x,
        z + 5.1,
        4,
        0.62,
        '#c9ccd3',
        [
          [top, 0, 0.3, 1],
          [top + 0.3, 0.08, 0.2, 1],
        ],
        -1,
        3,
      )
    }
    ends.push(caps.triangles)
  })
  const mesh = caps.finish()
  mesh.userData.ends = ends
  mesh.userData.ranges = ranges
  return mesh
}

export function chassis(board = standard, shell = initial.shell) {
  const body = new Loft()
  const { width: w, depth: d, height: h } = board
  body.add(
    0,
    0,
    w,
    d,
    shell,
    [
      [0, 3, 7, 0.55],
      [1, 1, 8, 0.75],
      [2, 0.4, 8, 0.95],
      [5, 0.4, 8, 1],
      [5.3, 0.9, 8, 0.4],
      [5.85, 0.9, 8, 0.3],
      [6, 0, 8, 1],
      [h - 1.4, 0, 8, 1],
      [h - 0.5, 0.4, 7.6, 1.3],
      [h, 1.35, 7, 1.35],
      [h, 1.7, 6.8, 0.97],
      [h, 5.35, 4.2, 0.97],
      [h - 0.4, 5.85, 3.8, 0.5],
      [h - 2.5, 6.1, 3.6, 0.12],
      [h - 3, 6.5, 3.5, 0.08],
    ],
    -1,
    12,
    true,
  )
  return body.finish()
}
