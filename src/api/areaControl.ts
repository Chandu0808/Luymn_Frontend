import { authGet, authPost } from "./client"
import type { AreaFullStatus, AreaScene, AreaShadeGroup, AreaZoneStatus, ZoneOnOffAction } from "../types/areaControl"
import type { FloorPlanArea } from "../types/floorPlan"
import { normalizeLightStatus } from "./floorPlan"

interface ZoneUpdateCommand {
  zone_id: number
  zone_type: string
  level?: number
  switched_state?: "On" | "Off"
  fade_time?: string
  delay_time?: string
  kelvin?: number
}

interface ApiStatusBody {
  status?: string
  message?: string
}

interface SceneListResponse extends ApiStatusBody {
  active_scene?: number | null
  area_scenes?: AreaScene[]
}

interface ZoneStatusResponse extends ApiStatusBody {
  zones?: AreaZoneStatus[]
}

function assertApiSuccess(data: ApiStatusBody | undefined, fallbackMessage: string): void {
  if (!data) {
    throw new Error(fallbackMessage)
  }
  if (data.status === "error" || data.status === "failed") {
    throw new Error(data.message ?? fallbackMessage)
  }
}

function lightStatusFromArea(area: FloorPlanArea): string {
  const status = normalizeLightStatus(area.lightStatus, area.lightLevel)
  if (status === "on") return "On"
  if (status === "off") return "Off"
  return "Unknown"
}

function occupancyStatusFromArea(area: FloorPlanArea): string {
  return area.occupancyStatus?.trim() || "Unknown"
}

export function formatAreaCode(code: string | number | null | undefined): string {
  if (code == null) return ""
  const trimmed = String(code).trim()
  if (!trimmed) return ""
  if (trimmed.toUpperCase().startsWith("OS-")) return trimmed.toUpperCase()
  if (/^\d+$/.test(trimmed)) return `OS-${trimmed}`
  return trimmed
}

export function normalizeAreaFullStatus(
  data: Partial<AreaFullStatus> & ApiStatusBody,
  fallback?: FloorPlanArea,
): AreaFullStatus {
  assertApiSuccess(data, "Failed to load area status")

  return {
    status: data.status ?? "success",
    floor_id: data.floor_id ?? 0,
    area_id: data.area_id ?? fallback?.id ?? 0,
    area_name: data.area_name ?? fallback?.name ?? "Area",
    area_code: data.area_code ?? fallback?.code ?? "",
    light_status: data.light_status ?? (fallback ? lightStatusFromArea(fallback) : "Unknown"),
    occupancy_status:
      data.occupancy_status ?? (fallback ? occupancyStatusFromArea(fallback) : "Unknown"),
    active_scene: data.active_scene ?? null,
    area_scenes: Array.isArray(data.area_scenes) ? data.area_scenes : [],
    zones: Array.isArray(data.zones) ? data.zones : [],
    consumption: data.consumption ?? "Unknown",
    savings: data.savings ?? "Unknown",
  }
}

async function fetchSceneList(areaId: number): Promise<SceneListResponse> {
  return authPost<SceneListResponse>("/area/scene_list", { area_id: areaId })
}

async function fetchZoneStatus(areaId: number): Promise<ZoneStatusResponse> {
  return authPost<ZoneStatusResponse>("/area/zone_status", { area_id: areaId })
}

function mapSceneListResponse(data: SceneListResponse | null | undefined): AreaScene[] {
  if (!data || data.status === "error" || data.status === "failed") return []
  return Array.isArray(data.area_scenes) ? data.area_scenes : []
}

function mapZoneStatusResponse(data: ZoneStatusResponse | null | undefined): AreaZoneStatus[] {
  if (!data || data.status === "error" || data.status === "failed") return []
  return Array.isArray(data.zones) ? data.zones : []
}

const fullAreaStatusUnavailable = new Set<number>()

