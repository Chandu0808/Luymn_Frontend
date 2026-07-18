import type { FofpPosition } from "../../api/fofp"

const COORD_EPSILON = 0.001

export type FofpPositionMap = Map<number, FofpPosition>

export function positionsToMap(positions: FofpPosition[]): FofpPositionMap {
  return new Map(positions.map((position) => [position.zone_id, { ...position }]))
}

export function clonePositionMap(map: FofpPositionMap): FofpPositionMap {
  return new Map([...map.entries()].map(([zoneId, position]) => [zoneId, { ...position }]))
}

export function positionsFromMap(map: FofpPositionMap): FofpPosition[] {
  return [...map.values()].sort((left, right) => left.zone_id - right.zone_id)
}

function numEq(left: number, right: number): boolean {
  return Math.abs(Number(left) - Number(right)) < COORD_EPSILON
}

function positionChanged(original: FofpPosition, working: FofpPosition): boolean {
  const moved = !numEq(original.x, working.x) || !numEq(original.y, working.y)
  const shapeChanged = (original.marker_shape ?? null) !== (working.marker_shape ?? null)
  const sizeChanged = Number(original.shape_size) !== Number(working.shape_size)
  const sizeXChanged =
    Number(original.shape_size_x ?? original.shape_size) !==
    Number(working.shape_size_x ?? working.shape_size)
  const sizeYChanged =
    Number(original.shape_size_y ?? original.shape_size) !==
    Number(working.shape_size_y ?? working.shape_size)

  return moved || shapeChanged || sizeChanged || sizeXChanged || sizeYChanged
}

export function getDirtyPositions(
  original: FofpPositionMap,
  working: FofpPositionMap,
): FofpPosition[] {
  const dirty: FofpPosition[] = []

  for (const [, workingPosition] of working) {
    const originalPosition = original.get(workingPosition.zone_id)
    if (!originalPosition || positionChanged(originalPosition, workingPosition)) {
      dirty.push(workingPosition)
    }
  }

  return dirty
}

export function hasUnsavedChanges(original: FofpPositionMap, working: FofpPositionMap): boolean {
  return getDirtyPositions(original, working).length > 0
}
