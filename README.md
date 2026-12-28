# Tilt17

**The geometry of better input.**

Tilt17 starts with one rhythm-game player's habit of raising the back of a keyboard by about 17°. The project asks whether mathematical modeling and repeated timing observations can help a player compare their own keyboard setups. The number in the name describes the original motivation. No optimal angle has been established.

![Tilt17 showing a procedural 75% keyboard in perspective](docs/simulator.png)

## Tilt17 1.0 · MVP

### Audio Offset

![Audio Offset test setup](docs/offset.png)

Choose **Audio Offset**, set a comfortable volume, and start. After the three-second countdown, press Space or tap the pad once per click. The first four clicks are practice, followed by 20 measured beats at 120 BPM. Repeat three times with the same input and sound output. If results disagree, check the setup before changing any game settings.

A positive result means the input reached the browser after the estimated click. A negative result means it arrived before the click. Zero means alignment to the nearest millisecond. A +25 ms result does not imply a particular game's offset should be set to +25 ms. Each game defines its own correction direction.

Web Audio schedules a generated 40 ms click buffer at 500 ms intervals. The test maps event timestamps to the estimated output timeline with `getOutputTimestamp()`. It accepts the first tap within ±200 ms of each measured beat. All taps during scoring count toward the total. Duplicate and off-beat taps are listed as unmatched and do not affect the estimate. Automatic key repeats are ignored. The result is the median signed error. Spread is the median absolute deviation. Values are rounded to milliseconds for display. The test withholds estimates with fewer than 16 matches, spread over 35 ms, a median shift over 45 ms between the first and last eight taps, or over three errors more than 80 ms from the median. These are practical screening rules, not validated uncertainty bounds.

This is a personal synchronization estimate. Human anticipation, input delay, device buffering and browser clock accuracy affect it. No microphone or acoustic loopback is used. The test cannot measure absolute device latency or audio versus video sync. Results stay in the open dialog, separate from visual trials. A browser with Web Audio output timestamps is required.

### Simulator and analytics

The default 75% ANSI model has 81 keycaps, a rotary dial and an aluminum-style case. It provides six camera views, perspective and orthographic projections, orbit, pan, 50–200% zoom, and independent controls for the desk grid, legends, contact shadow and axis indicator. It runs entirely in the browser with bundled fonts and procedural graphics.

On first use the simulator opens at the **17° Experiment** preset. The Geometry tab controls pitch, yaw and roll. The Camera tab controls the view independently. Performance Lab runs a reproducible four-key visual timing test. Analytics reads completed runs stored in this browser.

### Review and compare results

![Analytics dashboard with synthetic test data](docs/analytics.png)

The screenshot uses synthetic test data. Your dashboard starts empty until you complete a run.

Open **Analytics** in the same browser and at the same file location or site where you completed the runs. The dashboard reads the saved records when it opens. An empty history links directly to Performance Lab. If storage is inaccessible or records fail validation, the dashboard reports it and preserves the original records.

- **Overview** plots results against the physical pitch entered before each run. Choose mean absolute error, accuracy or standard deviation. Pooled points combine all matching cues at each pitch. Each run shows one point per session. Identical points can overlap. The distribution groups signed hit errors by nearest 10 ms with midpoint ties toward positive infinity. Misses and extra inputs remain in the summary.
- **Compare** selects two individual sessions and lists their reported angles, settings, key bindings, accuracy and error metrics. Run numbers follow the current filtered list, newest first.
- **History** includes all matching runs. Filter by pitch, yaw, roll, layout, difficulty, bindings, exact pattern settings and inclusive local dates. Four-key visual timing is the only current test type.
- **Export** applies to all filtered runs. Summary CSV contains a row per session, Raw CSV a row per cue or extra press. CSV lanes are numbered 1–4. Complete JSON preserves the original zero-based lane indices, per-run summaries and pooled results. All times relative to the first target are in milliseconds. Exported timestamps use UTC.

