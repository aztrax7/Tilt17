import { useState } from 'react'
import { SlidersHorizontal, Ruler, ChevronDown, RotateCcw } from 'lucide-react'
import {
  experiment,
  flat,
  fixed,
  limits,
  references,
  type Angles,
  type Pose,
  type Reference,
} from '../geometry/pose'

const names = { pitch: 'Pitch', yaw: 'Yaw', roll: 'Roll' }
const axes = Object.keys(names) as (keyof Angles)[]
interface Props {
  model: Pose
  update: (a: Angles) => void
  selected: Reference
  select: (r: Reference) => void
}

function Angle({
  axis,
  value,
  change,
}: {
  axis: keyof Angles
  value: number
  change: (n: number) => void
}) {
  const [draft, setDraft] = useState<string | null>(null)
  const [min, max] = limits[axis]
  const label = names[axis]
  const clean = (n: number) => Math.min(max, Math.max(min, Math.round(n * 10) / 10))
  const percent = ((value - min) * 100) / (max - min)
  const origin = (-min * 100) / (max - min)
  return (
    <div className="angle">
      <div className="flex items-center justify-between">
        <label htmlFor={axis}>{label}</label>
        <span className="degrees">
          <input
            type="number"
            aria-label={label + ' degrees'}
            min={min}
            max={max}
            step={0.1}
            value={draft ?? value}
            onFocus={(e) => e.currentTarget.select()}
            onChange={(e) => {
              const { value, valueAsNumber: n } = e.currentTarget
              setDraft(value)
              if (Number.isFinite(n) && n >= min && n <= max) change(clean(n))
            }}
            onBlur={(e) => {
              const n = e.currentTarget.valueAsNumber
              if (Number.isFinite(n)) change(clean(n))
              setDraft(null)
            }}
            onKeyDown={(e) => {
              if (e.key === 'Enter') e.currentTarget.blur()
            }}
          />
          °
        </span>
      </div>
      <input
        id={axis}
        type="range"
        min={min}
        max={max}
        step={0.1}
        value={value}
        aria-valuetext={value + ' degrees'}
        style={{
          background:
            'linear-gradient(to right,#363e49 ' +
            Math.min(origin, percent) +
            '%,var(--accent) 0 ' +
            Math.max(origin, percent) +
            '%,#363e49 0)',
        }}
        onChange={(e) => {
          setDraft(null)
          change(e.currentTarget.valueAsNumber)
        }}
      />
      <div aria-hidden="true" className="scale-labels flex justify-between">
        <span>{min}°</span>
        {min < 0 && <span>0°</span>}
        <span>{max}°</span>
      </div>
    </div>
  )
}

function Values({ numbers, precision = 2 }: { numbers: number[]; precision?: number }) {
  return (
    <div className="values">
      {numbers.map((v, i) => (
        <span key={i}>{fixed(v, precision)}</span>
      ))}
    </div>
  )
}

export function Geometry({ model, update, selected, select }: Props) {
  const { angles, rotation, points, normal, board, local } = model
  const rows = [
    ['Rear elevation', points.Rear.y],
    ['Front elevation', points.Front.y],
    ['Projected depth', model.projected],
    ['Clearance lift', model.lift],
    ...(model.elevation ? [['Added elevation', model.elevation] as const] : []),
  ] as const
  return (
    <div className="geometry">
      <section>
        <div className="heading flex items-center">
          <SlidersHorizontal size={17} />
          <h2>Orientation</h2>
          <button
            className="icon ml-auto"
            aria-label="Reset orientation"
            title="Restore the 17° Experiment"
            onClick={() => update(experiment)}
          >
            <RotateCcw size={16} />
          </button>
        </div>
        <div className="presets">
          <button
            onClick={() => update(experiment)}
            aria-pressed={axes.every((a) => angles[a] === experiment[a])}
          >
            17° Experiment
          </button>
          <button onClick={() => update(flat)} aria-pressed={axes.every((a) => angles[a] === 0)}>
            Flat
          </button>
        </div>
        {axes.map((axis) => (
          <Angle
            key={axis}
            axis={axis}
            value={angles[axis]}
            change={(n) => update({ ...angles, [axis]: n })}
          />
        ))}
      </section>
      <section>
        <div className="heading flex items-center">
          <Ruler size={18} />
          <h2>Measurements</h2>
        </div>
        <div className="measurements">
          {rows.map(([label, v]) => (
            <div key={label}>
              <span>{label}</span>
              <output aria-label={label}>
                {fixed(v)} <small>mm</small>
              </output>
            </div>
          ))}
        </div>
        <details
          className="math"
          onToggle={(event) => {
            if (event.currentTarget.open) event.currentTarget.scrollIntoView({ block: 'start' })
          }}
        >
          <summary>
            Mathematical analysis <ChevronDown size={15} />
          </summary>
          <h3>Pitch, yaw, roll · degrees</h3>
          <Values numbers={[angles.pitch, angles.yaw, angles.roll]} precision={1} />
          <div className="measurements">
            <div>
              <span>Rear − front</span>
              <output>
                {fixed(model.rise)} <small>mm</small>
              </output>
            </div>
          </div>
          <p>
            Edge heights use the underside midpoints. Projected depth is their horizontal
            separation. Clearance lift raises the whole board until its lowest base corner reaches
            the desk.
          </p>
          <h3>Case W × D × H · mm</h3>
          <Values numbers={[board.width, board.depth, board.height]} />
          <h3>Surface normal · X, Y, Z</h3>
          <Values numbers={normal.toArray()} precision={4} />
          <h3>Rotation matrix · Y × Z × X</h3>
          <div className="matrix">
            {[0, 1, 2].map((row) => (
              <Values
                key={row}
                precision={4}
                numbers={[0, 3, 6].map((i) => rotation.elements[i + row])}
              />
            ))}
          </div>
          <p>
            Read the product from right to left. Pitch turns around the front edge, roll around Z,
            then yaw around Y. Translation accounts for the pivot and desk clearance.
          </p>
          <label htmlFor="reference">Reference point</label>
          <select
            id="reference"
            value={selected}
            onChange={(e) => select(e.target.value as Reference)}
          >
            {references.map((name) => (
              <option key={name}>{name}</option>
            ))}
          </select>
          <h3>Local · X, Y, Z in mm</h3>
          <Values numbers={local[selected].toArray()} />
          <h3>Transformed · X, Y, Z in mm</h3>
          <Values numbers={points[selected].toArray()} />
          <p>
            +X points right, +Y up and +Z toward the player. With pitch alone, rise = depth ×
            sin(pitch) and projected depth = depth × cos(pitch).
          </p>
        </details>
      </section>
    </div>
  )
}
