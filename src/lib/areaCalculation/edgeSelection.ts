import type { FloorPlanCoordinate } from "../../types/floorPlan"

export function getFirstPolygonRing(area: { coordinates: FloorPlanCoordinate[][] }): FloorPlanCoordinate[] {
  return area.coordinates[0] ?? []
}

export function getEdgeLabels(coords: FloorPlanCoordinate[]): string[] {
  if (coords.length < 2) return []
  return coords.map((_, index) => {
    const start = String.fromCharCode(65 + index)
    const end = String.fromCharCode(65 + ((index + 1) % coords.length))
    return `${start}${end}`
  })
}

export function getEdgeCoordinates(
  coords: FloorPlanCoordinate[],
  edgeLabel: string,
): { first_point: FloorPlanCoordinate; second_point: FloorPlanCoordinate } | null {
  if (edgeLabel.length < 2) return null
  const startIndex = edgeLabel.charCodeAt(0) - 65
  const endIndex = edgeLabel.charCodeAt(1) - 65
  if (
    startIndex < 0 ||
    endIndex < 0 ||
    startIndex >= coords.length ||
    endIndex >= coords.length
  ) {
    return null
  }
  return {
    first_point: coords[startIndex],
    second_point: coords[endIndex],
  }
}

export function formatEdgeOptionLabel(
  edgeLabel: string,
  coords: FloorPlanCoordinate[],
): string {
  const points = getEdgeCoordinates(coords, edgeLabel)
  if (!points) return edgeLabel
  const { first_point: first, second_point: second } = points
  return `${edgeLabel} - (${first.x.toFixed(2)}, ${first.y.toFixed(2)}) to (${second.x.toFixed(2)}, ${second.y.toFixed(2)})`
}
