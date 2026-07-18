import { useMemo } from "react"
import type { FloorPlanCoordinate } from "../../../types/floorPlan"
import {
  getVertexLabelPositions,
  normalizePolygonRingForDisplay,
} from "../../../lib/areaCalculation/polygonLabelLayout"

type AreaPolygonPreviewProps = {
  coordinates: FloorPlanCoordinate[]
}

export function AreaPolygonPreview({ coordinates }: AreaPolygonPreviewProps) {
  const displayCoords = useMemo(
    () => normalizePolygonRingForDisplay(coordinates),
    [coordinates],
  )

  const layout = useMemo(() => {
    if (displayCoords.length < 3) return null

    const xs = displayCoords.map((point) => point.x)
    const ys = displayCoords.map((point) => point.y)
    const minX = Math.min(...xs)
    const maxX = Math.max(...xs)
    const minY = Math.min(...ys)
    const maxY = Math.max(...ys)
    const width = Math.max(maxX - minX, 1)
    const height = Math.max(maxY - minY, 1)
    const padX = width * 0.22
    const padY = height * 0.22
    const viewWidth = width + padX * 2
    const viewHeight = height + padY * 2

    const labelPositions = getVertexLabelPositions(displayCoords)
    const labelSize = Math.max(width, height) * Math.min(0.075, 0.42 / Math.sqrt(displayCoords.length))
    const strokeWidth = Math.max(width, height) * 0.01
    const vertexRadius = Math.max(width, height) * 0.018
    const textStrokeWidth = labelSize * 0.28

    const toView = (point: FloorPlanCoordinate) => ({
      x: point.x - minX + padX,
      y: point.y - minY + padY,
    })

    const points = displayCoords
      .map((point) => {
        const viewPoint = toView(point)
        return `${viewPoint.x},${viewPoint.y}`
      })
      .join(" ")

    return {
      viewWidth,
      viewHeight,
      points,
      labelSize,
      strokeWidth,
      vertexRadius,
      textStrokeWidth,
      vertices: displayCoords.map((point, index) => ({
        key: `${point.x}-${point.y}-${index}`,
        label: String.fromCharCode(65 + index),
        vertex: toView(point),
        labelPoint: toView(labelPositions[index] ?? point),
      })),
    }
  }, [displayCoords])

  if (!layout) {
    return (
      <div className="settings-area-calculation__polygon-empty">
        Not enough points to preview.
      </div>
    )
  }

  return (
    <div className="settings-area-calculation__polygon-wrap">
      <svg
        viewBox={`0 0 ${layout.viewWidth} ${layout.viewHeight}`}
        className="settings-area-calculation__polygon-svg"
        role="img"
        aria-label="Area polygon preview"
      >
        <polygon
          points={layout.points}
          className="settings-area-calculation__polygon-shape"
          strokeWidth={layout.strokeWidth}
        />
        {layout.vertices.map((vertex) => (
          <g key={vertex.key}>
            <circle
              cx={vertex.vertex.x}
              cy={vertex.vertex.y}
              r={layout.vertexRadius}
              className="settings-area-calculation__polygon-vertex"
            />
            <text
              x={vertex.labelPoint.x}
              y={vertex.labelPoint.y}
              className="settings-area-calculation__polygon-label"
              fontSize={layout.labelSize}
              textAnchor="middle"
              dominantBaseline="middle"
              paintOrder="stroke"
              stroke="var(--settings-area-calculation-polygon-label-halo, #ffffff)"
              strokeWidth={layout.textStrokeWidth}
            >
              {vertex.label}
            </text>
          </g>
        ))}
      </svg>
    </div>
  )
}
