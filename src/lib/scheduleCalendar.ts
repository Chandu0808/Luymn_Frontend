import type { ScheduleListItem } from "../types/schedule"

export function startOfWeek(date: Date): Date {
  const result = new Date(date)
  const day = result.getDay()
  result.setDate(result.getDate() - day)
  result.setHours(0, 0, 0, 0)
  return result
}

export function endOfWeek(date: Date): Date {
  const result = startOfWeek(date)
  result.setDate(result.getDate() + 6)
  result.setHours(23, 59, 59, 999)
  return result
}

export function addDays(date: Date, days: number): Date {
  const result = new Date(date)
  result.setDate(result.getDate() + days)
  return result
}

export function formatWeekRangeLabel(start: Date, end: Date): string {
  const sameYear = start.getFullYear() === end.getFullYear()
  const startLabel = start.toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
    year: sameYear ? undefined : "numeric",
  })
  const endLabel = end.toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
  })
  return `${startLabel} - ${endLabel}`
}

export function formatCalendarDayHeader(date: Date): { day: string; date: string } {
  return {
    day: date.toLocaleDateString("en-US", { weekday: "short" }).toUpperCase(),
    date: String(date.getDate()),
  }
}

export function getWeekDays(weekStart: Date): Date[] {
  return Array.from({ length: 7 }, (_, index) => addDays(weekStart, index))
}

export function scheduleRunsOnDay(item: ScheduleListItem, dayIndex: number): boolean {
  return item.days[dayIndex] === true
}

export function getCalendarHourSlots(startHour = 7, endHour = 14): number[] {
  const slots: number[] = []
  for (let hour = startHour; hour <= endHour; hour += 1) {
    slots.push(hour)
  }
  return slots
}

export function formatHourLabel(hour: number): string {
  return `${String(hour).padStart(2, "0")}:00`
}

export interface CalendarEventPlacement {
  item: ScheduleListItem
  dayIndex: number
  topPercent: number
  heightPercent: number
}

export function buildCalendarPlacements(
  items: ScheduleListItem[],
  weekStart: Date,
  startHour: number,
  endHour: number,
): CalendarEventPlacement[] {
  const placements: CalendarEventPlacement[] = []
  const totalMinutes = (endHour - startHour + 1) * 60

  for (const item of items) {
    for (let dayIndex = 0; dayIndex < 7; dayIndex += 1) {
      if (!scheduleRunsOnDay(item, dayIndex)) continue

      const dayDate = addDays(weekStart, dayIndex)
      if (dayDate < startOfWeek(weekStart) || dayDate > endOfWeek(weekStart)) continue

      const offsetMinutes = (item.hour - startHour) * 60 + item.minute
      if (item.hour < startHour || item.hour > endHour) continue

      placements.push({
        item,
        dayIndex,
        topPercent: (offsetMinutes / totalMinutes) * 100,
        heightPercent: Math.max(8, (60 / totalMinutes) * 100),
      })
    }
  }

  return placements
}
