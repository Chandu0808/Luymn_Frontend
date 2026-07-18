const STORAGE_KEY = "lumyn-quick-control-last-run"

type LastRunMap = Record<string, string>

function readMap(): LastRunMap {
  try {
    const raw = localStorage.getItem(STORAGE_KEY)
    if (!raw) return {}
    const parsed = JSON.parse(raw) as LastRunMap
    return parsed && typeof parsed === "object" ? parsed : {}
  } catch {
    return {}
  }
}

function writeMap(map: LastRunMap) {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(map))
}

export function recordQuickControlLastRun(controlId: number, date = new Date()) {
  const map = readMap()
  map[String(controlId)] = date.toISOString()
  writeMap(map)
}

export function getQuickControlLastRun(controlId: number): Date | null {
  const value = readMap()[String(controlId)]
  if (!value) return null
  const date = new Date(value)
  return Number.isNaN(date.getTime()) ? null : date
}

export function formatQuickControlLastRun(date: Date | null): string | null {
  if (!date) return null

  const now = new Date()
  const startOfToday = new Date(now.getFullYear(), now.getMonth(), now.getDate())
  const startOfRunDay = new Date(date.getFullYear(), date.getMonth(), date.getDate())
  const dayDiff = Math.round((startOfToday.getTime() - startOfRunDay.getTime()) / 86_400_000)

  const time = new Intl.DateTimeFormat("en-IN", {
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  }).format(date)

  if (dayDiff === 0) return `Today, ${time}`
  if (dayDiff === 1) return `Yesterday, ${time}`
  if (dayDiff > 1 && dayDiff < 7) {
    return `${dayDiff} days ago`
  }

  return new Intl.DateTimeFormat("en-IN", {
    month: "short",
    day: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  }).format(date)
}
