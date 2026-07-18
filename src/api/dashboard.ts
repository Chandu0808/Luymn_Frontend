import type { DashboardHomeResponse, EnergyPeriodSelection } from "../types/energy"
import type { EnergyScopeSelection } from "../types/floor"
import { getScopeQueryParams } from "../types/floor"
import { getDefaultPeriod, isCustomPeriodComplete, toEnergyApiTimeParams } from "../lib/energyPeriod"
import { getCached, setCached } from "../lib/apiCache"
import { fetchFloorOptions } from "./floors"
import { authGet } from "./client"

const DASHBOARD_HOME_CACHE_KEY = "home-dashboard"

export async function fetchDashboardHomeCached(): Promise<DashboardHomeResponse> {
  const cached = getCached<DashboardHomeResponse>(DASHBOARD_HOME_CACHE_KEY)
  if (cached) return cached

  const data = await fetchDashboardHome()
  setCached(DASHBOARD_HOME_CACHE_KEY, data, 60_000)
  return data
}

export interface AreaSizeAndLoadResponse {
  status: string
  floors: {
    floor_id: number
    floor_name: string
    area_sqft: number
    area_sqm: number
    area_load: number
    tree?: AreaSizeAndLoadTreeNode[]
  }[]
  total: {
    total_area_sqft: number
    total_area_sqm: number
    total_area_load: number
  }
}

export interface AreaSizeAndLoadTreeNode {
  area_id?: number
  area_code?: number | string
  name?: string
  area_sqft?: number
  area_sqm?: number
  area_load?: number
  children?: AreaSizeAndLoadTreeNode[]
}

export interface DashboardGreetingStats {
  floorCount: number
  sqftLabel: string
  connectedLoadLabel: string
}

function formatSqft(value: number): string {
  return Math.round(value).toLocaleString("en-US")
}

function formatConnectedLoadFromWatts(watts: number): string {
  const kw = watts / 1000
  if (kw >= 100 || Math.abs(kw - Math.round(kw)) < 0.05) {
    return `${Math.round(kw)} kW`
  }
  return `${kw.toFixed(1)} kW`
}

export async function fetchDashboardHome(): Promise<DashboardHomeResponse> {
  return authGet<DashboardHomeResponse>("/home/dashboard")
}

export async function fetchAreaSizeAndLoad(): Promise<AreaSizeAndLoadResponse | null> {
  try {
    const response = await authGet<AreaSizeAndLoadResponse>("/area/size_and_load")
    if (response.status === "failed") return null
    if (response.total || response.floors?.length) return response
    return response.status === "success" ? response : null
  } catch {
    return null
  }
}

interface LightPowerDensitySummary {
  status?: string
  total_area_sqft?: number
}

async function fetchTotalSqftFromLightPowerDensity(): Promise<number | null> {
  try {
    const response = await authGet<LightPowerDensitySummary>("/dashboard/light_power_density")
    if (response.status === "failed") return null
    const sqft = response.total_area_sqft
    return sqft != null && sqft > 0 ? sqft : null
  } catch {
    return null
  }
}

export function mapDashboardGreetingStats(
  home: DashboardHomeResponse | null,
  sizeAndLoad: AreaSizeAndLoadResponse | null,
  floorOptionsCount = 0,
  sqftFallback: number | null = null,
): DashboardGreetingStats {
  const floorCount = Math.max(
    home?.floors?.count ?? 0,
    sizeAndLoad?.floors?.length ?? 0,
    floorOptionsCount,
  )

  let totalSqft = sizeAndLoad?.total?.total_area_sqft
  if ((totalSqft == null || totalSqft <= 0) && sqftFallback != null) {
    totalSqft = sqftFallback
  }
  const sqftLabel =
    totalSqft != null && totalSqft > 0 ? formatSqft(totalSqft) : "—"

  const totalLoadWatts = sizeAndLoad?.total?.total_area_load
  let connectedLoadLabel = "—"
  if (totalLoadWatts != null && totalLoadWatts > 0) {
    connectedLoadLabel = formatConnectedLoadFromWatts(totalLoadWatts)
  } else if (home?.energy) {
    const connectedKw =
      (home.energy.consumption_kw ?? 0) + (home.energy.savings_kw ?? 0)
    if (connectedKw > 0) {
      connectedLoadLabel = formatConnectedLoadFromWatts(connectedKw * 1000)
    }
  }

  return { floorCount, sqftLabel, connectedLoadLabel }
}

export async function fetchDashboardGreetingStats(): Promise<DashboardGreetingStats> {
  const { home, sizeAndLoad, floors, sqftFallback } = await fetchDashboardGreetingInputs()
  return mapDashboardGreetingStats(home, sizeAndLoad, floors.length, sqftFallback)
}

export async function fetchDashboardGreetingInputs(): Promise<{
  home: DashboardHomeResponse | null
  sizeAndLoad: AreaSizeAndLoadResponse | null
  floors: Awaited<ReturnType<typeof fetchFloorOptions>>
  sqftFallback: number | null
}> {
  const [home, sizeAndLoad, floors, sqftFallback] = await Promise.all([
    fetchDashboardHomeCached().catch(() => null),
    fetchAreaSizeAndLoad(),
    fetchFloorOptions().catch(() => []),
    fetchTotalSqftFromLightPowerDensity(),
  ])

  return { home, sizeAndLoad, floors, sqftFallback }
}

export function mapDashboardSpaceUtilizationPercent(
  response: DashboardHomeResponse,
): number | null {
  const occupiedPercent = response.space_utilization?.occupied_percent
  if (occupiedPercent === undefined || occupiedPercent === null) {
    return null
  }

  return Math.round(occupiedPercent)
}

interface SpaceUtilizationApiResponse {
  status: string
  message?: string
  utilized_area?: { name: string; occupied: number }[]
}

function mapSpaceUtilizationPercent(response: SpaceUtilizationApiResponse): number | null {
  if (response.status === "failed") return null
  const areas = response.utilized_area ?? []
  if (areas.length === 0) return null
  const total = areas.reduce((sum, area) => sum + area.occupied, 0)
  return Math.round(total / areas.length)
}

export async function fetchSpaceUtilizationPercent(
  period: EnergyPeriodSelection,
  scope: EnergyScopeSelection = { type: "all" },
): Promise<number | null> {
  if (!isCustomPeriodComplete(period)) return null

  try {
    const response = await authGet<SpaceUtilizationApiResponse>(
      "/dashboard/space_utilization_per",
      {
        ...toEnergyApiTimeParams(period),
        ...getScopeQueryParams(scope),
      },
    )

    return mapSpaceUtilizationPercent(response)
  } catch {
    return null
  }
}

export async function fetchOverviewSpaceUtilizationPercent(
  period: EnergyPeriodSelection = getDefaultPeriod("this_day"),
  scope: EnergyScopeSelection = { type: "all" },
): Promise<number | null> {
  const fromUtilizationApi = await fetchSpaceUtilizationPercent(period, scope)
  if (fromUtilizationApi != null) return fromUtilizationApi

  try {
    const home = await fetchDashboardHomeCached()
    return mapDashboardSpaceUtilizationPercent(home)
  } catch {
    return null
  }
}
