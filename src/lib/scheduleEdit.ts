import type { ScheduleActionCategory } from "../types/schedule"
import type { FloorOption } from "../types/floor"
import type {
  ScheduleDetailsAreaAction,
  ScheduleDetailsResponse,
} from "../api/schedules"
import type {
  ScheduleFormAction,
  ScheduleFormLocation,
  ScheduleKeepUntilMode,
  ScheduleRunOnMode,
} from "../types/scheduleCreate"
import { SCHEDULE_WEEKDAY_KEYS } from "../types/scheduleCreate"

function apiDateToInput(date?: Record<string, number> | null): string {
  if (!date) return ""
  const year = date.Year ?? date.year
  const month = date.Month ?? date.month
  const day = date.Day ?? date.day
  if (!year || !month || !day) return ""
  return `${String(year).padStart(4, "0")}-${String(month).padStart(2, "0")}-${String(day).padStart(2, "0")}`
}

function capitalizeOccupancy(value: string): "Auto" | "Disabled" | "Vacancy" {
  const normalized = value.toLowerCase()
  if (normalized === "disabled") return "Disabled"
  if (normalized === "vacancy") return "Vacancy"
  return "Auto"
}

function mapApiActionToForm(
  action: ScheduleDetailsAreaAction,
  areaId: number,
  index: number,
): ScheduleFormAction | null {
  const id = `${areaId}-action-${index}`

  if (action.type === "area_status") {
    return {
      id,
      kind: "light",
      lightStatus: action.area_status === "Off" ? "Off" : "On",
    }
  }

  if (action.type === "occupancy") {
    return {
      id,
      kind: "occupancy",
      occupancySetting: capitalizeOccupancy(action.occupancy_setting ?? "auto"),
    }
  }

  if (action.type === "set_scene") {
    return {
      id,
      kind: "scene",
      sceneCode: action.scene_code,
      sceneName: action.scene_name ?? "Scene",
    }
  }

  if (action.type === "zone_status") {
    const zoneId =
      typeof action.zone_id === "string" ? Number(action.zone_id) : action.zone_id
    if (!zoneId || Number.isNaN(zoneId)) return null
    return {
      id,
      kind: "zone",
      zoneId,
      zoneName: action.zone_name ?? "Zone",
      zoneType: action.zone_type ?? "dimmed",
      zoneBrightness: action.zone_brightness ?? "45%",
      zoneTemperature: action.zone_temperature,
    }
  }

  if (action.type === "shade_group_status") {
    if (action.shade_group_id == null) return null
    return {
      id,
      kind: "shade",
      shadeGroupId: action.shade_group_id,
      shadeGroupName: action.shade_group_name ?? "Shade",
      shadeLevel: action.shade_level ?? "50%",
    }
  }

  return null
}

function buildAreaFloorLookup(
  floors: FloorOption[],
): Map<number, { floorId: number; floorName: string }> {
  const lookup = new Map<number, { floorId: number; floorName: string }>()
  for (const floor of floors) {
    for (const area of floor.areas) {
      lookup.set(area.id, { floorId: floor.id, floorName: floor.name })
    }
  }
  return lookup
}

export interface ScheduleEditFormState {
  name: string
  groupId: number | null
  runOnMode: ScheduleRunOnMode
  weeklyDays: boolean[]
  specificDates: string[]
  hour: string
  minute: string
  keepUntil: ScheduleKeepUntilMode
  beginDate: string
  endDate: string
  locations: ScheduleFormLocation[]
  isActive: boolean
}

