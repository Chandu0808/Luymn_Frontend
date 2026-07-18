import { authGet, authPost, authPut } from "./client"
import { toFofpSavePosition } from "../lib/fofp/savePayload"

export interface FofpConfig {
  fofp_enabled: boolean
  shape: string
  marker_size: number
  marker_color: string
  last_generated_at: string | null
  generation_status: string
}

export interface FofpPosition {
  zone_id: number
  area_id: number
  zone_name?: string | null
  x: number
  y: number
  marker_shape?: string | null
  shape_size: number
  shape_size_x?: number | null
  shape_size_y?: number | null
  placement_source: string
}

export interface FofpLayoutResponse {
  floor_id: number
  positions: FofpPosition[]
}

export interface FofpGenerateResponse {
  generated: number
  skipped: number
  failed: number
}

export interface FofpSavePosition {
  zone_id: number
  area_id: number
  x: number
  y: number
  marker_shape?: string | null
  shape_size?: number
  shape_size_x?: number | null
  shape_size_y?: number | null
}

export interface FofpSaveResponse {
  updated: number
  created: number
}

export type FofpConfigUpdate = Partial<
  Pick<FofpConfig, "fofp_enabled" | "shape" | "marker_size" | "marker_color">
>

export async function fetchFofpConfig(): Promise<FofpConfig> {
  return authGet<FofpConfig>("/fofp/config")
}

export async function updateFofpConfig(payload: FofpConfigUpdate): Promise<FofpConfig> {
  return authPut<FofpConfig>("/fofp/config", payload)
}

export async function generateFofpLayout(floorId: number): Promise<FofpGenerateResponse> {
  return authPost<FofpGenerateResponse>("/fofp/generate-layout", { floor_id: floorId })
}

export async function fetchFofpLayout(floorId: number): Promise<FofpLayoutResponse> {
  return authGet<FofpLayoutResponse>(`/fofp/layout/${floorId}`)
}

export async function saveFofpLayout(
  floorId: number,
  positions: FofpPosition[],
): Promise<FofpSaveResponse> {
  return authPut<FofpSaveResponse>("/fofp/layout", {
    floor_id: floorId,
    positions: positions.map(toFofpSavePosition),
  })
}
