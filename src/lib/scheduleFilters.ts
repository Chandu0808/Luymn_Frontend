import type {
  ScheduleActionCategory,
  ScheduleListItem,
  ScheduleRoutineFilter,
  ScheduleStatusFilter,
  ScheduleTimePeriod,
} from "../types/schedule"

export function getScheduleTimePeriod(hour: number): ScheduleTimePeriod {
  if (hour >= 5 && hour < 12) return "morning"
  if (hour >= 12 && hour < 18) return "afternoon"
  if (hour >= 18 && hour < 22) return "evening"
  return "night"
}

export function getTimePeriodLabel(period: ScheduleTimePeriod): string {
  switch (period) {
    case "morning":
      return "Morning 05:00 – 12:00"
    case "afternoon":
      return "Afternoon 12:00 – 18:00"
    case "evening":
      return "Evening 18:00 – 22:00"
    default:
      return "Other"
  }
}

export function getRoutineTypes(item: ScheduleListItem): ScheduleRoutineFilter[] {
  const routines: ScheduleRoutineFilter[] = []
  const { hour, days } = item

  if (hour >= 5 && hour < 12) routines.push("morning")
  if (hour >= 11 && hour < 15) routines.push("midday")
  if (hour >= 18 && hour < 22) routines.push("evening")
  if (days[0] || days[6]) routines.push("weekend")

  return routines
}

export function matchesRoutineFilter(
  item: ScheduleListItem,
  filter: ScheduleRoutineFilter,
): boolean {
  if (filter === "all") return true
  return getRoutineTypes(item).includes(filter)
}

export function matchesActionFilter(
  item: ScheduleListItem,
  filter: ScheduleActionCategory | "all",
): boolean {
  if (filter === "all") return true
  return item.actionCategory === filter
}

export function matchesStatusFilter(
  item: ScheduleListItem,
  filter: ScheduleStatusFilter,
): boolean {
  if (filter === "all") return true
  return item.status === filter
}

export function groupSchedulesByPeriod(
  items: ScheduleListItem[],
): { period: ScheduleTimePeriod; label: string; items: ScheduleListItem[] }[] {
  const order: ScheduleTimePeriod[] = ["morning", "afternoon", "evening", "night"]
  const groups = new Map<ScheduleTimePeriod, ScheduleListItem[]>()

  for (const period of order) {
    groups.set(period, [])
  }

  for (const item of items) {
    groups.get(item.timePeriod)?.push(item)
  }

  return order
    .map((period) => ({
      period,
      label: getTimePeriodLabel(period),
      items: (groups.get(period) ?? []).sort((left, right) => {
        if (left.hour !== right.hour) return left.hour - right.hour
        return left.minute - right.minute
      }),
    }))
    .filter((group) => group.items.length > 0)
}

export function formatNextRunMinutes(nextRunTimestamp: number | null): string | null {
  if (nextRunTimestamp === null) return null
  const diffMs = nextRunTimestamp - Date.now()
  if (diffMs <= 0) return null
  const minutes = Math.max(1, Math.round(diffMs / 60_000))
  return `${minutes} minute${minutes === 1 ? "" : "s"}`
}
