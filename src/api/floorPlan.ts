import { authGet } from "./client"
import { getFloorImageUrl } from "./floors"
import { clearCached, getCached, setCached } from "../lib/apiCache"
import type {
  FloorPlanArea,
  FloorPlanBoundary,
  FloorPlanCoordinate,
  FloorPlanData,
  FloorPlanFloorOption,
  FloorPlanViewMode,
  FofpConfigSnapshot,
  FofpLivePosition,
} from "../types/floorPlan"
import { DEFAULT_FLOOR_PLAN_BOUNDARY } from "../types/floorPlan"

interface FloorListApiItem {
  id: number
  floor_name: string
  floor_image: string | null
}

interface ApiCoordinateRing {
  x: number
  y: number
}

interface ApiAreaBase {
  id: number
  name: string
  code: string
  "co-ordinates"?: ApiCoordinateRing[][]
  coordinates?: ApiCoordinateRing[][]
}

interface ApiFofpPosition {
  area_id?: number | null
  zone_id?: number | null
  zone_name?: string | null
  x?: number | null
  y?: number | null
  marker_shape?: string | null
  shape_size?: number | null
  shape_size_x?: number | null
  shape_size_y?: number | null
  placement_source?: string | null
  light_status?: boolean | string | null
  light_level?: number | null
  driver_alert?: boolean | null
  driver_alert_type?: string | null
}

interface ApiFofpConfig {
  shape?: string | null
  marker_size?: number | null
  marker_color?: string | null
}

interface ApiStatusResponse {
  status: string
  floor_plan?: string | null
  fofp_enabled?: boolean | null
  fofp_config?: ApiFofpConfig | null
  boundary_values?: {
    x_left: number
    x_right: number
    y_top: number
    y_bottom: number
  }
  x_left?: number | null
  x_right?: number | null
  y_top?: number | null
  y_bottom?: number | null
  areas?: (ApiAreaBase & {
    light_status?: boolean | string | null
    light_level?: number | null
    occupancy_status?: string | null
    load_percentage?: number | null
  })[]
  fofp_positions?: ApiFofpPosition[]
}

export function parseLightLevel(value: unknown): number {
  if (typeof value === "number" && Number.isFinite(value)) return Math.max(0, value)
  if (typeof value === "string" && value.trim() !== "") {
    const parsed = Number(value)
    if (Number.isFinite(parsed)) return Math.max(0, parsed)
  }
  return 0
}

export function normalizeLightStatus(
  lightStatus: unknown,
  lightLevel?: number | null,
): "on" | "off" | null {
  const level = parseLightLevel(lightLevel)

  if (typeof lightStatus === "boolean") {
    return lightStatus ? "on" : "off"
  }

  if (typeof lightStatus === "number") {
    if (lightStatus > 0) return "on"
    if (lightStatus === 0) return "off"
    return null
  }

  if (typeof lightStatus === "string") {
    const value = lightStatus.trim().toLowerCase()
    if (value === "on" || value === "true") return "on"
    if (value === "off" || value === "false") return "off"
  }

  if (level > 0) return "on"

  return null
}

export function normalizeOccupancyStatus(value: unknown): string | null {
  if (value == null) return null
  if (typeof value !== "string") return null
  const trimmed = value.trim()
  if (!trimmed || trimmed.toLowerCase() === "unknown") return null

  const lower = trimmed.toLowerCase()
  if (lower.includes("unoccupied") || lower === "vacant" || lower === "empty") {
    return "Unoccupied"
  }
  if (lower.includes("occupied")) return "Occupied"
  return trimmed
}

export function getOccupancyDisplayStatus(
  area: FloorPlanArea,
): "occupied" | "unoccupied" | null {
  const status = area.occupancyStatus?.toLowerCase() ?? ""
  if (status.includes("unoccupied") || status === "vacant" || status === "empty") {
    return "unoccupied"
  }
  if (status.includes("occupied")) return "occupied"
  return null
}

