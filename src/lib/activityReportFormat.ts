export function formatActivityReportDateDisplay(isoDate: string): string {
  if (!isoDate) return ""
  const [year, month, day] = isoDate.split("-")
  if (!year || !month || !day) return ""
  return `${day}-${month}-${year}`
}

const DATE_MASK = "DD-MM-YYYY"

/** Keep only digits and build DD-MM-YYYY as the user types (max 8 digits). */
export function formatActivityReportDateAsTyped(raw: string): string {
  const digits = raw.replace(/\D/g, "").slice(0, 8)
  const day = digits.slice(0, 2)
  const month = digits.slice(2, 4)
  const year = digits.slice(4, 8)

  if (digits.length <= 2) return day
  if (digits.length <= 4) return `${day}-${month}`
  return `${day}-${month}-${year}`
}

/** Remaining mask hint after what the user has typed (e.g. "12" → "-MM-YYYY"). */
export function getActivityReportDateMaskRemainder(formatted: string): string {
  if (!formatted) return DATE_MASK
  if (formatted.length >= DATE_MASK.length) return ""
  return DATE_MASK.slice(formatted.length)
}

/** Parse typed DD-MM-YYYY (also accepts / or .) into ISO YYYY-MM-DD, or null if invalid. */
export function parseActivityReportDateInput(raw: string): string | null {
  const trimmed = raw.trim()
  if (!trimmed) return null

  const digits = trimmed.replace(/\D/g, "")
  if (digits.length === 8) {
    const day = Number(digits.slice(0, 2))
    const month = Number(digits.slice(2, 4))
    const year = Number(digits.slice(4, 8))
    if (month < 1 || month > 12 || day < 1 || day > 31) return null
    const date = new Date(year, month - 1, day)
    if (
      date.getFullYear() !== year ||
      date.getMonth() !== month - 1 ||
      date.getDate() !== day
    ) {
      return null
    }
    return `${String(year).padStart(4, "0")}-${String(month).padStart(2, "0")}-${String(day).padStart(2, "0")}`
  }

  const match = trimmed.match(/^(\d{1,2})[/.-](\d{1,2})[/.-](\d{4})$/)
  if (!match) return null

  const day = Number(match[1])
  const month = Number(match[2])
  const year = Number(match[3])
  if (!Number.isFinite(day) || !Number.isFinite(month) || !Number.isFinite(year)) return null
  if (month < 1 || month > 12 || day < 1 || day > 31) return null

  const date = new Date(year, month - 1, day)
  if (
    date.getFullYear() !== year ||
    date.getMonth() !== month - 1 ||
    date.getDate() !== day
  ) {
    return null
  }

  return `${String(year).padStart(4, "0")}-${String(month).padStart(2, "0")}-${String(day).padStart(2, "0")}`
}

export function formatActivityReportDate(value: string): string {
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return "—"
  const day = String(date.getDate()).padStart(2, "0")
  const month = String(date.getMonth() + 1).padStart(2, "0")
  const year = date.getFullYear()
  return `${day}/${month}/${year}`
}

export function formatActivityReportTime(value: string): string {
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return "—"
  const hours = String(date.getHours()).padStart(2, "0")
  const minutes = String(date.getMinutes()).padStart(2, "0")
  return `${hours}:${minutes}`
}

export function formatActivityTypeLabel(value: string | null | undefined): string {
  if (!value) return "—"
  switch (value) {
    case "QuickControl":
      return "Quick Control"
    case "AreaGroup":
      return "Area Group"
    case "DeviceControl":
    case "Device Control":
      return "Device Control"
    default:
      return value
  }
}

export function formatActivityUserName(value: string | null | undefined): string {
  const trimmed = value?.trim()
  return trimmed || "System"
}

export function formatActivityAreaName(value: string | null | undefined): string {
  const trimmed = value?.trim()
  return trimmed || "—"
}

export function toApiDateInputValue(date: Date): string {
  const year = date.getFullYear()
  const month = String(date.getMonth() + 1).padStart(2, "0")
  const day = String(date.getDate()).padStart(2, "0")
  return `${year}-${month}-${day}`
}

export function toApiTimeValue(hours: number, minutes: number): string {
  return `${String(hours).padStart(2, "0")}:${String(minutes).padStart(2, "0")}:00`
}

export function todayActivityReportRange(): {
  startDate: string
  startTime: string
  endDate: string
  endTime: string
} {
  const today = new Date()
  const date = toApiDateInputValue(today)
  return {
    startDate: date,
    startTime: "00:00",
    endDate: date,
    endTime: "23:59",
  }
}
