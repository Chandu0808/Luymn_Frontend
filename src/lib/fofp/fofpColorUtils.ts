function parseHexColor(hex: string): { r: number; g: number; b: number } | null {
  const normalized = hex.trim().replace(/^#/, "")
  if (normalized.length === 3) {
    const r = parseInt(normalized[0] + normalized[0], 16)
    const g = parseInt(normalized[1] + normalized[1], 16)
    const b = parseInt(normalized[2] + normalized[2], 16)
    if ([r, g, b].every((channel) => Number.isFinite(channel))) return { r, g, b }
    return null
  }
  if (normalized.length === 6) {
    const r = parseInt(normalized.slice(0, 2), 16)
    const g = parseInt(normalized.slice(2, 4), 16)
    const b = parseInt(normalized.slice(4, 6), 16)
    if ([r, g, b].every((channel) => Number.isFinite(channel))) return { r, g, b }
  }
  return null
}

function toHex(channel: number): string {
  return Math.max(0, Math.min(255, Math.round(channel))).toString(16).padStart(2, "0")
}

export function brightenHexColor(hex: string, lightLevel: number): string {
  const rgb = parseHexColor(hex)
  if (!rgb) return hex

  const t = Math.max(0, Math.min(100, lightLevel)) / 100
  const r = rgb.r + (255 - rgb.r) * t * 0.55
  const g = rgb.g + (255 - rgb.g) * t * 0.55
  const b = rgb.b + (255 - rgb.b) * t * 0.55
  return `#${toHex(r)}${toHex(g)}${toHex(b)}`
}

export const FOFP_DRIVER_ALERT_COLOR = "#d32f2f"
export const FOFP_OFF_COLOR = "#424242"