async function fetchAreaStatusFallback(
  areaId: number,
  fallback?: FloorPlanArea,
): Promise<AreaFullStatus> {
  const [sceneResult, zoneResult] = await Promise.allSettled([
    fetchSceneList(areaId),
    fetchZoneStatus(areaId),
  ])

  const sceneData = sceneResult.status === "fulfilled" ? sceneResult.value : null
  const zoneData = zoneResult.status === "fulfilled" ? zoneResult.value : null
  const scenes = mapSceneListResponse(sceneData)
  const zones = mapZoneStatusResponse(zoneData)

  if (scenes.length === 0 && zones.length === 0 && !fallback) {
    throw new Error("Failed to load area controls")
  }

  return normalizeAreaFullStatus(
    {
      status: "success",
      area_id: areaId,
      area_name: fallback?.name,
      area_code: fallback?.code,
      light_status: fallback ? lightStatusFromArea(fallback) : "Unknown",
      occupancy_status: fallback ? occupancyStatusFromArea(fallback) : "Unknown",
      active_scene: sceneData?.active_scene ?? null,
      area_scenes: scenes,
      zones,
      consumption: "Unknown",
      savings: "Unknown",
    },
    fallback,
  )
}

interface ShadeGroupsResponse extends ApiStatusBody {
  zones?: AreaShadeGroup[]
}

function mapShadeGroupsResponse(data: ShadeGroupsResponse | null | undefined): AreaShadeGroup[] {
  if (!data || data.status === "error" || data.status === "failed") return []
  return Array.isArray(data.zones) ? data.zones : []
}

async function fetchShadeGroups(areaId: number): Promise<AreaShadeGroup[]> {
  const data = await authGet<ShadeGroupsResponse>("/area/shade_groups", { area_id: areaId })
  return mapShadeGroupsResponse(data)
}

export function parseShadeLevel(shade: { level?: string }): number {
  const level = shade.level?.trim()
  if (!level) return 50
  const parsed = Number.parseInt(level.replace("%", ""), 10)
  return Number.isFinite(parsed) ? Math.max(0, Math.min(100, parsed)) : 50
}

/** Scenes, zones, and shade groups for schedule/quick-control Add Action modals. */
export async function fetchAreaActionOptionsForSchedule(areaId: number): Promise<{
  scenes: AreaScene[]
  zones: AreaZoneStatus[]
  shadeGroups: AreaShadeGroup[]
}> {
  const [sceneResult, zoneResult, shadeResult] = await Promise.allSettled([
    fetchSceneList(areaId),
    fetchZoneStatus(areaId),
    fetchShadeGroups(areaId),
  ])

  const sceneData = sceneResult.status === "fulfilled" ? sceneResult.value : null
  const zoneData = zoneResult.status === "fulfilled" ? zoneResult.value : null
  const shadeData = shadeResult.status === "fulfilled" ? shadeResult.value : []
  let scenes = mapSceneListResponse(sceneData)
  let zones = mapZoneStatusResponse(zoneData)
  let shadeGroups = shadeData

  if (scenes.length === 0 && zones.length === 0 && shadeGroups.length === 0) {
    try {
      const fullStatus = await fetchAreaFullStatus(areaId)
      scenes = fullStatus.area_scenes
      zones = fullStatus.zones.filter((zone) => mapZoneTypeForApi(zone.type) !== "shade")
      shadeGroups = fullStatus.zones
        .filter((zone) => mapZoneTypeForApi(zone.type) === "shade")
        .map((zone) => ({
          id: zone.id,
          name: zone.name,
          type: zone.type,
          level:
            typeof zone.level === "number"
              ? `${zone.level}%`
              : zone.brightness ?? zone.level?.toString() ?? "50%",
        }))
    } catch {
      // keep empty lists when area control APIs are unavailable
    }
  }

  return { scenes, zones, shadeGroups }
}

interface FloorAreaStatusRow {
  id: number
  occupancy_status?: string | null
  instantaneous_power?: number | null
  instantaneous_max_power?: number | null
}

interface FloorStatusApiResponse extends ApiStatusBody {
  areas?: FloorAreaStatusRow[]
}

function isUnknownValue(value: string | number | null | undefined): boolean {
  if (value == null) return true
  if (typeof value === "string" && (!value.trim() || value.trim().toLowerCase() === "unknown")) {
    return true
  }
  return false
}

