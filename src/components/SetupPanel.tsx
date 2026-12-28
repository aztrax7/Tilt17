import { restore, storageKey, type Profile } from '../setup'
import type { Angles } from '../geometry/pose'
import { useState } from 'react'
import { RotateCcw } from 'lucide-react'
import {
  fields,
  bounds,
  dimensions,
  initial,
  laneKeys,
  validBindings,
  type Setup,
  type Field,
} from '../setup'
import { layoutKeys, sizes } from '../geometry/layout'
import { fixed } from '../geometry/pose'

function Measurement({ id, s, apply }: { id: Field; s: Setup; apply: (s: Setup) => void }) {
  const [min, max] = bounds(s, id)
  const value = id === 'width' || id === 'depth' ? dimensions(s)[id] : s[id]
  const [draft, setDraft] = useState<string | null>(null)
  function change(n: number) {
    const next = { ...s, [id]: Math.min(max, Math.max(min, n)) }
    if (id === 'spacing') {
      next.width = 0
      next.depth = 0
    }
    apply(next)
  }
  return (
    <div className="measure-control">
      <label htmlFor={id}>{fields[id][0]}</label>
      <input
        type="range"
        id={id}
        min={min}
        max={max}
        step="any"
        value={value}
        onChange={(e) => change(Math.round(e.target.valueAsNumber * 100) / 100)}
        style={{
          background:
            'linear-gradient(to right,var(--accent) ' +
            (100 * (value - min)) / (max - min) +
            '%,#363e49 0)',
        }}
      />
      <input
        type="number"
        min={min}
        max={max}
        step="any"
        aria-label={fields[id][0] + ' mm'}
        value={draft ?? fixed(value, 3).replace(/\.?0+$/, '')}
        onFocus={(e) => e.target.select()}
        onChange={(e) => {
          setDraft(e.target.value)
          if (e.target.valueAsNumber >= min && e.target.valueAsNumber <= max)
            change(e.target.valueAsNumber)
        }}
        onBlur={(e) => {
          if (Number.isFinite(e.target.valueAsNumber)) change(e.target.valueAsNumber)
          setDraft(null)
        }}
        onKeyDown={(e) => {
          if (e.key === 'Enter') e.currentTarget.blur()
        }}
      />
    </div>
  )
}
function SavedSlot({
  name,
  profile,
  load,
}: {
  name: string
  profile: Profile
  load: (p: Profile) => void
}) {
  const id = storageKey + '.' + name
  const [stored, setStored] = useState(() => {
    try {
      const raw = localStorage.getItem(id)
      return raw ? restore(raw) : null
    } catch {
      return null
    }
  })
  const [notice, setNotice] = useState('')
  function save() {
    if (stored && !window.confirm('Replace setup ' + name + ' with the current configuration?'))
      return
    try {
      localStorage.setItem(id, JSON.stringify(profile))
      setStored(profile)
      setNotice('Saved')
    } catch {
      setNotice('Storage unavailable')
    }
  }
  return (
    <div className="line">
      <span>
        {name} · {stored ? stored.setup.layout + ' / ' + stored.angles.pitch + '°' : 'Empty'}
        <small role="status" className="block">
          {notice}
        </small>
      </span>
      <div className="flex gap-2">
        <button aria-label={'Save ' + name} onClick={save}>
          {stored ? 'Replace' : 'Save'}
        </button>
        <button
          aria-label={'Load ' + name}
          disabled={!stored}
          onClick={() => {
            if (stored) {
              load(stored)
              setNotice('Loaded')
            }
          }}
        >
          Load
        </button>
      </div>
    </div>
  )
}
interface Props {
  angles: Angles
  update: (a: Angles) => void
  setup: Setup
  apply: (s: Setup) => void
  slot: number | null
  arm: (i: number | null) => void
  pressed: string[]
  saved: boolean
  message: string
}
export function SetupPanel({
  setup: s,
  apply,
  slot,
  arm,
  pressed,
  saved,
  message,
  angles,
  update,
}: Props) {
  const lanes = laneKeys(s)
  const keys = layoutKeys(s.layout, s.spacing)
  return (
    <div className="setup">
      <section>
        <div className="heading flex items-center">
          <h2>Keyboard</h2>
          <span className="ml-auto">{saved ? 'Saved locally' : 'Session only'}</span>
          <button
            className="icon"
            title="Reset keyboard settings"
            aria-label="Reset keyboard settings"
            onClick={() => apply(initial)}
          >
            <RotateCcw size={16} />
          </button>
        </div>
        <label className="line">
          ANSI layout
          <select
            value={s.layout}
            onChange={(e) =>
              apply(
                validBindings({
                  ...s,
                  layout: e.target.value as Setup['layout'],
                  width: 0,
                  depth: 0,
                }),
              )
            }
          >
            {Object.keys(sizes).map((name) => (
              <option key={name}>{name}</option>
            ))}
          </select>
        </label>
        <div className="line">
          Rhythm keys
          <div className="modes">
            {(['Off', '4K', '7K'] as const).map((mode) => (
              <button
                key={mode}
                aria-pressed={s.mode === mode}
                onClick={() => apply({ ...s, mode })}
              >
                {mode}
              </button>
            ))}
          </div>
        </div>
        {lanes.length > 0 && (
          <>
            <div className="lanes">
              {lanes.map((code, i) => (
                <button
                  key={i}
                  title={code}
                  aria-label={'Lane ' + (i + 1) + ' ' + code}
                  className={pressed.includes(code) ? 'held' : ''}
                  aria-pressed={slot === i}
                  onClick={() => arm(slot === i ? null : i)}
                >
                  {keys.find((k) => k.code === code)?.label}
                </button>
              ))}
            </div>
            <p role="status">
              {message ||
                (slot === null
                  ? 'Select a lane to change its key.'
                  : 'Click a 3D key or press a key for lane ' +
                    (slot + 1) +
                    '. Select the lane again to cancel.')}
            </p>
            <button
              className="line"
              role="switch"
              aria-checked={s.live}
              onClick={() => apply({ ...s, live: !s.live })}
            >
              Live key presses
              <span className="switch" />
            </button>
          </>
        )}
      </section>
      <section>
        <h2>Finish</h2>
        <div className="swatches">
          {(
            [
              ['shell', 'Case'],
              ['ivory', 'Keys'],
              ['slate', 'Modifiers'],
              ['blue', 'Accents'],
            ] as const
          ).map(([key, label]) => (
            <label key={key}>
              <input
                aria-label={label + ' color'}
                type="color"
                value={s[key]}
                onChange={(e) => apply({ ...s, [key]: e.target.value })}
              />
              {label}
            </label>
          ))}
        </div>
      </section>
      <section>
        <div className="heading flex items-center">
          <h2>Dimensions</h2>
          <span className="ml-auto">mm</span>
        </div>
        {(Object.keys(fields) as Field[]).map((id) => (
          <Measurement key={id} id={id} s={s} apply={apply} />
        ))}
        <p>
          Changing spacing or layout fits the case to the keys. Keycap height uses the home row.
        </p>
      </section>
      <section>
        <h2>Saved setups</h2>
        {['A', 'B'].map((name) => (
          <SavedSlot
            key={name}
            name={name}
            profile={{ setup: s, angles }}
            load={(p) => {
              apply(p.setup)
              update(p.angles)
            }}
          />
        ))}
      </section>
    </div>
  )
}
