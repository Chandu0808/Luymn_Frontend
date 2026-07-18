import { authGet, authPost } from "./client"
import type { OccupancyMode, SceneAssignment } from "../types/areaConfiguration"

interface ApiStatusBody {
  status?: string
  message?: string
}

interface OccupancySettingResponse {
  status: string
  area_id: number
  active_mode: string
}

interface DeviceStatusResponse extends ApiStatusBody {
  devices?: { button_id: number; status: string }[]
}

interface SceneStatusResponse extends ApiStatusBody {
  area_id?: number
  scene_id?: number
  /** Backend `/setting/scene_status` returns zone rows as `details`. */
  details?: SceneAssignment[]
  assignments?: SceneAssignment[]
}

function assertApiSuccess(data: ApiStatusBody | undefined, fallbackMessage: string): void {
  if (!data) throw new Error(fallbackMessage)
  if (data.status === "error" || data.status === "failed") {
    throw new Error(data.message ?? fallbackMessage)
  }
}

export function normalizeOccupancyMode(value: string | null | undefined): OccupancyMode {
  const trimmed = (value ?? "").trim()
  if (trimmed === "Disabled") return "Disabled"
  if (trimmed === "Vacancy") return "Vacancy"
  return "Auto"
}

export async function fetchAreaOccupancySetting(areaId: number): Promise<OccupancyMode> {
  const data = await authGet<OccupancySettingResponse>(`/area/occupancy_setting/${areaId}`)
  assertApiSuccess(data, "Failed to load occupancy setting")
  return normalizeOccupancyMode(data.active_mode)
}

export async function updateAreaOccupancySetting(
  areaId: number,
  occupancyMode: OccupancyMode,
): Promise<void> {
  const result = await authPost<ApiStatusBody>("/occupancy/update_setting", {
    area_id: areaId,
    occupancy_mode: occupancyMode,
  })
  assertApiSuccess(result, "Failed to update occupancy setting")
}

export async function fetchDeviceLockStatus(areaId: number): Promise<{
  buttonId: number | null
  unlocked: boolean
}> {
  const data = await authPost<DeviceStatusResponse>("/setting/button_status", { area_id: areaId })
  assertApiSuccess(data, "Failed to load device lock status")
  const device = data.devices?.[0]
  if (!device) {
    return { buttonId: null, unlocked: true }
  }
  return {
    buttonId: device.button_id,
    unlocked: device.status !== "Locked",
  }
}

export async function toggleDeviceLock(areaId: number, buttonId: number): Promise<void> {
  const result = await authPost<ApiStatusBody>("/setting/button_update", {
    area_id: areaId,
    buttoncode: buttonId,
  })
  assertApiSuccess(result, "Failed to update device lock")
}

export async function fetchSceneAssignments(
  areaId: number,
  sceneId: number,
): Promise<SceneAssignment[]> {
  const data = await authPost<SceneStatusResponse>("/setting/scene_status", {
    area_id: areaId,
    scene_id: sceneId,
  })
  assertApiSuccess(data, "Failed to load scene configuration")
  return data.details ?? data.assignments ?? []
}

export function assignmentToSceneZoneDraft(assignment: SceneAssignment): {
  assignmentHref: string
  zoneType: string
  zoneName: string
  level: number
  fadeTime: string
  delayTime: string
  switchedLevel?: string
  kelvin?: number
} {
  const zoneType = assignment.zone_type.toLowerCase()
  const fade = normalizeTimingValue(assignment.FadeTime, "02")
  const delay = normalizeTimingValue(assignment.DelayTime, "02")

  if (zoneType === "switched") {
    const on = (assignment.SwitchedLevel ?? "").toLowerCase() === "on"
    return {
      assignmentHref: assignment.assignment_href,
      zoneType,
      zoneName: assignment.zone_name,
      level: on ? 100 : 0,
      fadeTime: fade,
      delayTime: delay,
      switchedLevel: on ? "On" : "Off",
    }
  }

  const level =
    typeof assignment.Level === "number" && Number.isFinite(assignment.Level)
      ? Math.max(0, Math.min(100, Math.round(assignment.Level)))
      : 0

  return {
    assignmentHref: assignment.assignment_href,
    zoneType,
    zoneName: assignment.zone_name,
    level,
    fadeTime: fade,
    delayTime: delay,
    kelvin: assignment.WhiteTuningLevel?.Kelvin,
  }
}

function normalizeTimingValue(value: string | null | undefined, fallback: string): string {
  if (!value) return fallback
  const digits = value.replace(/\D/g, "")
  if (!digits) return fallback
  return digits.padStart(2, "0").slice(-2)
}

export function buildSceneEditDetails(drafts: {
  assignmentHref: string
  zoneType: string
  level: number
  fadeTime: string
  delayTime: string
  switchedLevel?: string
  kelvin?: number
}[]) {
  return drafts.map((draft) => {
    const zoneType = draft.zoneType.toLowerCase()
    const detail: Record<string, unknown> = {
      zone_type: zoneType,
      assignment_href: draft.assignmentHref,
    }

    if (zoneType === "switched") {
      detail.SwitchedLevel = draft.level > 0 ? "On" : "Off"
      return detail
    }

    detail.Level = draft.level
    detail.FadeTime = draft.fadeTime.includes("s") ? draft.fadeTime : `${draft.fadeTime} s`
    detail.DelayTime = draft.delayTime.includes("s") ? draft.delayTime : `${draft.delayTime} s`

    if (zoneType === "whitetune" && draft.kelvin != null) {
      detail.WhiteTuningLevel = { Kelvin: draft.kelvin }
    }

    return detail
  })
}

export async function editSceneConfiguration(
  areaId: number,
  sceneId: number,
  drafts: Parameters<typeof buildSceneEditDetails>[0],
): Promise<void> {
  const result = await authPost<ApiStatusBody>("/setting/edit", {
    area_id: areaId,
    scene_id: sceneId,
    details: buildSceneEditDetails(drafts),
  })
  assertApiSuccess(result, "Failed to update scene configuration")
}
