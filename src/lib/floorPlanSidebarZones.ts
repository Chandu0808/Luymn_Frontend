export const ZONES_VISIBLE_PER_PAGE = 2
export const SHADES_VISIBLE_PER_PAGE = 2
export const SHADE_PRESET_LEVELS = [100, 75, 50, 25, 0] as const

export function normalizeZoneType(type?: string): string {
  return (type ?? "").toLowerCase().trim()
}

export function isShadeZone(zone: { type?: string }): boolean {
  return normalizeZoneType(zone.type) === "shade"
}

export function isWhitening(type?: string): boolean {
  const normalized = normalizeZoneType(type)
  return (
    normalized === "whitening" ||
    normalized === "whitetune" ||
    normalized === "whitetuning" ||
    normalized === "tuneablewhite" ||
    normalized === "white tune"
  )
}

export function isDimmed(type?: string): boolean {
  const normalized = normalizeZoneType(type)
  return normalized === "dimmed" || normalized === "dimmer"
}

export function isSwitched(type?: string): boolean {
  return normalizeZoneType(type) === "switched"
}

/** Light zones only, legacy order: WhiteTune → Dimmed → Switched */
export function buildSidebarZonesToShow<T extends { type?: string }>(zones: T[]): T[] {
  const list = zones ?? []
  const whiteTune = list.filter((zone) => isWhitening(zone.type))
  const dimmed = list.filter((zone) => isDimmed(zone.type))
  const switched = list.filter((zone) => isSwitched(zone.type))
  return [...whiteTune, ...dimmed, ...switched]
}

export function getShadesFromZones<T extends { type?: string }>(zones: T[]): T[] {
  return (zones ?? []).filter(isShadeZone)
}

export function paginateItems<T>(items: T[], page: number, perPage: number): T[] {
  const start = page * perPage
  return items.slice(start, start + perPage)
}

export function getPageCount(length: number, perPage: number): number {
  return Math.max(1, Math.ceil(length / perPage))
}

export function hasPrevPage(page: number): boolean {
  return page > 0
}

export function hasNextPage(page: number, totalItems: number, perPage: number): boolean {
  return (page + 1) * perPage < totalItems
}