The pitch summary identifies a lowest observed mean absolute error only for matching test parameters, key bindings, layout, yaw and roll across at least two pitches with hits. Ties at one decimal place have no winner. Hit-only error can look deceptively good when there are many misses. Inspect accuracy, counts, extras and misses together. The charts require two hits for a consistency estimate. The software cannot verify hardware, fatigue or experimental controls. Repeat trials before drawing conclusions.

![Four-key test setup](docs/lab.png)

### Run a matched experiment

1. In Simulator → Setup, choose 4K and assign four keys. The default is D F J K. The lab uses those four assignments even if the simulator is later switched to 7K or Off. Reserved system shortcuts can interfere with the browser. Use ordinary keys.
2. Open Performance Lab and pick Foundation (12 s, 90 BPM, 16 cues), Standard (20 s, 120 BPM, 36 cues) or Sprint (15 s, 140 BPM, 56 cues). Customize tempo from 60 to 150 BPM, duration from 5 to 45 seconds, count from four to the available slots and seed from 0 to 999999. Steady places slots on whole beats and Dense on half beats. The count is capped automatically when the grid shrinks.
3. Confirm your actual physical pitch, yaw and roll before each run. The fields start with the simulated values. They can be edited independently. The stored record distinguishes the simulated profile from the self-reported angles.
4. After the three-second lead-in, press the lane key as the bar center crosses the mint line. Release between cues. Escape or Stop run discards the attempt. A hidden tab, window blur or animation gap over 250 ms also ends the attempt without saving. Stop if uncomfortable.
5. Review the latest result. Rest, then choose Reuse last pattern to compare another comfortable setup. Keep key assignments, hardware, viewing conditions and settings consistent. Counterbalance the order over repeated trials to reduce practice effects. One run cannot establish an optimal angle.

### Timing and scoring

Version 1 builds the schedule in advance from a seeded 32-bit linear congruential generator. The first target is at zero. A partial shuffle selects the other beat slots without replacement, and the generator assigns lanes without consecutive repeats. The same settings reproduce the same target times and lanes. Actual display and input timing varies.

The browser samples performance.now() at keydown. Target and actual times use milliseconds relative to the first target. Frames derive note positions from the same time origin. Each cue accepts one matching press within ±90 ms, including the boundary. The minimum interval is 200 ms. Held keys and repeat events are ignored. A new wrong, duplicate or out-of-window press counts as an extra. An unclaimed target counts as a miss. The initial countdown accepts inputs only from 90 ms before the first target.

- Accuracy is 100 × hits / (cue count + extras). Miss rate is 100 × misses / cue count.
- Signed error equals actual minus expected. Negative values are early. Mean absolute error and median absolute error measure typical distance from the target.
- Standard deviation uses the population of hit errors in that session. Root mean square error weights larger deviations more heavily. Timing metrics display a dash when there are no hits.

Completed runs use independent localStorage keys beginning with `tilt17.run.v1.`. Each record includes start time, the simulated setup, physical angles, bindings, schedule, input timestamps, errors and extra inputs. Unbound keys are represented by a null lane. The lab shows the latest result. Analytics reads the complete history. Clearing browser data removes local history. If saving fails, the result is available only in the open lab. The app sends no timing data to GitHub.

### Configure your keyboard

Choose **Setup** for five ANSI models. The 60%, 65%, 75%, TKL and full-size layouts contain 61, 67, 81, 87 and 104 keys respectively. The model supports key spacing from 17 to 21 mm, case thickness from 11 to 26 mm, home-row cap height from 6 to 16 mm and elevation from 0 to 50 mm. The case initially adds 13 mm to the overall switch envelope in each direction. You can increase width or depth by up to another 40 mm. Changes to layout or spacing recalculate both minimums and refit the case. Change case, main key, modifier and accent colors independently.

