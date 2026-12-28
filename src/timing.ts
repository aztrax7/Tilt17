import type { Profile } from './setup'
import type { Angles } from './geometry/pose'

export const presets = {
  Foundation: { bpm: 90, seconds: 12, count: 16, seed: 17, difficulty: 'Steady' },
  Standard: { bpm: 120, seconds: 20, count: 36, seed: 17, difficulty: 'Steady' },
  Sprint: { bpm: 140, seconds: 15, count: 56, seed: 17, difficulty: 'Dense' },
}
export type Settings = typeof presets.Standard
export const lead = 3000
export const tolerance = 90
const interval = (s: Settings) => 60000 / s.bpm / (s.difficulty === 'Dense' ? 2 : 1)
export const capacity = (s: Settings) => Math.floor((s.seconds * 1000) / interval(s) + 1e-8)
export interface Cue {
  lane: number
  expected: number
  actual: number | null
  error: number | null
  absolute: number | null
}
export interface Extra {
  lane: number | null
  actual: number
  reason: 'wrong key' | 'duplicate' | 'outside window'
}
export interface Trial {
  settings: Settings
  profile: Profile
  physical: Angles
}
export interface Session extends Trial {
  version: 1
  timestamp: string
  bindings: string[]
  cues: Cue[]
  extras: Extra[]
  windowMs: number
}
export function pattern(s: Settings): Cue[] {
  const n = capacity(s)
  if (
    ![s.bpm, s.seconds, s.seed, s.count].every(Number.isInteger) ||
    s.bpm < 60 ||
    s.bpm > 150 ||
    s.seconds < 5 ||
    s.seconds > 45 ||
    s.seed < 0 ||
    s.seed > 999999 ||
    s.count < 4 ||
    s.count > n
  )
    throw new Error('Invalid test settings')
  // Version 1 uses a 32-bit linear congruential generator and a partial shuffle.
  let state = s.seed
  function draw(limit: number) {
    state = (Math.imul(1664525, state) + 1013904223) >>> 0
    return Math.floor((state / 4294967296) * limit)
  }
  const slots = Array.from({ length: n }, (_, i) => i)
  for (let i = 1; i < s.count; i++) {
    const j = i + draw(n - i)
    ;[slots[i], slots[j]] = [slots[j], slots[i]]
  }
  let previous = -1
  return slots
    .slice(0, s.count)
    .sort((a, b) => a - b)
    .map((slot) => {
      const lane = previous < 0 ? draw(4) : (previous + 1 + draw(3)) % 4
      previous = lane
      return { lane, expected: slot * interval(s), actual: null, error: null, absolute: null }
    })
}

export class Run {
  readonly cues: Cue[]
  readonly extras: Extra[] = []
  private held = new Set<string>()
  private active = true
  readonly duration: number
  readonly timestamp = new Date().toISOString()
  constructor(
    readonly trial: Trial,
    readonly zero: number,
  ) {
    this.cues = pattern(trial.settings)
    this.duration = trial.settings.seconds * 1000
  }
  release(code: string) {
    this.held.delete(code)
  }
  press(code: string, now: number, repeat = false) {
    if (!this.active || repeat || this.held.has(code)) return
    this.held.add(code)
    const actual = now - this.zero
    if (actual < -tolerance || actual >= this.duration) return
    const lane = this.trial.profile.setup.four.indexOf(code)
    // At the fastest setting targets are 200 ms apart. Windows never overlap.
    const cue = this.cues.find((c) => Math.abs(c.expected - actual) <= tolerance)
    if (!cue || cue.lane !== lane || cue.actual !== null) {
      const reason = !cue ? 'outside window' : cue.lane !== lane ? 'wrong key' : 'duplicate'
      this.extras.push({ lane: lane === -1 ? null : lane, actual, reason })
      return reason
    }
    cue.actual = actual
    cue.error = actual - cue.expected
    cue.absolute = Math.abs(cue.error)
    return cue.error
  }
  cancel() {
    this.active = false
  }
  finish(now: number): Session | null {
    if (!this.active || now - this.zero < this.duration) return null
    this.active = false
    return {
      ...this.trial,
      version: 1,
      timestamp: this.timestamp,
      bindings: this.trial.profile.setup.four,
      cues: this.cues,
      extras: this.extras,
      windowMs: tolerance,
    }
  }
}

