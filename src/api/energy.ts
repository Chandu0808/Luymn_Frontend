import {
  AREA_GROUP_COLORS,
  STRATEGY_COLORS,
  type AreaGroupApiResponse,
  type DashboardHomeResponse,
  type DonutSegment,
  type EnergyChartSeries,
  type EnergyGraphApiResponse,
  type EnergyTabData,
  type EnergyPeriodSelection,
  type LightPowerDensityResponse,
  type PeakMinConsumptionResponse,
  normalizeStrategyKey,
  STRATEGY_LABEL_ORDER,
  type StrategyApiResponse,
  type TodayEnergyMetric,
  type UnifiedEnergyResponse,
} from "../types/energy"
import type { EnergyScopeSelection } from "../types/floor"
import { getScopeQueryParams } from "../types/floor"
import { getEffectiveChartTimeRange, isPeriodDayView, toEnergyApiTimeParams } from "../lib/energyPeriod"
import { getCached, setCached } from "../lib/apiCache"
import { buildDashboardQueryKey } from "../lib/dashboardQueryKey"
import { authGet } from "./client"
import { getStoredToken } from "../lib/authSession"
import { getApiBaseUrl } from "./config"

function parseValue(value: number | string | null | undefined): number | null {
  if (value === null || value === undefined || value === "null") return null
  const parsed = Number(value)
  return Number.isFinite(parsed) ? parsed : null
}

function parseEnergyAmount(value: string): number {
  const match = value.match(/[\d.]+/)
  return match ? Number(match[0]) : 0
}

function parsePercentage(value: string): number {
  const match = value.match(/[\d.]+/)
  return match ? Number(match[0]) : 0
}

function convertChartValueToKwh(value: number | null, unit: string): number | null {
  if (value === null) return null
  const normalizedUnit = unit.toLowerCase()
  if (normalizedUnit === "kwh") return value
  if (normalizedUnit === "wh") return value / 1000
  if (normalizedUnit === "mwh") return value * 1000
  return value
}

export function normalizeChartSeriesUnits(series: EnergyChartSeries): EnergyChartSeries {
  const unit = series.unit || "kWh"
  if (unit.toLowerCase() === "kwh") return { ...series, unit: "kWh" }

  const toKwh = (value: number | null) => convertChartValueToKwh(value, unit)

  return {
    ...series,
    consumption: series.consumption.map(toKwh),
    savings: series.savings.map(toKwh),
    baseline: series.baseline.map(toKwh),
    maxLimit: convertChartValueToKwh(series.maxLimit, unit) ?? series.maxLimit,
    unit: "kWh",
    peakConsumption: toKwh(series.peakConsumption),
    peakBaseline: toKwh(series.peakBaseline),
    minConsumption: toKwh(series.minConsumption),
  }
}

export function mapUnifiedEnergyToChart(data: UnifiedEnergyResponse): EnergyChartSeries {
  const consumption = data.consumption.map(parseValue)
  const savings = data.savings.map(parseValue)
  const baseline = data.consumption.map((item, index) => {
    const consumed = parseValue(item)
    const saved = parseValue(data.savings[index])
    if (consumed === null || saved === null) return null
    return consumed + saved
  })

  const peakTime = data.consumption_peak?.time ?? ""
  const peakIndex = data["x-axis"].indexOf(peakTime)
  const minTime = data.consumption_min?.time ?? ""

  return normalizeChartSeriesUnits({
    xAxis: data["x-axis"],
    consumption,
    savings,
    baseline,
    maxLimit: data.max_limit > 0 ? data.max_limit : 100,
    unit: data.unit || "kWh",
    peakTime,
    peakConsumption: parseValue(data.consumption_peak?.value),
    peakBaseline: peakIndex >= 0 ? baseline[peakIndex] : null,
    minTime,
    minConsumption: parseValue(data.consumption_min?.value),
  })
}

type GraphSeriesResult = {
  primary: (number | null)[]
  multiSeries?: Record<string, (number | null)[]>
}

