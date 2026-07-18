import type {
  ScheduleActionKind,
  ScheduleCreatePayload,
  ScheduleFormAction,
  ScheduleFormLocation,
  ScheduleKeepUntilMode,
  ScheduleRunOnMode,
} from "../types/scheduleCreate"
import { SCHEDULE_WEEKDAY_KEYS } from "../types/scheduleCreate"
import { fetchAreaActionOptionsForSchedule, parseShadeLevel } from "../api/areaControl"

function toApiDate(date: Date) {
  return {
    Year: date.getFullYear(),
    Month: date.getMonth() + 1,
    Day: date.getDate(),
  }
}

export function mapActionToApi(action: ScheduleFormAction): Record<string, unknown> | null {
  switch (action.kind) {
    case "light":
      return {
        type: "area_status",
        area_status: action.lightStatus ?? "On",
      }
    case "occupancy":
      return {
        type: "occupancy",
        occupancy_setting: (action.occupancySetting ?? "Auto").toLowerCase(),
      }
    case "scene":
      if (action.sceneCode == null) return null
      return {
        type: "set_scene",
        scene_code: action.sceneCode,
        scene_name: action.sceneName ?? "Scene",
      }
    case "zone":
      if (action.zoneId == null) return null
      return {
        type: "zone_status",
        zone_id: action.zoneId,
        zone_name: action.zoneName ?? "Zone",
        zone_type: action.zoneType ?? "dimmed",
        zone_status: "On",
        zone_brightness: action.zoneBrightness ?? "45%",
        zone_temperature: action.zoneTemperature ?? "4000K",
      }
    case "shade":
      if (action.shadeGroupId == null) return null
      return {
        type: "shade_group_status",
        shade_group_id: action.shadeGroupId,
        shade_group_name: action.shadeGroupName ?? "Shade",
        shade_level: action.shadeLevel ?? "50%",
      }
    default:
      return null
  }
}

export function buildScheduleCreatePayload(input: {
  name: string
  groupId: number | null
  newGroupName: string | null
  runOnMode: ScheduleRunOnMode
  weeklyDays: boolean[]
  specificDates: Date[]
  hour: number
  minute: number
  keepUntil: ScheduleKeepUntilMode
  beginDate: Date | null
  endDate: Date | null
  locations: ScheduleFormLocation[]
  isActive?: boolean
}): ScheduleCreatePayload {
  const days = Object.fromEntries(
    SCHEDULE_WEEKDAY_KEYS.map((day, index) => [day, input.weeklyDays[index] === true]),
  )

  const payload: ScheduleCreatePayload = {
    name: input.name.trim(),
    schedule_type: input.runOnMode === "weekly" ? "DayOfWeek" : "SpecificDates",
    schedule_span: input.keepUntil === "forever" ? "Forever" : "CustomDates",
    time_of_day: {
      Hour: input.hour,
      Minute: input.minute,
      Second: 0,
    },
    areas: input.locations.map((location) => ({
      area_id: location.areaId,
      actions: location.actions
        .map((action) => mapActionToApi(action))
        .filter((action): action is Record<string, unknown> => action !== null),
    })),
    is_active: input.isActive ?? true,
  }

  if (input.groupId != null) {
    payload.schedule_group_id = input.groupId
  } else if (input.newGroupName?.trim()) {
    payload.new_schedule_group_name = input.newGroupName.trim()
  }

  if (input.runOnMode === "weekly") {
    payload.days = days
  } else {
    payload.specific_dates = input.specificDates.map(toApiDate)
    payload.schedule_span = "CustomDates"
    if (input.beginDate) payload.begin_date = toApiDate(input.beginDate)
    if (input.endDate) payload.end_date = toApiDate(input.endDate)
  }

  if (payload.schedule_span === "CustomDates" && input.runOnMode === "weekly") {
    if (input.beginDate) payload.begin_date = toApiDate(input.beginDate)
    if (input.endDate) payload.end_date = toApiDate(input.endDate)
  }

  return payload
}

export function formatScheduleRunOnHelp(weeklyDays: boolean[]): string {
  const active = SCHEDULE_WEEKDAY_KEYS.filter((_, index) => weeklyDays[index])
  if (active.length === 0) return "Select at least one day."
  if (active.length === 7) return "Runs every day at the selected time."
  if (
    active.length === 5 &&
    weeklyDays[1] &&
    weeklyDays[2] &&
    weeklyDays[3] &&
    weeklyDays[4] &&
    weeklyDays[5] &&
    !weeklyDays[0] &&
    !weeklyDays[6]
  ) {
    return "Runs Mon – Fri at the selected time. Skips weekends."
  }
  return `Runs ${active.map((day) => day.slice(0, 3)).join(", ")} at the selected time.`
}

