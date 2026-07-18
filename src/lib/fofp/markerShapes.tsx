import type { FofpShape } from "./markerDimensions"

interface MarkerShapeProps {
  cx: number
  cy: number
  halfX: number
  halfY: number
  shape: FofpShape
  color: string
  strokeWidth: number
}

const GLOWING_DOT_HALO_SCALE = 1.5

function bulbPath(cx: number, cy: number, halfX: number, halfY: number): string {
  const stemW = halfX * 0.55
  const stemH = halfY * 0.85
  const bulbCx = cx
  const bulbCy = cy - halfY * 0.35
  const bulbRx = halfX * 0.95
  const bulbRy = halfY * 0.95
  const stemLeft = cx - stemW / 2
  const stemTop = cy + halfY * 0.15
  const stemRight = cx + stemW / 2
  const stemBottom = stemTop + stemH

  return [
    `M ${bulbCx - bulbRx} ${bulbCy}`,
    `A ${bulbRx} ${bulbRy} 0 1 0 ${bulbCx + bulbRx} ${bulbCy}`,
    `A ${bulbRx} ${bulbRy} 0 1 0 ${bulbCx - bulbRx} ${bulbCy}`,
    `Z`,
    `M ${stemLeft} ${stemTop}`,
    `L ${stemRight} ${stemTop}`,
    `L ${stemRight} ${stemBottom}`,
    `L ${stemLeft} ${stemBottom}`,
    `Z`,
  ].join(" ")
}

function hexagonPoints(cx: number, cy: number, halfX: number, halfY: number): string {
  const points: string[] = []
  for (let index = 0; index < 6; index += 1) {
    const angle = (Math.PI / 3) * index - Math.PI / 2
    points.push(`${cx + halfX * Math.cos(angle)},${cy + halfY * Math.sin(angle)}`)
  }
  return points.join(" ")
}

export function FofpMarkerShape({
  cx,
  cy,
  halfX,
  halfY,
  shape,
  color,
  strokeWidth,
}: MarkerShapeProps) {
  const stroke = "#ffffff"

  if (shape === "square") {
    return (
      <rect
        x={cx - halfX}
        y={cy - halfY}
        width={halfX * 2}
        height={halfY * 2}
        fill={color}
        fillOpacity={0.88}
        stroke={stroke}
        strokeWidth={strokeWidth}
      />
    )
  }

  if (shape === "triangle") {
    return (
      <polygon
        points={`${cx},${cy - halfY} ${cx - halfX},${cy + halfY} ${cx + halfX},${cy + halfY}`}
        fill={color}
        fillOpacity={0.88}
        stroke={stroke}
        strokeWidth={strokeWidth}
      />
    )
  }

  if (shape === "hexagon") {
    return (
      <polygon
        points={hexagonPoints(cx, cy, halfX, halfY)}
        fill={color}
        fillOpacity={0.88}
        stroke={stroke}
        strokeWidth={strokeWidth}
      />
    )
  }

  if (shape === "bulb") {
    return (
      <path
        d={bulbPath(cx, cy, halfX, halfY)}
        fill={color}
        fillOpacity={0.88}
        stroke={stroke}
        strokeWidth={strokeWidth}
      />
    )
  }

  if (shape === "glowing_dot") {
    return (
      <>
        <ellipse
          cx={cx}
          cy={cy}
          rx={halfX * GLOWING_DOT_HALO_SCALE}
          ry={halfY * GLOWING_DOT_HALO_SCALE}
          fill={color}
          fillOpacity={0.28}
        />
        <ellipse
          cx={cx}
          cy={cy}
          rx={halfX}
          ry={halfY}
          fill={color}
          fillOpacity={0.95}
          stroke={stroke}
          strokeWidth={strokeWidth}
        />
      </>
    )
  }

  return (
    <ellipse
      cx={cx}
      cy={cy}
      rx={halfX}
      ry={halfY}
      fill={color}
      fillOpacity={0.88}
      stroke={stroke}
      strokeWidth={strokeWidth}
    />
  )
}

export function markerHitRadius(halfX: number, halfY: number, shape: FofpShape): number {
  if (shape === "glowing_dot") {
    return Math.max(halfX, halfY) * GLOWING_DOT_HALO_SCALE
  }
  if (shape === "bulb") {
    return Math.max(halfX, halfY) * 1.35
  }
  return Math.max(halfX, halfY)
}