export function parseLoadPercentage(value: unknown): number | null {
  if (typeof value === "number" && Number.isFinite(value)) return value
  if (typeof value === "string" && value.trim() !== "") {
    const parsed = Number(value)
    if (Number.isFinite(parsed)) return parsed
  }
  return null
}

export function getEnergyLoadTier(area: FloorPlanArea): "high" | "medium" | "low" | "none" {
  const load = area.loadPercentage
  if (load == null) return "none"
  if (load >= 75) return "high"
  if (load >= 40) return "medium"
  if (load > 0) return "low"
  return "none"
}

function mapCoordinates(area: ApiAreaBase): FloorPlanCoordinate[][] {
  const raw = area["co-ordinates"] ?? area.coordinates
  if (!raw?.length) return []

  const first = raw[0]
  if (Array.isArray(first)) {
    return (raw as ApiCoordinateRing[][]).map((ring) =>
      ring.map((point) => ({ x: Number(point.x), y: Number(point.y) })),
    )
  }

  if (first && typeof first === "object" && "x" in first && "y" in first) {
    return [
      (raw as unknown as ApiCoordinateRing[]).map((point) => ({
        x: Number(point.x),
        y: Number(point.y),
      })),
    ]
  }

  return []
}

function isValidBoundary(bounds: FloorPlanBoundary): boolean {
  return bounds.xRight > bounds.xLeft && bounds.yBottom > bounds.yTop
}

function mapBoundary(response: ApiStatusResponse): FloorPlanBoundary {
  const bounds = response.boundary_values
  if (bounds) {
    const mapped = {
      xLeft: bounds.x_left,
      xRight: bounds.x_right,
      yTop: bounds.y_top,
      yBottom: bounds.y_bottom,
    }
    if (isValidBoundary(mapped)) return mapped
  }

  if (
    response.x_left != null &&
    response.x_right != null &&
    response.y_top != null &&
    response.y_bottom != null
  ) {
    const mapped = {
      xLeft: response.x_left,
      xRight: response.x_right,
      yTop: response.y_top,
      yBottom: response.y_bottom,
    }
    if (isValidBoundary(mapped)) return mapped
  }

  let xLeft = Infinity
  let xRight = -Infinity
  let yTop = Infinity
  let yBottom = -Infinity

  for (const area of response.areas ?? []) {
    const rings = area["co-ordinates"] ?? area.coordinates ?? []
    for (const ring of rings) {
      for (const point of ring) {
        xLeft = Math.min(xLeft, point.x)
        xRight = Math.max(xRight, point.x)
        yTop = Math.min(yTop, point.y)
        yBottom = Math.max(yBottom, point.y)
      }
    }
  }

  if (!Number.isFinite(xLeft)) {
    return { ...DEFAULT_FLOOR_PLAN_BOUNDARY }
  }

  return { xLeft, xRight, yTop, yBottom }
}

function mergeFofpLightStatus(
  areas: FloorPlanArea[],
  positions: ApiFofpPosition[] | undefined,
): FloorPlanArea[] {
  if (!positions?.length) return areas

  const statusByArea = new Map<number, ApiFofpPosition[]>()
  for (const position of positions) {
    if (position.area_id == null) continue
    const existing = statusByArea.get(position.area_id) ?? []
    existing.push(position)
    statusByArea.set(position.area_id, existing)
  }

  if (statusByArea.size === 0) return areas

  return areas.map((area) => {
    if (area.lightStatus !== null) return area

    const fofpList = statusByArea.get(area.id)
    if (!fofpList?.length) return area

    let resolved: "on" | "off" | null = null
    let maxLevel = area.lightLevel

    for (const fofp of fofpList) {
      const lightLevel = parseLightLevel(fofp.light_level)
      maxLevel = Math.max(maxLevel, lightLevel)
      const status = normalizeLightStatus(fofp.light_status, lightLevel)
      if (status === "on") {
        resolved = "on"
        break
      }
      if (status === "off") resolved = "off"
    }

    return {
      ...area,
      lightLevel: maxLevel,
      lightStatus: resolved,
    }
  })
}

