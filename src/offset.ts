export const period = 500,
  warmup = 4,
  beats = 20
export function outputTime(stamp: AudioTimestamp, now: number) {
  const { contextTime, performanceTime } = stamp
  if (
    contextTime == null ||
    performanceTime == null ||
    contextTime <= 0 ||
    performanceTime <= 0 ||
    !Number.isFinite(contextTime + performanceTime) ||
    Math.abs(now - performanceTime) > 250
  )
    return null
  return contextTime * 1000 + now - performanceTime
}
function median(values: number[]) {
  const a = [...values].sort((a, b) => a - b)
  return (a[Math.floor((a.length - 1) / 2)] + a[Math.floor(a.length / 2)]) / 2
}
export class Taps {
  errors = new Map<number, number>()
  extras = 0
  tap(elapsed: number) {
    const i = Math.round(elapsed / period) - warmup
    if (!Number.isFinite(elapsed) || i < 0 || i >= beats) return
    const error = elapsed - (i + warmup) * period
    if (Math.abs(error) > 200 || this.errors.has(i)) {
      this.extras++
      return
    }
    this.errors.set(i, error)
  }
  result() {
    const values = [...this.errors.values()],
      count = values.length
    const center = count ? median(values) : 0
    const mad = count ? median(values.map((x) => Math.abs(x - center))) : 0
    const drift = count >= 16 ? Math.abs(median(values.slice(0, 8)) - median(values.slice(-8))) : 0
    const reason =
      count < 16
        ? 'Too few matched taps. Tap once per click, starting with the first click.'
        : this.extras > 3
          ? 'Too many extra presses. Use one key and release it between clicks.'
          : mad > 35 || drift > 45 || values.filter((x) => Math.abs(x - center) > 80).length > 3
            ? 'Your timing varied too much. Settle into the beat and try again.'
            : ''
    return {
      count,
      extras: this.extras,
      mad: count ? Math.round(mad) : null,
      offset: reason ? null : Math.sign(center) * Math.round(Math.abs(center)),
      reason,
    }
  }
}
