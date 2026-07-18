import type { FofpConfigSnapshot, FofpLivePosition } from "../../types/floorPlan"
import {
  normalizeFofpShape,
  resolveMarkerHalfAxes,
} from "../../lib/fofp/markerDimensions"
import { getFofpMarkerVisualStyle } from "../../lib/fofp/fofpStatusStyles"
import { FofpMarkerShape, markerHitRadius } from "../../lib/fofp/markerShapes"
import { parseLightLevel } from "../../api/floorPlan"

interface FofpOverlayProps {
  positions: FofpLivePosition[]
  config: FofpConfigSnapshot
  strokeWidth: number
  highlightedZoneId?: number | null
  onZoneClick?: (position: FofpLivePosition) => void
}

export function FofpOverlay({
  positions,
  config,
  strokeWidth,
  highlightedZoneId = null,
  onZoneClick,
}: FofpOverlayProps) {
  const defaultShape = normalizeFofpShape(config.shape)
  const defaultSize = config.marker_size > 0 ? config.marker_size : 5

  return (
    <g className="floor-plan-map__fofp-layer" pointerEvents="auto">
      <defs>
        <filter id="fofp-marker-glow" x="-50%" y="-50%" width="200%" height="200%">
          <feGaussianBlur stdDeviation="2.5" result="blur" />
          <feMerge>
            <feMergeNode in="blur" />
            <feMergeNode in="SourceGraphic" />
          </feMerge>
        </filter>
      </defs>

      {positions.map((position) => {
        if (
          !Number.isFinite(position.x) ||
          !Number.isFinite(position.y) ||
          position.zone_id == null ||
          position.area_id == null
        ) {
          return null
        }

        const shape = normalizeFofpShape(position.marker_shape, defaultShape)
        const { halfX, halfY } = resolveMarkerHalfAxes(
          {
            ...position,
            shape_size: position.shape_size ?? defaultSize,
          },
          defaultSize,
        )
        const visual = getFofpMarkerVisualStyle(position, config)
        const label = position.zone_name?.trim() || `Zone ${position.zone_id}`
        const level = parseLightLevel(position.light_level)
        const hitRadius = markerHitRadius(halfX, halfY, shape)
        const isHighlighted = highlightedZoneId === position.zone_id

        return (
          <g key={position.zone_id}>
            {visual.showGlow ? (
              <FofpMarkerShape
                cx={position.x}
                cy={position.y}
                halfX={halfX * 1.35}
                halfY={halfY * 1.35}
                shape={shape}
                color={visual.fill}
                strokeWidth={0}
              />
            ) : null}
            <g filter={visual.showGlow ? "url(#fofp-marker-glow)" : undefined} opacity={visual.fillOpacity}>
              <FofpMarkerShape
                cx={position.x}
                cy={position.y}
                halfX={halfX}
                halfY={halfY}
                shape={shape}
                color={visual.fill}
                strokeWidth={strokeWidth}
              />
            </g>
            {isHighlighted ? (
              <circle
                cx={position.x}
                cy={position.y}
                r={hitRadius + strokeWidth * 2}
                fill="none"
                stroke="#4fb0b0"
                strokeWidth={strokeWidth * 2}
                pointerEvents="none"
              />
            ) : null}
            <circle
              cx={position.x}
              cy={position.y}
              r={Math.max(hitRadius, strokeWidth * 3)}
              fill="transparent"
              style={{ cursor: onZoneClick ? "pointer" : "default" }}
              onClick={(event) => {
                event.stopPropagation()
                onZoneClick?.(position)
              }}
            >
              <title>
                {label}
                {position.driver_alert ? " · Driver alert" : ` · ${level}%`}
              </title>
            </circle>
          </g>
        )
      })}
    </g>
  )
}