function mapAreas(response: ApiStatusResponse, mode: FloorPlanViewMode): FloorPlanArea[] {
  const areas = (response.areas ?? []).map((area) => {
    const lightLevel = parseLightLevel(area.light_level)

    return {
      id: area.id,
      name: area.name,
      code: area.code,
      coordinates: mapCoordinates(area),
      lightStatus: normalizeLightStatus(area.light_status, lightLevel),
      lightLevel,
      occupancyStatus: normalizeOccupancyStatus(area.occupancy_status),
      loadPercentage: parseLoadPercentage(area.load_percentage),
    }
  })

  if (mode === "light") {
    return mergeFofpLightStatus(areas, response.fofp_positions)
  }

  return areas
}

function mapFofpConfig(config: ApiFofpConfig | null | undefined): FofpConfigSnapshot | null {
  if (!config) return null
  return {
    shape: config.shape?.trim() || "circle",
    marker_size: Number(config.marker_size) > 0 ? Number(config.marker_size) : 5,
    marker_color: config.marker_color?.trim() || "#4fb0b0",
  }
}

function mapFofpPositions(positions: ApiFofpPosition[] | undefined): FofpLivePosition[] {
  if (!positions?.length) return []

  return positions
    .filter(
      (position) =>
        position.zone_id != null &&
        position.area_id != null &&
        Number.isFinite(position.x) &&
        Number.isFinite(position.y),
    )
    .map((position) => ({
      zone_id: Number(position.zone_id),
      area_id: Number(position.area_id),
      zone_name: position.zone_name ?? null,
      x: Number(position.x),
      y: Number(position.y),
      marker_shape: position.marker_shape ?? null,
      shape_size: Number(position.shape_size) > 0 ? Number(position.shape_size) : 5,
      shape_size_x: position.shape_size_x ?? null,
      shape_size_y: position.shape_size_y ?? null,
      placement_source: position.placement_source ?? "auto",
      light_level: position.light_level ?? null,
      light_status: position.light_status ?? null,
      driver_alert: position.driver_alert === true,
      driver_alert_type: position.driver_alert_type ?? null,
    }))
}

function parseStatusResponse(response: ApiStatusResponse, mode: FloorPlanViewMode): FloorPlanData {
  const fofpPositions = mapFofpPositions(response.fofp_positions)

  return {
    floorPlanPath: response.floor_plan ?? null,
    boundary: mapBoundary(response),
    areas: mapAreas(response, mode),
    fofpEnabled: response.fofp_enabled === true,
    fofpConfig: mapFofpConfig(response.fofp_config),
    fofpPositions,
  }
}

async function fetchStatus(floorId: number, mode: FloorPlanViewMode): Promise<FloorPlanData> {
  const path =
    mode === "light"
      ? `/floor/light_status?floor_id=${floorId}`
      : mode === "occupancy"
        ? `/floor/occupancy_status?floor_id=${floorId}`
        : `/floor/energy_status?floor_id=${floorId}`

  const response = await authGet<ApiStatusResponse>(path)
  if (response.status !== "success") {
    throw new Error("Unable to load floor plan data")
  }
  return parseStatusResponse(response, mode)
}

const FLOOR_PLAN_FLOORS_CACHE_KEY = "floor-plan:floors"

export function getCachedFloorPlanFloors(): FloorPlanFloorOption[] | null {
  return getCached<FloorPlanFloorOption[]>(FLOOR_PLAN_FLOORS_CACHE_KEY)
}

export function invalidateFloorPlanFloorsCache(): void {
  clearCached(FLOOR_PLAN_FLOORS_CACHE_KEY)
}

