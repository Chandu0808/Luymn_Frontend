import { formatAlertTitle } from "../api/alerts"
import { matchesLegacyLocationSearch, normalizeApiLocation } from "./alertSearch"
import type { AlertFocusState, SystemAlertRow } from "../types/alert"

function normalizeMatchText(value: string | null | undefined): string {
  return (value ?? "").trim().toLowerCase()
}

function optionalFieldMatches(
  rowValue: string | null | undefined,
  targetValue: string,
): boolean {
  if (!targetValue) return true
  return normalizeMatchText(rowValue) === targetValue
}

export function findMatchingAlertIndex(
  rows: SystemAlertRow[],
  focus: AlertFocusState,
): number {
  const targetLocation = normalizeMatchText(focus.location)
  const targetAreaName = normalizeMatchText(focus.areaName)
  const targetType = normalizeMatchText(
    focus.alertType ? formatAlertTitle(focus.alertType) : "",
  )
  const targetRawType = normalizeMatchText(focus.alertType)
  const targetDevice = normalizeMatchText(focus.deviceName)
  const targetSerial = normalizeMatchText(focus.serialNo)
  const targetTime = normalizeMatchText(focus.reportedTime ?? focus.time)

  if (targetLocation) {
    const strictMatch = rows.findIndex((row) => {
      const location = normalizeMatchText(row.location)
      if (location !== targetLocation) return false
      if (
        targetType &&
        normalizeMatchText(row.alertType) !== targetType &&
        normalizeMatchText(row.alertType) !== targetRawType
      ) {
        return false
      }
      if (!optionalFieldMatches(row.deviceName, targetDevice)) return false
      if (!optionalFieldMatches(row.serialNo, targetSerial)) return false
      if (!optionalFieldMatches(row.reportedAtRaw, targetTime)) return false
      return true
    })
    if (strictMatch >= 0) return strictMatch

    const locationMatch = rows.findIndex(
      (row) => normalizeMatchText(row.location) === targetLocation,
    )
    if (locationMatch >= 0) return locationMatch
  }

  if (targetAreaName) {
    return rows.findIndex((row) =>
      matchesLegacyLocationSearch(normalizeApiLocation(row.location), focus.areaName),
    )
  }

  return -1
}