export function formatActionLabel(action: ScheduleFormAction): string {
  switch (action.kind) {
    case "light":
      return `Light: ${action.lightStatus ?? "On"}`
    case "occupancy":
      return `Occupancy: ${action.occupancySetting ?? "Auto"}`
    case "scene":
      return `Scene: ${action.sceneName ?? "Scene"}`
    case "zone":
      return `${action.zoneName ?? "Zone"} (${action.zoneBrightness ?? "45%"})`
    case "shade":
      return `Shade: ${action.shadeGroupName ?? "Shade"} (${action.shadeLevel ?? "50%"})`
    default:
      return "Action"
  }
}

/** Compact value text for quick-control action rows (Figma: "Scene 001", "Auto"). */
export function formatQuickControlActionValue(action: ScheduleFormAction): string {
  switch (action.kind) {
    case "light":
      return action.lightStatus ?? "On"
    case "occupancy":
      return action.occupancySetting ?? "Auto"
    case "scene":
      return action.sceneName ?? "Scene"
    case "zone": {
      const brightness = (action.zoneBrightness ?? "45%").replace(/%$/, "")
      return `${action.zoneName ?? "Zone"} (ON-${brightness}%)`
    }
    case "shade":
      return `${action.shadeGroupName ?? "Shade"} (${action.shadeLevel ?? "50%"})`
    default:
      return "Action"
  }
}

export function getActionCategoryLabel(kind: ScheduleActionKind): string {
  switch (kind) {
    case "light":
      return "LIGHT STATUS"
    case "occupancy":
      return "OCCUPANCY"
    case "scene":
      return "SCENE"
    case "zone":
      return "ZONE"
    case "shade":
      return "SHADE"
    default:
      return "ACTION"
  }
}

export async function applyCommonActionToLocations(
  locations: ScheduleFormLocation[],
  action: Omit<ScheduleFormAction, "id">,
): Promise<ScheduleFormLocation[]> {
  if (action.kind === "light" || action.kind === "occupancy") {
    return locations.map((location) => ({
      ...location,
      actions: [
        ...location.actions,
        {
          ...action,
          id: `${location.areaId}-common-${action.kind}-${Date.now()}-${Math.random()}`,
        },
      ],
    }))
  }

  if (action.kind === "scene") {
    if (!action.sceneName) return locations

    const resolved = await Promise.all(
      locations.map(async (location) => {
        const options = await fetchAreaActionOptionsForSchedule(location.areaId)
        const scene = options.scenes.find((item) => item.name === action.sceneName)
        if (!scene) return location

        return {
          ...location,
          actions: [
            ...location.actions,
            {
              id: `${location.areaId}-common-scene-${Date.now()}-${Math.random()}`,
              kind: "scene" as const,
              sceneCode: scene.id,
              sceneName: scene.name,
            },
          ],
        }
      }),
    )

    return resolved
  }

  if (action.kind === "zone") {
    if (!action.zoneName) return locations

    const resolved = await Promise.all(
      locations.map(async (location) => {
        const options = await fetchAreaActionOptionsForSchedule(location.areaId)
        const zone = options.zones.find((item) => item.name === action.zoneName)
        if (!zone) return location

        return {
          ...location,
          actions: [
            ...location.actions,
            {
              id: `${location.areaId}-common-zone-${Date.now()}-${Math.random()}`,
              kind: "zone" as const,
              zoneId: zone.id,
              zoneName: zone.name,
              zoneType: action.zoneType ?? zone.type,
              zoneBrightness: action.zoneBrightness,
              zoneTemperature: action.zoneTemperature,
              fadeTime: action.fadeTime,
              delayTime: action.delayTime,
            },
          ],
        }
      }),
    )

    return resolved
  }

  if (action.kind === "shade") {
    if (!action.shadeGroupName) return locations

    const resolved = await Promise.all(
      locations.map(async (location) => {
        const options = await fetchAreaActionOptionsForSchedule(location.areaId)
        const shade = options.shadeGroups.find((item) => item.name === action.shadeGroupName)
        if (!shade) return location

        return {
          ...location,
          actions: [
            ...location.actions,
            {
              id: `${location.areaId}-common-shade-${Date.now()}-${Math.random()}`,
              kind: "shade" as const,
              shadeGroupId: shade.id,
              shadeGroupName: shade.name,
              shadeLevel: action.shadeLevel ?? `${parseShadeLevel(shade)}%`,
            },
          ],
        }
      }),
    )

    return resolved
  }

  return locations
}
