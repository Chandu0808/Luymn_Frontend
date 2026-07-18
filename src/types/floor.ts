export interface FloorAreaOption {
  id: number
  name: string
}

export interface FloorOption {
  id: number
  name: string
  areas: FloorAreaOption[]
}

export type EnergyScopeSelection =
  | { type: "all" }
  | { type: "floor"; floorId: number; floorName: string }
  | { type: "area"; floorId: number; areaId: number; floorName: string; areaName: string }
  | { type: "multi"; floorIds: number[]; areaIds: number[] }

export function getAllAreaIds(floors: FloorOption[]): number[] {
  return floors.flatMap((floor) => floor.areas.map((area) => area.id))
}

export function scopeToSelectedAreaIds(
  scope: EnergyScopeSelection,
  floors: FloorOption[],
): Set<number> {
  if (scope.type === "all") {
    return new Set(getAllAreaIds(floors))
  }
  if (scope.type === "floor") {
    const floor = floors.find((item) => item.id === scope.floorId)
    return new Set(floor?.areas.map((area) => area.id) ?? [])
  }
  if (scope.type === "area") {
    return new Set([scope.areaId])
  }
  if (scope.areaIds.length > 0) {
    return new Set(scope.areaIds)
  }
  const ids = new Set<number>()
  for (const floorId of scope.floorIds) {
    const floor = floors.find((item) => item.id === floorId)
    floor?.areas.forEach((area) => ids.add(area.id))
  }
  return ids
}

export function countFullySelectedFloors(
  floors: FloorOption[],
  selectedAreaIds: Set<number>,
): number {
  return floors.filter((floor) => {
    if (floor.areas.length === 0) return false
    return floor.areas.every((area) => selectedAreaIds.has(area.id))
  }).length
}

export function resolveScopeFromAreaIds(
  floors: FloorOption[],
  selectedAreaIds: Set<number>,
): EnergyScopeSelection {
  const allAreaIds = getAllAreaIds(floors)
  if (selectedAreaIds.size === 0 || selectedAreaIds.size >= allAreaIds.length) {
    return { type: "all" }
  }

  const selected = [...selectedAreaIds]
  if (selected.length === 1) {
    const areaId = selected[0]
    for (const floor of floors) {
      const area = floor.areas.find((item) => item.id === areaId)
      if (area) {
        return {
          type: "area",
          floorId: floor.id,
          areaId: area.id,
          floorName: floor.name,
          areaName: area.name,
        }
      }
    }
  }

  const completeFloorIds: number[] = []
  const partialAreaIds = new Set<number>()

  for (const floor of floors) {
    const floorAreaIds = floor.areas.map((area) => area.id)
    if (floorAreaIds.length === 0) continue
    const selectedOnFloor = floorAreaIds.filter((id) => selectedAreaIds.has(id))
    if (selectedOnFloor.length === floorAreaIds.length) {
      completeFloorIds.push(floor.id)
    } else {
      selectedOnFloor.forEach((id) => partialAreaIds.add(id))
    }
  }

  if (partialAreaIds.size === 0 && completeFloorIds.length === 1) {
    const floor = floors.find((item) => item.id === completeFloorIds[0])
    if (floor) {
      return { type: "floor", floorId: floor.id, floorName: floor.name }
    }
  }

  if (partialAreaIds.size === 0 && completeFloorIds.length > 0) {
    return { type: "multi", floorIds: completeFloorIds, areaIds: [] }
  }

  return { type: "multi", floorIds: [], areaIds: selected }
}

export function getSelectedFloorCount(
  scope: EnergyScopeSelection,
  floors: FloorOption[],
): number {
  if (scope.type === "all") return floors.length
  if (scope.type === "floor") return 1
  if (scope.type === "area") return 0
  if (scope.floorIds.length > 0 && scope.areaIds.length === 0) {
    return scope.floorIds.length
  }
  return countFullySelectedFloors(floors, scopeToSelectedAreaIds(scope, floors))
}

export function getScopeLabel(scope: EnergyScopeSelection): string {
  if (scope.type === "area") return scope.areaName
  if (scope.type === "floor") return scope.floorName
  return "All floors"
}

export function getScopeQueryParams(scope: EnergyScopeSelection): {
  floor_ids?: number[]
  area_ids?: number[]
} {
  if (scope.type === "all") return {}
  if (scope.type === "floor") return { floor_ids: [scope.floorId] }
  if (scope.type === "area") return { area_ids: [scope.areaId] }
  const params: { floor_ids?: number[]; area_ids?: number[] } = {}
  if (scope.areaIds.length > 0) params.area_ids = scope.areaIds
  if (scope.floorIds.length > 0) params.floor_ids = scope.floorIds
  return params
}
