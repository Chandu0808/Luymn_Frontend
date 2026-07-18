import type { FloorPlanCoordinate } from "../../types/floorPlan"

type Point = { x: number; y: number }

function ringSpan(coords: FloorPlanCoordinate[]): number {
  if (coords.length === 0) return 1
  let minX = Infinity
  let minY = Infinity
  let maxX = -Infinity
  let maxY = -Infinity
  for (const point of coords) {
    minX = Math.min(minX, point.x)
    minY = Math.min(minY, point.y)
    maxX = Math.max(maxX, point.x)
    maxY = Math.max(maxY, point.y)
  }
  return Math.max(maxX - minX, maxY - minY, 1)
}

/** Drop the repeated closing vertex so labels are not duplicated at the same corner. */
export function normalizePolygonRingForDisplay(
  coords: FloorPlanCoordinate[],
): FloorPlanCoordinate[] {
  if (coords.length < 3) return coords
  const span = ringSpan(coords)
  const epsilon = span * 0.001
  const first = coords[0]
  const last = coords[coords.length - 1]
  if (
    Math.abs(first.x - last.x) < epsilon &&
    Math.abs(first.y - last.y) < epsilon
  ) {
    return coords.slice(0, -1)
  }
  return coords
}

function normalizeVector(vector: Point): Point {
  const length = Math.hypot(vector.x, vector.y)
  if (length < 1e-9) return { x: 0, y: -1 }
  return { x: vector.x / length, y: vector.y / length }
}

function polygonCentroid(coords: FloorPlanCoordinate[]): Point {
  if (coords.length === 0) return { x: 0, y: 0 }
  const sum = coords.reduce(
    (acc, point) => ({ x: acc.x + point.x, y: acc.y + point.y }),
    { x: 0, y: 0 },
  )
  return { x: sum.x / coords.length, y: sum.y / coords.length }
}

/** Place vertex labels along outward bisectors with light collision separation. */
export function getVertexLabelPositions(
  coords: FloorPlanCoordinate[],
): Point[] {
  const vertexCount = coords.length
  if (vertexCount === 0) return []

  const span = ringSpan(coords)
  const baseOffset = span * 0.06
  const minSeparation = Math.max(span * 0.045, baseOffset * 1.1)
  const centroid = polygonCentroid(coords)

  const positions: Point[] = []

  for (let index = 0; index < vertexCount; index += 1) {
    const previous = coords[(index - 1 + vertexCount) % vertexCount]
    const current = coords[index]
    const next = coords[(index + 1) % vertexCount]

    const toPrevious = normalizeVector({
      x: previous.x - current.x,
      y: previous.y - current.y,
    })
    const toNext = normalizeVector({
      x: next.x - current.x,
      y: next.y - current.y,
    })

    let bisectorX = toPrevious.x + toNext.x
    let bisectorY = toPrevious.y + toNext.y
    let bisectorLength = Math.hypot(bisectorX, bisectorY)

    if (bisectorLength < 1e-6) {
      bisectorX = current.x - centroid.x
      bisectorY = current.y - centroid.y
      bisectorLength = Math.hypot(bisectorX, bisectorY)
      if (bisectorLength < 1e-6) {
        bisectorX = 0
        bisectorY = -1
        bisectorLength = 1
      }
    }

    bisectorX /= bisectorLength
    bisectorY /= bisectorLength

    const towardCentroidX = centroid.x - current.x
    const towardCentroidY = centroid.y - current.y
    if (bisectorX * towardCentroidX + bisectorY * towardCentroidY > 0) {
      bisectorX = -bisectorX
      bisectorY = -bisectorY
    }

    positions.push({
      x: current.x + bisectorX * baseOffset,
      y: current.y + bisectorY * baseOffset,
    })
  }

  for (let iteration = 0; iteration < 10; iteration += 1) {
    for (let i = 0; i < vertexCount; i += 1) {
      for (let j = i + 1; j < vertexCount; j += 1) {
        const deltaX = positions[j].x - positions[i].x
        const deltaY = positions[j].y - positions[i].y
        const distance = Math.hypot(deltaX, deltaY)
        if (distance >= minSeparation || distance < 1e-6) continue

        const push = (minSeparation - distance) * 0.55
        const unitX = deltaX / distance
        const unitY = deltaY / distance
        positions[i].x -= unitX * push
        positions[i].y -= unitY * push
        positions[j].x += unitX * push
        positions[j].y += unitY * push
      }
    }
  }

  return positions
}
