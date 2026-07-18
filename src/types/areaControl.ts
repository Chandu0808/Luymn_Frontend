export interface AreaScene {
  id: number
  name: string
}

export interface AreaZoneStatus {
  id: number
  name: string
  type: string
  level?: number | string
  brightness?: string
  temperature?: string
  status?: string
}

export interface AreaShadeGroup {
  id: number
  name: string
  type: string
  level?: string
}

export interface AreaFullStatus {
  status: string
  floor_id: number
  area_id: number
  area_name: string
  area_code: string
  light_status: string
  occupancy_status: string
  active_scene: number | null
  area_scenes: AreaScene[]
  zones: AreaZoneStatus[]
  consumption: number | string
  savings: number | string
}

export interface ZoneDraft {
  zoneId: number
  zoneType: string
  name: string
  level: number
  fadeTime: string
  delayTime: string
  kelvin?: number
}

export type ZoneOnOffAction = "On" | "Off"
