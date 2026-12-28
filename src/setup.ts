import { layoutKeys, sizes, unit, type Layout } from './geometry/layout'
import { experiment, limits, type Angles } from './geometry/pose'
export const initial = {
  layout: '75%' as Layout,
  spacing: unit,
  width: 0,
  depth: 0,
  height: 15,
  cap: 9,
  elevation: 0,
  shell: '#606a7d',
  ivory: '#e7e9ec',
  slate: '#a4aebf',
  blue: '#477ff0',
  mode: 'Off' as 'Off' | '4K' | '7K',
  live: true,
  four: ['KeyD', 'KeyF', 'KeyJ', 'KeyK'],
  seven: ['KeyS', 'KeyD', 'KeyF', 'Space', 'KeyJ', 'KeyK', 'KeyL'],
}
export type Setup = typeof initial
export const fields = {
  spacing: ['Key spacing', 17, 21],
  width: ['Case width', 0, 0],
  depth: ['Case depth', 0, 0],
  height: ['Case thickness', 11, 26],
  cap: ['Keycap height', 6, 16],
  elevation: ['Elevation', 0, 50],
} as const
export type Field = keyof typeof fields
export function bounds(s: Setup, id: Field) {
  if (id !== 'width' && id !== 'depth') return fields[id].slice(1) as number[]
  const min = sizes[s.layout][id === 'width' ? 0 : 1] * s.spacing + 13
  return [min, min + 40]
}
export function dimensions(s: Setup) {
  const size = (id: 'width' | 'depth') => Math.max(bounds(s, id)[0], s[id])
  return { width: size('width'), depth: size('depth'), height: s.height }
}
export const laneKeys = (s: Setup) => (s.mode === '4K' ? s.four : s.mode === '7K' ? s.seven : [])
export function validBindings(s: Setup) {
  const codes = new Set(layoutKeys(s.layout, s.spacing).map((k) => k.code))
  const check = (v: string[], n: number) =>
    Array.isArray(v) &&
    v.length === n &&
    new Set(v).size === n &&
    v.every((k) => codes.has(k) && k !== 'Fn')
  return {
    ...s,
    four: check(s.four, 4) ? s.four : initial.four,
    seven: check(s.seven, 7) ? s.seven : initial.seven,
  }
}
export const storageKey = 'tilt17.setup.v1'
export interface Profile {
  setup: Setup
  angles: Angles
}
export const defaults: Profile = { setup: initial, angles: experiment }
export function restore(raw: string | null): Profile {
  try {
    const { setup: s, angles: a } = JSON.parse(raw ?? 'null')
    if (
      !Object.hasOwn(sizes, s.layout) ||
      !['Off', '4K', '7K'].includes(s.mode) ||
      typeof s.live !== 'boolean'
    )
      return defaults
    for (const key of ['shell', 'ivory', 'slate', 'blue'])
      if (!/^#[a-f0-9]{6}$/i.test(s[key])) return defaults
    for (const key of Object.keys(fields) as Field[]) {
      const [min, max] = bounds(s, key)
      if ((key === 'width' || key === 'depth') && s[key] === 0) continue
      if (!Number.isFinite(s[key]) || s[key] < min || s[key] > max) return defaults
    }
    for (const key of Object.keys(limits) as (keyof Angles)[]) {
      const [min, max] = limits[key]
      if (!Number.isFinite(a[key]) || a[key] < min || a[key] > max) return defaults
    }
    return { setup: validBindings(s), angles: a }
  } catch {
    return defaults
  }
}
export function loadSetup() {
  try {
    return restore(localStorage.getItem(storageKey))
  } catch {
    return defaults
  }
}
