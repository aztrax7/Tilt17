import { useEffect, useRef, useState } from 'react'
import { BookOpen, ChevronDown, Activity, Play, X, RotateCcw } from 'lucide-react'
import {
  capacity,
  pattern,
  lead,
  Run,
  saveRun,
  lastRun,
  presets,
  summarize,
  tolerance,
  type Session,
  type Settings,
  type Trial,
} from '../timing'
import type { Profile } from '../setup'
import { limits, type Angles } from '../geometry/pose'
import '../lab.css'

function Track({
  trial,
  finish,
  stop,
}: {
  trial: Trial
  finish: (s: Session) => void
  stop: (reason: string) => void
}) {
  const root = useRef<HTMLDivElement>(null)
  const keys = trial.profile.setup.four
  const [cues] = useState(() => pattern(trial.settings))
  const [status, setStatus] = useState('Ready')
  const [feedback, setFeedback] = useState('')
  const [hits, setHits] = useState(0)
  useEffect(() => {
    const el = root.current!
    const bars = el.querySelectorAll<HTMLElement>('.note')
    const pads = el.querySelectorAll<HTMLElement>('.pad')
    const progress = el.querySelector<HTMLElement>('.progress i')!
    const run = new Run(trial, performance.now() + lead)
    let frame = 0,
      previous = performance.now(),
      ended = false,
      lastFeedback = -Infinity
    function interrupt() {
      if (ended) return
      run.cancel()
      ended = true
      stop('Run interrupted. Focus changed or rendering stalled. This attempt was discarded.')
    }
    function draw() {
      if (ended) return
      const now = performance.now()
      if (now - previous > 250) {
        interrupt()
        return
      }
      previous = now
      const t = now - run.zero
      const result = run.finish(now)
      if (result) {
        ended = true
        finish(result)
        return
      }
      setStatus(
        t < 0
          ? 'Ready in ' + Math.ceil(-t / 1000)
          : Math.ceil((run.duration - t) / 1000) + ' s left',
      )
      if (t - lastFeedback > 450) setFeedback('')
      progress.style.width = Math.max(0, (100 * t) / run.duration) + '%'
      bars.forEach((bar, i) => {
        const until = run.cues[i].expected - t
        bar.hidden = until > 1350 || until < -tolerance || run.cues[i].actual !== null
        if (!bar.hidden) bar.style.top = 80 * (1 - until / 1350) + '%'
      })
      frame = requestAnimationFrame(draw)
    }
    function down(e: KeyboardEvent) {
      const now = performance.now()
      if (ended || e.key === 'Escape' || e.ctrlKey || e.altKey || e.metaKey || e.key === 'Tab')
        return
      const lane = keys.indexOf(e.code)
      if (lane < 0 && ['Shift', 'Control', 'Alt', 'Meta', 'CapsLock'].includes(e.key)) return
      if (e.target instanceof HTMLButtonElement && e.key === 'Enter' && lane < 0) return
      e.preventDefault()
      if (lane >= 0) pads[lane].classList.add('down')
      const event = run.press(e.code, now, e.repeat)
      if (event === undefined) return
      lastFeedback = now - run.zero
      if (typeof event === 'number') {
        setHits((h) => h + 1)
        setFeedback(
          Math.abs(event) < 0.5
            ? 'On time'
            : Math.abs(event).toFixed(0) + ' ms ' + (event < 0 ? 'early' : 'late'),
        )
      } else setFeedback(event)
    }
    function up(e: KeyboardEvent) {
      run.release(e.code)
      pads[keys.indexOf(e.code)]?.classList.remove('down')
    }
    const visibility = () => {
      if (document.hidden) interrupt()
    }
    window.addEventListener('keydown', down)
    window.addEventListener('keyup', up)
    window.addEventListener('blur', interrupt)
    document.addEventListener('visibilitychange', visibility)
    draw()
    return () => {
      ended = true
      run.cancel()
      cancelAnimationFrame(frame)
      window.removeEventListener('keydown', down)
      window.removeEventListener('keyup', up)
      window.removeEventListener('blur', interrupt)
      document.removeEventListener('visibilitychange', visibility)
    }
  }, [trial])
  return (
    <div className="running" ref={root}>
      <div className="run-info">
        <span>{status}</span>
        <strong>{feedback}</strong>
        <span>
          {hits} / {cues.length} hits
        </span>
      </div>
      <div className="progress">
        <i />
      </div>
      <div className="track">
        {keys.map((k) => (
          <div className="rail" key={k}>
            <span className="pad">{short(k)}</span>
          </div>
        ))}
        <div className="target" />
        {cues.map((cue, i) => (
          <i key={i} hidden className={'note column' + cue.lane} />
        ))}
      </div>
      <button
        className="secondary"
        onClick={() => stop('Run stopped. This attempt was discarded.')}
      >
        Stop run · Esc
      </button>
    </div>
  )
}
const short = (code: string) => code.replace(/^(Key|Digit|Arrow)/, '')
function Results({ session }: { session: Session }) {
  const s = summarize(session)
  const { pitch, yaw, roll } = session.physical
  const ms = (n: number | null) => (n === null ? '—' : n.toFixed(1) + ' ms')
  const metrics = [
    ['Accuracy', s.accuracy?.toFixed(1) + '%'],
    ['Mean absolute error', ms(s.mae)],
    ['Mean signed error', ms(s.bias)],
    ['Hits', s.hits + ' / ' + s.total],
    ['Misses', s.misses],
    ['Extra inputs', s.extra],
    ['Median absolute error', ms(s.median)],
    ['Standard deviation', ms(s.sd)],
    ['RMS error', ms(s.rms)],
  ]
  return (
    <div className="result">
      <h3>Last completed run</h3>
      <p>
        {new Date(session.timestamp).toLocaleString()} · {session.settings.bpm} BPM · Seed{' '}
        {session.settings.seed}
      </p>
      <p>
        {session.settings.count} cues · {session.settings.seconds} s · {session.settings.difficulty}{' '}
        · {session.bindings.map(short).join(' ')}
      </p>
      <p>
        Reported pitch {pitch}° · yaw {yaw}° · roll {roll}°
      </p>
      <div className="metrics">
        {metrics.map(([label, v]) => (
          <div key={label}>
            <span>{label}</span>
            <strong>{v}</strong>
          </div>
        ))}
      </div>
      <p>
        Accuracy = hits ÷ (cues + extra inputs). Miss rate {s.missRate?.toFixed(1)}%. Timing
        statistics use hits only. Negative errors mean early presses.
      </p>
      <p>Display and keyboard latency affect timing. Rest before repeating a trial.</p>
    </div>
  )
}