export async function fetchFloorPlanFloors(): Promise<FloorPlanFloorOption[]> {
  const floors = await authGet<FloorListApiItem[]>("/floor/list")
  const mapped = floors.map((floor) => ({
    id: floor.id,
    name: floor.floor_name,
    imagePath: floor.floor_image,
  }))
  setCached(FLOOR_PLAN_FLOORS_CACHE_KEY, mapped, 120_000)
  return mapped
}

export async function fetchFloorLightStatus(floorId: number): Promise<FloorPlanData> {
  return fetchStatus(floorId, "light")
}

export async function fetchFloorOccupancyStatus(floorId: number): Promise<FloorPlanData> {
  return fetchStatus(floorId, "occupancy")
}

export async function fetchFloorEnergyStatus(floorId: number): Promise<FloorPlanData> {
  return fetchStatus(floorId, "energy")
}

export function hasValidFloorPlanBoundary(boundary: FloorPlanBoundary): boolean {
  return isValidBoundary(boundary)
}

function mergeStatusAreas(
  areas: FloorPlanArea[],
  statusAreas: FloorPlanArea[],
  mergeFields: (area: FloorPlanArea, updated: FloorPlanArea) => Partial<FloorPlanArea>,
): FloorPlanArea[] {
  if (statusAreas.length === 0) return areas

  const statusById = new Map(statusAreas.map((area) => [area.id, area]))
  if (areas.length === 0) return statusAreas

  const merged = areas.map((area) => {
    const updated = statusById.get(area.id)
    if (!updated) return area

    return {
      ...area,
      ...mergeFields(area, updated),
      coordinates: area.coordinates.length > 0 ? area.coordinates : updated.coordinates,
      name: updated.name || area.name,
      code: updated.code || area.code,
    }
  })

  const existingIds = new Set(areas.map((area) => area.id))
  for (const statusArea of statusAreas) {
    if (!existingIds.has(statusArea.id)) merged.push(statusArea)
  }

  return merged
}

export function mergeLightStatusIntoAreas(
  areas: FloorPlanArea[],
  lightAreas: FloorPlanArea[],
): FloorPlanArea[] {
  return mergeStatusAreas(areas, lightAreas, (_area, updated) => ({
    lightStatus: updated.lightStatus,
    lightLevel: updated.lightLevel,
  }))
}

export function mergeOccupancyStatusIntoAreas(
  areas: FloorPlanArea[],
  occupancyAreas: FloorPlanArea[],
): FloorPlanArea[] {
  return mergeStatusAreas(areas, occupancyAreas, (_area, updated) => ({
    occupancyStatus: updated.occupancyStatus,
  }))
}

export function mergeEnergyStatusIntoAreas(
  areas: FloorPlanArea[],
  energyAreas: FloorPlanArea[],
): FloorPlanArea[] {
  return mergeStatusAreas(areas, energyAreas, (_area, updated) => ({
    loadPercentage: updated.loadPercentage,
  }))
}

export async function fetchFloorStatusByMode(
  floorId: number,
  mode: FloorPlanViewMode,
): Promise<FloorPlanData> {
  if (mode === "light") return fetchFloorLightStatus(floorId)
  if (mode === "occupancy") return fetchFloorOccupancyStatus(floorId)
  return fetchFloorEnergyStatus(floorId)
}

export function mergeStatusIntoAreas(
  areas: FloorPlanArea[],
  statusAreas: FloorPlanArea[],
  mode: FloorPlanViewMode,
): FloorPlanArea[] {
  if (mode === "light") return mergeLightStatusIntoAreas(areas, statusAreas)
  if (mode === "occupancy") return mergeOccupancyStatusIntoAreas(areas, statusAreas)
  return mergeEnergyStatusIntoAreas(areas, statusAreas)
}

