export interface Point {
  x: number
  y: number
}

export type Ring = Point[]

function isPointOnSegment(point: Point, a: Point, b: Point): boolean {
  const cross = (point.y - a.y) * (b.x - a.x) - (point.x - a.x) * (b.y - a.y)
  if (Math.abs(cross) > 1e-9) return false

  const dot = (point.x - a.x) * (b.x - a.x) + (point.y - a.y) * (b.y - a.y)
  if (dot < 0) return false

  const lenSq = (b.x - a.x) ** 2 + (b.y - a.y) ** 2
  return dot <= lenSq
}

export function pointInRing(point: Point, ring: Ring): boolean {
  if (ring.length < 3) return false

  const px = point.x
  const py = point.y
  let inside = false
  let j = ring.length - 1

  for (let i = 0; i < ring.length; i += 1) {
    const pi = ring[i]
    const pj = ring[j]

    if (isPointOnSegment(point, pi, pj)) return true

    const xi = pi.x
    const yi = pi.y
    const xj = pj.x
    const yj = pj.y

    if ((yi > py) !== (yj > py)) {
      const xIntersect = ((xj - xi) * (py - yi)) / (yj - yi) + xi
      if (px < xIntersect) inside = !inside
    }

    j = i
  }

  return inside
}

export function pointInAnyRing(point: Point, rings: Ring[]): boolean {
  for (const ring of rings) {
    if (ring.length >= 3 && pointInRing(point, ring)) {
      return true
    }
  }
  return false
}

export function hasValidAreaRings(rings: Ring[]): boolean {
  return rings.some((ring) => ring.length >= 3)
}
