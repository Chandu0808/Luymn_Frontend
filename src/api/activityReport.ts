import { getStoredToken } from "../lib/authSession"
import type {
  ActivityLogEntry,
  ActivityReportQuery,
  ActivityReportType,
} from "../types/activityReport"
import { authGet, authPost } from "./client"
import { getApiBaseUrl } from "./config"

interface ActivityLogApiRow {
  id: number
  activity_type: string
  activity_description: string
  area_name: string | null
  area_code: string | null
  user_id: number | null
  user_name: string | null
  created_at: string
}

interface ActivityReportFailedResponse {
  status: "failed"
  message: string
}

function mapActivityLog(row: ActivityLogApiRow): ActivityLogEntry {
  return {
    id: row.id,
    activityType: row.activity_type,
    activityDescription: row.activity_description,
    areaName: row.area_name,
    areaCode: row.area_code,
    userId: row.user_id,
    userName: row.user_name,
    createdAt: row.created_at,
  }
}

function buildQueryParams(query: ActivityReportQuery): Record<string, string | number | string[]> {
  const params: Record<string, string | number | string[]> = {
    start_date: query.startDate,
    start_time: query.startTime.length === 5 ? `${query.startTime}:00` : query.startTime,
    end_date: query.endDate,
    end_time: query.endTime.length === 5 ? `${query.endTime}:00` : query.endTime,
  }

  if (query.floorIds && query.floorIds.length > 0) {
    params.floor_ids = query.floorIds
  }
  if (query.areaIds && query.areaIds.length > 0) {
    params.area_ids = query.areaIds
  }
  if (query.activityDescription.length > 0) {
    params.activity_description = query.activityDescription
  }

  return params
}

export async function fetchActivityReportLogs(
  query: ActivityReportQuery,
): Promise<ActivityLogEntry[]> {
  const response = await authGet<ActivityLogApiRow[] | ActivityReportFailedResponse>(
    "/activity_report/",
    buildQueryParams(query),
  )

  if (!Array.isArray(response)) {
    throw new Error(response.message || "Failed to load activity report")
  }

  return response.map(mapActivityLog)
}

export async function downloadActivityReportCsv(query: ActivityReportQuery): Promise<void> {
  const token = getStoredToken()
  if (!token) {
    throw new Error("Not authenticated")
  }

  const searchParams = new URLSearchParams()
  const params = buildQueryParams(query)
  for (const [key, value] of Object.entries(params)) {
    if (Array.isArray(value)) {
      value.forEach((item) => searchParams.append(key, String(item)))
    } else {
      searchParams.append(key, String(value))
    }
  }

  const response = await fetch(
    `${getApiBaseUrl()}/activity_report/export/download?${searchParams.toString()}`,
    { headers: { Authorization: `Bearer ${token}` } },
  )

  if (!response.ok) {
    let detail = `Export failed (${response.status})`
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
    throw new Error(detail)
  }

  const blob = await response.blob()
  const disposition = response.headers.get("Content-Disposition") ?? ""
  const filenameMatch = disposition.match(/filename="?([^";]+)"?/)
  const filename = filenameMatch?.[1] ?? "activity_logs.csv"

  const url = URL.createObjectURL(blob)
  const anchor = document.createElement("a")
  anchor.href = url
  anchor.download = filename
  document.body.appendChild(anchor)
  anchor.click()
  anchor.remove()
  URL.revokeObjectURL(url)
}

export async function sendActivityReportEmail(
  query: ActivityReportQuery,
  toEmail: string,
): Promise<void> {
  const params = {
    ...buildQueryParams(query),
    to_email: toEmail,
  }

  const response = await authPost<{ status?: string; message?: string }>(
    "/activity_report/export/send_by_email",
    undefined,
    params,
  )

  if (response?.status === "failed") {
    throw new Error(response.message || "Email sending failed")
  }
}

export async function fetchCurrentUserEmail(): Promise<string | null> {
  const profile = await authGet<{ email?: string }>("/auth/me")
  return profile.email?.trim() || null
}

export function buildActivityQueryFromFilters(input: {
  floorSelections: { floorId: number; areaIds: number[] }[]
  floorAreaCounts: Map<number, number>
  activityTypes: ActivityReportType[]
  startDate: string
  startTime: string
  endDate: string
  endTime: string
}): ActivityReportQuery {
  const floorIds: number[] = []
  const areaIds: number[] = []

  for (const selection of input.floorSelections) {
    const totalOnFloor = input.floorAreaCounts.get(selection.floorId) ?? selection.areaIds.length
    floorIds.push(selection.floorId)
    if (selection.areaIds.length > 0 && selection.areaIds.length < totalOnFloor) {
      areaIds.push(...selection.areaIds)
    }
  }

  return {
    floorIds: floorIds.length > 0 ? [...new Set(floorIds)] : undefined,
    areaIds: areaIds.length > 0 ? [...new Set(areaIds)] : undefined,
    activityDescription: input.activityTypes,
    startDate: input.startDate,
    startTime: input.startTime,
    endDate: input.endDate,
    endTime: input.endTime,
  }
}
