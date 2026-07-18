import type { EnergyPeriodMode, EnergyPeriodSelection, EnergyTimeRange } from "../types/energy"

export function toISODate(date: Date): string {
  const year = date.getFullYear()
  const month = String(date.getMonth() + 1).padStart(2, "0")
  const day = String(date.getDate()).padStart(2, "0")
  return `${year}-${month}-${day}`
}

export function parseISODate(iso: string): Date {
  const [year, month, day] = iso.split("-").map(Number)
  return new Date(year, month - 1, day)
}

export function startOfDay(date: Date): Date {
  const next = new Date(date)
  next.setHours(0, 0, 0, 0)
  return next
}

export function isSameISODate(left: string, right: string): boolean {
  return left === right
}

export function isTodayISO(iso: string): boolean {
  return isSameISODate(iso, toISODate(new Date()))
}

function getWeekStart(date: Date): Date {
  const start = startOfDay(date)
  start.setDate(start.getDate() - start.getDay())
  return start
}

function getWeekEnd(start: Date): Date {
  const end = new Date(start)
  end.setDate(end.getDate() + 6)
  return end
}

function getMonthStart(date: Date): Date {
  return new Date(date.getFullYear(), date.getMonth(), 1)
}

function getMonthEnd(date: Date): Date {
  return new Date(date.getFullYear(), date.getMonth() + 1, 0)
}

function getYearStart(date: Date): Date {
  return new Date(date.getFullYear(), 0, 1)
}

function getYearEnd(date: Date): Date {
  return new Date(date.getFullYear(), 11, 31)
}

function clampEndToToday(end: Date): Date {
  const today = startOfDay(new Date())
  return end > today ? today : end
}

export function getDefaultPeriod(mode: EnergyPeriodMode): EnergyPeriodSelection {
  const today = startOfDay(new Date())

  if (mode === "this_day") {
    const iso = toISODate(today)
    return { mode, startDate: iso, endDate: iso }
  }

  if (mode === "this_week") {
    const start = getWeekStart(today)
    const end = clampEndToToday(getWeekEnd(start))
    return { mode, startDate: toISODate(start), endDate: toISODate(end) }
  }

  if (mode === "this_month") {
    const start = getMonthStart(today)
    const end = clampEndToToday(getMonthEnd(today))
    return { mode, startDate: toISODate(start), endDate: toISODate(end) }
  }

  if (mode === "this_year") {
    const start = getYearStart(today)
    const end = clampEndToToday(getYearEnd(today))
    return { mode, startDate: toISODate(start), endDate: toISODate(end) }
  }

  return {
    mode: "custom",
    startDate: "",
    endDate: "",
  }
}

export function setPeriodMode(
  mode: EnergyPeriodMode,
  current?: EnergyPeriodSelection,
): EnergyPeriodSelection {
  if (mode === "custom") {
    if (current?.mode === "custom") return current
    return getDefaultPeriod("custom")
  }
  return getDefaultPeriod(mode)
}

function isCurrentWeekRange(startDate: string, endDate: string): boolean {
  const current = getDefaultPeriod("this_week")
  return current.startDate === startDate && current.endDate === endDate
}

function isCurrentMonthRange(startDate: string, endDate: string): boolean {
  const current = getDefaultPeriod("this_month")
  return current.startDate === startDate && current.endDate === endDate
}

function isCurrentYearRange(startDate: string, endDate: string): boolean {
  const current = getDefaultPeriod("this_year")
  return current.startDate === startDate && current.endDate === endDate
}

export function isCustomPeriodComplete(period: EnergyPeriodSelection): boolean {
  if (period.mode !== "custom") return true
  return Boolean(period.startDate && period.endDate)
}

export function toEnergyApiTimeParams(
  period: EnergyPeriodSelection,
): Record<string, string> {
  const { mode, startDate, endDate } = period

  if (mode === "custom") {
    if (!startDate || !endDate) return { time_range: "custom" }
    return {
      time_range: "custom",
      start_date: startDate,
      end_date: endDate,
    }
  }

  if (mode === "this_day" && isTodayISO(startDate) && startDate === endDate) {
    return { time_range: "this_day" }
  }

  if (mode === "this_week" && isCurrentWeekRange(startDate, endDate)) {
    return { time_range: "this_week" }
  }

  if (mode === "this_month" && isCurrentMonthRange(startDate, endDate)) {
    return { time_range: "this_month" }
  }

  if (mode === "this_year" && isCurrentYearRange(startDate, endDate)) {
    return { time_range: "this_year" }
  }

  return {
    time_range: "custom",
    start_date: startDate,
    end_date: endDate,
  }
}

export function getEffectiveChartTimeRange(period: EnergyPeriodSelection): EnergyTimeRange {
  const apiParams = toEnergyApiTimeParams(period)
  if (apiParams.time_range !== "custom") {
    return apiParams.time_range as EnergyTimeRange
  }

  if (!period.startDate || !period.endDate) return "this_day"
  if (period.startDate === period.endDate) return "this_day"

  const start = parseISODate(period.startDate)
  const end = parseISODate(period.endDate)
  const totalDays = Math.round((end.getTime() - start.getTime()) / 86_400_000) + 1

  if (totalDays <= 7) return "this_week"
  if (totalDays <= 31) return "this_month"
  return "this_year"
}