export function summarize(session: Pick<Session, 'cues' | 'extras'>) {
  const errors = session.cues
    .map((c) => c.error)
    .filter((v): v is number => v !== null && Number.isFinite(v))
  const hits = errors.length,
    total = session.cues.length,
    extra = session.extras.length
  const avg = (v: number[]) => v.reduce((a, b) => a + b, 0) / v.length
  const abs = errors.map(Math.abs).sort((a, b) => a - b)
  const bias = avg(errors)
  const sd = hits ? Math.sqrt(avg(errors.map((e) => (e - bias) ** 2))) : null
  return {
    total,
    hits,
    extra,
    misses: total - hits,
    accuracy: total ? (100 * hits) / (total + extra) : null,
    missRate: total ? (100 * (total - hits)) / total : null,
    bias: hits ? bias : null,
    mae: hits ? avg(abs) : null,
    median: hits ? (abs[Math.floor((hits - 1) / 2)] + abs[Math.floor(hits / 2)]) / 2 : null,
    sd,
    rms: hits ? Math.sqrt(avg(errors.map((e) => e * e))) : null,
  }
}
export const prefix = 'tilt17.run.v1.'
export function saveRun(session: Session) {
  try {
    localStorage.setItem(prefix + crypto.randomUUID(), JSON.stringify(session))
    return true
  } catch {
    return false
  }
}
export function readHistory() {
  const runs: Session[] = []
  let skipped = 0
  try {
    for (const key of Object.keys(localStorage).filter((k) => k.startsWith(prefix))) {
      try {
        const s: Session = JSON.parse(localStorage.getItem(key) ?? 'null')
        const { pitch, yaw, roll } = s.physical
        const schedule = pattern(s.settings)
        const valid =
          s.version === 1 &&
          s.windowMs === tolerance &&
          typeof s.timestamp === 'string' &&
          Number.isFinite(Date.parse(s.timestamp)) &&
          typeof s.profile.setup.layout === 'string' &&
          ['Steady', 'Dense'].includes(s.settings.difficulty) &&
          [pitch, yaw, roll, s.windowMs].every(Number.isFinite) &&
          Array.isArray(s.bindings) &&
          s.bindings.length === 4 &&
          s.bindings.every((k) => typeof k === 'string') &&
          Array.isArray(s.cues) &&
          s.cues.length === schedule.length &&
          s.cues.every(
            (c, i) =>
              c.lane === schedule[i].lane &&
              Math.abs(c.expected - schedule[i].expected) < 1e-6 &&
              (c.actual === null
                ? c.error === null && c.absolute === null
                : Number.isFinite(c.actual) &&
                  Number.isFinite(c.error) &&
                  c.absolute === Math.abs(c.error!) &&
                  Math.abs(c.actual - c.expected - c.error!) < 1e-6 &&
                  c.absolute <= s.windowMs),
          ) &&
          Array.isArray(s.extras) &&
          s.extras.every(
            (e) =>
              Number.isFinite(e.actual) &&
              typeof e.reason === 'string' &&
              (e.lane === null || Number.isInteger(e.lane)),
          )
        if (valid) runs.push(s)
        else skipped++
      } catch {
        skipped++
      }
    }
  } catch {
    return { runs, skipped, unavailable: true }
  }
  runs.sort((a, b) => Date.parse(b.timestamp) - Date.parse(a.timestamp))
  return { runs, skipped, unavailable: false }
}
export function lastRun(): Session | null {
  return readHistory().runs[0] ?? null
}
