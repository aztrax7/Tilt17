import {
  Camera,
  RotateCcw,
  Layers,
  Grid2x2,
  ALargeSmall,
  Axis3d,
  Eclipse,
  Minus,
  Plus,
} from 'lucide-react'
import { views, zoomLimits, type Projection, type View } from '../geometry/camera'
import type { Display } from './Scene'

interface Props {
  projection: Projection
  setProjection: (value: Projection) => void
  view: View
  pick: (value: View) => void
  zoom: number
  zoomTo: (value: number) => void
  display: Display
  toggle: (item: keyof Display) => void
  reset: () => void
}

function Cube({ view }: { view: View }) {
  const sides = ['M3 8 14 2 25 8 14 14Z', 'M3 8 14 14V26L3 20Z', 'M14 14 25 8V20L14 26Z']
  const selected = { Orbit: -1, Top: 0, Front: 1, Rear: 2, Left: 1, Right: 2 }[view]
  return (
    <svg
      width="26"
      height="26"
      viewBox="0 0 28 28"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.35"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      {view === 'Orbit' ? (
        <>
          <path d="M6 10 14 5 22 10V18L14 23 6 18ZM6 10 14 15 22 10M14 15V23" />
          <path d="M4 11C-5 25 32 17 25 9M24 6 24 10 28 10" />
        </>
      ) : (
        <g
          transform={view === 'Rear' || view === 'Left' ? 'translate(0 28) scale(1 -1)' : undefined}
        >
          {sides.map((d, i) => (
            <path key={d} d={d} fill="currentColor" fillOpacity={selected === i ? 0.76 : 0.07} />
          ))}
        </g>
      )}
    </svg>
  )
}

const settings = [
  ['grid', 'Desk grid', Grid2x2],
  ['legends', 'Key legends', ALargeSmall],
  ['shadows', 'Contact shadows', Eclipse],
  ['axes', 'Axis indicator', Axis3d],
] as const

export function Inspector({
  projection,
  setProjection,
  view,
  pick,
  zoom,
  zoomTo,
  display,
  toggle,
  reset,
}: Props) {
  return (
    <aside className="panel inspector">
      <section>
        <div className="heading flex items-center">
          <Camera size={18} />
          <h2>Camera</h2>
          <button
            className="icon ml-auto"
            onClick={reset}
            title="Reset camera (R)"
            aria-label="Reset camera"
          >
            <RotateCcw size={16} />
          </button>
        </div>
        <div className="field">
          <h3>Projection</h3>
          <div className="segmented grid grid-cols-2">
            {(['Perspective', 'Orthographic'] as const).map((p) => (
              <button key={p} onClick={() => setProjection(p)} aria-pressed={projection === p}>
                {p}
              </button>
            ))}
          </div>
        </div>
        <div className="field">
          <h3>View angle</h3>
          <div className="views grid grid-cols-3 gap-2">
            {views.map((v) => (
              <button key={v} aria-pressed={view === v} onClick={() => pick(v)}>
                <Cube view={v} />
                {v === 'Orbit' ? 'Free' : v}
              </button>
            ))}
          </div>
        </div>
        <div className="field">
          <h3 className="flex justify-between">
            <label htmlFor="zoom">Zoom</label>
            <output htmlFor="zoom">{zoom}%</output>
          </h3>
          <div className="zoom flex items-center">
            <button
              className="icon"
              aria-label="Zoom out"
              onClick={() => zoomTo(zoom - 10)}
              disabled={zoom <= zoomLimits.min}
            >
              <Minus size={15} />
            </button>
            <input
              type="range"
              id="zoom"
              value={zoom}
              min={zoomLimits.min}
              max={zoomLimits.max}
              style={{
                background:
                  'linear-gradient(to right, var(--accent) ' + (zoom - 50) / 1.5 + '%, #353941 0)',
              }}
              onChange={(e) => zoomTo(e.target.valueAsNumber)}
            />
            <button
              className="icon"
              aria-label="Zoom in"
              onClick={() => zoomTo(zoom + 10)}
              disabled={zoom >= zoomLimits.max}
            >
              <Plus size={15} />
            </button>
          </div>
        </div>
      </section>
      <section>
        <div className="heading flex items-center">
          <Layers size={18} />
          <h2>Scene</h2>
        </div>
        <div className="settings">
          {settings.map(([id, label, Icon]) => (
            <button
              className="flex w-full items-center"
              key={id}
              role="switch"
              aria-checked={display[id]}
              onClick={() => toggle(id)}
            >
              <Icon size={16} />
              {label}
              <span className="switch ml-auto" />
            </button>
          ))}
        </div>
      </section>
    </aside>
  )
}
