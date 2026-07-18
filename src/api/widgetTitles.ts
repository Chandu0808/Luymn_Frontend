import {
  BarChart3,
  Gauge,
  LayoutGrid,
  Leaf,
  LineChart,
  PieChart,
  TrendingUp,
  type LucideIcon,
  Users,
  Zap,
} from "lucide-react"
import { getCached, setCached } from "../lib/apiCache"
import { authGet, authPost } from "./client"

export type RenameableWidgetKey =
  | "savings_by_strategy"
  | "consumption_by_area_groups"
  | "light_power_density"
  | "consumption"
  | "savings"
  | "peak_and_minimum_consumption"
  | "utilization_by_area_group"
  | "utilization_by_area"
  | "peak_and_minimum_utilization"
  | "instant_occupancy_count"

interface WidgetTitleItemResponse {
  key: string
  title: string
  dropdown_name: string
}

interface WidgetTitlesResponse {
  status: string
  titles: WidgetTitleItemResponse[]
}

interface RenameWidgetResponse {
  status: string
  widget_key: RenameableWidgetKey
  display_name: string
}

export interface WidgetTitleRecord {
  key: RenameableWidgetKey
  title: string
  dropdownName: string
}

export interface RenameWidgetDefinition {
  key: RenameableWidgetKey
  group: "energy" | "space"
  defaultTitle: string
  dropdownName: string
  icon: LucideIcon
  tint: string
}

const WIDGET_TITLES_CACHE_KEY = "widget-titles:renameable"
const WIDGET_TITLES_TTL_MS = 90_000

export const RENAME_WIDGET_DEFINITIONS: RenameWidgetDefinition[] = [
  {
    key: "savings_by_strategy",
    group: "energy",
    defaultTitle: "Savings by Strategy",
    dropdownName: "savings by strategy",
    icon: PieChart,
    tint: "#F5E7CC",
  },
  {
    key: "consumption_by_area_groups",
    group: "energy",
    defaultTitle: "Consumption by Area Groups",
    dropdownName: "consumption by area groups",
    icon: BarChart3,
    tint: "#FDEAD7",
  },
  {
    key: "light_power_density",
    group: "energy",
    defaultTitle: "Light Power Density",
    dropdownName: "light power density",
    icon: Gauge,
    tint: "#E7F5F2",
  },
  {
    key: "consumption",
    group: "energy",
    defaultTitle: "Consumption",
    dropdownName: "Consumption",
    icon: Zap,
    tint: "#FDEAD7",
  },
  {
    key: "savings",
    group: "energy",
    defaultTitle: "Savings",
    dropdownName: "Savings",
    icon: Leaf,
    tint: "#E7F5F2",
  },
  {
    key: "peak_and_minimum_consumption",
    group: "energy",
    defaultTitle: "Peak & Minimum Consumption",
    dropdownName: "Peak/Min Consumption",
    icon: TrendingUp,
    tint: "#F3E8FF",
  },
  {
    key: "utilization_by_area_group",
    group: "space",
    defaultTitle: "Utilisation by Area Group",
    dropdownName: "utilization by area group",
    icon: LayoutGrid,
    tint: "#EDE9FE",
  },
  {
    key: "utilization_by_area",
    group: "space",
    defaultTitle: "Utilisation by Area",
    dropdownName: "utilization by area",
    icon: BarChart3,
    tint: "#E8F4F4",
  },
  {
    key: "peak_and_minimum_utilization",
    group: "space",
    defaultTitle: "Peak & Minimum Utilisation",
    dropdownName: "Peak/Min Utilization",
    icon: LineChart,
    tint: "#FCE7F3",
  },
  {
    key: "instant_occupancy_count",
    group: "space",
    defaultTitle: "Occupancy",
    dropdownName: "Occupancy",
    icon: Users,
    tint: "#EEF2FF",
  },
] as const

const RENAMEABLE_WIDGET_KEYS = new Set<RenameableWidgetKey>(
  RENAME_WIDGET_DEFINITIONS.map((item) => item.key),
)

function buildDefaultRecordMap(): Record<RenameableWidgetKey, WidgetTitleRecord> {
  return RENAME_WIDGET_DEFINITIONS.reduce(
    (accumulator, definition) => {
      accumulator[definition.key] = {
        key: definition.key,
        title: definition.defaultTitle,
        dropdownName: definition.dropdownName,
      }
      return accumulator
    },
    {} as Record<RenameableWidgetKey, WidgetTitleRecord>,
  )
}

function normalizeWidgetTitles(
  items: WidgetTitleItemResponse[],
): Record<RenameableWidgetKey, WidgetTitleRecord> {
  const next = buildDefaultRecordMap()

  for (const item of items) {
    if (!RENAMEABLE_WIDGET_KEYS.has(item.key as RenameableWidgetKey)) continue
    const key = item.key as RenameableWidgetKey
    next[key] = {
      key,
      title: item.title?.trim() || next[key].title,
      dropdownName: item.dropdown_name?.trim() || next[key].dropdownName,
    }
  }

  return next
}

export function getCachedWidgetTitleMap(): Record<RenameableWidgetKey, WidgetTitleRecord> | null {
  return getCached<Record<RenameableWidgetKey, WidgetTitleRecord>>(WIDGET_TITLES_CACHE_KEY)
}

export function setCachedWidgetTitleMap(
  value: Record<RenameableWidgetKey, WidgetTitleRecord>,
): void {
  setCached(WIDGET_TITLES_CACHE_KEY, value, WIDGET_TITLES_TTL_MS)
}

export async function fetchWidgetTitleMap(): Promise<Record<RenameableWidgetKey, WidgetTitleRecord>> {
  const cached = getCachedWidgetTitleMap()
  if (cached) return cached

  const response = await authGet<WidgetTitlesResponse>("/widgets/widget_titles")
  const normalized = normalizeWidgetTitles(response.titles ?? [])
  setCachedWidgetTitleMap(normalized)
  return normalized
}

export async function renameWidgetTitle(
  widgetKey: RenameableWidgetKey,
  title: string,
): Promise<WidgetTitleRecord> {
  const response = await authPost<RenameWidgetResponse>("/widgets/rename_widget", {
    widget_key: widgetKey,
    new_name: title,
  })

  const definition = RENAME_WIDGET_DEFINITIONS.find((item) => item.key === widgetKey)
  const nextRecord: WidgetTitleRecord = {
    key: response.widget_key,
    title: response.display_name.trim(),
    dropdownName: definition?.dropdownName ?? response.display_name.trim(),
  }

  const cached = getCachedWidgetTitleMap() ?? buildDefaultRecordMap()
  setCachedWidgetTitleMap({
    ...cached,
    [widgetKey]: nextRecord,
  })

  return nextRecord
}

export function getWidgetTitleOrDefault(
  map: Partial<Record<RenameableWidgetKey, WidgetTitleRecord>> | null | undefined,
  key: RenameableWidgetKey,
): string {
  return map?.[key]?.title ?? RENAME_WIDGET_DEFINITIONS.find((item) => item.key === key)?.defaultTitle ?? ""
}
