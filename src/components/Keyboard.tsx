import { useEffect, useMemo, useLayoutEffect } from 'react'
import { useThree } from '@react-three/fiber'
import { CanvasTexture, SRGBColorSpace, Color } from 'three'
import { RoundedBox } from '@react-three/drei'
import { atlasSize, chassis, keycaps } from '../geometry/solids'
import { layoutKeys, dial, type Key } from '../geometry/layout'
import { dimensions, type Setup } from '../setup'

// A single texture atlas and indexed mesh keep the whole key set to one draw call.
function printLegends(keys: Key[]) {
  const canvas = document.createElement('canvas')
  const cell = 192
  canvas.width = canvas.height = cell * atlasSize
  const ctx = canvas.getContext('2d')!
  ctx.fillStyle = '#fff'
  ctx.fillRect(0, 0, canvas.width, canvas.height)
  ctx.textAlign = 'center'
  ctx.textBaseline = 'middle'
  keys.forEach(({ label, units, tall }, i) => {
    if (label === 'Space') return
    const arrow = '←↑↓→'.includes(label)
    ctx.save()
    ctx.translate(((i % atlasSize) + 0.5) * cell, (Math.floor(i / atlasSize) + 0.5) * cell)
    ctx.scale(1 / units, 1 / tall)
    ctx.font =
      '600 ' +
      (arrow ? 68 : label.length > 3 ? 33 : label.length > 1 ? 38 : 49) +
      'px Arial, sans-serif'
    ctx.fillStyle = '#141923'
    ctx.fillText(label, 0, 3, units * 124)
    ctx.restore()
  })
  const map = new CanvasTexture(canvas)
  map.colorSpace = SRGBColorSpace
  map.anisotropy = 8
  return map
}

function Dial({ s, z }: { s: Setup; z: number }) {
  return (
    <group position={[7.625 * s.spacing, s.height - 2, z]} scale={s.spacing / 19.05}>
      <mesh position-y={1}>
        <cylinderGeometry args={[10.2, 10.2, 2, 64]} />
        <meshStandardMaterial color="#15171f" />
      </mesh>
      <mesh position-y={6.1}>
        <cylinderGeometry args={[dial.radius, dial.radius, 10, 80]} />
        <meshStandardMaterial color="#818c9d" metalness={0.54} roughness={0.38} />
      </mesh>
      <mesh position-y={11.3}>
        <cylinderGeometry args={[8, 8.8, 0.8, 80]} />
        <meshStandardMaterial color="#d4dbe6" metalness={0.35} roughness={0.32} />
      </mesh>
      <mesh position-y={11.8}>
        <cylinderGeometry args={[7.9, 7.9, 0.3, 80]} />
        <meshStandardMaterial color="#556075" metalness={0.28} roughness={0.42} />
      </mesh>
      <RoundedBox args={[0.85, 0.22, 3.4]} radius={0.1} position={[0, 12, -5.4]}>
        <meshBasicMaterial color="#f7f9ff" />
      </RoundedBox>
    </group>
  )
}

export interface KeyInteraction {
  setup: Setup
  pressed: string[]
  choose?: (code: string) => void
}
export function Keyboard({
  legends,
  setup: s,
  pressed,
  choose,
}: KeyInteraction & { legends: boolean }) {
  const keys = useMemo(() => layoutKeys(s.layout, s.spacing), [s.layout, s.spacing])
  const labels = useMemo(() => printLegends(keys), [keys])
  const body = useMemo(() => chassis(dimensions(s), s.shell), [s])
  const caps = useMemo(() => keycaps(s), [s])
  const invalidate = useThree((state) => state.invalidate)
  useLayoutEffect(() => {
    // Update only the lane vertices. Keep the indexed mesh and legend atlas across chords.
    const colors = caps.getAttribute('color')
    const idle = new Color('#42deb0')
    const down = new Color('#ffad42')
    for (const { code, start, end } of caps.userData.ranges) {
      const tint = pressed.includes(code) ? down : idle
      for (let i = start; i < end; i++) colors.setXYZ(i, tint.r, tint.g, tint.b)
    }
    colors.needsUpdate = true
    invalidate()
  }, [caps, pressed, invalidate])
  useEffect(() => () => labels.dispose(), [labels])
  useEffect(() => () => body.dispose(), [body])
  useEffect(() => () => caps.dispose(), [caps])
  return (
    <group>
      <mesh geometry={body}>
        <meshStandardMaterial vertexColors metalness={0.25} roughness={0.49} />
      </mesh>
      <mesh
        geometry={caps}
        onClick={
          choose
            ? (e) => {
                if (e.delta > 4 || e.faceIndex == null) return
                const triangle = e.faceIndex
                const index = caps.userData.ends.findIndex((end: number) => triangle < end)
                if (keys[index]) choose(keys[index].code)
              }
            : undefined
        }
      >
        <meshStandardMaterial
          key={String(legends)}
          vertexColors
          roughness={0.69}
          map={legends ? labels : null}
          onBeforeCompile={(shader) => {
            shader.fragmentShader = shader.fragmentShader
              .replace('#include <map_fragment>', '')
              .replace(
                '#include <color_fragment>',
                `
   #include <color_fragment>
   #ifdef USE_MAP
    vec3 ink=texture2D(map,vMapUv).rgb;
    if(dot(vColor.rgb,vec3(.2126,.7152,.0722))<.13)diffuseColor.rgb+=1.-ink;
    else diffuseColor.rgb*=ink;
   #endif`,
              )
          }}
        />
      </mesh>
      {s.layout === '75%' && <Dial s={s} z={keys[0].z} />}
      {s.layout === '75%' && (
        <RoundedBox
          position={[7.625 * s.spacing, s.height - 1, 1.68 * s.spacing]}
          args={[9, 2, 1.45]}
          radius={0.7}
        >
          <meshBasicMaterial color="#79aeff" />
        </RoundedBox>
      )}
    </group>
  )
}
