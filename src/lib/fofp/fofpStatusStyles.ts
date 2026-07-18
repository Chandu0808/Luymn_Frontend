import type { FofpLivePosition } from "../../types/floorPlan"
import type { FofpConfigSnapshot } from "../../types/floorPlan"
import { parseLightLevel } from "../../api/floorPlan"
import {
  brightenHexColor,
  FOFP_DRIVER_ALERT_COLOR,
  FOFP_OFF_COLOR,
} from "./fofpColorUtils"

export interface FofpMarkerVisualStyle {
  fill: string
  fillOpacity: number
  showGlow: boolean
  glowOpacity: number
}

export function getFofpMarkerVisualStyle(
  position: FofpLivePosition,
  config: FofpConfigSnapshot,
): FofpMarkerVisualStyle {
  if (position.driver_alert) {
    return {
      fill: FOFP_DRIVER_ALERT_COLOR,
      fillOpacity: 0.95,
      showGlow: false,
      glowOpacity: 0,
    }
  }

  const level = parseLightLevel(position.light_level)
  const baseColor = config.marker_color || "#4fb0b0"

  if (level <= 0) {
    return {
      fill: FOFP_OFF_COLOR,
      fillOpacity: 0.88,
      showGlow: false,
      glowOpacity: 0,
    }
  }

  return {
    fill: brightenHexColor(baseColor, level),
    fillOpacity: 0.92,
    showGlow: true,
    glowOpacity: Math.min(0.45, 0.12 + level / 220),
  }
}
