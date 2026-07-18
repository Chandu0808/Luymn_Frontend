import type { ActiveAlertApiItem } from "./alert"

export type EnergyTimeRange = "this_day" | "this_week" | "this_month" | "this_year" | "custom"

export type EnergyPeriodMode = Exclude<EnergyTimeRange, never>

export interface EnergyPeriodSelection {
  mode: EnergyPeriodMode
  startDate: string
  endDate: string
}

export type EnergyChartTab = "Today" | "Week" | "Month" | "Year"

export type EnergyTrendMode = "Consumption" | "Savings"

export interface UnifiedEnergyResponse {
  status: string
  "chart-type": string
  "x-axis": string[]
  consumption: (number | string)[]
  savings: (number | string)[]
  max_limit: number
  unit: string
  consumption_peak: { value: number | string; time: string }
  consumption_min: { value: number | string; time: string }
}

export interface EnergyGraphApiResponse {
  status: string
  message?: string
  "x-axis": string[]
  "y-axis": Record<string, (number | string | null)[]>
  unit: string
  max_limit: number
  widget_title?: string
}

export interface EnergyChartSeries {
  xAxis: string[]
  consumption: (number | null)[]
  savings: (number | null)[]
  baseline: (number | null)[]
  maxLimit: number
  unit: string
  peakTime: string
  peakConsumption: number | null
  peakBaseline: number | null
  minTime: string
  minConsumption: number | null
  multiSeries?: Record<
    string,
    {
      consumption: (number | null)[]
      savings: (number | null)[]
    }
  >
}

export interface TodayEnergyMetric {
  percent: number
  saved: number
  using: number
  unit: string
}

export interface StrategyApiResponse {
  status: string
  message?: string
  data?: Record<string, number | string>
  values?: Record<string, number | string>
}

export const STRATEGY_LABEL_ORDER = [
  "Sensors",
  "Consumption",
  "Personal Control",
  "Schedule",
  "GUI",
  "Tuning",
] as const

const STRATEGY_KEY_ALIASES: Record<string, string> = {
  Keypad: "Personal Control",
}

export function normalizeStrategyKey(key: string): string {
  return STRATEGY_KEY_ALIASES[key] ?? key
}

export interface DonutSegment {
  label: string
  subLabel?: string
  value: number
  percentage: number
  color: string
  unit?: string
}

export interface AreaGroupApiResponse {
  status: string
  message?: string
  special_area_groups?: {
    name: string
    actual_energy: string
    consumption_percentage: string
  }[]
  unit?: string
  widget_title?: string
}

export interface LightPowerDensityResponse {
  status: string
  message?: string
  wh_per_sqft?: number | string
  wh_per_sqm?: number | string
  watt_per_sqft?: number | string
  watt_per_sqm?: number | string
  total_area_sqft?: number | string
  total_area_sqm?: number | string
}

export interface PeakMinConsumptionResponse {
  status: string
  message?: string
  peak: { value: number | string; time: string | null }
  min: { value: number | string; time: string | null }
  widget_title?: string
}

export interface DashboardSpaceUtilization {
  occupied_count: number
  unoccupied_count: number
  occupied_percent: number
  unoccupied_percent: number
}

export interface DashboardHomeResponse {
  floors: { count: number }
  energy: {
    consumption_kw: number
    savings_kw: number
    savings_percent: number
  } | null
  alerts?: {
    total: number
    top_5: ActiveAlertApiItem[]
  }
  space_utilization?: DashboardSpaceUtilization
  schedule?: {
    next?: {
      name: string
      time: string
      date: string
    } | null
  }
}

export interface EnergyTabData {
  strategySegments: DonutSegment[]
  strategyCenterPercent: number
  areaGroupSegments: DonutSegment[]
  areaGroupTotalLabel: string
  lightPowerDensity: LightPowerDensityResponse | null
  peakMin: PeakMinConsumptionResponse | null
  chart: EnergyChartSeries
  floorCount: number
}

export const ENERGY_TIME_RANGE_OPTIONS: { label: string; value: EnergyPeriodMode }[] = [
  { label: "This Day", value: "this_day" },
  { label: "This Week", value: "this_week" },
  { label: "This Month", value: "this_month" },
  { label: "This Year", value: "this_year" },
  { label: "Custom Period", value: "custom" },
]

export const ENERGY_TIME_RANGE_SUBTITLE: Record<EnergyTimeRange, string> = {
  this_day: "Today",
  this_week: "This week",
  this_month: "This month",
  this_year: "This year",
  custom: "Custom period",
}

export const STRATEGY_COLORS: Record<string, string> = {
  Sensors: "#E86868",
  Consumption: "#6E74DB",
  "Personal Control": "#5BA6F0",
  Schedule: "#F0B429",
  GUI: "#58C4DD",
  Tuning: "#9B6ED8",
}

export const AREA_GROUP_COLORS = [
  "#F97316",
  "#EF4444",
  "#EC4899",
  "#8B5CF6",
  "#3B5BA9",
  "#5B8DEF",
  "#22D3EE",
  "#22C55E",
  "#78716C",
  "#F59E0B",
  "#14B8A6",
  "#6366F1",
]