export function Lab({ profile, close }: { profile: Profile; close: () => void }) {
  const dialog = useRef<HTMLDialogElement>(null)
  const [settings, set] = useState(presets.Standard)
  const [physical, report] = useState(profile.angles)
  const [help, setHelp] = useState(false)
  const [confirmed, confirm] = useState(false)
  const [trial, start] = useState<Trial | null>(null)
  const [result, show] = useState(lastRun)
  const [message, notify] = useState('')
  const [preview, previewMode] = useState(!result)
  const [serial, reset] = useState(0)
  const keys = profile.setup.four
  const blocked = keys.some((k) => /^(Meta|Alt|Control|Escape|Tab|PrintScreen|Pause|Fn)/.test(k))
  useEffect(() => {
    dialog.current?.showModal()
  }, [])
  function stop(reason: string) {
    start(null)
    notify(reason)
    confirm(false)
  }
  function complete(s: Session) {
    const saved = saveRun(s)
    stop(
      saved
        ? 'Run saved on this device.'
        : 'Storage unavailable. This result is visible only until you leave.',
    )
    show(s)
    previewMode(false)
  }
  function change(next: Settings) {
    set({ ...next, count: Math.min(next.count, capacity(next)) })
  }
  return (
    <dialog
      ref={dialog}
      className="lab"
      aria-label="Performance Lab"
      onCancel={(e) => {
        e.preventDefault()
        if (trial) stop('Run stopped. This attempt was discarded.')
        else close()
      }}
    >
      <div className="lab-head">
        <Activity size={20} />
        <h2>Performance Lab</h2>
        <span>4K timing</span>
        {!trial && (
          <button
            className="lab-help"
            aria-expanded={help}
            aria-controls="lab-guide"
            onClick={() => setHelp(!help)}
          >
            <BookOpen size={16} />
            What it does &amp; how it works
            <ChevronDown size={15} />
          </button>
        )}
        {!trial && (
          <button className="icon" aria-label="Close" onClick={close}>
            <X size={18} />
          </button>
        )}
      </div>
      {!trial && (
        <section id="lab-guide" hidden={!help} aria-label="Test guide">
          <article>
            <svg viewBox="0 0 150 70" aria-hidden="true">
              <path d="M6 60H144" stroke="#61758b" strokeDasharray="4 3" />
              <g transform={`rotate(${-physical.pitch} 10 58)`}>
                <rect x="10" y="51" width="86" height="7" rx="3" fill="currentColor" />
                {[0, 1, 2, 3, 4, 5].map((i) => (
                  <rect
                    key={i}
                    x={12 + i * 14}
                    y="43"
                    width="12"
                    height="7"
                    rx="2"
                    fill="currentColor"
                    opacity=".65"
                  />
                ))}
              </g>
              <text
                x="122"
                y="36"
                textAnchor="middle"
                fill="currentColor"
                fontSize="14"
                fontWeight="600"
              >
                {physical.pitch}°
              </text>
            </svg>
            <h3>01 · Set the tilt</h3>
            <p>
              Set your real keyboard to {physical.pitch}° pitch, or change the pitch below to match
              your keyboard. Tilt17 can’t detect the angle. Moving the 3D model only changes the
              suggested values.
            </p>
          </article>
          <article>
            <svg viewBox="0 0 150 70" aria-hidden="true">
              {[0, 1, 2, 3].map((i) => (
                <g key={i}>
                  <rect
                    x={21 + i * 28}
                    y="5"
                    width="24"
                    height="60"
                    rx="5"
                    fill="currentColor"
                    opacity=".09"
                  />
                  <rect
                    x={23 + i * 28}
                    y={[23, 44, 8, 31][i]}
                    width="20"
                    height="7"
                    rx="3"
                    fill="currentColor"
                  />
                </g>
              ))}
              <path d="M12 48H138" stroke="#75ddc1" strokeWidth="2" />
            </svg>
            <h3>02 · Play the pattern</h3>
            <p>
              Confirm the angles and select <b>Start run</b>. Press each matching key as the bar
              crosses the mint line. Tilt17 records hits, misses and how early or late you press.
            </p>
          </article>
          <article>
            <svg viewBox="0 0 150 70" aria-hidden="true">
              <path d="M16 8V60H136" stroke="#61758b" fill="none" />
              <path
                d="M28 40L60 18L92 35L124 24"
                stroke="currentColor"
                strokeWidth="2"
                fill="none"
              />
              {[40, 18, 35, 24].map((y, i) => (
                <circle key={i} cx={28 + i * 32} cy={y} r="4" fill="currentColor" />
              ))}
            </svg>
            <h3>03 · Compare results</h3>
            <p>
              Change the physical tilt, update the angles and choose <b>Reuse last pattern</b>.
              After a few runs at each angle, close the Lab and open <b>Analytics</b> to compare
              accuracy, timing error and consistency.
            </p>
          </article>
        </section>
      )}
      {trial ? (
        <Track trial={trial} finish={complete} stop={stop} />
      ) : (
        <div className="lab-grid">
          <div className="brief">
            {message && (
              <p role="status" className="lab-status">
                {message}
              </p>
            )}
            {result && !preview ? (
              <Results session={result} />
            ) : (
              <>
                <h3>Four-key timing</h3>
                <p>
                  Press the matching key when the center of a falling bar crosses the mint line.
                  Release between presses. Each cue accepts one hit within ±{tolerance} ms.
                </p>
                <div className="track sample">
                  {keys.map((k) => (
                    <div className="rail" key={k}>
                      <span className="pad">{short(k)}</span>
                    </div>
                  ))}
                  <div className="target" />
                  {[0, 2, 1, 3].map((lane, i) => (
                    <i
                      key={lane}
                      className={'note column' + lane}
                      style={{ top: 80 - i * 21 + '%' }}
                    />
                  ))}
                </div>
                <p>
                  Use a physical keyboard. Edit bindings in Simulator → Setup → 4K. Switching
                  windows discards a run. Press Esc to stop anytime.
                </p>
              </>
            )}
            {result && (
              <button className="secondary" onClick={() => previewMode(!preview)}>
                {preview ? 'View last result' : 'View instructions'}
              </button>
            )}
          </div>
          <form
            onSubmit={(e) => {
              e.preventDefault()
              if (blocked || !confirmed) return
              ;(document.activeElement as HTMLElement)?.blur()
              setHelp(false)
              start({ settings, physical, profile })
              notify('')
            }}
          >
            <div className="lab-title">
              <h3>Test settings</h3>
              <button
                type="button"
                className="icon"
                aria-label="Reset test"
                onClick={() => {
                  set(presets.Standard)
                  reset(serial + 1)
                }}
              >
                <RotateCcw size={15} />
              </button>
            </div>
            <div className="preset-row">
              {Object.entries(presets).map(([name, p]) => (
                <button
                  key={name}
                  type="button"
                  aria-pressed={JSON.stringify(p) === JSON.stringify(settings)}
                  onClick={() => {
                    set(p)
                    reset(serial + 1)
                  }}
                >
                  {name}
                </button>
              ))}
            </div>
            {result && (
              <button
                className="reuse"
                type="button"
                onClick={() => {
                  set(result.settings)
                  reset(serial + 1)
                  confirm(false)
                  notify(
                    result.bindings.every((k, i) => k === keys[i])
                      ? 'Last pattern loaded. Confirm the current physical setup.'
                      : 'Last pattern loaded. Your current key bindings differ from the last run.',
                  )
                }}
              >
                Reuse last pattern
              </button>
            )}
            <div className="lab-fields" key={serial}>
              {(
                [
                  ['bpm', 'Tempo (BPM)', 60, 150],
                  ['seconds', 'Duration (s)', 5, 45],
                  ['count', 'Cues', 4, capacity(settings)],
                  ['seed', 'Seed', 0, 999999],
                ] as const
              ).map(([id, label, min, max]) => (
                <label key={id}>
                  {label}
                  <input
                    required
                    type="number"
                    min={min}
                    max={max}
                    defaultValue={settings[id]}
                    key={id === 'count' ? max : id}
                    onChange={(e) => {
                      if (e.target.validity.valid)
                        change({ ...settings, [id]: e.target.valueAsNumber })
                    }}
                  />
                </label>
              ))}
              <label>
                Difficulty
                <select
                  value={settings.difficulty}
                  onChange={(e) => change({ ...settings, difficulty: e.target.value })}
                >
                  <option>Steady</option>
                  <option>Dense</option>
                </select>
              </label>
              <p>
                {capacity(settings)} available slots ·{' '}
                {settings.difficulty === 'Dense' ? 'half beats' : 'whole beats'}
              </p>
            </div>
            <h3>Physical setup</h3>
            <p>
              Adjust your real keyboard to match the angles below before starting. Changing the 3D
              model alone won’t change your tilt.
            </p>
            <div className="lab-fields angles">
              {(Object.keys(limits) as (keyof Angles)[]).map((k) => (
                <label key={k}>
                  {k} °
                  <input
                    required
                    type="number"
                    min={limits[k][0]}
                    max={limits[k][1]}
                    step=".1"
                    defaultValue={physical[k]}
                    onChange={(e) => {
                      confirm(false)
                      if (e.target.validity.valid)
                        report({ ...physical, [k]: e.target.valueAsNumber })
                    }}
                  />
                </label>
              ))}
            </div>
            <label className="confirmation">
              <input
                type="checkbox"
                checked={confirmed}
                onChange={(e) => confirm(e.target.checked)}
              />
              These angles match my physical setup.
            </label>
            {blocked && (
              <p>Choose four regular gameplay keys in Setup. A reserved key is assigned.</p>
            )}
            <button className="begin" disabled={!confirmed || blocked}>
              <Play size={15} />
              Start run · 3s countdown
            </button>
          </form>
        </div>
      )}
    </dialog>
  )
}