export function isPeriodDayView(period: EnergyPeriodSelection): boolean {
  if (!period.startDate || !period.endDate) return false
  return period.startDate === period.endDate
}

export function formatPeriodNavigatorLabel(period: EnergyPeriodSelection): string {
  const start = parseISODate(period.startDate)
  const end = parseISODate(period.endDate)

  if (period.mode === "this_day" || period.startDate === period.endDate) {
    return start.toLocaleDateString("en-US", {
      month: "short",
      day: "numeric",
      year: "numeric",
    })
  }

  if (period.mode === "this_month") {
    return start.toLocaleDateString("en-US", {
      month: "long",
      year: "numeric",
    })
  }

  if (period.mode === "this_year") {
    return String(start.getFullYear())
  }

  const startLabel = start.toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
  })
  const endLabel = end.toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
  })
  return `${startLabel} - ${endLabel}`
}

export function getEnergyPeriodSubtitle(period: EnergyPeriodSelection): string {
  if (period.mode === "this_day") {
    return isTodayISO(period.startDate) ? "Today" : formatPeriodNavigatorLabel(period)
  }
  if (period.mode === "this_week") return "This week"
  if (period.mode === "this_month") return "This month"
  if (period.mode === "this_year") return "This year"
  return "Custom period"
}

export function canShiftPeriodForward(period: EnergyPeriodSelection): boolean {
  const today = toISODate(new Date())
  return period.endDate < today
}

export function shiftPeriod(
  period: EnergyPeriodSelection,
  direction: -1 | 1,
): EnergyPeriodSelection {
  if (direction === 1 && !canShiftPeriodForward(period)) {
    return period
  }

  const start = parseISODate(period.startDate)
  const end = parseISODate(period.endDate)

  if (period.mode === "this_day" || period.startDate === period.endDate) {
    const next = new Date(start)
    next.setDate(next.getDate() + direction)
    const iso = toISODate(next)
    return { mode: period.mode === "custom" ? "custom" : "this_day", startDate: iso, endDate: iso }
  }

  if (period.mode === "this_week") {
    const nextStart = new Date(start)
    nextStart.setDate(nextStart.getDate() + direction * 7)
    const nextEnd = getWeekEnd(nextStart)
    const clampedEnd = clampEndToToday(nextEnd)
    return {
      mode: "this_week",
      startDate: toISODate(nextStart),
      endDate: toISODate(clampedEnd),
    }
  }

  if (period.mode === "this_month") {
    const nextStart = new Date(start.getFullYear(), start.getMonth() + direction, 1)
    const nextEnd = clampEndToToday(getMonthEnd(nextStart))
    return {
      mode: "this_month",
      startDate: toISODate(nextStart),
      endDate: toISODate(nextEnd),
    }
  }

  if (period.mode === "this_year") {
    const nextStart = new Date(start.getFullYear() + direction, 0, 1)
    const nextEnd = clampEndToToday(getYearEnd(nextStart))
    return {
      mode: "this_year",
      startDate: toISODate(nextStart),
      endDate: toISODate(nextEnd),
    }
  }

  const totalDays = Math.round((end.getTime() - start.getTime()) / 86_400_000) + 1
  const nextStart = new Date(start)
  nextStart.setDate(nextStart.getDate() + direction * totalDays)
  const nextEnd = new Date(end)
  nextEnd.setDate(nextEnd.getDate() + direction * totalDays)
  const clampedEnd = clampEndToToday(nextEnd)
  const clampedStart =
    nextStart > clampedEnd ? new Date(clampedEnd.getTime() - (totalDays - 1) * 86_400_000) : nextStart

  return {
    mode: "custom",
    startDate: toISODate(clampedStart),
    endDate: toISODate(clampedEnd),
  }
}

export function updateCustomPeriodDate(
  period: EnergyPeriodSelection,
  field: "startDate" | "endDate",
  isoDate: string,
): EnergyPeriodSelection {
  const nextStart = field === "startDate" ? isoDate : period.startDate
  const nextEnd = field === "endDate" ? isoDate : period.endDate

  if (!nextStart || !nextEnd) {
    return {
      mode: "custom",
      startDate: nextStart,
      endDate: nextEnd,
    }
  }

  return updateCustomPeriodDates(period, nextStart, nextEnd)
}

export function updateCustomPeriodDates(
  period: EnergyPeriodSelection,
  startDate: string,
  endDate: string,
): EnergyPeriodSelection {
  if (!startDate || !endDate) {
    return {
      mode: "custom",
      startDate,
      endDate,
    }
  }

  const start = startDate <= endDate ? startDate : endDate
  const end = startDate <= endDate ? endDate : startDate
  const today = toISODate(new Date())
  const clampedEnd = end > today ? today : end
  const clampedStart = start > clampedEnd ? clampedEnd : start
  return {
    mode: "custom",
    startDate: clampedStart,
    endDate: clampedEnd,
  }
}

export function formatCustomDateDisplay(isoDate: string): string {
  if (!isoDate) return ""
  const [year, month, day] = isoDate.split("-")
  return `${day}-${month}-${year}`
}

export function getPeriodModeLabel(mode: EnergyPeriodMode): string {
  switch (mode) {
    case "this_day":
      return "This Day"
    case "this_week":
      return "This Week"
    case "this_month":
      return "This Month"
    case "this_year":
      return "This Year"
    case "custom":
      return "Custom Period"
  }
}
