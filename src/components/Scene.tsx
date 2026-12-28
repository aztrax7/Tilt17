import { useLayoutEffect, useMemo, useRef, useImperativeHandle, type Ref, useEffect } from 'react'
import { Canvas, useThree } from '@react-three/fiber'
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js'
import {
  CanvasTexture,
  Matrix4,
  MOUSE,
  TOUCH,
  MathUtils,
  OrthographicCamera,
  PerspectiveCamera,
  Vector3,
  NoToneMapping,
} from 'three'
import { Keyboard } from './Keyboard'
import { Overlays } from './Overlays'
import { experiment, pose, type Pose, type Layer, type Reference } from '../geometry/pose'
import { board } from '../geometry/layout'
import type { KeyInteraction } from './Keyboard'
import {
  angles,
  defaultTarget,
  fov,
  framing,
  boundZoom,
  zoomLimits,
  type Projection,
  type View,
  type Tool,
} from '../geometry/camera'

export type Display = { grid: boolean; shadows: boolean; legends: boolean; axes: boolean }
export type Rig = {
  fit: () => void
  pick: (view: View) => void
  zoomTo: (percent: number) => void
  nudge: (horizontal: number, vertical: number) => void
}
interface Props {
  interaction: KeyInteraction
  model: Pose
  layers: Layer[]
  selected: Reference
  view: View
  rig: Ref<Rig>
  projection: Projection
  tool: Tool
  onZoom: (n: number) => void
  onOrbit: () => void
  compass: React.RefObject<SVGSVGElement | null>
  display: Display
}

const axes = [new Vector3(1, 0, 0), new Vector3(0, 1, 0), new Vector3(0, 0, 1)]
// Hold the camera steady while pitching, so the physical pivot stays
// stationary on screen. Follow only the extra translation for clearance.
const framingCenter = pose(experiment).world(defaultTarget)
function Cameras({ rig, projection, tool, onZoom, onOrbit, compass, view, model }: Props) {
  const { size, gl, set, invalidate } = useThree()
  const perspective = projection === 'Perspective'
  const aspect = size.width / Math.max(1, size.height)
  const base = framing(aspect, model.angles.yaw)
  const scale = Math.max(model.board.width / board.width, model.board.depth / board.depth, 0.84)
  const span = base.span * scale,
    distance = base.distance * scale
  const center = framingCenter.clone()
  center.y += model.lift + model.elevation
  const priorCenter = useRef(center)
  const state = useRef({
    dir: new Vector3(...angles[view]).normalize(),
    target: center.clone(),
    zoom: 100,
  })
  const camera = useMemo(() => {
    const cam = perspective
      ? new PerspectiveCamera(fov, aspect, 1, 12000)
      : new OrthographicCamera(
          (-span * aspect) / 2,
          (span * aspect) / 2,
          span / 2,
          -span / 2,
          1,
          12000,
        )
    // The frustum uses world millimeters, not Fiber's pixel-sized defaults.
    return Object.assign(cam, { manual: true })
  }, [perspective])
  const control = useMemo(() => new OrbitControls(camera), [camera])
  const apply = (percent: number) => {
    const { dir, target } = state.current
    const factor = boundZoom(percent) / 100
    camera.position.copy(target).addScaledVector(dir, perspective ? distance / factor : distance)
    camera.zoom = perspective ? 1 : factor
    // Setting orthographic zoom directly leaves the camera position unchanged.
    // OrbitControls may then omit its change event, so update the UI here too.
    state.current.zoom = factor * 100
    onZoom(Math.round(state.current.zoom))
    camera.updateProjectionMatrix()
    control.target.copy(target)
    control.update()
    invalidate()
  }
  useLayoutEffect(() => {
    if (camera instanceof PerspectiveCamera) camera.aspect = aspect
    else {
      camera.left = (-span * aspect) / 2
      camera.right = (span * aspect) / 2
      camera.top = span / 2
      camera.bottom = -span / 2
    }
    control.minDistance = distance / (zoomLimits.max / 100)
    control.maxDistance = distance / (zoomLimits.min / 100)
    control.minZoom = zoomLimits.min / 100
    control.maxZoom = zoomLimits.max / 100
    control.maxPolarAngle = Math.PI / 2
    control.rotateSpeed = 0.68
    control.connect(gl.domElement)
    set({ camera })
    function sync() {
      const current = state.current
      const diff = camera.position.clone().sub(control.target)
      const zoom = 100 * (perspective ? distance / diff.length() : camera.zoom)
      diff.normalize()
      if (diff.distanceTo(current.dir) > 0.00001) onOrbit()
      current.dir.copy(diff)
      current.zoom = zoom
      current.target.copy(control.target)
      onZoom(Math.round(zoom))
      const inverse = camera.quaternion.clone().invert()
      axes.forEach((axis, i) => {
        const el = compass.current?.children[i]
        if (!el) return
        const v = axis.clone().applyQuaternion(inverse)
        const x = 25 * v.x,
          y = -25 * v.y
        el.children[0].setAttribute('x2', String(x))
        el.children[0].setAttribute('y2', String(y))
        el.children[1].setAttribute('transform', 'translate(' + 1.39 * x + ' ' + 1.39 * y + ')')
        el.setAttribute('opacity', Math.abs(v.z) > 0.985 ? '0' : '1')
      })
      invalidate()
    }
    apply(state.current.zoom)
    sync()
    control.addEventListener('change', sync)
    return () => {
      control.removeEventListener('change', sync)
      control.dispose()
    }
  }, [camera, control, gl, distance, aspect, span])
  useLayoutEffect(() => {
    // Preserve the user's pan offset as the model center moves.
    const offset = center.clone().sub(priorCenter.current)
    priorCenter.current = center
    if (offset.lengthSq() === 0) return
    state.current.target.add(offset)
    apply(state.current.zoom)
  }, [model])
  useLayoutEffect(() => {
    control.mouseButtons.LEFT = tool === 'Orbit' ? MOUSE.ROTATE : MOUSE.PAN
    control.touches.ONE = tool === 'Orbit' ? TOUCH.ROTATE : TOUCH.PAN
  }, [tool, control])
  useImperativeHandle(rig, () => ({
    fit() {
      state.current.target.copy(center)
      apply(100)
    },
    pick(view) {
      state.current.dir.set(...angles[view]).normalize()
      state.current.target.copy(center)
      apply(100)
    },
    zoomTo: apply,
    nudge(horizontal, vertical) {
      const theta = control.getAzimuthalAngle() + horizontal * 0.12
      const phi = MathUtils.clamp(control.getPolarAngle() + vertical * 0.12, 0.000001, Math.PI / 2)
      state.current.dir.setFromSphericalCoords(1, phi, theta)
      apply(state.current.zoom)
      onOrbit()
    },
  }))
  return null
}