Select **4K** or **7K**. Click one lane, then press a physical key or click a keycap in the viewport. Selecting a key already assigned to another lane swaps them. A physical key code identifies the position on an ANSI keyboard. Fn and some operating-system shortcuts may be inaccessible. If a layout removes a bound key the affected mapping returns to its defaults. The assigned lanes take priority over simulator shortcuts. Mint indicates selected keys. Amber indicates held keys with live presses enabled. Switch to Off to restore all shortcuts.

The current configuration saves automatically. Use **Saved setups** below Dimensions to store two independent snapshots with angle settings and key assignments. Load A or B to restore a snapshot. Reset keyboard settings restores the default hardware and bindings while retaining the current angles. Storage is local to the browser and origin. File-based storage behavior varies by browser and path. Session only indicates unavailable storage. Simulator key highlights are transient.

![Full-size 7K setup with custom key colors](docs/setup.png)

## Run

The standalone build opens directly in a WebGL 2 browser. Open `offline/index.html` after building it, or use the supplied copy named `Tilt17.html`. This requires no install or network connection.

For development use Node.js 22.14+ and npm. From the root of a fresh checkout, run these commands.

```sh
npm ci
npm run dev
```

Follow the local URL Vite prints. On Windows PowerShell, use `npm.cmd` if execution policy blocks the npm script. The example below starts the already-installed workspace copy, using its private portable Node runtime. Run it from the repository root in the original workspace.

```powershell
$env:Path = "$(Resolve-Path '..\..\work\node-v22.16.0-win-x64');$env:Path"
npm.cmd run dev
```

## Try the simulator

1. Choose **Camera → Left → Orthographic**. Open **Overlays** and enable **Elevations**, **Projected footprint** and **Angle arcs**. On narrow screens use the layers icon next to the expand button.
2. In **Geometry**, compare **Flat** and **17° Experiment**. Drag the pitch slider from 0° to 30°. The front edge stays on the desk as the rear rises. Type values to 0.1° precision and press Enter. Yaw accepts −90° through 90° and roll accepts −15° through 15°. Values outside these software ranges snap to the nearest limit on commit. Clearing a field restores the last valid value.
3. Set roll to 10°. Compare the front edge midpoint height and the clearance lift. Open **Mathematical analysis** to inspect the matrix, surface normal and transformed reference points. Turn on **Reference points** to label the selected point. Choose **Camera → Free** to restore the initial view direction. Drag to orbit, right-drag to pan and use the wheel to zoom. **Fit to view** recenters at 100% zoom.
4. On a touchscreen, drag with one finger for the selected tool. The controls also support two-finger pan and pinch. Use **Controls** in the header to review shortcuts.

| Key | Action |
| --- | --- |
| Arrow keys | Orbit in steps when the slider is unfocused |
| + / − | Zoom in or out |
| R | Reset the camera, projection and drag tool |
| F | Expand or restore the viewport |
| Escape | Close a dialog or leave the expanded view |

![17° pitch in side view with height measurements](docs/side.png)

## Geometry and rendering

The world uses a right-handed basis. X increases to the player's right, Y increases upward and Z increases toward the player. The fixed desk origin coincides with the underside center at rest. A world unit represents a millimeter. On the default layout the 16.25 by 6.5 key-unit envelope includes gaps, with another 6.5 mm around each edge. The default case measures approximately 322.56 × 136.83 × 15 mm, excluding the keys.

### From the angles to a point on the desk

For column vectors, the rotation is **R = Ry(yaw) Rz(roll) Rx(pitch)**. Three.js uses Euler order `YZX` to build this quaternion. The rightmost operation acts first. Positive pitch lifts the rear, positive roll lifts the right side, and positive yaw turns the right edge toward the rear. The renderer receives the same 4 × 4 matrix used to transform every reference point. The analysis panel reads its rotation block row by row. The unit surface normal is R times the upward vector (0, 1, 0).

