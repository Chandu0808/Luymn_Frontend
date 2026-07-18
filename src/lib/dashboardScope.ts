import type { EnergyScopeSelection } from "../types/floor"

export function getDashboardScopeSubtitle(
  scope: EnergyScopeSelection,
  floorCount: number,
  sqftLabel: string | null,
): string | null {
  if (!sqftLabel || sqftLabel === "—" || floorCount <= 0) return null

  if (scope.type === "all") {
    return `${floorCount} floors · ${sqftLabel} sqft · viewing all areas combined`
  }
  if (scope.type === "floor") {
    return `${floorCount} floors · ${sqftLabel} sqft · viewing ${scope.floorName}`
  }
  if (scope.type === "area") {
    return `${floorCount} floors · ${sqftLabel} sqft · viewing ${scope.areaName} · ${scope.floorName}`
  }
  if (scope.floorIds.length > 0 && scope.areaIds.length === 0) {
    return `${floorCount} floors · ${sqftLabel} sqft · viewing ${scope.floorIds.length} selected floors`
  }
  return `${floorCount} floors · ${sqftLabel} sqft · viewing selected areas`
}
