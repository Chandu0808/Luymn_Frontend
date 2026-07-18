export type SettingsFloorEditorMode =
  | "create"
  | "edit"
  | "correct-coordinates"
  | "area-calculation"

const FLOOR_SUB_ROUTE_PATTERN =
  /\/floor\/(\d+)\/(?:edit|correct[-_]coordinates|area[-_]calculation)$/

export function parseSettingsFloorId(pathname: string): number | null {
  const match = pathname.match(FLOOR_SUB_ROUTE_PATTERN)
  if (!match) return null
  const id = Number(match[1])
  return Number.isFinite(id) ? id : null
}

export function getSettingsFloorEditorMode(pathname: string): SettingsFloorEditorMode | null {
  if (pathname.endsWith("/floor/new")) return "create"
  if (/\/floor\/\d+\/area[-_]calculation$/.test(pathname)) return "area-calculation"
  if (/\/floor\/\d+\/correct[-_]coordinates$/.test(pathname)) return "correct-coordinates"
  if (/\/floor\/\d+\/edit$/.test(pathname)) return "edit"
  return null
}
