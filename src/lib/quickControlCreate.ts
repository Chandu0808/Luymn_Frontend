import type { ScheduleFormAction, ScheduleFormLocation } from "../types/scheduleCreate"
import { mapActionToApi } from "./scheduleCreate"

export interface QuickControlCreatePayload {
  name: string
  areas: Array<{
    area_id: number
    actions: Array<Record<string, unknown>>
  }>
}

export function buildQuickControlCreatePayload(input: {
  name: string
  locations: ScheduleFormLocation[]
}): QuickControlCreatePayload {
  return {
    name: input.name.trim(),
    areas: input.locations.map((location) => ({
      area_id: location.areaId,
      actions: location.actions
        .map((action) => mapActionToApi(action))
        .filter((action): action is Record<string, unknown> => action !== null),
    })),
  }
}

export function getQuickControlSummary(locations: ScheduleFormLocation[]) {
  const floorNames = [...new Set(locations.map((location) => location.floorName))].sort((a, b) =>
    a.localeCompare(b),
  )
  const configuredCount = locations.filter((location) => location.actions.length > 0).length
  const pendingCount = locations.length - configuredCount

  let floorsLabel = "0 Floors"
  if (floorNames.length === 1) {
    floorsLabel = `1 Floor – ${floorNames[0]}`
  } else if (floorNames.length > 1) {
    floorsLabel = `${floorNames.length} Floors`
  }

  let actionsLabel = "No Actions Assigned"
  if (locations.length === 0) {
    actionsLabel = "No Actions Assigned"
  } else if (configuredCount === locations.length) {
    actionsLabel = "All Areas Configured"
  } else if (configuredCount === 0) {
    actionsLabel = "No Actions Assigned"
  } else if (pendingCount > 0) {
    actionsLabel = `${configuredCount} Area${configuredCount === 1 ? "" : "s"}, ${pendingCount} Pending`
  } else {
    actionsLabel = `${configuredCount} Area${configuredCount === 1 ? "" : "s"}`
  }

  return {
    floorsLabel,
    areasLabel: `${locations.length} Area${locations.length === 1 ? "" : "s"}`,
    actionsLabel,
  }
}

export type { ScheduleFormAction, ScheduleFormLocation }
