import type { ActiveAlertApiItem } from "../types/alert"
import { matchesLegacyLocationSearch, normalizeAlertSearchValue } from "./alertSearch"
function alertMatchesFloorSegment(
  alertLocation: string,
  floorName: string,
): boolean {
  const floorSegment = alertLocation.split("/")[0]?.trim() ?? ""
  if (!floorSegment) return true

  const floorNorm = normalizeAlertSearchValue(floorName)
  const segmentNorm = normalizeAlertSearchValue(floorSegment)
  if (!floorNorm || !segmentNorm) return true

  return segmentNorm.includes(floorNorm) || floorNorm.includes(segmentNorm)
}

export function findAlertForArea(
  areaName: string,
  alerts: ActiveAlertApiItem[],
  floorName?: string,
): ActiveAlertApiItem | null {
  const trimmedFloor = floorName?.trim()
  for (const alert of alerts) {
    if (!matchesLegacyLocationSearch(alert.location, areaName)) continue
    if (trimmedFloor && alert.location?.includes("/")) {
      if (!alertMatchesFloorSegment(alert.location, trimmedFloor)) continue
    }
    return alert
  }
  return null
}

export function hasActiveAlertForArea(
  areaName: string,
  alerts: ActiveAlertApiItem[],
  floorName?: string,
): boolean {
  return findAlertForArea(areaName, alerts, floorName) != null
}

export function buildAlertTrianglePoints(
  center: { x: number; y: number },
  size: number,
): string {
  const baseX = center.x + size * 1.8
  const baseY = center.y - size * 0.4
  const halfWidth = size * 0.85
  const height = size * 1.15
  return [
    `${baseX},${baseY - height}`,
    `${baseX - halfWidth},${baseY + height * 0.35}`,
    `${baseX + halfWidth},${baseY + height * 0.35}`,
  ].join(" ")
}
