import type { FofpPosition } from "../../api/fofp"
import { ringCentroid } from "./areaRings"
import {
  hasValidAreaRings,
  pointInAnyRing,
  type Point,
  type Ring,
} from "./pointInPolygon"
import {
  normalizeFofpShape,
  resolveMarkerHalfAxes,
  type FofpShape,
} from "./markerDimensions"

const MIN_HALF_AXIS = 4
const ELLIPSE_SAMPLES = 32
const GLOWING_DOT_HALO_SCALE = 1.5

function sampleEllipse(cx: number, cy: number, rx: number, ry: number, count = ELLIPSE_SAMPLES): Point[] {
  const points: Point[] = []
  for (let index = 0; index < count; index += 1) {
    const angle = (2 * Math.PI * index) / count
    points.push({
      x: cx + rx * Math.cos(angle),
      y: cy + ry * Math.sin(angle),
    })
  }
  return points
}

export function markerOutlinePoints(
  shape: string,
  cx: number,
  cy: number,
  halfX: number,
  halfY: number,
): Point[] {
  const rx = Math.max(MIN_HALF_AXIS, halfX)
  const ry = Math.max(MIN_HALF_AXIS, halfY)
  const resolved = normalizeFofpShape(shape)

  if (resolved === "square") {
    return [
      { x: cx - rx, y: cy - ry },
      { x: cx + rx, y: cy - ry },
      { x: cx + rx, y: cy + ry },
      { x: cx - rx, y: cy + ry },
    ]
  }

  if (resolved === "triangle") {
    return [
      { x: cx, y: cy - ry },
      { x: cx - rx, y: cy + ry },
      { x: cx + rx, y: cy + ry },
    ]
  }

  if (resolved === "hexagon") {
    return Array.from({ length: 6 }, (_, index) => {
      const angle = (Math.PI / 3) * index - Math.PI / 2
      return {
        x: cx + rx * Math.cos(angle),
        y: cy + ry * Math.sin(angle),
      }
    })
  }

  if (resolved === "bulb") {
    const stemW = rx * 0.55
    const stemH = ry * 0.85
    const bulbCx = cx
    const bulbCy = cy - ry * 0.35
    const bulbRx = rx * 0.95
    const bulbRy = ry * 0.95
    const stemLeft = cx - stemW / 2
    const stemTop = cy + ry * 0.15
    const stemRight = cx + stemW / 2
    const stemBottom = stemTop + stemH

    return [
      ...sampleEllipse(bulbCx, bulbCy, bulbRx, bulbRy, 24),
      { x: stemLeft, y: stemTop },
      { x: stemRight, y: stemTop },
      { x: stemRight, y: stemBottom },
      { x: stemLeft, y: stemBottom },
    ]
  }

  if (resolved === "glowing_dot") {
    return sampleEllipse(
      cx,
      cy,
      rx * GLOWING_DOT_HALO_SCALE,
      ry * GLOWING_DOT_HALO_SCALE,
      ELLIPSE_SAMPLES,
    )
  }

  return sampleEllipse(cx, cy, rx, ry, ELLIPSE_SAMPLES)
}

export function markerFitsAreaRings(
  rings: Ring[],
  cx: number,
  cy: number,
  shape: string,
  halfX: number,
  halfY: number,
): boolean {
  if (!hasValidAreaRings(rings)) return false

  const outline = markerOutlinePoints(shape, cx, cy, halfX, halfY)
  return outline.every((point) => pointInAnyRing(point, rings))
}

export function clampPointToRings(
  target: Point,
  rings: Ring[],
  lastValid: Point | null = null,
): Point | null {
  if (!hasValidAreaRings(rings)) return null
  if (pointInAnyRing(target, rings)) return target

  const fallbackCentroid = ringCentroid(rings[0])
  const anchor =
    lastValid && pointInAnyRing(lastValid, rings)
      ? lastValid
      : fallbackCentroid && pointInAnyRing(fallbackCentroid, rings)
        ? fallbackCentroid
        : null

  if (!anchor) return null

  let lo = anchor
  let hi = target

  for (let index = 0; index < 14; index += 1) {
    const mid = { x: (lo.x + hi.x) / 2, y: (lo.y + hi.y) / 2 }
    if (pointInAnyRing(mid, rings)) {
      lo = mid
    } else {
      hi = mid
    }
  }

  return lo
}

function findLargestContainedHalfAxes(
  rings: Ring[],
  shape: FofpShape,
  cx: number,
  cy: number,
  halfX: number,
  halfY: number,
): { halfX: number; halfY: number } | null {
  if (markerFitsAreaRings(rings, cx, cy, shape, halfX, halfY)) {
    return { halfX, halfY }
  }

  let lo = 0
  let hi = 1

  for (let index = 0; index < 14; index += 1) {
    const mid = (lo + hi) / 2
    const scaledHalfX = Math.max(MIN_HALF_AXIS, halfX * mid)
    const scaledHalfY = Math.max(MIN_HALF_AXIS, halfY * mid)
    if (markerFitsAreaRings(rings, cx, cy, shape, scaledHalfX, scaledHalfY)) {
      lo = mid
    } else {
      hi = mid
    }
  }

  if (lo <= 0) return null

  return {
    halfX: Math.max(MIN_HALF_AXIS, halfX * lo),
    halfY: Math.max(MIN_HALF_AXIS, halfY * lo),
  }
}

export function constrainMarkerDrag(
  position: FofpPosition,
  rings: Ring[],
  target: Point,
  lastValid: Point,
): Point | null {
  return clampPointToRings(target, rings, lastValid ?? { x: position.x, y: position.y })
}

export function constrainMarkerPatch(
  position: FofpPosition,
  rings: Ring[],
  patch: Partial<FofpPosition>,
  defaultSize: number,
  defaultShape: string,
): Partial<FofpPosition> | null {
  if (!hasValidAreaRings(rings)) return null

  const merged = { ...position, ...patch }
  const shape = normalizeFofpShape(merged.marker_shape, normalizeFofpShape(defaultShape))
  const { halfX, halfY } = resolveMarkerHalfAxes(merged, defaultSize)

  let cx = merged.x
  let cy = merged.y

  if (!pointInAnyRing({ x: cx, y: cy }, rings)) {
    const clampedCenter = clampPointToRings(
      { x: cx, y: cy },
      rings,
      { x: position.x, y: position.y },
    )
    if (!clampedCenter) return null
    cx = clampedCenter.x
    cy = clampedCenter.y
  }

  const scaled = findLargestContainedHalfAxes(rings, shape, cx, cy, halfX, halfY)
  if (!scaled) return null

  return {
    ...patch,
    x: cx,
    y: cy,
    marker_shape: shape,
    shape_size_x: scaled.halfX,
    shape_size_y: scaled.halfY,
    shape_size: Math.max(scaled.halfX, scaled.halfY),
  }
}
