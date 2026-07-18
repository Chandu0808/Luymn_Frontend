import { authGet, authPost } from "./client"

export type AlertType =
  | "Processor Not Responding"
  | "Device Not Responding"
  | "Ballast Failure"
  | "Lamp Failure"
  | "Other Warnings"

export const ALERT_TYPES: AlertType[] = [
  "Processor Not Responding",
  "Device Not Responding",
  "Ballast Failure",
  "Lamp Failure",
  "Other Warnings",
]

export interface AlertDisplayToggle {
  alert_type: AlertType | string
  display: boolean
}

export interface AlertsDisplayStatusResponse {
  status: string
  toggles: AlertDisplayToggle[]
}

export interface DisableAlertsRequest {
  alert_type: AlertType | string
  display: boolean
}

export interface DisableAlertsResponse {
  status: string
  alert_type: string
  display: boolean
}

function normalizeTypeKey(type: string): string {
  return type.trim().toLowerCase()
}

export function normalizeAlertToggles(toggles: AlertDisplayToggle[]): AlertDisplayToggle[] {
  const byType = new Map(
    toggles
      .filter((toggle) => toggle?.alert_type != null)
      .map((toggle) => [normalizeTypeKey(String(toggle.alert_type)), toggle]),
  )

  return ALERT_TYPES.map((type) => {
    const found = byType.get(normalizeTypeKey(type))
    return found ?? { alert_type: type, display: true }
  })
}

export async function fetchAlertsDisplayStatus(): Promise<AlertDisplayToggle[]> {
  const response = await authGet<AlertsDisplayStatusResponse>("/settings/alerts_display_status")
  return normalizeAlertToggles(response.toggles ?? [])
}

export async function updateAlertDisplay(
  alertType: AlertType | string,
  display: boolean,
): Promise<DisableAlertsResponse> {
  return authPost<DisableAlertsResponse>("/settings/disable_alerts", {
    alert_type: alertType,
    display,
  } satisfies DisableAlertsRequest)
}