// Project the base onto XZ. The two projected edge directions can be
// non-orthogonal, so preserve the shear with a full affine matrix.
function Contact({ model }: { model: Pose }) {
  const x = new Vector3(1, 0, 0).applyMatrix3(model.rotation).setY(0)
  const z = new Vector3(0, 0, -1).applyMatrix3(model.rotation).setY(0)
  const shadow = new Matrix4()
    .makeBasis(x, z, new Vector3(0, 1, 0))
    .setPosition(model.points.Center.clone().setY(-0.08))
  const texture = useMemo(() => {
    const c = document.createElement('canvas')
    c.width = 1024
    c.height = 600
    const ctx = c.getContext('2d')!
    for (const [blur, offset, alpha] of [
      [34, 20, 0.84],
      [10, 5, 0.84],
      [3, 1, 0.93],
    ]) {
      ctx.filter = 'blur(' + blur + 'px)'
      ctx.fillStyle = 'rgba(0,0,0,' + alpha + ')'
      ctx.beginPath()
      ctx.roundRect(
        (1024 - board.width * 2.5) / 2 + offset / 3,
        (600 - board.depth * 2.5) / 2 + offset,
        board.width * 2.5,
        board.depth * 2.5,
        25,
      )
      ctx.fill()
    }
    return new CanvasTexture(c)
  }, [])
  useEffect(() => () => texture.dispose(), [texture])
  return (
    <mesh matrix={shadow} matrixAutoUpdate={false} renderOrder={2}>
      <planeGeometry
        args={[(409.6 * model.board.width) / board.width, (240 * model.board.depth) / board.depth]}
      />
      <meshBasicMaterial
        transparent
        depthWrite={false}
        opacity={Math.exp(-model.points.Center.y / 88)}
        map={texture}
      />
    </mesh>
  )
}

function DeskGrid({ unit }: { unit: number }) {
  return (
    <mesh rotation-x={-Math.PI / 2} position-y={-0.12} renderOrder={1}>
      <planeGeometry args={[1800, 1800]} />
      <shaderMaterial
        transparent
        depthWrite={false}
        vertexShader={`varying vec2 desk;
        void main(){desk=position.xy;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0);}`}
        fragmentShader={`varying vec2 desk;
        void main(){
          vec2 p = desk / ${unit};
          vec2 delta = max(fwidth(p), vec2(.0001));
          vec2 d = abs(fract(p-.5)-.5)/delta;
          float line = 1.0-smoothstep(.0,.92,min(d.x,d.y));
          float dotMask = 1.0-smoothstep(.45,1.5,length(d));
          float fade = 1.0-smoothstep(110.,420.,length(desk));
          gl_FragColor=vec4(.55,.65,.84,fade*(.105*line+.17*dotMask));
        }`}
      />
    </mesh>
  )
}

export default function Scene(props: Props) {
  return (
    <Canvas
      frameloop="demand"
      dpr={[1, 2]}
      flat
      gl={{ alpha: true, antialias: true, toneMapping: NoToneMapping }}
      fallback={<p>WebGL 2 is required. Enable hardware acceleration and reload.</p>}
    >
      <Cameras {...props} />
      <hemisphereLight args={['#f0f4ff', '#9aaccd', 1.46]} />
      <directionalLight position={[-220, 410, 120]} intensity={1.94} color="#fff8ee" />
      <directionalLight position={[130, 120, -220]} intensity={1.16} color="#d8e5ff" />
      {props.display.grid && <DeskGrid unit={props.interaction.setup.spacing} />}
      {props.display.shadows && <Contact model={props.model} />}
      <group matrix={props.model.transform} matrixAutoUpdate={false}>
        <Keyboard {...props.interaction} legends={props.display.legends} />
      </group>
      <Overlays model={props.model} layers={props.layers} selected={props.selected} />
    </Canvas>
  )
}
