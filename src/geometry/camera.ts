import { Vector3 } from 'three'
export const views = ['Orbit', 'Top', 'Front', 'Rear', 'Left', 'Right'] as const
export type View = (typeof views)[number]
export type Projection = 'Perspective' | 'Orthographic'
export type Tool = 'Orbit' | 'Pan'
export const angles: Record<View, [number, number, number]> = {
  Orbit: [0.345, 1, 0.79],
  Top: [0, 1, 0.000001],
  Front: [0, 0, 1],
  Rear: [0, 0, -1],
  Left: [-1, 0, 0],
  Right: [1, 0, 0],
}
export const fov = 26
export const framing = (aspect: number, yaw = 0) => {
  // Shared vertical field at the orbit target, in mm, for both projections.
  const span = Math.max(407 / aspect, 282 + 144 * Math.abs(Math.sin((yaw * Math.PI) / 180)))
  const distance = span / 2 / Math.tan((fov * Math.PI) / 360)
  return { span, distance }
}
export const defaultTarget = new Vector3(0, 11, 0)
export const zoomLimits = { min: 50, max: 200 }
export const boundZoom = (n: number) => Math.min(zoomLimits.max, Math.max(zoomLimits.min, n))