function energyFromFloorArea(row: FloorAreaStatusRow): {
  consumption: number | string
  savings: number | string
} {
  const power = row.instantaneous_power
  const maxPower = row.instantaneous_max_power
  if (
    typeof power === "number" &&
    Number.isFinite(power) &&
    typeof maxPower === "number" &&
    Number.isFinite(maxPower)
  ) {
    return {
      consumption: power,
      savings: maxPower - power,
    }
  }
  return { consumption: "Unknown", savings: "Unknown" }
}

async function fetchFloorOccupancyAndEnergy(
  floorId: number,
  areaId: number,
): Promise<{
  occupancy: string | null
  consumption: number | string
  savings: number | string
}> {
  const [occSettled, energySettled] = await Promise.allSettled([
    authGet<FloorStatusApiResponse>("/floor/occupancy_status", { floor_id: floorId }),
    authGet<FloorStatusApiResponse>("/floor/energy_status", { floor_id: floorId }),
  ])

  let occupancy: string | null = null
  let consumption: number | string = "Unknown"
  let savings: number | string = "Unknown"

  if (occSettled.status === "fulfilled" && occSettled.value.status === "success") {
    const row = occSettled.value.areas?.find((entry) => entry.id === areaId)
    if (row?.occupancy_status) {
      occupancy = row.occupancy_status
    }
  }

  if (energySettled.status === "fulfilled" && energySettled.value.status === "success") {
    const row = energySettled.value.areas?.find((entry) => entry.id === areaId)
    if (row) {
      const energy = energyFromFloorArea(row)
      consumption = energy.consumption
      savings = energy.savings
    }
  }

  return { occupancy, consumption, savings }
}

function mergeSupplementalIntoStatus(
  status: AreaFullStatus,
  supplemental: {
    occupancy: string | null
    consumption: number | string
    savings: number | string
  },
  fallback?: FloorPlanArea,
): AreaFullStatus {
  let occupancy_status = status.occupancy_status
  if (isUnknownValue(occupancy_status)) {
    if (supplemental.occupancy) {
      occupancy_status = supplemental.occupancy
    } else if (fallback?.occupancyStatus) {
      occupancy_status = fallback.occupancyStatus
    }
  }

  let consumption = status.consumption
  let savings = status.savings
  if (isUnknownValue(consumption)) {
    consumption = supplemental.consumption
  }
  if (isUnknownValue(savings)) {
    savings = supplemental.savings
  }

  return {
    ...status,
    occupancy_status,
    consumption,
    savings,
  }
}

async function fetchAreaCoreStatus(
  areaId: number,
  fallback?: FloorPlanArea,
): Promise<AreaFullStatus> {
  if (!fullAreaStatusUnavailable.has(areaId)) {
    try {
      return await fetchAreaFullStatus(areaId)
    } catch {
      fullAreaStatusUnavailable.add(areaId)
    }
  }

  return fetchAreaStatusFallback(areaId, fallback)
}

export async function fetchAreaFullStatus(areaId: number): Promise<AreaFullStatus> {
  const data = await authGet<AreaFullStatus>("/area/full_area_status", { area_id: areaId })
  return normalizeAreaFullStatus(data)
}

export async function fetchAreaPanelData(
  areaId: number,
  floorId: number,
  fallback?: FloorPlanArea,
): Promise<AreaFullStatus> {
  const timeoutMs = 20000

  const load = async (): Promise<AreaFullStatus> => {
    const [coreStatus, supplemental] = await Promise.all([
      fetchAreaCoreStatus(areaId, fallback),
      fetchFloorOccupancyAndEnergy(floorId, areaId),
    ])
    return mergeSupplementalIntoStatus(coreStatus, supplemental, fallback)
  }

  let timeoutId: ReturnType<typeof setTimeout> | undefined
  const timeout = new Promise<never>((_, reject) => {
    timeoutId = setTimeout(() => reject(new Error("Area controls request timed out")), timeoutMs)
  })

  try {
    return await Promise.race([load(), timeout])
  } finally {
    if (timeoutId != null) clearTimeout(timeoutId)
  }
}

export async function activateAreaScene(areaId: number, sceneCode: number): Promise<unknown> {
  const result = await authPost<ApiStatusBody>("/area/scene_activate", {
    area_id: areaId,
    scene_code: sceneCode,
  })
  assertApiSuccess(result, "Failed to activate scene")
  return result
}

