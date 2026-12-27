// All rendered coordinates are millimetres. Local +X goes right, +Z toward
// the typist and +Y up. The chassis underside is at y = 0.
export const unit = 19.05
export const board = { width: 16.25 * unit + 13, depth: 6.5 * unit + 13, height: 15 }
export type Tone = 'ivory' | 'slate' | 'blue'
export interface Key {
  label: string
  row: number
  units: number
  tone: Tone
  x: number
  z: number
}
type Entry = string | [string, number?, Tone?] | number
const row = (index: number, entries: Entry[]): Key[] => {
  let cursor = -16.25 / 2
  const keys: Key[] = []
  for (const entry of entries) {
    if (typeof entry === 'number') {
      cursor += entry
      continue
    }
    const [label, units = 1, tone = 'ivory'] =
      typeof entry === 'string' ? ([entry] as const) : entry
    const arrow = '←↑↓→'.includes(label)
    const z = (index - 2.75 + (index ? 0.36 : 0) + (arrow ? 0.14 : 0)) * unit
    keys.push({ label, units, tone, row: index, x: (cursor + units / 2) * unit, z })
    cursor += units
  }
  return keys
}
const mod = (key: string, width = 1): Entry => [key, width, 'slate']
const accent = (key: string, width = 1): Entry => [key, width, 'blue']
export const keys: Key[] = [
  ...row(0, [
    accent('Esc'),
    0.5,
    'F1',
    'F2',
    'F3',
    'F4',
    0.25,
    mod('F5'),
    mod('F6'),
    mod('F7'),
    mod('F8'),
    0.25,
    'F9',
    'F10',
    'F11',
    'F12',
    0.125,
    mod('Del'),
  ]),
  ...row(1, ['`', ...'1234567890-=', mod('Backspace', 2), 0.25, mod('Home')]),
  ...row(2, [mod('Tab', 1.5), ...'QWERTYUIOP[]', ['\\', 1.5], 0.25, mod('PgUp')]),
  ...row(3, [mod('Caps', 1.75), ..."ASDFGHJKL;'", accent('Enter', 2.25), 0.25, mod('PgDn')]),
  ...row(4, [mod('Shift', 2.25), ...'ZXCVBNM,./', mod('Shift', 1.75), 0.25, accent('↑')]),
  ...row(5, [
    mod('Ctrl', 1.25),
    mod('Win', 1.25),
    mod('Alt', 1.25),
    ['Space', 6.25],
    mod('Alt'),
    mod('Fn'),
    mod('Ctrl'),
    0.25,
    accent('←'),
    accent('↓'),
    accent('→'),
  ]),
]
export const dial = { x: 7.625 * unit, z: keys[0].z, radius: 8.7 }
