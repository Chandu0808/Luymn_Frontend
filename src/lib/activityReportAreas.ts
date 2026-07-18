import { authGet } from "../api/client"
import { fetchAreasByFloorId } from "../api/floors"
import type { FloorAreaOption } from "../types/floor"

interface FloorAreaTreeNode {
  area_code?: number
  area_id?: number
  name?: string
  children?: FloorAreaTreeNode[]
}

export interface SelectableAreaGroup {
  id: string
  name: string
  areaIds: number[]
}

function normalizeTreeRoots(tree: unknown): FloorAreaTreeNode[] {
  if (!tree) return []
  if (Array.isArray(tree)) return tree as FloorAreaTreeNode[]
  if (typeof tree === "object") return [tree as FloorAreaTreeNode]
  return []
}

function collectLeafIds(node: FloorAreaTreeNode): number[] {
  const children = node.children ?? []
  if (children.length === 0) {
    return node.area_id != null ? [node.area_id] : []
  }
  return children.flatMap(collectLeafIds)
}

export function getSelectableGroupsFromTree(tree: unknown): SelectableAreaGroup[] {
  const roots = normalizeTreeRoots(tree)
  const candidates: FloorAreaTreeNode[] = []

  if (roots.length === 1 && (roots[0].children?.length ?? 0) > 0) {
    candidates.push(...(roots[0].children ?? []))
  } else {
    candidates.push(...roots)
  }

  return candidates
    .map((node, index) => ({
      id: `${node.area_code ?? node.area_id ?? index}-${node.name ?? index}`,
      name: node.name?.trim() || `Area ${index + 1}`,
      areaIds: collectLeafIds(node),
    }))
    .filter((group) => group.areaIds.length > 0)
}

function groupsFromFlatAreas(areas: FloorAreaOption[]): SelectableAreaGroup[] {
  return areas.map((area) => ({
    id: String(area.id),
    name: area.name,
    areaIds: [area.id],
  }))
}

export async function fetchSelectableAreaGroupsForFloor(
  floorId: number,
  knownAreas?: FloorAreaOption[],
): Promise<SelectableAreaGroup[]> {
  const flatAreas = await fetchAreasByFloorId(floorId, knownAreas)
  const flatGroups = groupsFromFlatAreas(flatAreas)

  try {
    const treeResponse = await authGet<{ status?: string; tree?: unknown }>(
      `/floor/area_tree/${floorId}`,
    )
    if (treeResponse.status !== "failed" && treeResponse.tree) {
      const treeGroups = getSelectableGroupsFromTree(treeResponse.tree)
      const treeAreaIds = new Set(treeGroups.flatMap((group) => group.areaIds))
      const flatAreaIds = new Set(flatAreas.map((area) => area.id))

      const treeCoversAllFlat =
        flatAreaIds.size === 0 || [...flatAreaIds].every((id) => treeAreaIds.has(id))
      const hasMultipleCategories = treeGroups.length > 1

      if (treeGroups.length > 0 && treeCoversAllFlat && hasMultipleCategories) {
        return treeGroups
      }
    }
  } catch {
    // Fall back to flat area list.
  }

  return flatGroups
}

export function mergeFloorSelection(
  existing: { floorId: number; floorName: string; areaIds: number[] }[],
  floorId: number,
  floorName: string,
  areaIds: number[],
): { floorId: number; floorName: string; areaIds: number[] }[] {
  const existingFloor = existing.find((item) => item.floorId === floorId)
  const mergedIds = [
    ...new Set([...(existingFloor?.areaIds ?? []), ...areaIds]),
  ]
  const withoutFloor = existing.filter((item) => item.floorId !== floorId)
  return [...withoutFloor, { floorId, floorName, areaIds: mergedIds }]
}
