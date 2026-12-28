import { useEffect, useRef } from 'react'
import { X } from 'lucide-react'
import credits from '../credits.txt?raw'

const guides = {
  'Performance Lab': (
    <>
      <p className="eyebrow">Planned for phase 4</p>
      <h2>Performance Lab</h2>
      <p>
        A four-key timing test will compare a visual cue’s target time against the time a player
        presses a key.
      </p>
      <p>
        Each run will require you to confirm the physical setup. A camera view cannot measure the
        angle of a real keyboard.
      </p>
      <p>Testing and recording are unavailable in this version.</p>
    </>
  ),
  Analytics: (
    <>
      <p className="eyebrow">Planned for phase 5</p>
      <h2>Analytics</h2>
      <p>
        The comparison dashboard will use completed timing tests. No performance data has been
        collected.
      </p>
      <p>
        Mean absolute error will describe how far inputs fall from their targets. Signed error will
        distinguish early inputs from late ones. Both need sample sizes and miss rates for context.
      </p>
    </>
  ),
  Methodology: (
    <>
      <h2>How to compare setups</h2>
      <p>
        Can changing keyboard geometry affect an individual player’s timing? Start with two
        comfortable setups, vary one angle, and record the actual physical settings separately.
      </p>
      <h3>Keep conditions consistent</h3>
      <p>
        Use the same hardware, browser, difficulty and pattern. Allow practice, randomize the order
        of setups and repeat short trials. Rest between runs and stop if uncomfortable.
      </p>
      <h3>Interpret results cautiously</h3>
      <p>
        Practice, familiarity and fatigue can change the result. Display refresh, polling, input
        latency, operating system scheduling and browser rendering all introduce uncertainty.
      </p>
      <p>
        An association in one player’s results cannot establish causality or a universal best angle.
        Tilt17 is an exploratory tool, not a clinical assessment.
      </p>
    </>
  ),
  About: (
    <>
      <h2>About Tilt17</h2>
      <p>
        What makes one keyboard setup feel more precise than another? Tilt17 grew out of a rhythm
        player’s habit of raising the back of a keyboard by about 17°. That angle is the
        inspiration, not a recommendation.
      </p>
      <h3>Phase 3 · Keyboard setup</h3>
      <p>
        The simulator draws five ANSI layouts from physical dimensions. One unit equals one
        millimeter. X points to the right, Y points up and Z points toward the player.
      </p>
      <p>
        Geometry controls the keyboard’s orientation. Camera controls your view. Perspective makes
        distant objects appear smaller. Orthographic projection keeps parallel edges parallel and
        removes distance-based scaling.
      </p>
      <p>
        Use Setup to customize the board. Select 4K or 7K, choose a lane and click a key on the
        model. Mint marks assigned keys and amber shows live presses. The angle ranges describe the
        simulation. Use comfortable settings for your own keyboard.
      </p>
      <details className="mt-4">
        <summary className="cursor-pointer text-blue-300">Third-party notices</summary>
        <pre className="text-xs whitespace-pre-wrap break-words mt-3">{credits}</pre>
      </details>
    </>
  ),
  Shortcuts: (
    <>
      <h2>Viewport controls</h2>
      <dl>
        {[
          ['Orbit', 'Drag or arrow keys'],
          ['Pan', 'Right drag or Pan tool'],
          ['Zoom', 'Scroll or + / −'],
          ['Reset camera', 'R'],
          ['Expand or restore', 'F'],
          ['Close', 'Esc'],
        ].map(([a, b]) => (
          <div key={a} className="flex justify-between gap-3">
            <dt>{a}</dt>
            <dd>{b}</dd>
          </div>
        ))}
      </dl>
      <p>
        On touchscreens, drag with one finger to use the active tool, or use two fingers to pan and
        pinch to zoom.
      </p>
    </>
  ),
}
export type GuideName = keyof typeof guides
export function Guide({ name, close }: { name: GuideName; close: () => void }) {
  const dialog = useRef<HTMLDialogElement>(null)
  useEffect(() => {
    dialog.current?.showModal()
  }, [])
  return (
    <dialog
      ref={dialog}
      aria-label={name}
      onCancel={close}
      onClick={(e) => {
        if (e.currentTarget === e.target) close()
      }}
    >
      <article>
        <button className="icon" aria-label="Close" onClick={close}>
          <X size={18} />
        </button>
        {guides[name]}
      </article>
    </dialog>
  )
}