function extractGraphSeries(
  yAxis: Record<string, (number | string | null)[]> | undefined,
): GraphSeriesResult {
  if (!yAxis || Object.keys(yAxis).length === 0) {
    return { primary: [] }
  }

  const keys = Object.keys(yAxis)
  const hasCombinedAreas = Boolean(yAxis["Combined Areas"])
  const areaKeys = keys.filter((key) => key !== "Combined Areas")

  const multiSeries: Record<string, (number | null)[]> = {}
  areaKeys.forEach((key) => {
    multiSeries[key] = yAxis[key].map((value) => parseValue(value))
  })

  if (hasCombinedAreas) {
    return {
      primary: yAxis["Combined Areas"].map((value) => parseValue(value)),
      multiSeries: Object.keys(multiSeries).length > 0 ? multiSeries : undefined,
    }
  }

  if (keys.length === 1) {
    return {
      primary: yAxis[keys[0]].map((value) => parseValue(value)),
    }
  }

  const length = yAxis[keys[0]]?.length ?? 0
  const primary: (number | null)[] = []

  for (let index = 0; index < length; index += 1) {
    let total = 0
    let count = 0

    keys.forEach((key) => {
      const value = multiSeries[key]?.[index] ?? null
      if (value !== null) {
        total += value
        count += 1
      }
    })

    primary.push(count > 0 ? total : null)
  }

  return {
    primary,
    multiSeries,
  }
}

function findSeriesPeakMin(
  values: (number | null)[],
  xAxis: string[],
): {
  peakValue: number | null
  peakTime: string
  minValue: number | null
  minTime: string
} {
  let peakValue: number | null = null
  let peakTime = ""
  let minValue: number | null = null
  let minTime = ""

  values.forEach((value, index) => {
    if (value === null || value === undefined) return

    if (peakValue === null || value > peakValue) {
      peakValue = value
      peakTime = xAxis[index] ?? ""
    }

    if (minValue === null || value < minValue) {
      minValue = value
      minTime = xAxis[index] ?? ""
    }
  })

  return { peakValue, peakTime, minValue, minTime }
}

function buildBaselineSeries(
  consumption: (number | null)[],
  savings: (number | null)[],
): (number | null)[] {
  const length = Math.max(consumption.length, savings.length)
  const baseline: (number | null)[] = []

  for (let index = 0; index < length; index += 1) {
    const consumed = consumption[index] ?? null
    const saved = savings[index] ?? null
    if (consumed === null || saved === null) {
      baseline.push(null)
      continue
    }
    baseline.push(consumed + saved)
  }

  return baseline
}

export async function fetchEnergyTrendChartData(
  period: EnergyPeriodSelection,
  scope: EnergyScopeSelection = { type: "all" },
): Promise<EnergyChartSeries> {
  const params = buildEnergyQueryParams(period, scope)

  const [consumptionRes, savingsRes] = await Promise.all([
    authGet<EnergyGraphApiResponse>("/dashboard/energy_consumption", params),
    authGet<EnergyGraphApiResponse>("/dashboard/energy_savings", params),
  ])

  const hasConsumption = isApiSuccess(consumptionRes.status)
  const hasSavings = isApiSuccess(savingsRes.status)

  if (!hasConsumption && !hasSavings) {
    return fetchUnifiedEnergyData(period, scope)
  }

  const xAxis = hasConsumption ? consumptionRes["x-axis"] : savingsRes["x-axis"]
  const consumptionSeries = hasConsumption
    ? extractGraphSeries(consumptionRes["y-axis"])
    : { primary: xAxis.map(() => null) }
  const savingsSeries = hasSavings
    ? extractGraphSeries(savingsRes["y-axis"])
    : { primary: xAxis.map(() => null) }
  const consumption = consumptionSeries.primary
  const savings = savingsSeries.primary
  const baseline = buildBaselineSeries(consumption, savings)
  const multiSeries =
    consumptionSeries.multiSeries || savingsSeries.multiSeries
      ? Object.fromEntries(
          Array.from(
            new Set([
              ...Object.keys(consumptionSeries.multiSeries ?? {}),
              ...Object.keys(savingsSeries.multiSeries ?? {}),
            ]),
          ).map((key) => [
            key,
            {
              consumption: consumptionSeries.multiSeries?.[key] ?? xAxis.map(() => null),
              savings: savingsSeries.multiSeries?.[key] ?? xAxis.map(() => null),
            },
          ]),
        )
      : undefined
  const { peakValue, peakTime, minValue, minTime } = findSeriesPeakMin(consumption, xAxis)
  const peakIndex = xAxis.indexOf(peakTime)
  const maxLimit = Math.max(
    hasConsumption ? consumptionRes.max_limit : 0,
    hasSavings ? savingsRes.max_limit : 0,
    1,
  )
  const unit = consumptionRes.unit || savingsRes.unit || "kWh"

  return normalizeChartSeriesUnits({
    xAxis,
    consumption,
    savings,
    baseline,
    maxLimit: maxLimit > 0 ? maxLimit : 100,
    unit,
    peakTime,
    peakConsumption: peakValue,
    peakBaseline: peakIndex >= 0 ? baseline[peakIndex] : null,
    minTime,
    minConsumption: minValue,
    multiSeries,
  })
}

