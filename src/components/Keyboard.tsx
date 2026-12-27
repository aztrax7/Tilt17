import { useEffect, useMemo } from 'react'
import { CanvasTexture, SRGBColorSpace } from 'three'
import { RoundedBox } from '@react-three/drei'
import { atlasSize, chassis, keycaps } from '../geometry/solids'
import { keys, dial } from '../geometry/layout'

// A single texture atlas and indexed mesh keep the whole key set to one draw call.
function printLegends() {
  const canvas = document.createElement('canvas')
  const cell = 192
  canvas.width = canvas.height = cell * atlasSize
  const ctx = canvas.getContext('2d')!
  ctx.fillStyle = '#fff'
  ctx.fillRect(0, 0, canvas.width, canvas.height)
  ctx.textAlign = 'center'
  ctx.textBaseline = 'middle'
  keys.forEach(({ label, units, tone }, i) => {
    if (label === 'Space') return
    const arrow = '←↑↓→'.includes(label)
    ctx.save()
    ctx.translate(((i % atlasSize) + 0.5) * cell, (Math.floor(i / atlasSize) + 0.5) * cell)
    ctx.scale(1 / units, 1)
    ctx.font =
      '600 ' +
      (arrow ? 68 : label.length > 3 ? 33 : label.length > 1 ? 38 : 49) +
      'px Arial, sans-serif'
    ctx.fillStyle = tone === 'blue' ? '#10182e' : '#232a36'
    ctx.fillText(label, 0, 3, units * 124)
    ctx.restore()
  })
  const map = new CanvasTexture(canvas)
  map.colorSpace = SRGBColorSpace
  map.anisotropy = 8
  return map
}

function Dial() {
  return (
    <group position={[dial.x, 13, dial.z]}>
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

export function Keyboard({ legends }: { legends: boolean }) {
  const geometry = useMemo(() => ({ body: chassis(), caps: keycaps(), labels: printLegends() }), [])
  useEffect(
    () => () => {
      geometry.labels.dispose()
    },
    [geometry],
  )
  return (
    <group>
      <mesh geometry={geometry.body}>
        <meshStandardMaterial vertexColors metalness={0.25} roughness={0.49} />
      </mesh>
      <mesh geometry={geometry.caps}>
        <meshStandardMaterial
          key={String(legends)}
          vertexColors
          roughness={0.69}
          map={legends ? geometry.labels : null}
        />
      </mesh>
      <Dial />
      <RoundedBox position={[dial.x, 14, 32]} args={[9, 2, 1.45]} radius={0.7}>
        <meshBasicMaterial color="#79aeff" />
      </RoundedBox>
    </group>
  )
}
