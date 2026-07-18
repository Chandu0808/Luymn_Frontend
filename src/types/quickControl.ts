import type { ScheduleActionCategory } from "./schedule"

export type QuickControlFilterCategory = "all" | "light" | "occupancy"

export interface QuickControlListItem {
  id: number
  name: string
  locationLabel: string
  actionLabel: string
  actionCategory: ScheduleActionCategory
  areaCount: number
  lastRunLabel: string | null
}