export function mapScheduleDetailsToForm(
  response: ScheduleDetailsResponse,
  floors: FloorOption[],
): ScheduleEditFormState | null {
  const details = response.schedule_details
  if (!details || response.status !== "success") return null

  const hour = details.time_of_day?.hour ?? details.time_of_day?.Hour ?? 0
  const minute = details.time_of_day?.minute ?? details.time_of_day?.Minute ?? 0
  const runOnMode: ScheduleRunOnMode =
    details.schedule_type === "SpecificDates" ? "fixed" : "weekly"
  const keepUntil: ScheduleKeepUntilMode =
    details.schedule_span === "CustomDates" ? "custom" : "forever"

  const weeklyDays = SCHEDULE_WEEKDAY_KEYS.map((day) => details.days?.[day] === true)

  const specificDates = (details.specific_dates ?? [])
    .map((date) => apiDateToInput(date))
    .filter(Boolean)

  const floorLookup = buildAreaFloorLookup(floors)
  const locations: ScheduleFormLocation[] = (response.areas ?? [])
    .filter((area) => area.area_id != null)
    .map((area) => {
      const floor = floorLookup.get(area.area_id)
      return {
        areaId: area.area_id,
        areaName: area.area_name ?? `Area ${area.area_id}`,
        floorId: floor?.floorId ?? 0,
        floorName: floor?.floorName ?? "Building",
        actions: (area.actions ?? [])
          .map((action, index) => mapApiActionToForm(action, area.area_id, index))
          .filter((action): action is ScheduleFormAction => action !== null),
      }
    })

  return {
    name: details.name?.trim() ?? "",
    groupId: details.group_id ?? null,
    runOnMode,
    weeklyDays,
    specificDates,
    hour: String(hour).padStart(2, "0"),
    minute: String(minute).padStart(2, "0"),
    keepUntil,
    beginDate: apiDateToInput(details.begin_date),
    endDate: apiDateToInput(details.end_date),
    locations,
    isActive: details.EnableState === "Enabled",
  }
}

export function mapApiActionToDisplayMeta(action: ScheduleDetailsAreaAction): {
  label: string
  category: ScheduleActionCategory
} {
  if (action.type === "area_status") {
    const status = action.area_status === "Off" ? "OFF" : "ON"
    return { label: `Lights: ${status}`, category: "light" }
  }

  if (action.type === "occupancy") {
    const setting = capitalizeOccupancy(action.occupancy_setting ?? "auto")
    return { label: `Occupancy: ${setting}`, category: "occupancy" }
  }

  if (action.type === "set_scene") {
    return {
      label: `Scene: ${action.scene_name ?? "Scene"}`,
      category: "scene",
    }
  }

  if (action.type === "zone_status") {
    return {
      label: `Zone: ${action.zone_name ?? "Zone"}`,
      category: "zone",
    }
  }

  if (action.type === "shade_group_status") {
    return {
      label: `Shade: ${action.shade_group_name ?? "Shade"}`,
      category: "zone",
    }
  }

  return { label: "Scheduled automation", category: "other" }
}

export function deriveLocationFromDetailsAreas(
  areas: Array<{ area_id: number; area_name?: string }>,
  groupName?: string | null,
): { primary: string; secondary: string } {
  if (areas.length === 0) {
    if (groupName) {
      return { primary: groupName, secondary: "Scheduled areas" }
    }
    return { primary: "Building", secondary: "All configured areas" }
  }

  if (areas.length === 1) {
    return {
      primary: areas[0].area_name ?? `Area ${areas[0].area_id}`,
      secondary: groupName ?? "1 area",
    }
  }

  return {
    primary: groupName ?? areas[0].area_name ?? "Multiple areas",
    secondary: `${areas.length} areas`,
  }
}

export function parseInternalScheduleId(param: string | undefined | null): number | null {
  if (!param) return null
  const parsed = Number(param)
  return Number.isFinite(parsed) && parsed > 0 ? parsed : null
}

export function buildCopyScheduleName(sourceName: string): string {
  const trimmed = sourceName.trim()
  if (!trimmed) return "Copy of Schedule"
  const withoutLegacySuffix = trimmed.replace(/\s*\(copy\)$/i, "").trim()
  if (/^copy of /i.test(withoutLegacySuffix)) return withoutLegacySuffix
  return `Copy of ${withoutLegacySuffix}`
}
