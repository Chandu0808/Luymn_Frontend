import { buildSidebarZonesToShow, isShadeZone } from "./floorPlanSidebarZones"

export { buildSidebarZonesToShow as buildZonesPanelList }

export interface FofpHighlight {
  areaId: number
  zoneId: number | null
  zoneName: string
  lightLevel: number | null
}

export interface FofpZoneLike {
  id: number
  name?: string
  type?: string
}

export function findFofpZoneIndexInPanelList(
  zones: FofpZoneLike[],
  highlight: FofpHighlight,
): number {
  const lightZones = (zones ?? []).filter((zone) => !isShadeZone(zone))
  const list = buildSidebarZonesToShow(lightZones)
  if (highlight.zoneId != null) {
    const byId = list.findIndex((zone) => Number(zone.id) === Number(highlight.zoneId))
    if (byId >= 0) return byId
  }

  const wanted = highlight.zoneName.trim().toLowerCase()
  if (!wanted) return -1

  return list.findIndex((zone) => (zone.name ?? "").trim().toLowerCase() === wanted)
}

export function isFofpZonePanelHighlighted(
  zone: FofpZoneLike,
  highlight: FofpHighlight | null | undefined,
  zonesInArea: FofpZoneLike[],
): boolean {
  if (!highlight || !zone) return false

  if (
    highlight.zoneId != null &&
    zone.id != null &&
    Number(zone.id) === Number(highlight.zoneId)
  ) {
    return true
  }

  const wanted = highlight.zoneName.trim().toLowerCase()
  if (!wanted) return false

  const lightZones = (zonesInArea ?? []).filter((zone) => !isShadeZone(zone))
  const list = buildSidebarZonesToShow(lightZones)
  const first = list.find((entry) => (entry.name ?? "").trim().toLowerCase() === wanted)
  return first != null && Number(first.id) === Number(zone.id)
}
