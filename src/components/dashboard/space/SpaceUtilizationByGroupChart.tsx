import { useState } from "react"
import type { SpaceAreaGroupItem } from "../../../types/space"

const PLOT_HEIGHT = 156
const BAR_WIDTH = 28
const BAR_GAP_DEFAULT = 18
const BAR_GAP_WIDE = 56
const PLOT_PADDING_X = 8
const Y_TICKS = [100, 80, 60, 40, 20, 0]
const OCCUPIED_COLOR = "#4F46E5"
const UNOCCUPIED_COLOR = "#E0E7FF"

interface SpaceUtilizationByGroupChartProps {
  groups: SpaceAreaGroupItem[]
}

function formatPercent(value: number): string {
  if (value % 1 === 0) return `${value}%`
  return `${value.toFixed(2).replace(/\.?0+$/, "")}%`
}

function formatAxisLabel(name: string, maxLength = 22): string {
  if (name.length <= maxLength) return name
  return `${name.slice(0, maxLength - 1)}…`
}

export function SpaceUtilizationByGroupChart({ groups }: SpaceUtilizationByGroupChartProps) {
  const [hoveredId, setHoveredId] = useState<number | null>(null)
  const barGap = groups.length <= 2 ? BAR_GAP_WIDE : BAR_GAP_DEFAULT
  const chartWidth = Math.max(
    PLOT_PADDING_X * 2 + groups.length * BAR_WIDTH + Math.max(0, groups.length - 1) * barGap,
    200,
  )
  const hoveredGroup = groups.find((group) => group.id === hoveredId) ?? null

  if (groups.length === 0) {
    return <p className="py-8 text-center text-sm text-[#9CA3AF]">No area group data available</p>
  }

  return (
    <div className="relative">
      <div className="flex min-w-0 gap-1">
        {/* Y-axis — HTML text matches space-area-list typography (text-xs / Inter) */}
        <div className="flex shrink-0 items-stretch">
          <div className="flex w-4 items-center justify-center">
            <span
              className="text-xs text-[#9CA3AF]"
              style={{ writingMode: "vertical-rl", transform: "rotate(180deg)" }}
            >
              Utilisation (%)
            </span>
          </div>
          <div
            className="flex w-7 flex-col justify-between text-right text-xs leading-none text-[#9CA3AF]"
            style={{ height: PLOT_HEIGHT }}
            aria-hidden
          >
            {Y_TICKS.map((tick) => (
              <span key={tick}>{tick}</span>
            ))}
          </div>
        </div>

        {/* Plot + X labels */}
        <div className="min-w-0 flex-1 overflow-x-auto">
          <div style={{ width: chartWidth }}>
            <svg
              viewBox={`0 0 ${chartWidth} ${PLOT_HEIGHT}`}
              width={chartWidth}
              height={PLOT_HEIGHT}
              className="block"
              role="img"
              aria-label="Utilisation by area group chart"
              onMouseLeave={() => setHoveredId(null)}
            >
              {Y_TICKS.map((tick) => {
                const y = PLOT_HEIGHT - (tick / 100) * PLOT_HEIGHT
                return (
                  <line
                    key={tick}
                    x1={0}
                    x2={chartWidth}
                    y1={y}
                    y2={y}
                    stroke="#F3F4F6"
                  />
                )
              })}

              {groups.map((group, index) => {
                const x = PLOT_PADDING_X + index * (BAR_WIDTH + barGap)
                const occupiedHeight = (group.occupiedPercent / 100) * PLOT_HEIGHT
                const unoccupiedHeight = (group.unoccupiedPercent / 100) * PLOT_HEIGHT
                const occupiedY = PLOT_HEIGHT - occupiedHeight
                const unoccupiedY = occupiedY - unoccupiedHeight
                const isHovered = hoveredId === group.id

                return (
                  <g
                    key={group.id}
                    onMouseEnter={() => setHoveredId(group.id)}
                    style={{ cursor: "pointer" }}
                  >
                    <rect
                      x={x}
                      y={unoccupiedY}
                      width={BAR_WIDTH}
                      height={unoccupiedHeight}
                      rx={4}
                      fill={UNOCCUPIED_COLOR}
                      opacity={isHovered ? 1 : 0.95}
                    />
                    <rect
                      x={x}
                      y={occupiedY}
                      width={BAR_WIDTH}
                      height={occupiedHeight}
                      rx={4}
                      fill={OCCUPIED_COLOR}
                      opacity={isHovered ? 1 : 0.95}
                    />
                  </g>
                )
              })}
            </svg>

            <div className="mt-2 flex" style={{ width: chartWidth, paddingLeft: PLOT_PADDING_X }}>
              {groups.map((group) => (
                <div
                  key={group.id}
                  className="shrink-0 text-center"
                  style={{ width: BAR_WIDTH + barGap }}
                >
                  <span
                    className="block truncate text-xs font-medium text-[#374151]"
                    title={group.name}
                  >
                    {formatAxisLabel(group.name)}
                  </span>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>

      {hoveredGroup && (
        <div className="pointer-events-none absolute left-1/2 top-3 z-10 -translate-x-1/2 rounded-xl border border-[#E5E7EB] bg-white px-3 py-2 text-xs shadow-md">
          <p className="mb-1 font-semibold text-[#111827]">{hoveredGroup.name}</p>
          <p className="text-[#6B7280]">
            <span className="mr-2 inline-block h-2 w-2 rounded-full bg-[#E0E7FF]" />
            Unoccupied: {formatPercent(hoveredGroup.unoccupiedPercent)}
          </p>
          <p className="text-[#6B7280]">
            <span className="mr-2 inline-block h-2 w-2 rounded-full bg-[#4F46E5]" />
            Occupied: {formatPercent(hoveredGroup.occupiedPercent)}
          </p>
        </div>
      )}
    </div>
  )
}
