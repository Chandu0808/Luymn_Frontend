import type { EnergyPeriodSelection } from "../types/energy"
import type { EnergyScopeSelection } from "../types/floor"
import { getScopeQueryParams } from "../types/floor"
import { getCached, setCached } from "../lib/apiCache"
import { buildDashboardQueryKey } from "../lib/dashboardQueryKey"
import { toEnergyApiTimeParams } from "../lib/energyPeriod"
import type {
  SpaceAreaGroupItem,
  SpaceAreaItem,
  SpaceOccupancyChart,
  SpacePeakMinData,
  SpaceTabData,
} from "../types/space"
import { authGet } from "./client"
import { getApiBaseUrl } from "./config"
import { getStoredToken } from "../lib/authSession"

/** GET /dashboard/occupancy_by_group */
interface OccupancyByGroupRow {
  area_group_id: number
  area_group_name: string
  total_occupied?: number
  total_possible?: number
  occupied_percentage?: number
  unoccupied_percentage?: number
}

interface OccupancyByGroupApiResponse {
  status?: string
  message?: string
  data?: OccupancyByGroupRow[]
  widget_title?: string
}

/** GET /dashboard/space_utilization_per */
interface SpaceUtilizationPerApiResponse {
  status?: string
  message?: string
  utilized_area?: { name: string; occupied: number }[]
  widget_title?: string
}

/** GET /dashboard/peak_min_occupancy */
interface PeakMinOccupancyApiResponse {
  status?: string
  message?: string
  peak?: { value: number | string | null; time: string | null }
  min?: { value: number | string | null; time: string | null }
  widget_title?: string
}

/** GET /dashboard/instant_occupancy_count */
interface InstantOccupancyCountApiResponse {
  status?: string
  message?: string
  "x-axis"?: string[]
  "y-axis"?: Record<string, (number | string | null)[]>
  max_limit?: number
  unit?: string
  widget_title?: string
}

const EMPTY_CHART: SpaceOccupancyChart = {
  xAxis: [],
  values: [],
  baseline: [],
  maxLimit: 100,
  peakValue: null,
  peakTime: "",
}

const EMPTY_PEAK_MIN: SpacePeakMinData = {
  peak: { value: null, time: null },
  average: null,
  min: { value: null, time: null },
}

export function getSpaceTabCacheKey(
  period: EnergyPeriodSelection,
  scope: EnergyScopeSelection,
): string {
  return buildDashboardQueryKey("space-tab", period, scope)
}

export function getCachedSpaceTabData(
  period: EnergyPeriodSelection,
  scope: EnergyScopeSelection,
): SpaceTabData | null {
  return getCached<SpaceTabData>(getSpaceTabCacheKey(period, scope))
}

function cacheSpaceTabData(
  period: EnergyPeriodSelection,
  scope: EnergyScopeSelection,
  data: SpaceTabData,
): void {
  setCached(getSpaceTabCacheKey(period, scope), data, 90_000)
}

export function cacheSpaceTabDataFromParts(
  period: EnergyPeriodSelection,
  scope: EnergyScopeSelection,
  data: SpaceTabData,
): void {
  cacheSpaceTabData(period, scope, data)
}

export function buildSpaceQueryParams(
  period: EnergyPeriodSelection,
  scope: EnergyScopeSelection,
): Record<string, string | number | number[]> {
  return {
    ...toEnergyApiTimeParams(period),
    ...getScopeQueryParams(scope),
  }
}

