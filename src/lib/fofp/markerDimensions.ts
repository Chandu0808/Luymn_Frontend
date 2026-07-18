import type { FofpPosition } from "../../api/fofp"

export type FofpShape =
  | "circle"
  | "glowing_dot"
  | "square"
  | "triangle"
  | "hexagon"
  | "bulb"

export const FOFP_SHAPES: FofpShape[] = [
  "circle",
  "glowing_dot",
  "square",
  "triangle",
  "hexagon",
  "bulb",
]

export const FOFP_SHAPE_LABELS: Record<FofpShape, string> = {
  circle: "Circle",
  glowing_dot: "Glowing dot",
  square: "Square",
  triangle: "Triangle",
  hexagon: "Hexagon",
  bulb: "Bulb",
}

const MIN_HALF_AXIS = 4

export function normalizeFofpShape(
  shape: string | null | undefined,
  fallback: FofpShape = "circle",
): FofpShape {
  const key = shape?.trim().toLowerCase()
  if (key && FOFP_SHAPES.includes(key as FofpShape)) {
    return key as FofpShape
  }
  return fallback
}

export function resolveMarkerHalfAxes(
  position: FofpPosition,
  defaultSize: number,
): { halfX: number; halfY: number; legacySize: number } {
  const base = position.shape_size > 0 ? position.shape_size : defaultSize
  const halfX = Math.max(MIN_HALF_AXIS, position.shape_size_x ?? base)
  const halfY = Math.max(MIN_HALF_AXIS, position.shape_size_y ?? base)
  return {
    halfX,
    halfY,
    legacySize: Math.max(halfX, halfY),
  }
}

export function withMarkerHalfAxes(
  position: FofpPosition,
  halfX: number,
  halfY: number,
): FofpPosition {
  const nextHalfX = Math.max(MIN_HALF_AXIS, halfX)
  const nextHalfY = Math.max(MIN_HALF_AXIS, halfY)
  return {
    ...position,
    shape_size_x: nextHalfX,
    shape_size_y: nextHalfY,
    shape_size: Math.max(nextHalfX, nextHalfY),
  }
}

export function withMarkerShape(position: FofpPosition, shape: FofpShape): FofpPosition {
  return {
    ...position,
    marker_shape: shape,
  }
}