1. For point **p**, subtract the front midpoint **f** = (0, 0, depth / 2), rotate around X and add **f** back. Every point on the front edge stays fixed during isolated pitch.
2. Roll around the world Z axis and then yaw around the world Y axis, both through the desk origin.
3. Transform the four corners of the rectangular underside. Add **max(0, −minimum corner Y)** to every height. A linear function on a rectangle reaches its minimum at a corner. This conservative envelope covers the rounded case, and its upward normal has positive Y throughout the control ranges. The clearance adjustment changes world positions while preserving orientation.
4. Add the user-selected elevation to all heights, then subtract the transformed front midpoint from the transformed rear midpoint. The Y component gives the rise. The length of the XZ components gives the projected centerline depth, which differs from the full desk-aligned bounding box.

For pitch alone, the centerline forms a right triangle. At 17°, a depth of 136.825 mm gives **136.825 sin(17°) ≈ 40.00 mm** rise and **136.825 cos(17°) ≈ 130.85 mm** horizontal depth. These dimensions describe the virtual case. They carry no claim about performance.

**Switch positions.** The row builder advances a cursor in key units. For a key starting at position `c` with width `w`, its center is `x = (c + w/2) × 19.05` mm. The cursor then advances by `w`. Numeric entries insert gaps. F and J are three units apart, giving a center distance of 57.15 mm. Row offsets reserve space above the number row and around the arrows.

**Solids.** Each cap is a stack of rounded rectangle outlines. Adjacent rings share the same number of vertices. Each pair of corresponding edges becomes two triangles. Inset, height and radius control the taper and bevel. The renderer combines the cap geometry and maps each legend to a separate cell in one canvas texture. This allows the keycaps to draw in a single call. The dial and status light are visual elements only. The approximate shadow follows the projected base and fades as the center rises.

**Projection.** With a vertical field of view of 26° and visible height `H` at the orbit center, perspective distance is `D = H / (2 tan(13°))`. This follows from the right triangle formed by half the vertical field. For zoom factor `s`, the camera distance becomes `D/s`. The orthographic camera uses height `H/s` directly. A matching scale at the target plane makes projection changes easier to compare. Perspective still changes the apparent size of objects at different depths. The axis widget uses the inverse camera quaternion to express the world axes in the camera's basis.

## Source map

Paths are relative to the repository root.

| File | Where to make changes |
| --- | --- |
| [src/analytics.ts](src/analytics.ts) | Aggregation, comparisons, filters and file formats |
| [src/components/Analytics.tsx](src/components/Analytics.tsx) | Dashboard, charts, history and downloads |
| [src/timing.ts](src/timing.ts) | Reproducible pattern generation, scoring, statistics and session storage |
| [src/components/Lab.tsx](src/components/Lab.tsx) | Test setup, visual timing loop, input handling and result view |
| [src/lab.css](src/lab.css) | Responsive track, form and results |
| [src/setup.ts](src/setup.ts) | Dimension limits, validation, storage and lane assignments |
| [src/components/SetupPanel.tsx](src/components/SetupPanel.tsx) | Hardware controls, key mapping and saved setups |
| [src/geometry/layout.ts](src/geometry/layout.ts) | Physical dimensions, spacing, row definitions, colors assigned by key type |
| [src/geometry/solids.ts](src/geometry/solids.ts) | Section profiles, palette, vertices, triangle indices and texture coordinates |
| [src/geometry/camera.ts](src/geometry/camera.ts) | Camera directions, framing and zoom limits |
| [src/geometry/pose.ts](src/geometry/pose.ts) | Presets, rotations, pivot translation, desk clearance and measurements |
| [src/components/Geometry.tsx](src/components/Geometry.tsx) | Angle fields, measurements and matrix readout |
| [src/components/Overlays.tsx](src/components/Overlays.tsx) | Lines, arcs, labels and markers in world space |
| [src/geometry.css](src/geometry.css) | Geometry panel, tabs and overlay menu styling |
| [src/components/Keyboard.tsx](src/components/Keyboard.tsx) | Legend texture, materials, knob and status indicator |
| [src/components/Scene.tsx](src/components/Scene.tsx) | React Three Fiber canvas, lighting, camera synchronization, desk and compass |
| [src/components/Inspector.tsx](src/components/Inspector.tsx) | Camera buttons, slider and scene switches |
| [src/components/Guide.tsx](src/components/Guide.tsx) | On-screen controls, methodology and project context |
| [src/App.tsx](src/App.tsx) | Navigation, tool state, scene integration and shortcuts |
| [src/styles.css](src/styles.css) | Tailwind import, typography, responsive layouts and theme |