function buildExportSearchParams(
  period: EnergyPeriodSelection,
  scope: EnergyScopeSelection,
): URLSearchParams {
  const params = buildSpaceQueryParams(period, scope)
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

function isApiFailed(status: string | undefined): boolean {
  return status?.toLowerCase() === "failed"
}

function parseNumber(value: number | string | null | undefined): number | null {
  if (value === null || value === undefined) return null
  const parsed = Number(value)
  return Number.isFinite(parsed) ? parsed : null
}

function roundPercent(value: number): number {
  return Math.round(value * 100) / 100
}

function extractOccupancySeries(
  yAxis: Record<string, (number | string | null)[]> | undefined,
): (number | null)[] {
  if (!yAxis || Object.keys(yAxis).length === 0) return []

  if (yAxis.data) {
    return yAxis.data.map((value) => parseNumber(value))
  }

  if (yAxis["Combined Areas"]) {
    return yAxis["Combined Areas"].map((value) => parseNumber(value))
  }

  const keys = Object.keys(yAxis)
  const length = yAxis[keys[0]]?.length ?? 0
  const combined: (number | null)[] = []

  for (let index = 0; index < length; index += 1) {
    let total = 0
    let count = 0

    keys.forEach((key) => {
      const value = parseNumber(yAxis[key]?.[index] ?? null)
      if (value !== null) {
        total += value
        count += 1
      }
    })

    combined.push(count > 0 ? Math.round(total) : null)
  }

  return combined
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

function computeSeriesAverage(values: (number | null)[]): number | null {
  const validValues = values.filter((value): value is number => value !== null)
  if (validValues.length === 0) return null
  return Math.round(validValues.reduce((sum, value) => sum + value, 0) / validValues.length)
}

export function mapOccupancyByGroupResponse(
  response: OccupancyByGroupApiResponse | null | undefined,
): SpaceAreaGroupItem[] {
  if (!response || isApiFailed(response.status)) return []

  const rows = response.data ?? []
  return rows
    .map((row) => {
      if (row.occupied_percentage !== undefined && row.occupied_percentage !== null) {
        const occupiedPercent = roundPercent(Number(row.occupied_percentage) || 0)
        const unoccupiedPercent =
          row.unoccupied_percentage !== undefined && row.unoccupied_percentage !== null
            ? roundPercent(Number(row.unoccupied_percentage) || 0)
            : roundPercent(100 - occupiedPercent)

        return {
          id: row.area_group_id,
          name: row.area_group_name,
          occupiedPercent,
          unoccupiedPercent,
        }
      }

      const total = row.total_possible || 0
      const occupiedPercent = total > 0 ? roundPercent(((row.total_occupied || 0) / total) * 100) : 0

      return {
        id: row.area_group_id,
        name: row.area_group_name,
        occupiedPercent,
        unoccupiedPercent: roundPercent(100 - occupiedPercent),
      }
    })
    .sort((left, right) => right.occupiedPercent - left.occupiedPercent)
}

export function mapSpaceUtilizationPerResponse(
  response: SpaceUtilizationPerApiResponse | null | undefined,
): SpaceAreaItem[] {
  if (!response || isApiFailed(response.status)) return []

  const areas = response.utilized_area ?? []
  return [...areas]
    .sort((left, right) => right.occupied - left.occupied)
    .map((area, index) => ({
      rank: index + 1,
      name: area.name,
      percent: roundPercent(area.occupied),
    }))
}

export function mapInstantOccupancyCountResponse(
  response: InstantOccupancyCountApiResponse | null | undefined,
): SpaceOccupancyChart {
  if (!response || isApiFailed(response.status)) return { ...EMPTY_CHART }

  const xAxis = response["x-axis"] ?? []
  const values = extractOccupancySeries(response["y-axis"])
  const average = computeSeriesAverage(values)
  const baseline = values.map(() => average)
  const { peakValue, peakTime } = findSeriesPeakMin(values, xAxis)
  const dataMax = Math.max(
    response.max_limit ?? 0,
    peakValue ?? 0,
    average ?? 0,
    ...values.filter((value): value is number => value !== null),
    0,
  )

  return {
    xAxis,
    values,
    baseline,
    maxLimit: dataMax > 0 ? dataMax : 100,
    peakValue,
    peakTime,
  }
}

export function mapPeakMinOccupancyResponse(
  peakResponse: PeakMinOccupancyApiResponse | null | undefined,
  chart: SpaceOccupancyChart,
): SpacePeakMinData {
  const chartPeakMin = findSeriesPeakMin(chart.values, chart.xAxis)
  const average = computeSeriesAverage(chart.values)

  if (!peakResponse || isApiFailed(peakResponse.status)) {
    return {
      peak: { value: chartPeakMin.peakValue, time: chartPeakMin.peakTime || null },
      average,
      min: { value: chartPeakMin.minValue, time: chartPeakMin.minTime || null },
    }
  }

  const peakValue = parseNumber(peakResponse.peak?.value ?? null)
  const minValue = parseNumber(peakResponse.min?.value ?? null)

  return {
    peak: {
      value: peakValue ?? chartPeakMin.peakValue,
      time: peakResponse.peak?.time ?? chartPeakMin.peakTime ?? null,
    },
    average,
    min: {
      value: minValue ?? chartPeakMin.minValue,
      time: peakResponse.min?.time ?? chartPeakMin.minTime ?? null,
    },
  }
}

async function fetchSpaceEndpoint<T>(
  path: string,
  queryParams: Record<string, string | number | number[]>,
): Promise<T | null> {
  try {
    return await authGet<T>(path, queryParams)
  } catch {
    return null
  }
}

export async function fetchSpaceAreaGroups(
  period: EnergyPeriodSelection,
  scope: EnergyScopeSelection = { type: "all" },
): Promise<SpaceAreaGroupItem[]> {
  const response = await fetchSpaceEndpoint<OccupancyByGroupApiResponse>(
    "/dashboard/occupancy_by_group",
    buildSpaceQueryParams(period, scope),
  )
  return mapOccupancyByGroupResponse(response)
}

export async function fetchSpaceAreas(
  period: EnergyPeriodSelection,
  scope: EnergyScopeSelection = { type: "all" },
): Promise<SpaceAreaItem[]> {
  const response = await fetchSpaceEndpoint<SpaceUtilizationPerApiResponse>(
    "/dashboard/space_utilization_per",
    buildSpaceQueryParams(period, scope),
  )
  return mapSpaceUtilizationPerResponse(response)
}

export async function fetchSpaceOccupancyChart(
  period: EnergyPeriodSelection,
  scope: EnergyScopeSelection = { type: "all" },
): Promise<SpaceOccupancyChart> {
  const response = await fetchSpaceEndpoint<InstantOccupancyCountApiResponse>(
    "/dashboard/instant_occupancy_count",
    buildSpaceQueryParams(period, scope),
  )
  return mapInstantOccupancyCountResponse(response)
}

export async function fetchSpacePeakMin(
  period: EnergyPeriodSelection,
  scope: EnergyScopeSelection = { type: "all" },
  chart: SpaceOccupancyChart,
): Promise<SpacePeakMinData> {
  const response = await fetchSpaceEndpoint<PeakMinOccupancyApiResponse>(
    "/dashboard/peak_min_occupancy",
    buildSpaceQueryParams(period, scope),
  )
  return mapPeakMinOccupancyResponse(response, chart)
}

export async function fetchSpaceTabData(
  period: EnergyPeriodSelection,
  scope: EnergyScopeSelection = { type: "all" },
): Promise<SpaceTabData> {
  const queryParams = buildSpaceQueryParams(period, scope)

  const [groupResponse, areaResponse, peakResponse, chartResponse] = await Promise.all([
    fetchSpaceEndpoint<OccupancyByGroupApiResponse>("/dashboard/occupancy_by_group", queryParams),
    fetchSpaceEndpoint<SpaceUtilizationPerApiResponse>(
      "/dashboard/space_utilization_per",
      queryParams,
    ),
    fetchSpaceEndpoint<PeakMinOccupancyApiResponse>("/dashboard/peak_min_occupancy", queryParams),
    fetchSpaceEndpoint<InstantOccupancyCountApiResponse>(
      "/dashboard/instant_occupancy_count",
      queryParams,
    ),
  ])

  const chart = mapInstantOccupancyCountResponse(chartResponse)

  const data: SpaceTabData = {
    areaGroups: mapOccupancyByGroupResponse(groupResponse),
    areas: mapSpaceUtilizationPerResponse(areaResponse),
    peakMin: mapPeakMinOccupancyResponse(peakResponse, chart),
    chart,
  }

  cacheSpaceTabData(period, scope, data)
  return data
}

export { EMPTY_CHART, EMPTY_PEAK_MIN }

type SpaceExportTarget = "areaGroups" | "areas" | "occupancyTrend"

const SPACE_EXPORT_PATHS: Record<
  SpaceExportTarget,
  { download: string; email: string; fallbackFilename: string }
> = {
  areaGroups: {
    download: "/exports/occupancy_by_group/download",
    email: "/exports/occupancy_by_group/email",
    fallbackFilename: "utilization_by_area_group.csv",
  },
  areas: {
    download: "/exports/space_utilization_per/download",
    email: "/exports/space_utilization_per/email",
    fallbackFilename: "space_utilization_per.csv",
  },
  occupancyTrend: {
    download: "/exports/instant_occupancy_count/download",
    email: "/exports/instant_occupancy_count/email",
    fallbackFilename: "instant_occupancy_count.csv",
  },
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

async function downloadSpaceExport(
  target: SpaceExportTarget,
  period: EnergyPeriodSelection,
  scope: EnergyScopeSelection,
): Promise<void> {
  const token = getStoredToken()
  if (!token) throw new Error("Not authenticated")

  const { download, fallbackFilename } = SPACE_EXPORT_PATHS[target]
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

async function emailSpaceExport(
  target: SpaceExportTarget,
  period: EnergyPeriodSelection,
  scope: EnergyScopeSelection,
): Promise<void> {
  const token = getStoredToken()
  if (!token) throw new Error("Not authenticated")

  const { email } = SPACE_EXPORT_PATHS[target]
  const searchParams = buildExportSearchParams(period, scope)

  const response = await fetch(`${getApiBaseUrl()}${email}?${searchParams.toString()}`, {
    method: "POST",
    headers: { Authorization: `Bearer ${token}` },
  })

  if (!response.ok) {
    throw new Error(await parseExportError(response))
  }
}

export async function downloadSpaceAreaGroupsCsv(
  period: EnergyPeriodSelection,
  scope: EnergyScopeSelection = { type: "all" },
): Promise<void> {
  await downloadSpaceExport("areaGroups", period, scope)
}

export async function emailSpaceAreaGroupsCsv(
  period: EnergyPeriodSelection,
  scope: EnergyScopeSelection = { type: "all" },
): Promise<void> {
  await emailSpaceExport("areaGroups", period, scope)
}

export async function downloadSpaceAreasCsv(
  period: EnergyPeriodSelection,
  scope: EnergyScopeSelection = { type: "all" },
): Promise<void> {
  await downloadSpaceExport("areas", period, scope)
}

export async function emailSpaceAreasCsv(
  period: EnergyPeriodSelection,
  scope: EnergyScopeSelection = { type: "all" },
): Promise<void> {
  await emailSpaceExport("areas", period, scope)
}

export async function downloadSpaceOccupancyTrendCsv(
  period: EnergyPeriodSelection,
  scope: EnergyScopeSelection = { type: "all" },
): Promise<void> {
  await downloadSpaceExport("occupancyTrend", period, scope)
}

export async function emailSpaceOccupancyTrendCsv(
  period: EnergyPeriodSelection,
  scope: EnergyScopeSelection = { type: "all" },
): Promise<void> {
  await emailSpaceExport("occupancyTrend", period, scope)
}