function sumSeriesValues(values: (number | null)[]): number {
  return values.reduce<number>((total, value) => total + (value ?? 0), 0)
}

export function mapUnifiedEnergyToTodayMetric(series: EnergyChartSeries): TodayEnergyMetric {
  return mapUnifiedEnergyToPeriodMetric(series)
}

export function mapUnifiedEnergyToPeriodMetric(series: EnergyChartSeries): TodayEnergyMetric {
  const using = sumSeriesValues(series.consumption)
  const saved = sumSeriesValues(series.savings)
  const total = saved + using

  return {
    percent: total > 0 ? Math.round((saved / total) * 100) : 0,
    saved,
    using,
    unit: series.unit,
  }
}

function normalizeStrategyRecord(
  record: Record<string, number | string | undefined> | undefined,
): Record<string, number> {
  if (!record) return {}

  const normalized: Record<string, number> = {}
  for (const [rawKey, rawValue] of Object.entries(record)) {
    const key = normalizeStrategyKey(rawKey)
    const parsed = typeof rawValue === "number" ? rawValue : Number(rawValue)
    if (!Number.isFinite(parsed)) continue
    normalized[key] = (normalized[key] ?? 0) + parsed
  }

  return normalized
}

function mapStrategySegments(response: StrategyApiResponse): {
  segments: DonutSegment[]
  centerPercent: number
} {
  if (response.status !== "success") {
    return { segments: [], centerPercent: 0 }
  }

  const percentages = normalizeStrategyRecord(response.data)
  const valuesWh = normalizeStrategyRecord(response.values)

  const orderedLabels = STRATEGY_LABEL_ORDER.filter(
    (label) => (valuesWh[label] ?? 0) > 0 || (percentages[label] ?? 0) > 0,
  )
  const extraLabels = Object.keys({ ...percentages, ...valuesWh }).filter(
    (label) => !STRATEGY_LABEL_ORDER.includes(label as (typeof STRATEGY_LABEL_ORDER)[number]),
  )
  const labels = [...orderedLabels, ...extraLabels]

  const segments = labels.map((label) => ({
    label,
    value: (valuesWh[label] ?? 0) / 1000,
    percentage: percentages[label] ?? 0,
    color: STRATEGY_COLORS[label] ?? "#94A3B8",
    unit: "kWh",
  }))

  const savingsPercent = labels
    .filter((label) => label !== "Consumption")
    .reduce((sum, label) => sum + (percentages[label] ?? 0), 0)

  return {
    segments,
    centerPercent: Math.round(savingsPercent * 10) / 10,
  }
}

function formatEnergyValue(value: number): string {
  if (Number.isInteger(value) || Math.abs(value - Math.round(value)) < 0.05) {
    return value.toFixed(1)
  }
  return value.toFixed(2)
}