A small first edit is to change the blue accent in `src/setup.ts` and inspect Esc, Enter and the arrows. For a geometry exercise, predict the new F–J distance for a different unit before changing the layout. Recheck the rim and dial clearance and update the tests only if the new dimensions are intentional.

## Verification and packaging

```sh
npm test
npm run build
npm run build:offline
npm run test:browser
```

Vitest checks the layout, collisions, dimensions, mesh data and camera math. The production build runs strict TypeScript checks and writes `dist/`. The offline command writes a self-contained `offline/index.html`. Build both versions before running Playwright. The browser suite starts a temporary preview on loopback port 4173. It uses Microsoft Edge on Windows. On other systems install Chromium with `npx playwright install chromium` first. Use `npm run format` to format the code.

The browser tests exercise projections, orientation, camera reset, pan, zoom, scene switches, keyboard shortcuts, layout widths, emulated touch buttons, and opening the standalone file offline. Screenshots are written to `test-results/`. Browser emulation does not establish compatibility with every physical device.

To preview the production site, run `npm run preview`. For static deployment use the build command `npm run build` and publish the contents of `dist/` at the site root. No server-side code or environment variables are needed.

The pose tests include isolated angles of 0°, 17°, 30°, 45° and 90°, independent matrix products and 36 combined configurations checked against the case and keycap vertices. The browser tests also cover numeric entry, slider synchronization, preset restoration, matrix values, point selection and overlay controls.

The setup tests cover key counts, distinct physical codes, envelope clearance, overlapping keycaps at spacing limits, storage recovery, lane selection, simultaneous key presses, reloading a profile and mobile layout.

Timing tests exercise reproducibility, invalid counts, window boundaries, duplicate presses, missed cues, interruption and known statistical results. Browser tests use isolated temporary profiles for automation. Their synthetic inputs are excluded from personal data.

## Experimental plan and limitations

A fair comparison will require manually confirming the actual physical configuration, keeping the keyboard, display, browser and cue pattern fixed, randomizing configuration order and repeating short voluntary trials with rest. Stop if uncomfortable. Practice, familiarity and fatigue can bias outcomes. Polling, input latency, display refresh, rendering delays and browser or operating system scheduling affect timing measurements.

The comparison dashboard shows signed and absolute timing errors alongside misses and sample sizes. A pattern for one player cannot establish causality or generalize to other players. Tilt17 is exploratory and provides no clinical assessment.

The model approximates a compact keyboard. It uses the nominal rectangular case envelope for measurements, so the rounded bevel may sit slightly above its mathematical contact point. The simulator describes a rigid pose and does not calculate physical support or stability. Multiple labels can overlap at some viewing angles. Toggle individual overlays for clarity. The camera is constrained to the upper hemisphere. The camera resets on reload. WebGL 2 is required.

## Release checks

Use the standalone file for offline sessions or serve the production build at the site root. Keep the same file location and browser profile for visual test history. Export data before changing origins. Test real headphones and speakers separately. Automated synthetic taps verify scheduling and arithmetic, while actual sound output depends on the device.

## Credits

The student supplied the concept, personal motivation, research question and development brief. OpenAI Codex generated the simulator code and documentation and wrote and ran the tests. The project uses React, TypeScript, Vite, Tailwind CSS, Three.js, React Three Fiber, Drei, Recharts, Lucide and Inter. See [third-party notices](src/credits.txt).
