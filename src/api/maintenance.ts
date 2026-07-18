import { getStoredToken } from "../lib/authSession"
import { getApiBaseUrl } from "./config"

export type MaintenanceDeviceType =
  | "devices"
  | "keypad"
  | "sensors"
  | "drivers"
  | "others"
  | "awn_rf"
  | "awn_occ"
  | "occupancy_mode"

export interface MaintenanceDeviceOption {
  value: MaintenanceDeviceType
  label: string
}

export const MAINTENANCE_DEVICE_OPTIONS: MaintenanceDeviceOption[] = [
  { value: "devices", label: "Devices" },
  { value: "keypad", label: "Keypad" },
  { value: "sensors", label: "Sensors" },
  { value: "drivers", label: "Drivers" },
  { value: "awn_rf", label: "AWN RF" },
  { value: "awn_occ", label: "AWN OCC" },
  { value: "others", label: "Others" },
  { value: "occupancy_mode", label: "Occupancy Mode" },
]

export const MAINTENANCE_DEVICE_CATEGORY_OPTIONS = MAINTENANCE_DEVICE_OPTIONS.filter(
  (option) => option.value !== "occupancy_mode",
)

interface MaintenanceReportResponse {
  status: "success" | "partial" | "error"
  processors_not_responding?: string[]
  filename?: string | null
  csv?: string | null
  message?: string
}

export interface MaintenanceDownloadResult {
  filename: string
  warning?: string
}

function triggerCsvDownload(csv: string, filename: string) {
  const blob = new Blob([csv], { type: "text/csv;charset=utf-8" })
  const objectUrl = URL.createObjectURL(blob)
  const anchor = document.createElement("a")
  anchor.href = objectUrl
  anchor.download = filename
  document.body.appendChild(anchor)
  anchor.click()
  anchor.remove()
  URL.revokeObjectURL(objectUrl)
}

function parseErrorMessage(body: unknown, fallback: string): string {
  if (!body || typeof body !== "object") return fallback

  const record = body as {
    detail?: string | { message?: string }
    message?: string
  }

  if (typeof record.detail === "string") return record.detail
  if (record.detail && typeof record.detail === "object" && record.detail.message) {
    return record.detail.message
  }
  if (record.message) return record.message

  return fallback
}

export function validateMaintenanceReportTypes(types: MaintenanceDeviceType[]): string | null {
  if (types.length === 0) {
    return "Select at least one device category or Occupancy Mode."
  }

  const hasOccupancyMode = types.includes("occupancy_mode")
  if (hasOccupancyMode && types.length > 1) {
    return "Occupancy Mode cannot be combined with device categories."
  }

  return null
}

export async function downloadMaintenanceReport(
  types: MaintenanceDeviceType[],
): Promise<MaintenanceDownloadResult> {
  const validationError = validateMaintenanceReportTypes(types)
  if (validationError) {
    throw new Error(validationError)
  }

  const token = getStoredToken()
  if (!token) {
    throw new Error("Not authenticated")
  }

  const response = await fetch(`${getApiBaseUrl()}/settings/maintenance`, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${token}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({ types }),
  })

  if (!response.ok) {
    let detail = `Request failed (${response.status})`
    try {
      detail = parseErrorMessage(await response.json(), detail)
    } catch {
      // ignore non-JSON error bodies
    }
    throw new Error(detail)
  }

  const data = (await response.json()) as MaintenanceReportResponse

  if (data.status === "error" || !data.csv) {
    throw new Error(data.message || "Maintenance report request failed")
  }

  const filename =
    data.filename?.trim() || `maintenance_report_${types.slice().sort().join("_")}.csv`
  triggerCsvDownload(data.csv, filename)

  const warning =
    data.status === "partial" && data.processors_not_responding?.length
      ? `Report generated with partial data. Processors not responding: ${data.processors_not_responding.join(", ")}`
      : undefined

  return { filename, warning }
}
