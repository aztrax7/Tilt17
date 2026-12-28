import { Offset } from './components/Offset'
import { Lab } from './components/Lab'
import {
  lazy,
  Suspense,
  useMemo,
  useState,
  useEffect,
  useRef,
  Component,
  type ReactNode,
} from 'react'
import {
  Box,
  Activity,
  Headphones,
  ChartNoAxesCombined,
  BookOpen,
  Info,
  Keyboard,
  Menu,
  X,
  Maximize,
  Minimize,
  Mouse,
  MousePointer2,
  Hand,
  Move3D,
  Rotate3d,
  Scan,
  Orbit,
  CircleHelp,
  Layers,
  Camera,
  BoxSelect,
  Check,
} from 'lucide-react'
import { Inspector } from './components/Inspector'
import { Geometry } from './components/Geometry'
import { pose, overlays, type Reference, type Layer } from './geometry/pose'
import './geometry.css'
import { Guide, type GuideName } from './components/Guide'
import type { Display, Rig } from './components/Scene'
import type { View, Projection, Tool } from './geometry/camera'
import { layoutKeys } from './geometry/layout'
import { SetupPanel } from './components/SetupPanel'
import { dimensions, laneKeys, loadSetup, storageKey, type Setup } from './setup'
import './setup.css'
import logo from './tilt.svg'

const Analytics = lazy(() =>
  import('./components/Analytics').then((module) => ({ default: module.Analytics })),
)
const Scene = lazy(() => import('./components/Scene'))
const navigation = [
  ['Simulator', Box],
  ['Performance Lab', Activity],
  ['Audio Offset', Headphones],
  ['Analytics', ChartNoAxesCombined],
  ['Methodology', BookOpen],
  ['About', Info],
] as const

class Boundary extends Component<{ children: ReactNode }> {
  state = { failed: false }
  static getDerivedStateFromError() {
    return { failed: true }
  }
  render() {
    return this.state.failed ? (
      <div className="notice">
        The 3D view could not start. Check WebGL 2 and hardware acceleration, then reload.
      </div>
    ) : (
      this.props.children
    )
  }
}

