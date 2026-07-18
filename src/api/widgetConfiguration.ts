import { clearCached, getCached, setCached } from "../lib/apiCache"
import { authGet, authPost } from "./client"
import {
  RENAME_WIDGET_DEFINITIONS,
  type RenameableWidgetKey,
} from "./widgetTitles"

export type WidgetVisibilityMap = Record<RenameableWidgetKey, boolean>

interface WidgetConfigurationItem {
  widget_key: string
  display_name: string
  dropdown_name?: string | null
  is_visible: boolean
}

interface WidgetConfigurationListResponse {
  items: WidgetConfigurationItem[]
}

const VISIBILITY_CACHE_KEY = "widget-configuration:visibility"
const VISIBILITY_TTL_MS = 60_000

const RENAMEABLE_KEYS = new Set<RenameableWidgetKey>(
  RENAME_WIDGET_DEFINITIONS.map((item) => item.key),
)

function buildDefaultVisibilityMap(): WidgetVisibilityMap {
  return RENAME_WIDGET_DEFINITIONS.reduce((accumulator, definition) => {
    accumulator[definition.key] = true
    return accumulator
  }, {} as WidgetVisibilityMap)
}

export function getCachedWidgetVisibilityMap(): WidgetVisibilityMap | null {
  return getCached<WidgetVisibilityMap>(VISIBILITY_CACHE_KEY)
}

export function setCachedWidgetVisibilityMap(value: WidgetVisibilityMap): void {
  setCached(VISIBILITY_CACHE_KEY, value, VISIBILITY_TTL_MS)
}

export function clearWidgetVisibilityCache(): void {
  clearCached(VISIBILITY_CACHE_KEY)
}

export function isWidgetVisible(
  map: Partial<WidgetVisibilityMap> | null | undefined,
  key: RenameableWidgetKey,
): boolean {
  return map?.[key] !== false
}

export async function fetchWidgetVisibilityMap(): Promise<WidgetVisibilityMap> {
  const cached = getCachedWidgetVisibilityMap()
  if (cached) return cached

  const next = buildDefaultVisibilityMap()
  try {
    const response = await authGet<WidgetConfigurationListResponse>("/widgets/configuration")
    for (const item of response.items ?? []) {
      if (!RENAMEABLE_KEYS.has(item.widget_key as RenameableWidgetKey)) continue
      next[item.widget_key as RenameableWidgetKey] = item.is_visible !== false
    }
  } catch {
    // Keep defaults (all visible) if configuration is unavailable.
  }

  setCachedWidgetVisibilityMap(next)
  return next
}

export async function setWidgetVisibility(
  widgetKey: RenameableWidgetKey,
  isVisible: boolean,
): Promise<WidgetVisibilityMap> {
  const definition = RENAME_WIDGET_DEFINITIONS.find((item) => item.key === widgetKey)
  await authPost("/widgets/configuration", {
    widget_key: widgetKey,
    display_name: definition?.defaultTitle ?? widgetKey,
    dropdown_name: definition?.dropdownName,
    is_visible: isVisible,
  })

  const previous = getCachedWidgetVisibilityMap() ?? buildDefaultVisibilityMap()
  const next: WidgetVisibilityMap = {
    ...previous,
    [widgetKey]: isVisible,
  }
  setCachedWidgetVisibilityMap(next)
  return next
}
