import { getStoredToken } from "../lib/authSession"
import { getApiBaseUrl } from "./config"

export interface ReferenceLengthPoint {
  x: number
  y: number
}

export interface ReferenceLengthRequest {
  first_point: ReferenceLengthPoint
  second_point: ReferenceLengthPoint
  floor_id: number
  length_in_meters?: number | null
  length_in_feet?: number | null
}

export interface UpdatedAreaSize {
  area_id: number
  area_sqm: number
  area_sqft: number
}

export interface ReferenceLengthSuccessResponse {
  status: "success"
  updated_areas: UpdatedAreaSize[]
}

export interface ReferenceLengthErrorResponse {
  status: "error"
  message: string
}

export type ReferenceLengthResponse = ReferenceLengthSuccessResponse | ReferenceLengthErrorResponse

export async function calculateAreaWithReferenceLength(
  payload: ReferenceLengthRequest,
): Promise<ReferenceLengthSuccessResponse> {
  const token = getStoredToken()
  if (!token) throw new Error("Not authenticated")

  const response = await fetch(`${getApiBaseUrl()}/area/reference_length`, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${token}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify(payload),
  })

  const data = (await response.json()) as ReferenceLengthResponse
  if (data.status !== "success") {
    throw new Error(data.message || "Area calculation failed")
  }
  return data
}
