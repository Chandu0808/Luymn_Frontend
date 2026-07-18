import { getStoredToken } from "../lib/authSession"
import { authGet, authPost, authPut } from "./client"
import { getApiBaseUrl } from "./config"
import { normalizeOccupancyMode } from "./areaConfiguration"
import type { OccupancyMode } from "../types/areaConfiguration"

interface ApiStatusBody {
  status?: string
  message?: string
}

interface AreaGroupApiItem {
  group_id: number
  name: string
  special: boolean
  areas?: { area_id: number; floor_id: number; name?: string | null }[]
}

interface AreaGroupListResponse {
  special_area_groups?: AreaGroupApiItem[]
  user_area_groups?: AreaGroupApiItem[]
}

interface AreaGroupGetResponse {
  name: string
  special: boolean
  areas: Array<{
    id: number
    name: string
    code?: string | null
    floor_id: number
    floor_name?: string | null
    processor_id?: number | null
  }>
}

interface AreaGroupMutationResponse extends ApiStatusBody {
  group_id?: number
}

interface AreaGroupOccupancySettingResponse extends ApiStatusBody {
  group_id: number
  group_status: string
}

export interface AreaGroupOption {
  id: number
  name: string
  special: boolean
}

export interface AreaGroupSummary {
  id: number
  name: string
  special: boolean
  areas: { id: number; floorId: number; name: string }[]
}

export interface AreaGroupDetails {
  id: number
  name: string
  special: boolean
  areas: Array<{
    id: number
    name: string
    floorId: number
    floorName: string
  }>
}

function assertApiSuccess(data: ApiStatusBody | undefined, fallbackMessage: string): void {
  if (!data) throw new Error(fallbackMessage)
  if (data.status === "error" || data.status === "failed") {
    throw new Error(data.message ?? fallbackMessage)
  }
}

function mapAreaGroupSummary(group: AreaGroupApiItem): AreaGroupSummary {
  return {
    id: group.group_id,
    name: group.name,
    special: group.special,
    areas: (group.areas ?? [])
      .map((area) => ({
        id: area.area_id,
        floorId: area.floor_id,
        name: area.name?.trim() || "Unnamed area",
      }))
      .filter((area) => area.id != null),
  }
}

export async function fetchAreaGroupOptions(): Promise<AreaGroupOption[]> {
  const data = await authGet<AreaGroupListResponse>("/area_group/list")
  const groups = [
    ...(data.user_area_groups ?? []),
    ...(data.special_area_groups ?? []),
  ]

  return groups
    .map((group) => ({
      id: group.group_id,
      name: group.name,
      special: group.special,
    }))
    .sort((a, b) => a.name.localeCompare(b.name))
}

export async function fetchAreaGroupsForSettings(): Promise<{
  specialGroups: AreaGroupSummary[]
  userGroups: AreaGroupSummary[]
}> {
  const data = await authGet<AreaGroupListResponse>("/area_group/list")
  return {
    specialGroups: (data.special_area_groups ?? []).map(mapAreaGroupSummary),
    userGroups: (data.user_area_groups ?? []).map(mapAreaGroupSummary),
  }
}

export async function fetchAreaGroupDetails(groupId: number): Promise<AreaGroupDetails> {
  const data = await authGet<AreaGroupGetResponse>(`/area_group/get/${groupId}`)
  return {
    id: groupId,
    name: data.name,
    special: data.special,
    areas: (data.areas ?? []).map((area) => ({
      id: area.id,
      name: area.name?.trim() || "Unnamed area",
      floorId: area.floor_id,
      floorName: area.floor_name?.trim() || "Unknown floor",
    })),
  }
}

function toAreaGroupPayload(input: {
  name: string
  special: boolean
  floors: Array<{ floorId: number; areaIds: number[] }>
}) {
  return {
    name: input.name,
    special: input.special,
    floors: input.floors.map((floor) => ({
      floor_id: floor.floorId,
      area_ids: floor.areaIds,
    })),
  }
}

export async function createAreaGroup(input: {
  name: string
  special: boolean
  floors: Array<{ floorId: number; areaIds: number[] }>
}): Promise<{ groupId: number; message: string }> {
  const data = await authPost<AreaGroupMutationResponse>(
    "/area_group/create",
    toAreaGroupPayload(input),
  )
  assertApiSuccess(data, "Failed to create area group")
  return {
    groupId: data.group_id ?? 0,
    message: data.message ?? "Area group created successfully",
  }
}

export async function updateAreaGroup(input: {
  groupId: number
  name: string
  special: boolean
  floors: Array<{ floorId: number; areaIds: number[] }>
}): Promise<void> {
  const data = await authPut<AreaGroupMutationResponse>(
    `/area_group/update/${input.groupId}`,
    toAreaGroupPayload(input),
  )
  assertApiSuccess(data, "Failed to update area group")
}

export async function deleteAreaGroup(groupId: number): Promise<string> {
  const token = getStoredToken()
  if (!token) throw new Error("Not authenticated")

  const response = await fetch(`${getApiBaseUrl()}/area_group/delete/${groupId}`, {
    method: "DELETE",
    headers: { Authorization: `Bearer ${token}` },
  })

  let body: ApiStatusBody | { detail?: string } | null = null
  try {
    body = (await response.json()) as ApiStatusBody | { detail?: string }
  } catch {
    body = null
  }

  if (!response.ok) {
    const detail =
      body && "detail" in body && typeof body.detail === "string"
        ? body.detail
        : body && "message" in body && typeof body.message === "string"
          ? body.message
          : `Request failed (${response.status})`
    throw new Error(detail)
  }

  if (body && "status" in body && (body.status === "error" || body.status === "failed")) {
    throw new Error(body.message ?? "Failed to delete area group")
  }

  return body && "message" in body && typeof body.message === "string"
    ? body.message
    : "Area group deleted successfully"
}

interface AreaGroupListItem {
  group_id: number
  name: string
  special: boolean
  areas?: { area_id: number; floor_id: number; name?: string | null }[]
}

export function buildAreaGroupSubLabels(
  groups: AreaGroupListItem[] | undefined,
): Map<string, string> {
  const map = new Map<string, string>()
  if (!groups) return map

  for (const group of groups) {
    const areaNames = (group.areas ?? [])
      .map((area) => area.name?.trim())
      .filter((name): name is string => Boolean(name))

    if (areaNames.length > 0) {
      map.set(group.name, areaNames.join(" "))
    }
  }

  return map
}

export async function fetchSpecialAreaGroupSubLabels(): Promise<Map<string, string>> {
  const data = await authGet<AreaGroupListResponse>("/area_group/list")
  return buildAreaGroupSubLabels(data.special_area_groups)
}

export async function fetchAreaGroupOccupancySetting(groupId: number): Promise<OccupancyMode> {
  const data = await authGet<AreaGroupOccupancySettingResponse>(
    `/area_group/occupancy_setting/${groupId}`,
  )
  assertApiSuccess(data, "Failed to load area group occupancy setting")

  if (data.group_status === "Mixed" || data.group_status === "Unknown") {
    return "Auto"
  }

  return normalizeOccupancyMode(data.group_status)
}

export async function updateAreaGroupOccupancySetting(
  groupId: number,
  occupancyMode: OccupancyMode,
): Promise<void> {
  const result = await authPost<ApiStatusBody>("/area_group/update_setting", {
    area_id: groupId,
    occupancy_mode: occupancyMode,
  })
  assertApiSuccess(result, "Failed to update occupancy setting")
}