function mapAreaGroupSegments(
  response: AreaGroupApiResponse,
): {
  segments: DonutSegment[]
  totalLabel: string
} {
  if (response.status !== "success") {
    return { segments: [], totalLabel: "0.0 kWh used across 0 area groups" }
  }

  const groups = response.special_area_groups ?? []
  const unit = response.unit || "kWh"

  const segments = groups
    .map((group) => {
      const value = parseEnergyAmount(group.actual_energy)
      const percentage = parsePercentage(group.consumption_percentage)
      return {
        label: group.name,
        value,
        percentage,
        color: "#94A3B8",
        unit,
      }
    })
    .filter((segment) => segment.value > 0 || segment.percentage > 0)
    .sort((a, b) => b.percentage - a.percentage)
    .map((segment, index) => ({
      ...segment,
      color: AREA_GROUP_COLORS[index % AREA_GROUP_COLORS.length],
    }))

  const total = segments.reduce((sum, segment) => sum + segment.value, 0)

  return {
    segments,
    totalLabel: `${formatEnergyValue(total)} ${unit} used across ${segments.length} area groups`,
  }
}

function parseNumericField(value: number | string | null | undefined): number {
  if (value === null || value === undefined) return 0
  const parsed = typeof value === "number" ? value : Number(value)
  return Number.isFinite(parsed) ? parsed : 0
}

function isApiSuccess(status: string | undefined): boolean {
  return status?.toLowerCase() === "success"
}

export function formatPeakMinTimeLabel(time: string | null | undefined): string | null {
  if (!time) return null
  const match = time.match(/(\d{1,2}:\d{2})/)
  return match ? match[1] : time
}

function convertPeakMinValueToKwh(value: number, chart: EnergyChartSeries): number {
  if (value <= 0) return 0
  if (value > 2000) return value / 1000
  if (chart.unit.toLowerCase() === "kwh" && chart.maxLimit <= 100 && value > chart.maxLimit) {
    return value / 1000
  }
  return value
}

export function mapLightPowerDensity(
  response: LightPowerDensityResponse,
): LightPowerDensityResponse | null {
  if (!isApiSuccess(response.status)) return null

  const whPerSqft = parseNumericField(response.wh_per_sqft)
  const whPerSqm = parseNumericField(response.wh_per_sqm)
  const wattPerSqft = parseNumericField(response.watt_per_sqft ?? whPerSqft)
  const wattPerSqm = parseNumericField(response.watt_per_sqm ?? whPerSqm)

  return {
    status: "success",
    wh_per_sqft: whPerSqft,
    wh_per_sqm: whPerSqm,
    watt_per_sqft: wattPerSqft,
    watt_per_sqm: wattPerSqm,
    total_area_sqft: parseNumericField(response.total_area_sqft),
    total_area_sqm: parseNumericField(response.total_area_sqm),
  }
}

export function mapPeakMinConsumption(
  response: PeakMinConsumptionResponse,
  chart: EnergyChartSeries,
  period: EnergyPeriodSelection,
): PeakMinConsumptionResponse | null {
  const hasApiData = isApiSuccess(response.status)
  const effectiveTimeRange = getEffectiveChartTimeRange(period)

  let peakValue = hasApiData ? parseNumericField(response.peak?.value) : 0
  let minValue = hasApiData ? parseNumericField(response.min?.value) : 0
  let peakTime = response.peak?.time ?? null
  let minTime = response.min?.time ?? null

  if (isPeriodDayView(period) || effectiveTimeRange === "this_day") {
    if (chart.peakConsumption !== null && chart.peakConsumption > 0) {
      peakValue = chart.peakConsumption
      peakTime = chart.peakTime || peakTime
    } else if (hasApiData) {
      peakValue = convertPeakMinValueToKwh(peakValue, chart)
    }

    if (chart.minConsumption !== null && chart.minConsumption >= 0 && chart.minTime) {
      minValue = chart.minConsumption
      minTime = chart.minTime || minTime
    } else if (hasApiData) {
      minValue = convertPeakMinValueToKwh(minValue, chart)
    }
  } else if (hasApiData) {
    peakValue = convertPeakMinValueToKwh(peakValue, chart)
    minValue = convertPeakMinValueToKwh(minValue, chart)
  }

  if (!hasApiData && peakValue === 0 && minValue === 0 && !peakTime && !minTime) {
    return null
  }

  return {
    status: "success",
    peak: {
      value: peakValue,
      time: formatPeakMinTimeLabel(peakTime),
    },
    min: {
      value: minValue,
      time: formatPeakMinTimeLabel(minTime),
    },
    widget_title: response.widget_title,
  }
}