export async function setAreaZonesOnOff(areaId: number, action: ZoneOnOffAction): Promise<unknown> {
  const result = await authPost<ApiStatusBody>("/area/zone_on-off", {
    area_id: areaId,
    action,
  })
  assertApiSuccess(result, "Failed to update area power")
  return result
}

export async function updateAreaZones(
  areaId: number,
  zones: ZoneUpdateCommand[],
): Promise<unknown> {
  const result = await authPost<ApiStatusBody>("/area/zone_update", { area_id: areaId, zones })
  assertApiSuccess(result, "Failed to update zones")
  return result
}

export function parseZoneLevel(zone: { level?: number | string; brightness?: string; status?: string }): number {
  if (typeof zone.level === "number" && Number.isFinite(zone.level)) {
    return Math.max(0, Math.min(100, Math.round(zone.level)))
  }
  if (typeof zone.level === "string") {
    const parsed = Number.parseInt(zone.level.replace("%", ""), 10)
    if (Number.isFinite(parsed)) return Math.max(0, Math.min(100, parsed))
  }
  if (typeof zone.brightness === "string") {
    const parsed = Number.parseInt(zone.brightness.replace("%", ""), 10)
    if (Number.isFinite(parsed)) return Math.max(0, Math.min(100, parsed))
  }
  if (zone.status?.toLowerCase() === "on") return 100
  if (zone.status?.toLowerCase() === "off") return 0
  return 0
}

export function parseZoneKelvin(zone: { temperature?: string }): number | undefined {
  const temperature = zone.temperature?.trim()
  if (!temperature) return undefined

  const match = temperature.match(/(\d+)/)
  if (!match) return undefined

  const kelvin = Number.parseInt(match[1], 10)
  return Number.isFinite(kelvin) ? kelvin : undefined
}

function normalizeZoneTimingForApi(value: string): string {
  const digits = value.replace(/\D/g, "")
  const seconds = Number.parseInt(digits, 10)
  if (!Number.isFinite(seconds) || seconds <= 0) return "2"
  return String(seconds)
}

export function mapZoneTypeForApi(type: string): string {
  const normalized = type.trim().toLowerCase()
  if (normalized === "switched") return "switched"
  if (normalized === "dimmed" || normalized === "dimmer") return "dimmed"
  if (
    normalized === "whitetune" ||
    normalized === "whitetuning" ||
    normalized === "tuneablewhite" ||
    normalized === "white tune"
  ) {
    return "whitetune"
  }
  if (normalized === "shade") return "shade"
  return "dimmed"
}

export function buildZoneUpdatePayload(
  areaId: number,
  drafts: {
    zoneId: number
    zoneType: string
    level: number
    fadeTime: string
    delayTime: string
    kelvin?: number
  }[],
) {
  const zones: ZoneUpdateCommand[] = drafts.map((draft) => {
    const zoneType = mapZoneTypeForApi(draft.zoneType)
    const command: ZoneUpdateCommand = {
      zone_id: draft.zoneId,
      zone_type: zoneType,
    }

    if (zoneType === "switched") {
      command.switched_state = draft.level > 0 ? "On" : "Off"
      command.level = draft.level > 0 ? 100 : 0
    } else {
      command.level = draft.level
    }

    if (zoneType === "whitetune" && draft.kelvin != null) {
      command.kelvin = draft.kelvin
    }

    const fade = draft.fadeTime.trim()
    const delay = draft.delayTime.trim()
    if (fade) command.fade_time = normalizeZoneTimingForApi(fade)
    if (delay) command.delay_time = normalizeZoneTimingForApi(delay)

    return command
  })

  return { area_id: areaId, zones }
}

export function createInitialPanelStatus(area: FloorPlanArea): AreaFullStatus {
  return {
    status: "success",
    floor_id: 0,
    area_id: area.id,
    area_name: area.name,
    area_code: area.code,
    light_status: lightStatusFromArea(area),
    occupancy_status: occupancyStatusFromArea(area),
    active_scene: null,
    area_scenes: [],
    zones: [],
    consumption: "Unknown",
    savings: "Unknown",
  }
}
