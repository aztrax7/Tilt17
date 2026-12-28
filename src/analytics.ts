import { summarize, type Session } from './timing'

export const localDate = (s: Session) => {
  const d = new Date(s.timestamp)
  return [
    d.getFullYear(),
    String(d.getMonth() + 1).padStart(2, '0'),
    String(d.getDate()).padStart(2, '0'),
  ].join('-')
}
export const angles = (s: Session) =>
  [s.physical.pitch, s.physical.yaw, s.physical.roll].join('° / ') + '°'
export const recipe = (s: Session) => {
  const { bpm, seconds, count, difficulty, seed } = s.settings
  return [bpm + ' BPM', seconds + ' s', count + ' cues', difficulty, 'seed ' + seed].join(' · ')
}
export const filters = {
  Pitch: (s: Session) => s.physical.pitch + '°',
  Yaw: (s: Session) => s.physical.yaw + '°',
  Roll: (s: Session) => s.physical.roll + '°',
  Layout: (s: Session) => s.profile.setup.layout,
  Difficulty: (s: Session) => s.settings.difficulty,
  Bindings: (s: Session) => s.bindings.join(' '),
  Pattern: recipe,
}
export function pooled(runs: Session[]) {
  return summarize({ cues: runs.flatMap((s) => s.cues), extras: runs.flatMap((s) => s.extras) })
}
export function byPitch(runs: Session[]) {
  const groups = new Map<number, Session[]>()
  for (const s of runs) {
    const p = s.physical.pitch
    if (!groups.has(p)) groups.set(p, [])
    groups.get(p)!.push(s)
  }
  return Array.from(groups, ([pitch, list]) => {
    const stats = pooled(list)
    return { pitch, runs: list.length, ...stats, sd: stats.hits > 1 ? stats.sd : null }
  }).sort((a, b) => a.pitch - b.pitch)
}
export function histogram(runs: Session[]) {
  const bins = Array.from({ length: 19 }, (_, i) => ({ center: i * 10 - 90, hits: 0 }))
  for (const s of runs)
    for (const c of s.cues) if (c.error !== null) bins[Math.round(c.error / 10) + 9].hits++
  return bins
}
export function comparable(runs: Session[]) {
  return (
    new Set(
      runs.map((s) =>
        JSON.stringify([
          recipe(s),
          s.windowMs,
          s.bindings,
          s.profile.setup.layout,
          s.physical.yaw,
          s.physical.roll,
        ]),
      ),
    ).size === 1
  )
}
export function bestPitch(runs: Session[]) {
  const groups = byPitch(runs)
  if (groups.length < 2 || !comparable(runs)) return null
  const valid = groups.filter((g) => g.mae !== null).sort((a, b) => a.mae! - b.mae!)
  if (valid.length < 2 || valid[0].mae?.toFixed(1) === valid[1].mae?.toFixed(1)) return null
  return valid[0]
}
function csvCell(value: unknown) {
  if (value == null) return ''
  const text = String(value)
  const safe = typeof value === 'string' && /^[\s]*[=+@-]/.test(text) ? "'" + text : text
  return '"' + safe.replaceAll('"', '""') + '"'
}
export function csv(runs: Session[], raw: boolean) {
  const rows: Record<string, unknown>[] = []
  runs.forEach((s, i) => {
    const base = {
      run: i + 1,
      timestamp: s.timestamp,
      test: '4K',
      ...s.physical,
      layout: s.profile.setup.layout,
      ...s.settings,
      bindings: s.bindings.join(' '),
      windowMs: s.windowMs,
      simulator: JSON.stringify(s.profile),
    }
    if (!raw) {
      rows.push({ ...base, ...summarize(s) })
      return
    }
    s.cues.forEach((c, index) =>
      rows.push({
        ...base,
        event: c.error === null ? 'miss' : 'hit',
        cue: index + 1,
        lane: c.lane + 1,
        expectedMs: c.expected,
        actualMs: c.actual,
        errorMs: c.error,
        absoluteMs: c.absolute,
      }),
    )
    s.extras.forEach((e) =>
      rows.push({
        ...base,
        event: e.reason,
        lane: e.lane === null ? null : e.lane + 1,
        actualMs: e.actual,
      }),
    )
  })
  if (!rows.length) return ''
  const cols = Object.keys(rows[0])
  return [cols.join(','), ...rows.map((row) => cols.map((k) => csvCell(row[k])).join(','))].join(
    '\r\n',
  )
}
export function json(runs: Session[]) {
  return JSON.stringify(
    {
      version: 1,
      test: '4K',
      sessions: runs.map((s) => ({ ...s, summary: summarize(s) })),
      byPitch: byPitch(runs),
      summary: pooled(runs),
    },
    null,
    2,
  )
}
