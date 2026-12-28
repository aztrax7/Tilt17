// All rendered coordinates are millimetres. Local +X goes right, +Z toward
// the typist and +Y up. The chassis underside is at y = 0.
export const unit = 19.05
export const board = { width: 16.25 * unit + 13, depth: 6.5 * unit + 13, height: 15 }
export type Tone = 'ivory' | 'slate' | 'blue'
export interface Key {
  code: string
  tall: number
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
    keys.push({
      code: '',
      tall: 1,
      label,
      units,
      tone,
      row: index,
      x: (cursor + units / 2) * unit,
      z,
    })
    cursor += units
  }
  return keys
}
const mod = (key: string, width = 1): Entry => [key, width, 'slate']
const accent = (key: string, width = 1): Entry => [key, width, 'blue']
const compact: Key[] = [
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

export const sizes = {
  '75%': [16.25, 6.5],
  '65%': [16.25, 5.14],
  '60%': [15, 5],
  TKL: [18.5, 6.5],
  'Full-size': [22.75, 6.5],
}
export type Layout = keyof typeof sizes
const codes: Record<string, string> = {
  Esc: 'Escape',
  Del: 'Delete',
  PgUp: 'PageUp',
  PgDn: 'PageDown',
  Caps: 'CapsLock',
  '←': 'ArrowLeft',
  '→': 'ArrowRight',
  '↑': 'ArrowUp',
  '↓': 'ArrowDown',
  '-': 'Minus',
  '=': 'Equal',
  '[': 'BracketLeft',
  ']': 'BracketRight',
  ';': 'Semicolon',
  "'": 'Quote',
  ',': 'Comma',
  '.': 'Period',
  '/': 'Slash',
  '\\': 'Backslash',
  Ins: 'Insert',
  Prt: 'PrintScreen',
  Scr: 'ScrollLock',
  Menu: 'ContextMenu',
}
function physical(label: string, right: boolean) {
  if (/^[A-Z]$/.test(label)) return 'Key' + label
  if (/^\d$/.test(label)) return 'Digit' + label
  if (['Win', 'Alt', 'Shift', 'Ctrl'].includes(label))
    return (
      (label === 'Win' ? 'Meta' : label === 'Ctrl' ? 'Control' : label) + (right ? 'Right' : 'Left')
    )
  return codes[label] ?? (label.charCodeAt(0) === 96 ? 'Backquote' : label)
}
export function layoutKeys(layout: Layout, spacing: number) {
  const [cols, rows] = sizes[layout]
  const small = layout === '60%' || layout === '65%'
  const standard = layout === '60%' || layout === 'TKL' || layout === 'Full-size'
  const result: Key[] = []
  function put(
    label: string,
    r: number,
    left: number,
    width = 1,
    tone: Tone = 'slate',
    code = physical(label, left > 7),
    tall = 1,
  ) {
    const top = small ? r - 1 : r + (r === 0 ? 0 : standard ? 0.5 : 0.36)
    result.push({
      label,
      code,
      row: r,
      tone,
      units: width,
      tall,
      x: (left + width / 2 - cols / 2) * spacing,
      z: (top + tall / 2 - rows / 2) * spacing,
    })
  }
  for (const k of compact) {
    const left = Math.round((k.x / unit + 8.125 - k.units / 2) * 1000) / 1000
    if (small && k.row === 0) continue
    if (standard && (left >= 14.125 || k.row === 5 || (k.row === 4 && left > 12))) continue
    const esc = small && k.row === 1 && left === 0
    put(esc ? 'Esc' : k.label, k.row, left, k.units, esc ? 'blue' : k.tone)
    if (!standard && '←↑↓→'.includes(k.label)) result[result.length - 1].z += 0.14 * spacing
  }
  if (standard) {
    put('Shift', 4, 12.25, 2.75)
    let left = 0
    for (const name of ['Ctrl', 'Win', 'Alt', 'Space', 'Alt', 'Win', 'Menu', 'Ctrl']) {
      const w = name === 'Space' ? 6.25 : 1.25
      put(name, 5, left, w, name === 'Space' ? 'ivory' : 'slate')
      left += w
    }
    if (!small) {
      ;[
        ['Prt', 'Scr', 'Pause'],
        ['Ins', 'Home', 'PgUp'],
        ['Del', 'End', 'PgDn'],
        [],
        ['', '↑'],
        ['←', '↓', '→'],
      ].forEach((labels, r) =>
        labels.forEach((label, i) => {
          if (label) put(label, r, 15.5 + i, 1, r >= 4 ? 'blue' : 'slate')
        }),
      )
    }
    if (layout === 'Full-size') {
      const pad = [
        ['Num', '/', '*', '-'],
        ['7', '8', '9', '+'],
        ['4', '5', '6'],
        ['1', '2', '3', 'Enter'],
        ['0', '', '.'],
      ]
      const names: Record<string, string> = {
        '/': 'Divide',
        '*': 'Multiply',
        '-': 'Subtract',
        '+': 'Add',
        '.': 'Decimal',
      }
      pad.forEach((labels, r) =>
        labels.forEach((label, i) => {
          if (label)
            put(
              label,
              r + 1,
              18.75 + i,
              label === '0' ? 2 : 1,
              /^\d$/.test(label) ? 'ivory' : 'slate',
              label === 'Num' ? 'NumLock' : 'Numpad' + (names[label] ?? label),
              i === 3 && r > 0 ? 2 : 1,
            )
        }),
      )
    }
  }
  return result
}
export const keys = layoutKeys('75%', unit)
export const dial = { x: 7.625 * unit, z: keys[0].z, radius: 8.7 }
