import type { EnergyTimeRange } from "../types/energy"

const YEAR_LABEL = /^([A-Za-z]{3})-\d+$/
const WEEK_LABEL = /^([A-Za-z]{3}) \d+$/
const MONTH_SLASH_LABEL = /^\d{1,2}\/\d{1,2}$/
const MONTH_DAY_LABEL = /^\d{1,2}$/
const HOUR_LABEL = /^\d{2}:\d{2}/

const DAY_HOUR_LABELS = ["00", "02", "04", "06", "08", "10", "12", "14", "16", "18", "20", "22", "24"] as const
const WEEK_DAY_LABELS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"] as const
const YEAR_MONTH_LABELS = [
  "Jan",
  "Feb",
  "Mar",
  "Apr",
  "May",
  "Jun",
  "Jul",
  "Aug",
  "Sep",
  "Oct",
  "Nov",
  "Dec",
  "Jan",
] as const

export interface ChartXAxisLabel {
  /** Position along the plot area, 0 = left edge, 1 = right edge */
  fraction: number
  label: string
}

export function pickEvenlySpacedLabels(
  xAxis: string[],
  targetCount: number,
): { index: number; label: string }[] {
  if (xAxis.length === 0) return []
  if (xAxis.length <= targetCount) {
    return xAxis.map((label, index) => ({ index, label }))
  }

  const labels: { index: number; label: string }[] = []
  const step = (xAxis.length - 1) / (targetCount - 1)
  for (let position = 0; position < targetCount; position += 1) {
    const index = Math.round(position * step)
    labels.push({ index, label: xAxis[index] })
  }
  return labels
}

function fixedSpanLabels(tickLabels: readonly string[]): ChartXAxisLabel[] {
  if (tickLabels.length === 0) return []
  if (tickLabels.length === 1) {
    return [{ fraction: 0, label: tickLabels[0] }]
  }
  return tickLabels.map((label, position) => ({
    fraction: position / (tickLabels.length - 1),
    label,
  }))
}

export function detectChartTimeRangeFromXAxis(xAxis: string[]): EnergyTimeRange | null {
  if (xAxis.length === 0) return null
  if (xAxis.some((label) => YEAR_LABEL.test(label.trim()))) return "this_year"
  if (xAxis.some((label) => WEEK_LABEL.test(label.trim()))) return "this_week"
  if (xAxis.some((label) => MONTH_SLASH_LABEL.test(label.trim()))) return "this_month"
  if (xAxis.some((label) => HOUR_LABEL.test(label.trim()))) return "this_day"
  if (xAxis.length > 7 && xAxis.every((label) => MONTH_DAY_LABEL.test(label.trim()))) {
    return "this_month"
  }
  return null
}

export function resolveChartTimeRange(
  xAxis: string[],
  timeRange: EnergyTimeRange,
): EnergyTimeRange {
  return detectChartTimeRangeFromXAxis(xAxis) ?? timeRange
}

export function formatYearAxisLabel(label: string): string {
  const match = label.trim().match(YEAR_LABEL)
  return match ? match[1] : label
}

export function formatWeekAxisLabel(label: string): string {
  const match = label.trim().match(WEEK_LABEL)
  return match ? match[1] : label
}

export function formatMonthDayLabel(label: string): string {
  const slashMatch = label.trim().match(/^(\d{1,2})\/\d{1,2}/)
  if (slashMatch) return slashMatch[1].padStart(2, "0")

  const dayMatch = label.trim().match(/^(\d{1,2})$/)
  if (dayMatch) return dayMatch[1].padStart(2, "0")

  return label
}

export function formatXAxisTickLabel(label: string, timeRange: EnergyTimeRange): string {
  const trimmed = label.trim()
  if (timeRange === "this_year" || YEAR_LABEL.test(trimmed)) {
    return formatYearAxisLabel(trimmed)
  }
  if (timeRange === "this_week" || WEEK_LABEL.test(trimmed)) {
    return formatWeekAxisLabel(trimmed)
  }
  if (timeRange === "this_month" || MONTH_SLASH_LABEL.test(trimmed) || MONTH_DAY_LABEL.test(trimmed)) {
    return formatMonthDayLabel(trimmed)
  }
  return trimmed
}

function getMonthTickLabels(xAxis: string[]): string[] {
  let maxDay = 30
  for (const label of xAxis) {
    const parsed = Number.parseInt(formatMonthDayLabel(label), 10)
    if (Number.isFinite(parsed) && parsed > maxDay) {
      maxDay = parsed
    }
  }
  maxDay = Math.max(maxDay, xAxis.length)

  if (xAxis.length >= 28) {
    return Array.from({ length: maxDay }, (_, index) => String(index + 1).padStart(2, "0"))
  }

  return Array.from({ length: maxDay }, (_, index) => String(index + 1).padStart(2, "0"))
}