export default function App() {
  const [start] = useState(loadSetup)
  const [setup, setSetup] = useState(start.setup)
  const [angles, update] = useState(start.angles)
  const [saved, setSaved] = useState(false)
  const [slot, setSlot] = useState<number | null>(null)
  const [message, setMessage] = useState('')
  const [pressed, setPressed] = useState<string[]>([])
  const keys = useMemo(() => layoutKeys(setup.layout, setup.spacing), [setup.layout, setup.spacing])
  const model = useMemo(() => pose(angles, dimensions(setup), setup.elevation), [angles, setup])
  useEffect(() => {
    try {
      localStorage.setItem(storageKey, JSON.stringify({ setup, angles }))
      setSaved(true)
    } catch {
      setSaved(false)
    }
  }, [setup, angles])
  const [selected, select] = useState<Reference>('Rear')
  const [panel, setPanel] = useState<'Geometry' | 'Camera' | 'Setup'>('Geometry')
  const [layers, setLayers] = useState<Layer[]>([])
  const [openLayers, showLayers] = useState(false)
  const layerMenu = useRef<HTMLDivElement>(null)
  useEffect(() => {
    if (!openLayers) return
    const close = (e: PointerEvent) => {
      if (!layerMenu.current?.contains(e.target as Node)) showLayers(false)
    }
    document.addEventListener('pointerdown', close)
    return () => document.removeEventListener('pointerdown', close)
  }, [openLayers])
  const [menu, setMenu] = useState(false)
  const [guide, setGuide] = useState<
    GuideName | 'Audio Offset' | 'Analytics' | 'Performance Lab' | null
  >(null)
  const [expanded, setExpanded] = useState(false)
  const [projection, setProjection] = useState<Projection>('Perspective')
  const [view, setView] = useState<View>('Orbit')
  const [tool, setTool] = useState<Tool>('Orbit')
  const [zoom, setZoom] = useState(100)
  const [display, setDisplay] = useState<Display>({
    grid: true,
    shadows: true,
    legends: true,
    axes: true,
  })
  const compass = useRef<SVGSVGElement>(null)
  const rig = useRef<Rig>(null)
  function arm(i: number | null) {
    setSlot(i)
    setMessage('')
  }
  function apply(s: Setup) {
    arm(null)
    setSetup(s)
    setPressed([])
  }
  function choose(code: string) {
    if (slot === null) return
    if (code === 'Fn' || !keys.some((k) => k.code === code)) {
      setMessage('Choose an available key on the model.')
      return
    }
    const lanes = [...laneKeys(setup)]
    const other = lanes.indexOf(code)
    if (other >= 0) lanes[other] = lanes[slot]
    lanes[slot] = code
    apply({ ...setup, [setup.mode === '4K' ? 'four' : 'seven']: lanes })
  }
  useEffect(() => {
    arm(null)
  }, [panel, guide])
  useEffect(() => {
    if (guide || setup.mode === 'Off') return
    const clear = () => setPressed([])
    const down = (e: KeyboardEvent) => {
      if (
        e.target instanceof HTMLInputElement ||
        e.target instanceof HTMLSelectElement ||
        ((e.ctrlKey || e.metaKey || e.altKey) && !['Control', 'Alt', 'Meta'].includes(e.key))
      )
        return
      if (slot === null && !laneKeys(setup).includes(e.code)) return
      e.preventDefault()
      if (e.repeat) return
      if (slot !== null) choose(e.code)
      else if (setup.live) setPressed((old) => (old.includes(e.code) ? old : [...old, e.code]))
    }
    const up = (e: KeyboardEvent) =>
      setPressed((old) => (old.includes(e.code) ? old.filter((k) => k !== e.code) : old))
    window.addEventListener('keydown', down)
    window.addEventListener('keyup', up)
    window.addEventListener('blur', clear)
    document.addEventListener('visibilitychange', clear)
    return () => {
      window.removeEventListener('keydown', down)
      window.removeEventListener('keyup', up)
      window.removeEventListener('blur', clear)
      document.removeEventListener('visibilitychange', clear)
      clear()
    }
  }, [setup, slot, guide])
  function pick(v: View) {
    setView(v)
    rig.current?.pick(v)
  }
  function reset() {
    pick('Orbit')
    setProjection('Perspective')
    setTool('Orbit')
  }
  useEffect(() => {
    function shortcut(e: KeyboardEvent) {
      if (e.defaultPrevented || slot !== null || laneKeys(setup).includes(e.code)) return
      if (
        guide ||
        e.metaKey ||
        e.altKey ||
        e.ctrlKey ||
        e.target instanceof HTMLSelectElement ||
        (e.target instanceof HTMLInputElement &&
          (e.target.type === 'number' || e.key.startsWith('Arrow')))
      )
        return
      switch (e.key.toLowerCase()) {
        case 'escape':
          if (openLayers) {
            showLayers(false)
            break
          }
          setExpanded(false)
          setMenu(false)
          break
        case 'r':
          reset()
          break
        case 'f':
          setExpanded((v) => !v)
          break
        case '+':
        case '=':
          rig.current?.zoomTo(zoom + 10)
          break
        case '-':
          rig.current?.zoomTo(zoom - 10)
          break
        case 'arrowleft':
          rig.current?.nudge(-1, 0)
          break
        case 'arrowright':
          rig.current?.nudge(1, 0)
          break
        case 'arrowup':
          rig.current?.nudge(0, -1)
          break
        case 'arrowdown':
          rig.current?.nudge(0, 1)
          break
        default:
          return
      }
      e.preventDefault()
    }
    window.addEventListener('keydown', shortcut)
    return () => window.removeEventListener('keydown', shortcut)
  }, [guide, zoom, openLayers, setup, slot])
  return (
    <div className={expanded ? 'app expanded' : 'app'}>
      <header>
        <div className="brand flex items-center">
          <img src={logo} alt="" />
          Tilt<span>17</span>
        </div>
        <nav className={menu ? 'open' : ''} aria-label="Main">
          {navigation.map(([label, Icon]) => (
            <button
              key={label}
              aria-current={label === 'Simulator' ? 'page' : undefined}
              onClick={() => {
                setMenu(false)
                if (label !== 'Simulator') setGuide(label)
              }}
            >
              <Icon size={17} />
              {label}
            </button>
          ))}
        </nav>
        <div className="flex items-center justify-end gap-2">
          <button
            className="help"
            onClick={() => {
              setMenu(false)
              setGuide('Shortcuts')
            }}
            aria-label="Shortcuts"
          >
            <CircleHelp size={16} />
            <span>Controls</span>
          </button>
          <button
            className="mobile icon"
            aria-label="Menu"
            aria-expanded={menu}
            onClick={() => setMenu(!menu)}
          >
            {menu ? <X /> : <Menu />}
          </button>
        </div>
      </header>
      <main>
        <div className="panel viewport">
          <div
            className="canvas"
            data-tool={tool}
            data-binding={slot !== null}
            role="region"
            aria-label="Interactive keyboard model"
          >
            <Boundary>
              <Suspense fallback={<div className="notice">Building keyboard…</div>}>
                <Scene
                  interaction={{ setup, pressed, choose: slot === null ? undefined : choose }}
                  {...{ model, layers, selected }}
                  view={view}
                  rig={rig}
                  display={display}
                  projection={projection}
                  tool={tool}
                  onZoom={setZoom}
                  onOrbit={() => setView('Orbit')}
                  compass={compass}
                />
              </Suspense>
            </Boundary>
          </div>
          <div className="model flex items-center">
            <div className="model-icon">
              <Keyboard size={23} />
            </div>
            <div>
              <h1>{setup.layout} Keyboard</h1>
              <p>
                ANSI layout <span>·</span> {keys.length} keys
              </p>
            </div>
          </div>
          <div className="layer-menu" ref={layerMenu}>
            <button
              aria-label="Overlays"
              aria-expanded={openLayers}
              onClick={() => showLayers(!openLayers)}
            >
              <Layers size={16} />
              <span>Overlays</span>
              {layers.length > 0 && <b>{layers.length}</b>}
            </button>
            {openLayers && (
              <div className="layer-list">
                {(Object.keys(overlays) as Layer[]).map((id) => (
                  <button
                    key={id}
                    aria-pressed={layers.includes(id)}
                    onClick={() =>
                      setLayers((old) =>
                        old.includes(id) ? old.filter((item) => item !== id) : [...old, id],
                      )
                    }
                  >
                    {overlays[id]}
                    {layers.includes(id) && <Check size={15} />}
                  </button>
                ))}
                <button disabled={!layers.length} onClick={() => setLayers([])}>
                  Clear overlays
                </button>
              </div>
            )}
          </div>
          <button
            className="icon expand"
            onClick={() => setExpanded(!expanded)}
            aria-label={expanded ? 'Restore viewport' : 'Expand viewport'}
            title="Toggle expanded view (F)"
          >
            {expanded ? <Minimize size={18} /> : <Maximize size={18} />}
          </button>
          <svg
            className="compass"
            style={{ visibility: display.axes ? 'visible' : 'hidden' }}
            ref={compass}
            viewBox="-46 -46 92 92"
            aria-label="World axes"
          >
            {['X', 'Y', 'Z'].map((axis, i) => (
              <g key={axis} color={['#ff878a', '#6bd5ac', '#79abff'][i]}>
                <line stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
                <g>
                  <text
                    textAnchor="middle"
                    dy="0.35em"
                    fontSize="12"
                    fontWeight="600"
                    fill="currentColor"
                  >
                    {axis}
                  </text>
                </g>
              </g>
            ))}
            <circle r="3.4" fill="#d0d6df" />
          </svg>
          <div className="toolbar flex items-center" role="group" aria-label="Viewport tools">
            <button aria-pressed={tool === 'Orbit'} onClick={() => setTool('Orbit')}>
              <Orbit size={17} />
              Orbit
            </button>
            <button aria-pressed={tool === 'Pan'} onClick={() => setTool('Pan')}>
              <Hand size={16} />
              Pan
            </button>
            <i />
            <button onClick={() => rig.current?.fit()} aria-label="Fit to view" title="Fit to view">
              <Scan size={18} />
            </button>
          </div>
        </div>
        <aside className="panel sidebar">
          <div className="panel-tabs">
            <button aria-pressed={panel === 'Geometry'} onClick={() => setPanel('Geometry')}>
              <BoxSelect size={16} />
              Geometry
            </button>
            <button aria-pressed={panel === 'Setup'} onClick={() => setPanel('Setup')}>
              <Keyboard size={16} />
              Setup
            </button>
            <button aria-pressed={panel === 'Camera'} onClick={() => setPanel('Camera')}>
              <Camera size={16} />
              Camera
            </button>
          </div>
          <div className="panel-body" key={panel}>
            {panel === 'Setup' ? (
              <SetupPanel
                {...{ setup, apply, slot, arm, pressed, saved, message, angles, update }}
              />
            ) : panel === 'Geometry' ? (
              <Geometry {...{ model, update, selected, select }} />
            ) : (
              <Inspector
                {...{ view, projection, setProjection, pick, zoom, display, reset }}
                zoomTo={(value) => rig.current?.zoomTo(value)}
                toggle={(id) => setDisplay((old) => ({ ...old, [id]: !old[id] }))}
              />
            )}
          </div>
        </aside>
      </main>
      <footer className="flex items-center">
        <span>
          <MousePointer2 />
          Drag to {tool.toLowerCase()}
        </span>
        <span>
          <Move3D />
          Right-drag to pan
        </span>
        <span>
          <Mouse />
          Scroll to zoom
        </span>
        <span className="ml-auto">
          <Rotate3d />
          {projection} view
        </span>
      </footer>
      {guide === 'Audio Offset' ? (
        <Offset close={() => setGuide(null)} />
      ) : guide === 'Analytics' ? (
        <Suspense fallback={<div className="notice">Loading analytics…</div>}>
          <Analytics close={() => setGuide(null)} lab={() => setGuide('Performance Lab')} />
        </Suspense>
      ) : guide === 'Performance Lab' ? (
        <Lab profile={{ angles, setup }} close={() => setGuide(null)} />
      ) : (
        guide && <Guide name={guide} close={() => setGuide(null)} />
      )}
    </div>
  )
}
