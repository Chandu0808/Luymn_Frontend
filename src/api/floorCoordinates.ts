import { authPost } from "./client"

export type CoordinateOperation = "move_x" | "move_y" | "scale_x" | "scale_y"
export type CoordinateMoveUnit = "pixels" | "percentage"

export interface ModifyFloorCoordinatesMovePayload {
  floor_id: number
  operation: "move_x" | "move_y"
  move_by: CoordinateMoveUnit
  move_value: number
}

export interface ModifyFloorCoordinatesScalePayload {
  floor_id: number
  operation: "scale_x" | "scale_y"
  scale_factor: number
}

export type ModifyFloorCoordinatesPayload =
  | ModifyFloorCoordinatesMovePayload
  | ModifyFloorCoordinatesScalePayload

export interface ModifyFloorCoordinatesResponse {
  status: "success"
  floor_id: number
  operation: CoordinateOperation
  affected_coordinates: number
  details: Record<string, unknown>
}

export async function modifyFloorCoordinates(
  payload: ModifyFloorCoordinatesPayload,
): Promise<ModifyFloorCoordinatesResponse> {
  return authPost<ModifyFloorCoordinatesResponse>("/floor/modify_coordinates", payload)
}
