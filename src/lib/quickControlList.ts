import { fetchFloorOptions } from "../api/floors"
import {
  createQuickControl,
  deleteQuickControl,
  fetchQuickControlDetails,
  fetchQuickControlsList,
  triggerQuickControl,
} from "../api/quickControls"
import type { FloorOption } from "../types/floor"
import type { QuickControlFilterCategory, QuickControlListItem } from "../types/quickControl"
import type { ScheduleActionCategory } from "../types/schedule"
import { mapApiActionToDisplayMeta } from "./scheduleEdit"
import {
  formatQuickControlLastRun,
  getQuickControlLastRun,
  recordQuickControlLastRun,
} from "./quickControlLastRun"
import { enrichFloorsForQuickControlAreas } from "./quickControlEdit"

export interface QuickControlDetailsArea {
  area_id: number
  area_name?: string
  actions?: Array<{
    type: string
    area_status?: string
    occupancy_setting?: string
    scene_name?: string
    zone_name?: string
    zone_status?: string
  }>
}

function buildFloorLookup(floors: FloorOption[]): Map<number, string> {
  const lookup = new Map<number, string>()
  for (const floor of floors) {
    for (const area of floor.areas) {
      lookup.set(area.id, floor.name)
    }
  }
  return lookup
}

function deriveLocationLabel(
  areas: QuickControlDetailsArea[],
  floorLookup: Map<number, string>,
): string {
  if (areas.length === 0) return "No areas"

  const floorNames = [
    ...new Set(
      areas
        .map((area) => (area.area_id != null ? floorLookup.get(area.area_id) : undefined))
        .filter((name): name is string => Boolean(name)),
    ),
  ]

  if (floorNames.length === 0) {
    return areas.length === 1 ? (areas[0].area_name ?? "1 area") : `${areas.length} areas`
  }

  if (floorNames.length === 1) return floorNames[0]
  if (floorNames.length > 3) return "All Floors"
  return floorNames.join(", ")
}

function derivePrimaryAction(
  areas: QuickControlDetailsArea[],
): { label: string; category: ScheduleActionCategory } {
  for (const area of areas) {
    for (const action of area.actions ?? []) {
      const meta = mapApiActionToDisplayMeta(action)
      if (meta.category !== "other") {
        if (action.type === "area_status") {
          const status = action.area_status === "Off" ? "OFF" : "ON"
          return { label: `Lights: ${status}`, category: "light" }
        }
        if (action.type === "occupancy") {
          return mapApiActionToDisplayMeta(action)
        }
        return meta
      }
    }
  }

  return { label: "No actions", category: "other" }
}

function mapDetailsToListItem(
  id: number,
  name: string,
  areas: QuickControlDetailsArea[],
  floorLookup: Map<number, string>,
): QuickControlListItem {
  const action = derivePrimaryAction(areas)
  const lastRun = getQuickControlLastRun(id)

  return {
    id,
    name,
    locationLabel: deriveLocationLabel(areas, floorLookup),
    actionLabel: action.label,
    actionCategory: action.category,
    areaCount: areas.length,
    lastRunLabel: formatQuickControlLastRun(lastRun),
  }
}

export async function fetchQuickControlsPageList(): Promise<QuickControlListItem[]> {
  const [list, floors] = await Promise.all([fetchQuickControlsList(), fetchFloorOptions()])

  const detailsById = new Map<number, QuickControlDetailsArea[]>()
  const allAreas: QuickControlDetailsArea[] = []

  await Promise.all(
    list.map(async (item) => {
      try {
        const details = await fetchQuickControlDetails(item.id)
        const areas = details.quick_control_areas ?? []
        detailsById.set(item.id, areas)
        allAreas.push(...areas)
      } catch {
        detailsById.set(item.id, [])
      }
    }),
  )

  const enrichedFloors = await enrichFloorsForQuickControlAreas(floors, allAreas)
  const floorLookup = buildFloorLookup(enrichedFloors)

  const enriched = list.map((item) =>
    mapDetailsToListItem(item.id, item.name, detailsById.get(item.id) ?? [], floorLookup),
  )

  return enriched.sort((left, right) => left.name.localeCompare(right.name))
}

export function matchesQuickControlFilter(
  item: QuickControlListItem,
  filter: QuickControlFilterCategory,
): boolean {
  if (filter === "all") return true
  if (filter === "light") {
    return item.actionCategory === "light" || item.actionCategory === "zone" || item.actionCategory === "scene"
  }
  return item.actionCategory === "occupancy"
}

export function countQuickControlsByFilter(
  items: QuickControlListItem[],
  filter: QuickControlFilterCategory,
): number {
  return items.filter((item) => matchesQuickControlFilter(item, filter)).length
}

export async function runQuickControlTrigger(controlId: number): Promise<void> {
  await triggerQuickControl(controlId)
  recordQuickControlLastRun(controlId)
}

export { createQuickControl, deleteQuickControl }
