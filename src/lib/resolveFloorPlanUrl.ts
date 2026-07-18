import { fetchFloorDetails, getFloorImageUrl } from "../api/floors"
import { getStoredToken } from "./authSession"

const verifiedUrlCache = new Map<string, string>()

async function canLoadUrl(url: string): Promise<boolean> {
  const token = getStoredToken()
  const headers = token ? { Authorization: `Bearer ${token}` } : {}

  try {
    const headResponse = await fetch(url, { method: "HEAD", headers })
    if (headResponse.ok) return true
    if (headResponse.status !== 405 && headResponse.status !== 501) return false
  } catch {
    // Fall through to GET probe.
  }

  try {
    const getResponse = await fetch(url, {
      method: "GET",
      headers,
    })
    return getResponse.ok
  } catch {
    return false
  }
}

export async function resolveFloorPlanUrl(
  imagePath: string | null,
  floorId?: number | null,
): Promise<string | null> {
  const primary = getFloorImageUrl(imagePath)
  if (!primary) return null

  const cached = verifiedUrlCache.get(primary)
  if (cached) return cached

  if (await canLoadUrl(primary)) {
    verifiedUrlCache.set(primary, primary)
    return primary
  }

  if (floorId != null) {
    try {
      const details = await fetchFloorDetails(floorId)
      const refreshed = getFloorImageUrl(details.imagePath)
      if (refreshed && refreshed !== primary && (await canLoadUrl(refreshed))) {
        verifiedUrlCache.set(primary, refreshed)
        verifiedUrlCache.set(refreshed, refreshed)
        return refreshed
      }
    } catch {
      // Ignore and return null below.
    }
  }

  return null
}

export function clearFloorPlanUrlCache(): void {
  verifiedUrlCache.clear()
}
