export type ScheduleRunOnMode = "weekly" | "fixed"

export type ScheduleKeepUntilMode = "forever" | "custom"

export type ScheduleActionKind = "light" | "occupancy" | "scene" | "zone" | "shade"

export type ScheduleLightStatus = "On" | "Off"

export type ScheduleOccupancySetting = "Auto" | "Disabled" | "Vacancy"

export interface ScheduleGroupOption {
  id: number
  name: string
}

export interface ScheduleFormAction {
  id: string
  kind: ScheduleActionKind
  lightStatus?: ScheduleLightStatus
  occupancySetting?: ScheduleOccupancySetting
  sceneCode?: number
  sceneName?: string
  zoneId?: number
  zoneName?: string
  zoneType?: string
  zoneBrightness?: string
  zoneTemperature?: string
  fadeTime?: string
  delayTime?: string
  shadeGroupId?: number
  shadeGroupName?: string
  shadeLevel?: string
}

export interface ScheduleFormLocation {
  areaId: number
  areaName: string
  floorId: number
  floorName: string
  actions: ScheduleFormAction[]
}

export interface ScheduleCreatePayload {
  name: string
  schedule_type: "DayOfWeek" | "SpecificDates"
  schedule_span: "Forever" | "CustomDates"
  days?: Record<string, boolean>
  specific_dates?: Array<{ Year: number; Month: number; Day: number }>
  begin_date?: { Year: number; Month: number; Day: number }
  end_date?: { Year: number; Month: number; Day: number }
  time_of_day: { Hour: number; Minute: number; Second: number }
  areas: Array<{
    area_id: number
    actions: Array<Record<string, unknown>>
  }>
  is_active?: boolean
  schedule_group_id?: number
  new_schedule_group_name?: string
}

export const SCHEDULE_WEEKDAY_KEYS = [
  "Sunday",
  "Monday",
  "Tuesday",
  "Wednesday",
  "Thursday",
  "Friday",
  "Saturday",
] as const

export const SCHEDULE_WEEKDAY_SHORT = ["S", "M", "T", "W", "T", "F", "S"] as const
