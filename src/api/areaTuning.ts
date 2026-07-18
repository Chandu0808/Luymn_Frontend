import { authGet, authPost } from "./client"
import type {
  TuningSettingsResponse,
  ZoneTuningUpdateRequest,
  ZoneTuningUpdateResponse,
} from "../types/areaTuning"

interface ApiStatusBody {
  status?: string
  message?: string
}

function assertApiSuccess(data: ApiStatusBody | undefined, fallbackMessage: string): void {
  if (!data) throw new Error(fallbackMessage)
  if (data.status === "error" || data.status === "failed") {
    throw new Error(data.message ?? fallbackMessage)
  }
}

export const HIGH_END_TRIM_MIN = 56
export const HIGH_END_TRIM_MAX = 100

export function isValidHighEndTrim(value: string): boolean {
  const trimmed = value.trim()
  if (trimmed.length < 1) return false
  const parsed = Number(trimmed)
  return (
    Number.isFinite(parsed) &&
    parsed >= HIGH_END_TRIM_MIN &&
    parsed <= HIGH_END_TRIM_MAX
  )
}

export async function fetchTuningSettings(areaId: number): Promise<TuningSettingsResponse> {
  const data = await authGet<TuningSettingsResponse>("/area/tunning_settings", {
    area_id: areaId,
  })
  assertApiSuccess(data, "Failed to load tuning settings")
  return data
}

export async function updateZoneTuning(
  payload: ZoneTuningUpdateRequest,
): Promise<ZoneTuningUpdateResponse> {
  const result = await authPost<ZoneTuningUpdateResponse>("/area/zone_tuning_update", payload)
  assertApiSuccess(result, "Failed to update zone tuning")
  return result
}
