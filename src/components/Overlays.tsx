import { Html, Line } from '@react-three/drei'
import { Vector3 } from 'three'

import { fixed, radians, references, type Pose, type Layer, type Reference } from '../geometry/pose'

const blue = '#8dbdff',
  mint = '#6de6c4',
  gold = '#ffca77'
const center = (a: Vector3, b: Vector3) => a.clone().lerp(b, 0.5)
function Tag({
  at,
  text,
  color,
  offset = 0,
}: {
  at: Vector3
  text: string
  color: string
  offset?: number
}) {
  return (
    <Html position={at} center style={{ pointerEvents: 'none' }} zIndexRange={[2, 1]}>
      <span className="measure-tag" style={{ color, transform: 'translateY(' + offset + 'px)' }}>
        {text}
      </span>
    </Html>
  )
}
function Path({
  points,
  color = blue,
  dashed = false,
}: {
  points: Vector3[]
  color?: string
  dashed?: boolean
}) {
  return (
    <Line
      points={points}
      lineWidth={1.6}
      dashed={dashed}
      dashSize={3}
      gapSize={2}
      color={color}
      transparent
      opacity={0.94}
      depthTest={false}
      depthWrite={false}
      renderOrder={5}
    />
  )
}
function Dot({ point, color = blue }: { point: Vector3; color?: string }) {
  return (
    <mesh position={point} renderOrder={6}>
      <sphereGeometry args={[1.9, 16, 12]} />
      <meshBasicMaterial transparent color={color} depthTest={false} depthWrite={false} />
    </mesh>
  )
}

function AngleArcs({ model }: { model: Pose }) {
  const { angles, world, lateral } = model
  const lift = model.lift + model.elevation
  const { width: w, depth: d } = model.board
  // Each arc lives in its own rotation plane. Pitch follows both subsequent
  // rotations. Roll follows yaw. Yaw is measured on the stationary desk.
  const pitchOrigin = new Vector3(-w / 2 - 9, 0, d / 2).applyMatrix4(lateral)
  pitchOrigin.y += lift
  const rollOrigin = new Vector3(0, lift, 0)
  const yawOrigin = new Vector3()
  function arc(
    origin: Vector3,
    value: number,
    color: string,
    point: (a: number) => Vector3,
    name: string,
  ) {
    if (value === 0) return null
    const end = radians(value)
    const samples = Array.from({ length: 33 }, (_, i) => point((end * i) / 32).add(origin))
    return (
      <group>
        <Path points={[origin, ...samples, origin]} color={color} />
        <Tag
          at={samples[16]}
          offset={name === 'Pitch' ? 37 : 22}
          color={color}
          text={name + ' ' + value + '°'}
        />
      </group>
    )
  }
  return (
    <>
      {arc(
        pitchOrigin,
        angles.pitch,
        gold,
        (a) => new Vector3(0, 55 * Math.sin(a), -55 * Math.cos(a)).applyMatrix4(lateral),
        'Pitch',
      )}
      {arc(
        rollOrigin,
        angles.roll,
        mint,
        (a) =>
          new Vector3(102 * Math.cos(a), 102 * Math.sin(a), 0).applyAxisAngle(
            new Vector3(0, 1, 0),
            radians(angles.yaw),
          ),
        'Roll',
      )}
      {arc(
        yawOrigin,
        angles.yaw,
        blue,
        (a) => new Vector3(90 * Math.sin(a), 0, 90 * Math.cos(a)),
        'Yaw',
      )}
      {!angles.pitch && !angles.roll && !angles.yaw && (
        <Tag at={world(new Vector3(0, 0, d / 2 + 12))} text="All angles 0°" color={gold} />
      )}
    </>
  )
}

export function Overlays({
  model,
  layers,
  selected,
}: {
  model: Pose
  layers: Layer[]
  selected: Reference
}) {
  const { points, world, normal, footprint } = model
  const { width: w, depth: d } = model.board
  const start = world(new Vector3(0, model.board.height + 19, 0))
  const tip = start.clone().addScaledVector(normal, 54)
  const dimensions = [
    [world(new Vector3(-w / 2, 0, d / 2 + 12)), world(new Vector3(w / 2, 0, d / 2 + 12))],
    [world(new Vector3(w / 2 + 12, 0, -d / 2)), world(new Vector3(w / 2 + 12, 0, d / 2))],
  ]
  return (
    <>
      {layers.includes('footprint') && (
        <Path points={[...footprint, footprint[0]]} color={blue} dashed />
      )}
      {layers.includes('axes') &&
        [new Vector3(52, 0, 0), new Vector3(0, 52, 0), new Vector3(0, 0, 52)].map((v, i) => {
          const color = ['#ff878a', mint, blue][i]
          return (
            <group key={i}>
              <Path points={[new Vector3(), v]} color={color} />
              <Tag at={v} text={'XYZ'[i]} color={color} />
            </group>
          )
        })}
      {layers.includes('normal') && (
        <>
          <Path points={[start, tip]} color={mint} />
          <Dot point={start} color={mint} />
          <mesh position={tip} quaternion={model.orientation} renderOrder={6}>
            <coneGeometry args={[3, 8, 20]} />
            <meshBasicMaterial transparent color={mint} depthTest={false} depthWrite={false} />
          </mesh>
          <Tag at={tip.clone().addScaledVector(normal, 11)} color={mint} text="Normal" />
        </>
      )}
      {layers.includes('pivot') && (
        <>
          <Path points={[points['Front left'], points['Front right']]} color={gold} />
          <Dot point={points.Front} color={gold} />
          <Tag at={points.Front} offset={-20} text="Pitch pivot" color={gold} />
          <Dot point={new Vector3(0, model.lift + model.elevation, 0)} color={gold} />
          <Tag
            at={new Vector3(0, model.lift + model.elevation, 0)}
            offset={-22}
            text="Roll / yaw pivot"
            color={gold}
          />
        </>
      )}
      {layers.includes('points') &&
        references.map((name) => (
          <group key={name}>
            <Dot point={points[name]} color={name === selected ? gold : blue} />
            {name === selected && <Tag at={points[name]} offset={-34} text={name} color={gold} />}
          </group>
        ))}
      {layers.includes('dimensions') &&
        dimensions.map(([a, b], i) => (
          <group key={i}>
            <Path points={[a, b]} />
            <Dot point={a} />
            <Dot point={b} />
            <Tag at={center(a, b)} text={fixed(a.distanceTo(b)) + ' mm'} color={blue} />
          </group>
        ))}
      {layers.includes('heights') &&
        (['Front', 'Rear'] as const).map((name) => {
          const p = points[name],
            base = p.clone().setY(0)
          return (
            <group key={name}>
              {p.y > 0.001 && <Path points={[base, p]} color={mint} dashed />}
              <Dot point={base} color={mint} />
              <Dot point={p} color={mint} />
              <Tag
                at={center(base, p)}
                offset={p.y < 12 ? 21 : 0}
                text={name + ' ' + fixed(p.y) + ' mm'}
                color={mint}
              />
            </group>
          )
        })}
      {layers.includes('arcs') && <AngleArcs model={model} />}
    </>
  )
}