export function mergeFloorPlanAreas(
  previous: FloorPlanArea[],
  next: FloorPlanArea[],
): FloorPlanArea[] {
  if (next.length === 0) return previous
  if (previous.length === 0) return next

  const previousById = new Map(previous.map((area) => [area.id, area]))

  return next.map((area) => {
    const prior = previousById.get(area.id)
    if (!prior) return area

    return {
      ...area,
      coordinates: area.coordinates.length > 0 ? area.coordinates : prior.coordinates,
      name: area.name || prior.name,
      code: area.code || prior.code,
    }
  })
}

export function mergeFloorPlanData(
  previous: FloorPlanData | null,
  next: FloorPlanData,
): FloorPlanData {
  if (!previous) return next

  return {
    floorPlanPath: next.floorPlanPath ?? previous.floorPlanPath,
    boundary: isValidBoundary(next.boundary) ? next.boundary : previous.boundary,
    areas: mergeFloorPlanAreas(previous.areas, next.areas),
    notice: next.areas.length > 0 ? (next.notice ?? null) : (next.notice ?? previous.notice ?? null),
    fofpEnabled: next.fofpEnabled ?? previous.fofpEnabled,
    fofpConfig: next.fofpConfig ?? previous.fofpConfig,
    fofpPositions:
      next.fofpPositions != null ? next.fofpPositions : previous.fofpPositions,
  }
}

export async function refreshFloorLightStatus(
  floorId: number,
  currentAreas: FloorPlanArea[],
): Promise<FloorPlanArea[]> {
  const data = await fetchFloorLightStatus(floorId)
  return mergeLightStatusIntoAreas(currentAreas, data.areas)
}

function isRecoverableFloorPlanError(message: string): boolean {
  const lower = message.toLowerCase()
  return (
    lower.includes("no areas on this floor") ||
    lower.includes("no areas found on this floor")
  )
}

function createFallbackFloorPlanData(
  fallbackImagePath: string,
  notice: string,
): FloorPlanData {
  return {
    floorPlanPath: fallbackImagePath,
    boundary: { ...DEFAULT_FLOOR_PLAN_BOUNDARY },
    areas: [],
    notice,
  }
}

interface FloorGetAreaItem {
  area_id: number
  name: string
}

interface FloorGetResponse {
  id: number
  floor_name: string
  floor_image: string | null
  processors?: {
    processor_id: number
    areas?: FloorGetAreaItem[]
  }[]
}

async function fetchFloorAreaNames(floorId: number): Promise<FloorPlanArea[]> {
  try {
    const floor = await authGet<FloorGetResponse>(`/floor/get/${floorId}`)
    const areas: FloorPlanArea[] = []

    for (const processor of floor.processors ?? []) {
      for (const area of processor.areas ?? []) {
        areas.push({
          id: area.area_id,
          name: area.name,
          code: "",
          coordinates: [],
          lightStatus: null,
          lightLevel: 0,
          occupancyStatus: null,
          loadPercentage: null,
        })
      }
    }

    return areas
  } catch {
    return []
  }
}

export async function fetchFloorPlanData(
  floorId: number,
  mode: FloorPlanViewMode,
  fallbackImagePath?: string | null,
): Promise<FloorPlanData> {
  try {
    const data = await fetchStatus(floorId, mode)
    if (!data.floorPlanPath && fallbackImagePath) {
      return { ...data, floorPlanPath: fallbackImagePath }
    }
    return data
  } catch (error) {
    const message =
      error instanceof Error ? error.message : "Unable to load floor plan data"

    if (!fallbackImagePath || !isRecoverableFloorPlanError(message)) {
      throw error instanceof Error ? error : new Error(message)
    }

    const namedAreas = await fetchFloorAreaNames(floorId)
    return {
      ...createFallbackFloorPlanData(fallbackImagePath, message),
      areas: namedAreas,
    }
  }
}

export function getFloorPlanImageUrl(imagePath: string | null): string | null {
  return getFloorImageUrl(imagePath)
}