function buildEnergyQueryParams(
  period: EnergyPeriodSelection,
  scope: EnergyScopeSelection,
): Record<string, string | number | number[]> {
  return {
    ...toEnergyApiTimeParams(period),
    ...getScopeQueryParams(scope),
  }
}

export async function fetchUnifiedEnergyData(
  period: EnergyPeriodSelection,
  scope: EnergyScopeSelection = { type: "all" },
): Promise<EnergyChartSeries> {
  const data = await authGet<UnifiedEnergyResponse>(
    "/dashboard/unified_energy_consumption_savings_data",
    buildEnergyQueryParams(period, scope),
  )
  return mapUnifiedEnergyToChart(data)
}

export function getCachedEnergyTabData(
  period: EnergyPeriodSelection,
  scope: EnergyScopeSelection = { type: "all" },
): EnergyTabData | null {
  return getCached<EnergyTabData>(buildDashboardQueryKey("energy-tab", period, scope))
}

export async function fetchEnergyTabData(
  period: EnergyPeriodSelection,
  scope: EnergyScopeSelection = { type: "all" },
): Promise<EnergyTabData> {
  const queryParams = buildEnergyQueryParams(period, scope)
  const areaGroupQueryParams = buildEnergyQueryParams(period, { type: "all" })
  const scopeParams = getScopeQueryParams(scope)

  const [strategyRes, areaGroupsRes, lpdRes, peakMinRes, chart, homeRes] =
    await Promise.all([
      authGet<StrategyApiResponse>("/dashboard/saving_by_stratergy", queryParams),
      authGet<AreaGroupApiResponse>("/dashboard/total_consumption/by_group", areaGroupQueryParams),
      authGet<LightPowerDensityResponse>("/dashboard/light_power_density", scopeParams),
      authGet<PeakMinConsumptionResponse>("/dashboard/peak_min_consumption", queryParams),
      fetchEnergyTrendChartData(period, scope),
      authGet<DashboardHomeResponse>("/home/dashboard").catch(() => ({
        floors: { count: 0 },
        energy: null,
      })),
    ])

  const strategy = mapStrategySegments(strategyRes)
  const areaGroups = mapAreaGroupSegments(areaGroupsRes)

  const data: EnergyTabData = {
    strategySegments: strategy.segments,
    strategyCenterPercent: strategy.centerPercent,
    areaGroupSegments: areaGroups.segments,
    areaGroupTotalLabel: areaGroups.totalLabel,
    lightPowerDensity: mapLightPowerDensity(lpdRes),
    peakMin: mapPeakMinConsumption(peakMinRes, chart, period),
    chart,
    floorCount: homeRes.floors?.count ?? 0,
  }

  setCached(buildDashboardQueryKey("energy-tab", period, scope), data, 90_000)
  return data
}

export async function downloadAreaGroupConsumptionCsv(
  period: EnergyPeriodSelection,
  scope: EnergyScopeSelection = { type: "all" },
): Promise<void> {
  await downloadEnergyExport("areaGroups", period, { type: "all" })
}

export async function emailAreaGroupConsumptionCsv(
  period: EnergyPeriodSelection,
  scope: EnergyScopeSelection = { type: "all" },
): Promise<void> {
  await emailEnergyExport("areaGroups", period, { type: "all" })
}

