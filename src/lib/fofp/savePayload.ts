import type { FofpPosition, FofpSavePosition } from "../../api/fofp"

const MIN_MARKER_SIZE = 4

function toMarkerInteger(value: number | null | undefined, fallback?: number): number {
  const source = value ?? fallback
  if (source == null || !Number.isFinite(source)) {
    return MIN_MARKER_SIZE
  }
  return Math.max(MIN_MARKER_SIZE, Math.round(source))
}

/** Backend PUT /fofp/layout requires integer shape_size fields. */
export function toFofpSavePosition(position: FofpPosition): FofpSavePosition {
  const shapeSize = toMarkerInteger(position.shape_size)
  const shapeSizeX = toMarkerInteger(position.shape_size_x, shapeSize)
  const shapeSizeY = toMarkerInteger(position.shape_size_y, shapeSize)

  return {
    zone_id: position.zone_id,
    area_id: position.area_id,
    x: position.x,
    y: position.y,
    marker_shape: position.marker_shape,
    shape_size: Math.max(shapeSize, shapeSizeX, shapeSizeY),
    shape_size_x: shapeSizeX,
    shape_size_y: shapeSizeY,
  }
}
