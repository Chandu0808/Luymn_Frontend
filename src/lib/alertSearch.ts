import type { ActiveAlertApiItem, SystemAlertRow } from "../types/alert"
import type { FloorOption } from "../types/floor"

export function normalizeAlertSearchValue(value: string): string {
  return value
    .toLowerCase()
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[''`]/g, "")
    .replace(/[/\-_,.:&()+[\]]+/g, " ")
    .replace(/\s+/g, " ")
    .trim()
}

export function normalizeApiLocation(
  location: string | null | undefined,
): string | null {
  if (!location) return null
  const trimmed = location.trim()
  if (!trimmed || trimmed === "-" || trimmed === "—") return null
  return trimmed
}

export function toSearchableString(value: string | null | undefined): string | null {
  if (value == null) return null
  const text = String(value).trim()
  if (!text || text === "—" || text === "-") return null
  return text
}

function collectLocationPathSegments(
  ...values: Array<string | null | undefined>
): string[] {
  const segments = new Set<string>()

  for (const value of values) {
    const text = toSearchableString(value)
    if (!text) continue

    for (const segment of text.split("/")) {
      const trimmed = segment.trim()
      if (trimmed) segments.add(trimmed)
    }
  }

  return [...segments]
}

function addSearchTerm(terms: Set<string>, value: string | null | undefined) {
  const text = toSearchableString(value)
  if (text) terms.add(text)
}

function compactAlphanumeric(value: string): string {
  return value.toLowerCase().replace(/[^a-z0-9]/g, "")
}

function addDeviceAndSerialTerms(terms: Set<string>, value: string | null | undefined) {
  const text = toSearchableString(value)
  if (!text) return

  terms.add(text)
  const compact = compactAlphanumeric(text)
  if (compact) terms.add(compact)
}

export function matchesDeviceSearch(
  deviceName: string | null | undefined,
  query: string,
): boolean {
  const text = toSearchableString(deviceName)
  if (!text) return false

  const normalizedQuery = normalizeAlertSearchValue(query)
  if (!normalizedQuery) return true

  const normalizedDevice = normalizeAlertSearchValue(text)
  if (matchesNormalizedHaystack(normalizedDevice, normalizedQuery)) {
    return true
  }

  const compactDevice = compactAlphanumeric(text)
  const compactQuery = compactAlphanumeric(query)
  if (compactQuery.length >= 1 && compactDevice.includes(compactQuery)) {
    return true
  }

  return text.toLowerCase() === query.trim().toLowerCase()
}

export function matchesSerialSearch(
  serialNo: string | null | undefined,
  query: string,
): boolean {
  const text = toSearchableString(serialNo)
  if (!text) return false

  const normalizedQuery = normalizeAlertSearchValue(query)
  if (!normalizedQuery) return true

  const normalizedSerial = normalizeAlertSearchValue(text)
  if (matchesNormalizedHaystack(normalizedSerial, normalizedQuery)) {
    return true
  }

  const compactSerial = compactAlphanumeric(text)
  const compactQuery = compactAlphanumeric(query)
  if (compactQuery.length >= 2 && compactSerial.includes(compactQuery)) {
    return true
  }

  if (compactQuery.length === 1 && compactSerial.includes(compactQuery)) {
    return true
  }

  return text.toLowerCase() === query.trim().toLowerCase()
}

export function collectAlertApiSearchTerms(alert: ActiveAlertApiItem): string[] {
  const terms = new Set<string>()
  const location = normalizeApiLocation(alert.location)
  const deviceName = toSearchableString(alert.device_name) ?? toSearchableString(alert.device_id)
  const serialNo =
    toSearchableString(alert.serial_no) ?? toSearchableString(alert.serial_number)

  addSearchTerm(terms, location)
  addDeviceAndSerialTerms(terms, deviceName)
  addDeviceAndSerialTerms(terms, serialNo)
  addSearchTerm(terms, alert.model_number)
  addSearchTerm(terms, alert.description)

  if (location) {
    const parts = location.split("/").filter(Boolean)
    if (parts.length > 1) {
      addSearchTerm(terms, parts[0])
      addSearchTerm(terms, parts.slice(1).join("/"))
      addSearchTerm(terms, parts[parts.length - 1])
    }
  }

  for (const segment of collectLocationPathSegments(location)) {
    addSearchTerm(terms, segment)
  }

  if (location) {
    terms.add(location.replace(/\//g, " "))
    terms.add(location.replace(/\//g, " - "))
  }

  return [...terms]
}

export function collectSystemAlertSearchTerms(row: SystemAlertRow): string[] {
  const terms = new Set<string>()
  const location = normalizeApiLocation(row.location)

  addSearchTerm(terms, location)
  addSearchTerm(terms, row.locationPrimary)
  addSearchTerm(terms, row.locationSecondary)
  addDeviceAndSerialTerms(terms, row.deviceName)
  addDeviceAndSerialTerms(terms, row.serialNo)
  addSearchTerm(terms, row.modelNumber)
  addSearchTerm(terms, row.description)
  addSearchTerm(terms, row.searchText)

  for (const segment of collectLocationPathSegments(
    location,
    row.locationPrimary,
    row.locationSecondary,
  )) {
    addSearchTerm(terms, segment)
  }

  if (location) {
    terms.add(location.replace(/\//g, " "))
    terms.add(location.replace(/\//g, " - "))
  }

  return [...terms]
}

function matchesNormalizedHaystack(
  normalizedHaystack: string,
  normalizedQuery: string,
): boolean {
  if (!normalizedHaystack) return false

  if (normalizedHaystack.includes(normalizedQuery)) {
    return true
  }

  const compactHaystack = normalizedHaystack.replace(/\s/g, "")
  const compactQuery = normalizedQuery.replace(/\s/g, "")
  if (compactQuery.length > 0 && compactHaystack.includes(compactQuery)) {
    return true
  }

  const tokens = normalizedQuery.split(" ").filter(Boolean)
  if (tokens.length === 0) return true

  return tokens.every((token) => {
    if (normalizedHaystack.includes(token)) return true
    const compactToken = token.replace(/\s/g, "")
    return compactToken.length > 0 && compactHaystack.includes(compactToken)
  })
}

export function matchesAlertSearchTerms(terms: string[], query: string): boolean {
  const normalizedQuery = normalizeAlertSearchValue(query)
  if (!normalizedQuery) return true

  const normalizedTerms = terms
    .map((term) => normalizeAlertSearchValue(term))
    .filter(Boolean)

  if (normalizedTerms.length === 0) return false

  const combinedHaystack = normalizedTerms.join(" ")
  if (matchesNormalizedHaystack(combinedHaystack, normalizedQuery)) {
    return true
  }

  return normalizedTerms.some((term) =>
    matchesNormalizedHaystack(term, normalizedQuery),
  )
}

/** Legacy Alerts.jsx focus matching: exact, endsWith, and last path segment. */
export function matchesLegacyLocationSearch(
  location: string | null | undefined,
  query: string,
): boolean {
  const text = normalizeApiLocation(location)
  if (!text) return false

  const normalizedQuery = normalizeAlertSearchValue(query)
  if (!normalizedQuery) return false

  const normalizedLocation = normalizeAlertSearchValue(text)
  if (!normalizedLocation) return false

  if (normalizedLocation === normalizedQuery) return true
  if (normalizedLocation.endsWith(normalizedQuery)) return true

  const lastPart = text.split("/").pop()?.trim() ?? ""
  const normalizedLast = normalizeAlertSearchValue(lastPart)
  if (!normalizedLast) return false

  if (normalizedLast === normalizedQuery) return true
  if (matchesNormalizedHaystack(normalizedLast, normalizedQuery)) return true

  return false
}

function matchesLegacyAlertFields(row: SystemAlertRow, query: string): boolean {
  const normalizedQuery = normalizeAlertSearchValue(query)
  if (!normalizedQuery) return true

  if (matchesDeviceSearch(row.deviceName, query)) {
    return true
  }

  if (matchesSerialSearch(row.serialNo, query)) {
    return true
  }

  const fieldValues = [row.location, row.modelNumber, row.description]

  for (const value of fieldValues) {
    const text = toSearchableString(value)
    if (!text) continue

    const normalized = normalizeAlertSearchValue(text)
    if (matchesNormalizedHaystack(normalized, normalizedQuery)) {
      return true
    }
  }

  return matchesLegacyLocationSearch(row.location, query)
}

function areaNameMatchesQuery(areaName: string, query: string): boolean {
  const normalizedQuery = normalizeAlertSearchValue(query)
  if (!normalizedQuery) return false

  const normalizedArea = normalizeAlertSearchValue(areaName)
  if (!normalizedArea) return false

  if (normalizedArea.includes(normalizedQuery)) return true

  const queryTokens = normalizedQuery.split(" ").filter(Boolean)
  return queryTokens.every((token) => normalizedArea.includes(token))
}

function locationReferencesArea(
  location: string | null | undefined,
  areaName: string,
): boolean {
  const text = normalizeApiLocation(location)
  if (!text) return false

  if (matchesLegacyLocationSearch(text, areaName)) return true

  const locationNorm = normalizeAlertSearchValue(text)
  const areaNorm = normalizeAlertSearchValue(areaName)
  if (!locationNorm || !areaNorm) return false

  if (locationNorm.includes(areaNorm)) return true

  const areaTokens = areaNorm.split(" ").filter((token) => token.length >= 2)
  return areaTokens.length > 0 && areaTokens.every((token) => locationNorm.includes(token))
}

function matchesFloorAreaCatalog(
  row: SystemAlertRow,
  query: string,
  floors: FloorOption[],
): boolean {
  for (const floor of floors) {
    for (const area of floor.areas) {
      if (!areaNameMatchesQuery(area.name, query)) continue

      if (locationReferencesArea(row.location, area.name)) {
        return true
      }
    }
  }

  return false
}

export function matchesSystemAlertRowSearch(
  row: SystemAlertRow,
  query: string,
  floors: FloorOption[] = [],
): boolean {
  const trimmedQuery = query.trim()
  if (!trimmedQuery) return true

  if (matchesDeviceSearch(row.deviceName, trimmedQuery)) {
    return true
  }

  if (matchesSerialSearch(row.serialNo, trimmedQuery)) {
    return true
  }

  if (matchesLegacyAlertFields(row, trimmedQuery)) {
    return true
  }

  const terms = collectSystemAlertSearchTerms(row)
  if (matchesAlertSearchTerms(terms, trimmedQuery)) {
    return true
  }

  if (floors.length > 0 && matchesFloorAreaCatalog(row, trimmedQuery, floors)) {
    return true
  }

  return false
}
