import { authDelete, authGet, authPost, authPut } from "./client"

export interface QuickControlApiItem {
  id: number
  name: string
  creation_mode?: string | null
}

export interface QuickControlDetailsAreaAction {
  type: string
  scene_code?: number
  scene_name?: string
  zone_id?: number | string
  zone_name?: string
  zone_type?: string
  zone_status?: string
  zone_brightness?: string
  zone_temperature?: string
  occupancy_setting?: string
  area_status?: string
  shade_group_id?: number
  shade_group_name?: string
  shade_level?: string
}

export interface QuickControlDetailsArea {
  area_id: number
  area_name?: string
  actions?: QuickControlDetailsAreaAction[]
}

export interface QuickControlDetailsResponse {
  id: number
  name: string
  quick_control_areas: QuickControlDetailsArea[]
}

type MutationResponse = {
  status?: string
  message?: string
  id?: number
}

function assertMutationSuccess(
  response: MutationResponse | undefined,
  fallbackMessage: string,
): void {
  const status = response?.status?.toLowerCase()
  if (status === "failed" || status === "error") {
    throw new Error(response?.message ?? fallbackMessage)
  }
}

export async function fetchQuickControlsList(): Promise<QuickControlApiItem[]> {
  return authGet<QuickControlApiItem[]>("/quick_control/list")
}

export async function fetchQuickControlDetails(
  controlId: number,
): Promise<QuickControlDetailsResponse> {
  return authGet<QuickControlDetailsResponse>(`/quick_control/details/${controlId}`)
}

export async function createQuickControl(payload: Record<string, unknown>): Promise<number> {
  const response = await authPost<MutationResponse>("/quick_control/create", payload)
  assertMutationSuccess(response, "Failed to create quick control")
  return response?.id ?? 0
}

export async function updateQuickControl(
  controlId: number,
  payload: Record<string, unknown>,
): Promise<void> {
  const response = await authPut<MutationResponse>(`/quick_control/update/${controlId}`, payload)
  assertMutationSuccess(response, "Failed to update quick control")
}

export async function triggerQuickControl(controlId: number): Promise<void> {
  await authPost(`/quick_control/trigger/${controlId}`)
}

export async function deleteQuickControl(controlId: number): Promise<void> {
  await authDelete(`/quick_control/delete/${controlId}`)
}
