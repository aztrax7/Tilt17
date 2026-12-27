# Tilt17

**The geometry of better input.**

Tilt17 starts with one rhythm-game player's habit of raising the back of a keyboard by about 17°. The project asks whether mathematical modeling and repeated timing observations can help a player compare their own keyboard setups. The number in the name describes the original motivation. No optimal angle has been established.

![Tilt17 showing a procedural 75% keyboard in perspective](docs/simulator.png)

## Phase 1 · Interactive model

This version generates a compact ANSI keyboard with 81 keycaps, a rotary dial and an aluminum-style case. It provides six camera views, perspective and orthographic projections, orbit, pan, 50–200% zoom, and independent controls for the desk grid, legends, contact shadow and axis indicator. It runs entirely in the browser with bundled fonts and procedural graphics.

**The keyboard stays level.** Moving the camera has no effect on the keyboard's physical orientation. Performance Lab and Analytics open descriptions of planned features. This version records no observations or user data and makes no performance claims.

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

1. Drag the model to inspect the case and keycap profiles. Right-drag to pan, or select **Pan** and drag. Use the wheel or the zoom slider for a close look.
2. Choose **Top**, then **Orthographic**. Compare the spacing of F and J against the grid. Each grid interval represents one 19.05 mm key unit.
3. Choose **Front** to see the row heights. Switch to **Free** to return to the initial viewing direction. **Fit to view** recenters the keyboard and restores 100% zoom while keeping the current viewing direction.
4. On a touchscreen, drag with one finger for the selected tool. The controls also support two-finger pan and pinch. Use **Controls** in the header to review shortcuts.

| Key | Action |
| --- | --- |
| Arrow keys | Orbit in steps when the slider is unfocused |
| + / − | Zoom in or out |
| R | Reset the camera, projection and drag tool |
| F | Expand or restore the viewport |
| Escape | Close a dialog or leave the expanded view |

![Top view in orthographic projection](docs/orthographic.png)

## Geometry and rendering

The world uses a right-handed basis. X increases to the player's right, Y increases upward and Z increases toward the player. The origin sits at the center of the underside. A world unit represents a millimeter. The 16.25 by 6.5 key-unit envelope includes gaps, with another 6.5 mm around each edge. The case measures approximately 322.56 × 136.83 × 15 mm, excluding the keys.

**Switch positions.** The row builder advances a cursor in key units. For a key starting at position `c` with width `w`, its center is `x = (c + w/2) × 19.05` mm. The cursor then advances by `w`. Numeric entries insert gaps. F and J are three units apart, giving a center distance of 57.15 mm. Row offsets reserve space above the number row and around the arrows.

**Solids.** Each cap is a stack of rounded rectangle outlines. Adjacent rings share the same number of vertices. Each pair of corresponding edges becomes two triangles. Inset, height and radius control the taper and bevel. The renderer combines the cap geometry and maps each legend to a separate cell in one canvas texture. This allows the keycaps to draw in a single call. The dial and status light are visual elements only. The contact shadow is a blurred desk-space footprint for the level case.

**Projection.** With a vertical field of view of 26° and visible height `H` at the orbit center, perspective distance is `D = H / (2 tan(13°))`. This follows from the right triangle formed by half the vertical field. For zoom factor `s`, the camera distance becomes `D/s`. The orthographic camera uses height `H/s` directly. A matching scale at the target plane makes projection changes easier to compare. Perspective still changes the apparent size of objects at different depths. The axis widget uses the inverse camera quaternion to express the world axes in the camera's basis.

## Source map

Paths are relative to the repository root.

| File | Where to make changes |
| --- | --- |
| [src/geometry/layout.ts](src/geometry/layout.ts) | Physical dimensions, spacing, row definitions, colors assigned by key type |
| [src/geometry/solids.ts](src/geometry/solids.ts) | Section profiles, palette, vertices, triangle indices and texture coordinates |
| [src/geometry/camera.ts](src/geometry/camera.ts) | Camera directions, framing and zoom limits |
| [src/components/Keyboard.tsx](src/components/Keyboard.tsx) | Legend texture, materials, knob and status indicator |
| [src/components/Scene.tsx](src/components/Scene.tsx) | React Three Fiber canvas, lighting, camera synchronization, desk and compass |
| [src/components/Inspector.tsx](src/components/Inspector.tsx) | Camera buttons, slider and scene switches |
| [src/components/Guide.tsx](src/components/Guide.tsx) | On-screen controls, methodology and project context |
| [src/App.tsx](src/App.tsx) | Navigation, tool state, scene integration and shortcuts |
| [src/styles.css](src/styles.css) | Tailwind import, typography, responsive layouts and theme |

A small first edit is to change the blue palette in `keycaps()` and inspect Esc, Enter and the arrows. For a geometry exercise, predict the new F–J distance for a different unit before changing the layout. Recheck the rim and dial clearance and update the tests only if the new dimensions are intentional.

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

## Experimental plan and limitations

A fair comparison will require manually confirming the actual physical configuration, keeping the keyboard, display, browser and cue pattern fixed, randomizing configuration order and repeating short voluntary trials with rest. Stop if uncomfortable. Practice, familiarity and fatigue can bias outcomes. Polling, input latency, display refresh, rendering delays and browser or operating system scheduling affect timing measurements.

The proposed analysis compares signed and absolute timing errors alongside misses and sample sizes. A pattern for one player cannot establish causality or generalize to other players. Tilt17 is exploratory and provides no clinical assessment.

The model approximates a compact keyboard, with no measured manufacturer profile. The underside stays on the desk. The camera is constrained to the upper hemisphere. View settings reset on reload. WebGL 2 is required. The next phase should replace the static shadow with a representation that follows transformed geometry.

## Roadmap

1. Add front-edge pitch, yaw, roll, a 17° preset, transformed measurements and mathematical overlays. Verify known angles and desk clearance before interpreting the model.
2. Add physical dimension and color controls, gameplay key highlighting and saved configurations.
3. Build an original four-key timing test with explicit physical setup confirmation, input handling and interruption rules.
4. Analyze completed sessions locally, expose uncertainty and sample sizes, and support exports. Use genuine data only.

## Credits

The student supplied the concept, personal motivation, research question and development brief. OpenAI Codex assisted with architecture, generated the initial implementation and documentation, and wrote and ran tests. The project uses React, TypeScript, Vite, Tailwind CSS, Three.js, React Three Fiber, Drei, Lucide and Inter. See [third-party notices](src/credits.txt). The keyboard model and interface were generated for this project. No game music, assets or beatmaps are included.
