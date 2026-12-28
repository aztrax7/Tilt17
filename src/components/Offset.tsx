import { useEffect, useRef, useState } from 'react'
import { Headphones, X, Play, Square, AudioLines } from 'lucide-react'
import { Taps, outputTime, period, warmup, beats } from '../offset'
import '../offset.css'

const countdownSeconds = 3

function clicks(ctx: AudioContext) {
  const tone = ctx.createBuffer(1, Math.ceil(ctx.sampleRate * 0.04), ctx.sampleRate)
  const data = tone.getChannelData(0)
  for (let i = 0; i < data.length; i++) {
    const t = i / ctx.sampleRate
    data[i] = 0.28 * Math.sin(2 * Math.PI * 1050 * t) * Math.min(1, t / 0.001) * Math.exp(-t * 170)
  }
  const first = ctx.currentTime + countdownSeconds
  for (let i = 0; i < warmup + beats; i++) {
    const node = ctx.createBufferSource()
    node.buffer = tone
    node.connect(ctx.destination)
    node.start(first + (i * period) / 1000)
  }
  return first * 1000
}

export function Offset({ close }: { close: () => void }) {
  const dialog = useRef<HTMLDialogElement>(null)
  const cancel = useRef<null | (() => void)>(null)
  const [running, run] = useState(false),
    [message, say] = useState(''),
    [live, setLive] = useState({ total: 0, matched: 0 })
  const [result, show] = useState<ReturnType<Taps['result']> | null>(null)
  const record = useRef<((time: number) => void) | null>(null)
  const pad = useRef<HTMLButtonElement>(null)
  useEffect(() => {
    const el = dialog.current!
    el.showModal()
    return () => {
      cancel.current?.()
      el.close()
    }
  }, [])
  async function start() {
    if (cancel.current) return
    show(null)
    run(true)
    ;(document.activeElement as HTMLElement)?.blur()
    say('Starting audio…')
    setLive({ total: 0, matched: 0 })
    let ctx: AudioContext | undefined,
      timer = 0,
      first = Infinity,
      last = -Infinity,
      recording = false
    const taps = new Taps()
    function release() {
      if (cancel.current !== release) return
      cancel.current = null
      record.current = null
      window.clearInterval(timer)
      window.removeEventListener('keydown', key)
      window.removeEventListener('blur', interrupt)
      document.removeEventListener('visibilitychange', interrupt)
      if (ctx) {
        ctx.onstatechange = null
        void ctx.close().catch(() => {})
      }
    }
    function stop(reason: string) {
      release()
      run(false)
      say(reason)
    }
    function interrupt() {
      if (cancel.current !== release) return
      stop('Test interrupted. Keep this window active and try again.')
    }
    function clock(time: number) {
      if (!ctx || ctx.state !== 'running') return null
      const now = performance.now()
      const out = outputTime(ctx.getOutputTimestamp(), now)
      return out === null ? null : out + (time - now) - first
    }
    function tap(time: number) {
      const elapsed = clock(time)
      if (elapsed === null || !Number.isFinite(elapsed)) return
      taps.tap(elapsed)
      setLive({ total: taps.total, matched: taps.errors.size })
    }
    function key(e: KeyboardEvent) {
      if (e.code !== 'Space' || e.altKey || e.ctrlKey || e.metaKey) return
      if (
        e.target instanceof HTMLButtonElement &&
        e.target !== pad.current &&
        e.target.matches(':focus-visible')
      )
        return
      e.preventDefault()
      if (!e.repeat) tap(e.timeStamp)
    }
    cancel.current = release
    window.addEventListener('blur', interrupt)
    document.addEventListener('visibilitychange', interrupt)
    const deadline = performance.now() + 16000 + countdownSeconds * 1000
    timer = window.setInterval(() => {
      if (performance.now() > deadline) {
        stop('Audio timing unavailable. Check your output device and try again.')
        return
      }
      if (!Number.isFinite(first)) return
      const elapsed = clock(performance.now())
      if (elapsed === null) {
        if (last > 0) interrupt()
        return
      }
      if (elapsed < last - 30) {
        interrupt()
        return
      }
      last = elapsed
      if (elapsed >= (warmup + beats - 0.5) * period) {
        stop('')
        show(taps.result())
      } else if (!recording && elapsed >= (warmup - 0.5) * period) {
        recording = true
        say('Recording · Keep tapping')
      } else if (!recording) {
        const seconds = Math.min(countdownSeconds, Math.ceil(-elapsed / 1000))
        say(seconds > 0 ? `Get ready · ${seconds}` : 'Warm-up · Tap along now')
      }
    }, 80)
    try {
      ctx = new AudioContext({ latencyHint: 'interactive' })
      if (typeof ctx.getOutputTimestamp !== 'function') throw Error()
      await ctx.resume()
      if (cancel.current !== release) return
      ctx.onstatechange = () => {
        if (ctx?.state !== 'running') interrupt()
      }
      first = clicks(ctx)
      say(`Get ready · ${countdownSeconds}`)
      window.addEventListener('keydown', key)
      pad.current?.focus()
      record.current = tap
    } catch {
      if (cancel.current === release)
        stop('Audio timing unavailable. Enable sound and try a recent version of Edge or Chrome.')
    }
  }
  const n = result?.offset
  return (
    <dialog ref={dialog} className="lab offset" aria-label="Audio Offset" onCancel={close}>
      <div className="lab-head">
        <Headphones size={20} />
        <h2>Audio Offset</h2>
        <span>120 BPM</span>
        <button className="icon ml-auto" aria-label="Close" onClick={close}>
          <X size={18} />
        </button>
      </div>
      <div className="offset-body">
        <div className="beat-card">
          <div className="wave" aria-hidden="true">
            {[
              8, 15, 28, 12, 19, 42, 24, 12, 9, 16, 32, 52, 32, 16, 9, 12, 24, 42, 19, 12, 28, 15,
              8,
            ].map((h, i) => (
              <i key={i} style={{ height: h }} />
            ))}
          </div>
          <div role="status">
            <h3>
              {running
                ? message
                : result
                  ? n == null
                    ? 'Try another run'
                    : 'Median tap offset'
                  : 'Find your timing'}
            </h3>
            {n != null && (
              <>
                <strong>
                  {n > 0 ? '+' : ''}
                  {n} ms
                </strong>
                <p>
                  {n === 0
                    ? 'Your median tap aligned with the estimated beat to the nearest millisecond.'
                    : n > 0
                      ? 'Late · The click came before your tap.'
                      : 'Early · Your tap came before the click.'}
                </p>
              </>
            )}
            {!running && (
              <p>
                {message ||
                  result?.reason ||
                  (!result
                    ? 'Listen for the clicks and press Space or tap the pad once per beat. Start with the first click. The first four are practice.'
                    : '')}
              </p>
            )}
          </div>
          {running && (
            <button
              ref={pad}
              className="tap-pad"
              onPointerDown={(e) => {
                if (e.isPrimary && e.button === 0) {
                  e.preventDefault()
                  record.current?.(e.timeStamp)
                }
              }}
              onClick={(e) => {
                if (e.detail === 0) record.current?.(e.timeStamp)
              }}
            >
              <AudioLines size={24} />
              Tap here or press Space
            </button>
          )}
          {(running || result) && (
            <div className="beat-stats">
              <span>Total taps · {result?.total ?? live.total}</span>
              <span>
                {result?.count ?? live.matched} / {beats} matched
              </span>
              {result && (
                <>
                  <span>{beats - result.count} missed</span>
                  <span>{result.extras} unmatched</span>
                  <span>Spread {result.mad === null ? '—' : result.mad + ' ms'}</span>
                </>
              )}
            </div>
          )}
          {!running ? (
            <button className="begin" onClick={start}>
              <Play size={16} />
              {result ? 'Test again' : 'Start audio test'}
            </button>
          ) : (
            <button
              className="secondary"
              onClick={() => {
                cancel.current?.()
                run(false)
                say('Test stopped.')
              }}
            >
              <Square size={12} /> Stop test
            </button>
          )}
        </div>
        <div className="beat-info">
          <h3>
            {result ? 'Reading your result' : running ? 'Listen for the beat' : 'Before you start'}
          </h3>
          <p>
            Use a comfortable volume. Keep the same headphones and input method for each 12-second
            run.
          </p>
          <p>
            <b>+ Late</b> · Your input arrived after the beat.
          </p>
          <p>
            <b>− Early</b> · Your input arrived before the beat.
          </p>
          <p>
            Every tap after practice counts. Only the first tap within ±200 ms of each beat affects
            your offset and spread. Lower spread means steadier taps.
          </p>
          <p>
            This estimates personal timing against browser audio. It can’t identify hardware delay
            or tell whether game notes are out of sync. Games use different offset signs.
          </p>
        </div>
      </div>
    </dialog>
  )
}