export function getHourLabels(_xAxis: string[]): ChartXAxisLabel[] {
  return fixedSpanLabels(DAY_HOUR_LABELS)
}

export function getWeekDayLabels(_xAxis: string[]): ChartXAxisLabel[] {
  return fixedSpanLabels(WEEK_DAY_LABELS)
}

export function getMonthDayLabels(xAxis: string[]): ChartXAxisLabel[] {
  return fixedSpanLabels(getMonthTickLabels(xAxis))
}

export function getYearMonthLabels(_xAxis: string[]): ChartXAxisLabel[] {
  return fixedSpanLabels(YEAR_MONTH_LABELS)
}

export function getChartXAxisLabels(
  xAxis: string[],
  timeRange: EnergyTimeRange,
): ChartXAxisLabel[] {
  if (xAxis.length === 0) return []

  const effectiveRange = detectChartTimeRangeFromXAxis(xAxis) ?? timeRange

  switch (effectiveRange) {
    case "this_day":
      return getHourLabels(xAxis)
    case "this_week":
      return getWeekDayLabels(xAxis)
    case "this_month":
      return getMonthDayLabels(xAxis)
    case "this_year":
      return getYearMonthLabels(xAxis)
    default:
      if (xAxis.some((label) => WEEK_LABEL.test(label.trim()))) {
        return getWeekDayLabels(xAxis)
      }
      if (xAxis.some((label) => MONTH_SLASH_LABEL.test(label.trim()))) {
        return getMonthDayLabels(xAxis)
      }
      if (xAxis.some((label) => YEAR_LABEL.test(label.trim()))) {
        return getYearMonthLabels(xAxis)
      }
      if (xAxis.some((label) => label.includes(":"))) {
        return getHourLabels(xAxis)
      }
      return fixedSpanLabels(
        pickEvenlySpacedLabels(xAxis, Math.min(8, xAxis.length)).map(({ label }) =>
          formatXAxisTickLabel(label, timeRange),
        ),
      )
  }
}

export function fractionToChartX(
  fraction: number,
  chartWidth: number,
  paddingLeft: number,
  paddingRight: number,
): number {
  const innerWidth = chartWidth - paddingLeft - paddingRight
  return paddingLeft + fraction * innerWidth
}

export function getEnergyChartXAxisTitle(timeRange: EnergyTimeRange): string {
  switch (timeRange) {
    case "this_day":
      return "Time (hrs)"
    case "this_week":
      return "Time (week)"
    case "this_month":
      return "Time (month)"
    case "this_year":
      return "Time (year)"
    default:
      return "Time"
  }
}

export function getOccupancyChartXAxisTitle(timeRange: EnergyTimeRange): string {
  switch (timeRange) {
    case "this_day":
      return "Occupancy Time (day)"
    case "this_week":
      return "Occupancy Time (week)"
    case "this_month":
      return "Occupancy Time (month)"
    case "this_year":
      return "Occupancy Time (year)"
    default:
      return "Occupancy Time"
  }
}

export function getNiceYScale(
  dataMax: number,
  emptyScale?: { yMax: number; yTicks: number[] },
): { yMax: number; yTicks: number[] } {
  if (dataMax <= 0) {
    return emptyScale ?? { yMax: 100, yTicks: [0, 20, 40, 60, 80, 100] }
  }

  const roughStep = dataMax / 5
  const niceStep = getNiceYStep(roughStep)
  const yMax = Math.ceil(dataMax / niceStep) * niceStep
  const yTicks: number[] = []

  for (let value = 0; value <= yMax + niceStep / 2; value += niceStep) {
    yTicks.push(Number(value.toFixed(10)))
  }

  return { yMax, yTicks }
}

function getNiceYStep(roughStep: number): number {
  if (roughStep <= 0.05) return 0.05
  if (roughStep <= 0.1) return 0.1
  if (roughStep <= 0.2) return 0.2
  if (roughStep <= 0.25) return 0.25
  if (roughStep <= 0.5) return 0.5
  if (roughStep <= 1) return 1

  const magnitude = 10 ** Math.floor(Math.log10(roughStep))
  const normalized = roughStep / magnitude
  if (normalized <= 1) return magnitude
  if (normalized <= 2) return 2 * magnitude
  if (normalized <= 5) return 5 * magnitude
  return 10 * magnitude
}

export function formatYTickLabel(value: number): string {
  if (Number.isInteger(value)) return String(value)
  if (value < 1) return value.toFixed(2).replace(/\.?0+$/, "")
  return value.toFixed(1).replace(/\.0$/, "")
}
