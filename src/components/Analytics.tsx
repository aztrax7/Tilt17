import { useRef, useEffect, useState, useMemo } from 'react'
import { ChartNoAxesCombined, Download, X, Activity } from 'lucide-react'
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  CartesianGrid,
  XAxis,
  YAxis,
  Tooltip,
  LineChart,
  Line,
  ScatterChart,
  Scatter,
} from 'recharts'
import { readHistory, summarize, type Session } from '../timing'
import {
  pooled,
  histogram,
  byPitch,
  filters,
  recipe,
  angles,
  localDate,
  bestPitch,
  comparable,
  csv,
  json,
} from '../analytics'
import '../analytics.css'

const fmt = (v: number | null, unit = ' ms') => (v === null ? '—' : v.toFixed(1) + unit)
const when = (s: Session) => new Date(s.timestamp).toLocaleString()
const measures = { mae: 'Mean absolute error', accuracy: 'Accuracy', sd: 'Standard deviation' }
type Metric = keyof typeof measures
const tip = { background: '#181e27', border: '1px solid #374457', borderRadius: 8, fontSize: 12 }
function Charts({ runs }: { runs: Session[] }) {
  const [metric, setMetric] = useState<Metric>('mae')
  const [individual, toggle] = useState(false)
  const groups = byPitch(runs)
  const points = runs.map((s) => {
    const stats = summarize(s)
    return { ...stats, pitch: s.physical.pitch, sd: stats.hits > 1 ? stats.sd : null }
  })
  const unit = metric === 'accuracy' ? '%' : ' ms'
  const best = bestPitch(runs)
  const available = (individual ? points : groups).filter((row) => row[metric] !== null)
  return (
    <>
      <div className="plots">
        <section>
          <div className="chart-heading">
            <h3>By pitch</h3>
            <select
              aria-label="Pitch metric"
              value={metric}
              onChange={(e) => setMetric(e.target.value as Metric)}
            >
              {Object.entries(measures).map(([id, name]) => (
                <option key={id} value={id}>
                  {name}
                </option>
              ))}
            </select>
          </div>
          <div className="chart-toggle">
            {['Pooled', 'Each run'].map((v, i) => (
              <button
                key={v}
                aria-pressed={individual === Boolean(i)}
                onClick={() => toggle(Boolean(i))}
              >
                {v}
              </button>
            ))}
          </div>
          <div className="plot">
            {!available.length ? (
              <p>More hits are needed for this metric.</p>
            ) : (
              <ResponsiveContainer width="100%" height="100%">
                {individual ? (
                  <ScatterChart margin={{ right: 20, top: 8 }}>
                    <CartesianGrid stroke="#303744" vertical={false} />
                    <XAxis dataKey="pitch" name="Pitch" type="number" unit="°" domain={[0, 30]} />
                    <YAxis
                      dataKey={metric}
                      name={measures[metric]}
                      unit={unit}
                      width={63}
                      domain={metric === 'accuracy' ? [0, 100] : [0, 'auto']}
                    />
                    <Tooltip contentStyle={tip} cursor={false} itemStyle={{ color: '#ccdfff' }} />
                    <Scatter data={available} fill="#8dbbff" isAnimationActive={false} />
                  </ScatterChart>
                ) : (
                  <LineChart data={groups} margin={{ right: 22, top: 8 }}>
                    <CartesianGrid stroke="#303744" vertical={false} />
                    <XAxis type="number" dataKey="pitch" domain={[0, 30]} unit="°" />
                    <YAxis
                      unit={unit}
                      width={63}
                      domain={metric === 'accuracy' ? [0, 100] : [0, 'auto']}
                    />
                    <Tooltip
                      contentStyle={tip}
                      labelFormatter={(v) => v + '° pitch'}
                      formatter={(v) => fmt(Number(v), unit)}
                    />
                    <Line
                      dataKey={metric}
                      name={measures[metric]}
                      stroke="#86b6ff"
                      strokeWidth={2}
                      dot={{ r: 4, fill: '#86b6ff' }}
                      isAnimationActive={false}
                    />
                  </LineChart>
                )}
              </ResponsiveContainer>
            )}
          </div>
          <p>
            {individual
              ? 'Each dot represents one session. Identical values can overlap.'
              : 'Each point pools all matching trials at that pitch.'}{' '}
            {metric === 'sd' ? 'Lower values mean more consistent timing. Requires two hits.' : ''}
          </p>
        </section>
        <section>
          <h3>Timing distribution</h3>
          <p>Early ← Signed error in milliseconds → Late</p>
          <div className="plot">
            {groups.some((g) => g.hits) ? (
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={histogram(runs)} margin={{ right: 10, top: 8 }}>
                  <CartesianGrid stroke="#303744" vertical={false} />
                  <XAxis dataKey="center" interval={2} />
                  <YAxis allowDecimals={false} width={38} />
                  <Tooltip
                    contentStyle={tip}
                    cursor={{ fill: '#273443' }}
                    labelFormatter={(v) => 'Around ' + v + ' ms'}
                  />
                  <Bar
                    dataKey="hits"
                    name="Hits"
                    radius={[3, 3, 0, 0]}
                    fill="#69d9b9"
                    isAnimationActive={false}
                  />
                </BarChart>
              </ResponsiveContainer>
            ) : (
              <p>No hits in this selection.</p>
            )}
          </div>
          <p>Hit counts by nearest 10 ms. Misses and extra inputs appear in the tables.</p>
        </section>
      </div>
      <section>
        <h3>Pitch summary</h3>
        <p>
          {!comparable(runs)
            ? 'Mixed conditions. Narrow the filters to match pattern, bindings, layout, yaw and roll before comparing pitches.'
            : best
              ? 'Lowest observed mean absolute error: ' +
                fmt(best.mae) +
                ' at ' +
                best.pitch +
                '° across ' +
                best.runs +
                ' run(s), ' +
                best.hits +
                ' hits and ' +
                fmt(best.accuracy, '%') +
                ' accuracy.'
              : 'Compare at least two pitches with hits under matched settings. Tied results share the same rank.'}
        </p>
        <div className="scroll">
          <table>
            <thead>
              <tr>
                {[
                  'Pitch',
                  'Runs',
                  'Cues',
                  'Hits',
                  'Misses',
                  'Extras',
                  'Accuracy',
                  'Mean |error|',
                  'SD',
                  'Bias',
                ].map((x) => (
                  <th key={x}>{x}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {groups.map((g) => (
                <tr key={g.pitch}>
                  <td>{g.pitch}°</td>
                  <td>{g.runs}</td>
                  <td>{g.total}</td>
                  <td>{g.hits}</td>
                  <td>{g.misses}</td>
                  <td>{g.extra}</td>
                  <td>{fmt(g.accuracy, '%')}</td>
                  <td>{fmt(g.mae)}</td>
                  <td>{fmt(g.sd)}</td>
                  <td>{fmt(g.bias)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <p>
          Small samples, missed targets, practice, fatigue and hardware latency can change rankings.
          Results describe these sessions only.
        </p>
      </section>
    </>
  )
}

function Compare({ runs }: { runs: Session[] }) {
  const [a, setA] = useState(0),
    [b, setB] = useState(1)
  const chosen = [runs[a], runs[b]]
  const cols = chosen.map((s) => {
    const t = summarize(s)
    return [
      angles(s),
      s.profile.setup.layout,
      recipe(s),
      s.bindings.join(' · '),
      t.hits + ' / ' + t.total,
      t.misses + ' / ' + t.extra,
      fmt(t.accuracy, '%'),
      fmt(t.missRate, '%'),
      fmt(t.mae),
      fmt(t.median),
      fmt(t.bias),
      fmt(t.sd),
      fmt(t.rms),
    ]
  })
  return (
    <section>
      <h3>Compare two runs</h3>
      <div className="pair">
        {[a, b].map((v, i) => (
          <label key={i}>
            Run {i ? 'B' : 'A'}
            <select
              value={v}
              onChange={(e) => {
                const n = Number(e.target.value)
                if (n === (i ? a : b)) (i ? setA : setB)(v)
                ;(i ? setB : setA)(n)
              }}
            >
              {runs.map((s, j) => (
                <option key={j} value={j}>
                  #{j + 1} · {when(s)} · {s.physical.pitch}°
                </option>
              ))}
            </select>
          </label>
        ))}
      </div>
      <p>
        {comparable(chosen)
          ? 'Matched pattern, keys, layout, yaw and roll.'
          : 'These runs differ in pattern, bindings, layout, yaw or roll. Multiple factors may explain differences.'}
      </p>
      <div className="scroll">
        <table className="compare">
          <thead>
            <tr>
              <th>Measure</th>
              <th>Run A</th>
              <th>Run B</th>
            </tr>
          </thead>
          <tbody>
            {[
              'Pitch / yaw / roll',
              'Layout',
              'Pattern',
              'Lane keys',
              'Hits / cues',
              'Misses / extras',
              'Accuracy',
              'Miss rate',
              'Mean absolute error',
              'Median absolute error',
              'Signed mean',
              'Standard deviation',
              'RMS error',
            ].map((name, i) => (
              <tr key={name}>
                <td>{name}</td>
                <td>{cols[0][i]}</td>
                <td>{cols[1][i]}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  )
}

function download(runs: Session[], format: string) {
  const data = format === 'json' ? json(runs) : csv(runs, format === 'raw')
  const url = URL.createObjectURL(
    new Blob([data], { type: format === 'json' ? 'application/json' : 'text/csv;charset=utf-8' }),
  )
  const link = document.createElement('a')
  link.href = url
  link.download = 'Tilt17-' + format + (format === 'json' ? '.json' : '.csv')
  link.click()
  setTimeout(() => URL.revokeObjectURL(url), 30000)
}

export function Analytics({ close, lab }: { close: () => void; lab: () => void }) {
  const ref = useRef<HTMLDialogElement>(null)
  const [{ runs, skipped, unavailable }] = useState(readHistory)
  const [criteria, set] = useState<Record<string, string>>({})
  const [view, tab] = useState('Overview')
  const [format, exportAs] = useState('summary')
  const selected = useMemo(
    () =>
      runs.filter(
        (s) =>
          Object.entries(filters).every(([k, get]) => !criteria[k] || get(s) === criteria[k]) &&
          (!criteria.From || localDate(s) >= criteria.From) &&
          (!criteria.To || localDate(s) <= criteria.To),
      ),
    [runs, criteria],
  )
  const stats = pooled(selected)
  const update = (key: string, value: string) => set({ ...criteria, [key]: value })
  useEffect(() => {
    ref.current?.showModal()
  }, [])
  return (
    <dialog className="analytics" ref={ref} aria-label="Analytics" onCancel={close}>
      <div className="a-head">
        <ChartNoAxesCombined size={20} />
        <h2>Analytics</h2>
        <span>4K timing</span>
        <button className="icon ml-auto" onClick={close} aria-label="Close">
          <X size={18} />
        </button>
      </div>
      {skipped > 0 && (
        <p role="status">{skipped} unreadable session(s) skipped. Original records preserved.</p>
      )}
      {!runs.length ? (
        <div className="a-empty">
          <Activity size={38} />
          <h3>{unavailable ? 'Browser storage unavailable' : 'Your first run starts here'}</h3>
          <p>
            {unavailable
              ? 'Allow local storage to review history.'
              : 'Complete a four-key test in Performance Lab to see timing errors and compare setups in this browser.'}
          </p>
          <button onClick={lab}>Open Performance Lab</button>
        </div>
      ) : (
        <>
          <div className="a-controls">
            <div className="a-tabs">
              {['Overview', 'Compare', 'History'].map((name) => (
                <button key={name} aria-pressed={view === name} onClick={() => tab(name)}>
                  {name}
                </button>
              ))}
            </div>
            <div className="exports">
              <select
                aria-label="Export format"
                value={format}
                onChange={(e) => exportAs(e.target.value)}
              >
                <option value="summary">Summary CSV</option>
                <option value="raw">Raw CSV</option>
                <option value="json">Complete JSON</option>
              </select>
              <button onClick={() => download(selected, format)} disabled={!selected.length}>
                <Download size={14} />
                Export
              </button>
            </div>
          </div>
          <details className="a-filters">
            <summary>
              Filters · {selected.length} of {runs.length} runs
            </summary>
            <div>
              {Object.entries(filters).map(([name, get]) => (
                <label key={name}>
                  {name}
                  <select
                    aria-label={name}
                    value={criteria[name] || ''}
                    onChange={(e) => update(name, e.target.value)}
                  >
                    <option value="">All</option>
                    {Array.from(new Set(runs.map(get)))
                      .sort((a, b) => parseFloat(a) - parseFloat(b))
                      .map((v) => (
                        <option key={v}>{v}</option>
                      ))}
                  </select>
                </label>
              ))}
              {['From', 'To'].map((name) => (
                <label key={name}>
                  {name}
                  <input
                    type="date"
                    value={criteria[name] || ''}
                    onChange={(e) => update(name, e.target.value)}
                  />
                </label>
              ))}
            </div>
            <button onClick={() => set({})}>Clear filters</button>
          </details>
          {selected.length === 0 ? (
            <div className="a-empty">
              <h3>No matching runs</h3>
              <button onClick={() => set({})}>Show all runs</button>
            </div>
          ) : (
            <>
              <div className="a-totals">
                {[
                  ['Completed runs', selected.length],
                  ['Hits / cues', stats.hits + ' / ' + stats.total],
                  ['Accuracy', fmt(stats.accuracy, '%')],
                  ['Mean absolute error', fmt(stats.mae)],
                  ['Miss rate', fmt(stats.missRate, '%')],
                ].map(([k, v]) => (
                  <div key={k}>
                    <span>{k}</span>
                    <strong>{v}</strong>
                  </div>
                ))}
              </div>
              {view === 'Overview' ? (
                <Charts runs={selected} />
              ) : view === 'Compare' ? (
                selected.length > 1 ? (
                  <Compare key={JSON.stringify(criteria)} runs={selected} />
                ) : (
                  <section>
                    Choose at least two runs to compare.{' '}
                    <button onClick={lab}>Open Performance Lab</button>
                  </section>
                )
              ) : (
                <section>
                  <h3>Session history</h3>
                  <p>Newest first · Local time · Reported pitch / yaw / roll</p>
                  <div className="scroll">
                    <table>
                      <thead>
                        <tr>
                          {[
                            'Run',
                            'Date',
                            'Angles',
                            'Layout',
                            'Hits / cues',
                            'Extras',
                            'Accuracy',
                            'Mean |error|',
                            'Pattern',
                            'Keys',
                          ].map((k) => (
                            <th key={k}>{k}</th>
                          ))}
                        </tr>
                      </thead>
                      <tbody>
                        {selected.map((s, i) => {
                          const t = summarize(s)
                          return (
                            <tr key={i}>
                              <td>#{i + 1}</td>
                              <td>{when(s)}</td>
                              <td>{angles(s)}</td>
                              <td>{s.profile.setup.layout}</td>
                              <td>
                                {t.hits} / {t.total}
                              </td>
                              <td>{t.extra}</td>
                              <td>{fmt(t.accuracy, '%')}</td>
                              <td>{fmt(t.mae)}</td>
                              <td>{recipe(s)}</td>
                              <td>{s.bindings.join(' ')}</td>
                            </tr>
                          )
                        })}
                      </tbody>
                    </table>
                  </div>
                </section>
              )}
            </>
          )}
        </>
      )}
    </dialog>
  )
}
