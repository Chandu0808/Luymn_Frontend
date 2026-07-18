import { fetchAreasByFloorId } from "../api/floors"
import type {
  QuickControlDetailsAreaAction,
  QuickControlDetailsResponse,
} from "../api/quickControls"
import type { FloorOption } from "../types/floor"
import type { ScheduleFormAction, ScheduleFormLocation } from "../types/scheduleCreate"

function capitalizeOccupancy(value: string): "Auto" | "Disabled" | "Vacancy" {
  const normalized = value.toLowerCase()
  if (normalized === "disabled") return "Disabled"
  if (normalized === "vacancy") return "Vacancy"
  return "Auto"
}

function mapApiActionToForm(
  action: QuickControlDetailsAreaAction,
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

async function enrichFloorsForAreas(
  floors: FloorOption[],
  areaIds: number[],
): Promise<FloorOption[]> {
  const uniqueAreaIds = [...new Set(areaIds.filter((id) => id > 0))]
  if (uniqueAreaIds.length === 0) return floors

  const enriched = floors.map((floor) => ({
    ...floor,
    areas: [...floor.areas],
  }))

  let lookup = buildAreaFloorLookup(enriched)
  let missing = uniqueAreaIds.filter((id) => !lookup.has(id))
  if (missing.length === 0) return enriched

  for (const floor of enriched) {
    if (missing.length === 0) break

    const extraAreas = await fetchAreasByFloorId(floor.id)
    const areaMap = new Map(floor.areas.map((area) => [area.id, area.name]))
    for (const area of extraAreas) {
      areaMap.set(area.id, area.name)
    }

    if (areaMap.size > floor.areas.length) {
      floor.areas = [...areaMap.entries()]
        .map(([id, name]) => ({ id, name }))
        .sort((left, right) => left.name.localeCompare(right.name))
      lookup = buildAreaFloorLookup(enriched)
      missing = uniqueAreaIds.filter((id) => !lookup.has(id))
    }
  }

  return enriched
}

export interface QuickControlEditFormState {
  name: string
  locations: ScheduleFormLocation[]
}

export async function enrichFloorsForQuickControlAreas(
  floors: FloorOption[],
  areas: Array<{ area_id?: number | null }>,
): Promise<FloorOption[]> {
  const areaIds = areas
    .map((area) => area.area_id)
    .filter((id): id is number => id != null)
  return enrichFloorsForAreas(floors, areaIds)
}

export function mapQuickControlDetailsToForm(
  response: QuickControlDetailsResponse,
  floors: FloorOption[],
): QuickControlEditFormState | null {
  const floorLookup = buildAreaFloorLookup(floors)
  const locations: ScheduleFormLocation[] = (response.quick_control_areas ?? [])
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
    name: response.name?.trim() ?? "",
    locations,
  }
}

export function parseQuickControlId(param: string | undefined | null): number | null {
  if (!param) return null
  const parsed = Number(param)
  return Number.isFinite(parsed) && parsed > 0 ? parsed : null
}

export function buildCopyQuickControlName(sourceName: string): string {
  const trimmed = sourceName.trim()
  if (!trimmed) return "Copy of Quick Control"
  const withoutLegacySuffix = trimmed.replace(/\s*\(copy\)$/i, "").trim()
  if (/^copy of /i.test(withoutLegacySuffix)) return withoutLegacySuffix
  return `Copy of ${withoutLegacySuffix}`
}

export function cloneQuickControlFormForCopy(
  formState: QuickControlEditFormState,
): QuickControlEditFormState {
  const copy = JSON.parse(JSON.stringify(formState)) as QuickControlEditFormState
  copy.name = buildCopyQuickControlName(formState.name)
  copy.locations = copy.locations.map((location) => ({
    ...location,
    actions: location.actions.map((action, index) => ({
      ...action,
      id: `${location.areaId}-action-${index}`,
    })),
  }))
  return copy
}
