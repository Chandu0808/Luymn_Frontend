export type FloorPlanViewMode = "light" | "occupancy" | "energy"

export interface FloorPlanFloorOption {
  id: number
  name: string
  imagePath: string | null
}

export interface FloorPlanCoordinate {
  x: number
  y: number
}

export interface FloorPlanArea {
  id: number
  name: string
  code: string
  coordinates: FloorPlanCoordinate[][]
  lightStatus: "on" | "off" | null
  lightLevel: number
  occupancyStatus: string | null
  loadPercentage: number | null
}

export interface FloorPlanBoundary {
  xLeft: number
  xRight: number
  yTop: number
  yBottom: number
}

export interface FofpConfigSnapshot {
  shape: string
  marker_size: number
  marker_color: string
}

export interface FofpLivePosition {
  zone_id: number
  area_id: number
  zone_name?: string | null
  x: number
  y: number
  marker_shape?: string | null
  shape_size: number
  shape_size_x?: number | null
  shape_size_y?: number | null
  placement_source?: string
  light_level?: number | null
  light_status?: boolean | string | null
  driver_alert?: boolean
  driver_alert_type?: string | null
}

export interface FloorPlanData {
  floorPlanPath: string | null
  boundary: FloorPlanBoundary
  areas: FloorPlanArea[]
  notice?: string | null
  fofpEnabled?: boolean
  fofpConfig?: FofpConfigSnapshot | null
  fofpPositions?: FofpLivePosition[]
}

export const DEFAULT_FLOOR_PLAN_BOUNDARY: FloorPlanBoundary = {
  xLeft: 0,
  xRight: 1000,
  yTop: 0,
  yBottom: 1000,
}