export async function downloadEnergyTrendCsv(
  mode: "Consumption" | "Savings",
  period: EnergyPeriodSelection,
  scope: EnergyScopeSelection = { type: "all" },
): Promise<void> {
  await downloadEnergyExport(mode === "Consumption" ? "energyConsumption" : "energySavings", period, scope)
}

export async function emailEnergyTrendCsv(
  mode: "Consumption" | "Savings",
  period: EnergyPeriodSelection,
  scope: EnergyScopeSelection = { type: "all" },
): Promise<void> {
  await emailEnergyExport(mode === "Consumption" ? "energyConsumption" : "energySavings", period, scope)
}

type EnergyExportTarget = "areaGroups" | "energyConsumption" | "energySavings"

const ENERGY_EXPORT_PATHS: Record<EnergyExportTarget, { download: string; email: string; fallbackFilename: string }> = {
  areaGroups: {
    download: "/exports/total_consumption_by_group/download",
    email: "/exports/total_consumption_by_group/email",
    fallbackFilename: "total_consumption_by_group.csv",
  },
  energyConsumption: {
    download: "/exports/energy_consumption/download",
    email: "/exports/energy_consumption/email",
    fallbackFilename: "energy_consumption.csv",
  },
  energySavings: {
    download: "/exports/energy_savings/download",
    email: "/exports/energy_savings/email",
    fallbackFilename: "energy_savings.csv",
  },
}

function buildExportSearchParams(
  period: EnergyPeriodSelection,
  scope: EnergyScopeSelection,
): URLSearchParams {
  const params = buildEnergyQueryParams(period, scope)
  const searchParams = new URLSearchParams()
  for (const [key, value] of Object.entries(params)) {
    if (Array.isArray(value)) {
      value.forEach((item) => searchParams.append(key, String(item)))
    } else if (value !== undefined && value !== "") {
      searchParams.append(key, String(value))
    }
  }
  return searchParams
}

async function parseExportError(response: Response): Promise<string> {
  let detail = `Request failed (${response.status})`
  try {
    const body = (await response.json()) as { detail?: string | { msg?: string }[] }
    if (typeof body.detail === "string") {
      detail = body.detail
    } else if (Array.isArray(body.detail) && body.detail[0]?.msg) {
      detail = body.detail[0].msg
    }
  } catch {
    // ignore non-JSON error bodies
  }
  return detail
}

async function downloadEnergyExport(
  target: EnergyExportTarget,
  period: EnergyPeriodSelection,
  scope: EnergyScopeSelection,
): Promise<void> {
  const token = getStoredToken()
  if (!token) throw new Error("Not authenticated")

  const { download, fallbackFilename } = ENERGY_EXPORT_PATHS[target]
  const searchParams = buildExportSearchParams(period, scope)

  const response = await fetch(`${getApiBaseUrl()}${download}?${searchParams.toString()}`, {
    headers: { Authorization: `Bearer ${token}` },
  })

  if (!response.ok) {
    throw new Error(await parseExportError(response))
  }

  const blob = await response.blob()
  const disposition = response.headers.get("Content-Disposition") ?? ""
  const filenameMatch = disposition.match(/filename="?([^";]+)"?/)
  const filename = filenameMatch?.[1] ?? fallbackFilename

  const url = URL.createObjectURL(blob)
  const link = document.createElement("a")
  link.href = url
  link.download = filename
  link.click()
  URL.revokeObjectURL(url)
}

async function emailEnergyExport(
  target: EnergyExportTarget,
  period: EnergyPeriodSelection,
  scope: EnergyScopeSelection,
): Promise<void> {
  const token = getStoredToken()
  if (!token) throw new Error("Not authenticated")

  const { email } = ENERGY_EXPORT_PATHS[target]
  const searchParams = buildExportSearchParams(period, scope)

  const response = await fetch(`${getApiBaseUrl()}${email}?${searchParams.toString()}`, {
    method: "POST",
    headers: { Authorization: `Bearer ${token}` },
  })

  if (!response.ok) {
    throw new Error(await parseExportError(response))
  }
}
