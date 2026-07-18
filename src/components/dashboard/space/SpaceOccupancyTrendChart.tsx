import { useMemo, useState } from "react"
import {
  downloadSpaceOccupancyTrendCsv,
  emailSpaceOccupancyTrendCsv,
} from "../../../api/space"
import { getEffectiveChartTimeRange } from "../../../lib/energyPeriod"
import {
  formatYTickLabel,
  getChartXAxisLabels,
  getOccupancyChartXAxisTitle,
  resolveChartTimeRange,
} from "../../../lib/chartAxisLabels"
import { CHART_AXIS_FONT } from "../../../lib/chartTypography"
import type { EnergyPeriodSelection } from "../../../types/energy"
import type { EnergyScopeSelection } from "../../../types/floor"
import type { SpaceOccupancyChart } from "../../../types/space"
import { EnergyExportButton } from "../energy/EnergyExportButton"

const INNER_WIDTH = 796
const PLOT_HEIGHT = 170
const TOOLTIP_WIDTH = 128
const TOOLTIP_HEIGHT = 46
const TOOLTIP_BORDER_OCCUPANCY = "#C4B5FD"
const OCCUPANCY_COLOR = "#7C3AED"
const GRID_COLOR = "#F3F4F6"

const OCCUPANCY_Y_MAX = 2000
const OCCUPANCY_Y_TICKS = [0, 200, 400, 600, 800, 1000, 1200, 1400, 1600, 1800, 2000]

interface SpaceOccupancyTrendChartProps {
  chart: SpaceOccupancyChart
  period?: EnergyPeriodSelection
  scope?: EnergyScopeSelection
  canExport?: boolean
  onExportError?: (message: string) => void
  onExportSuccess?: (action: "download" | "email") => void
  title?: string
}

function scaleX(index: number, count: number): number {
  if (count <= 1) return 0
  return (index / (count - 1)) * INNER_WIDTH
}

function scaleY(value: number, maxValue: number): number {
  const safeMax = maxValue > 0 ? maxValue : 1
  return PLOT_HEIGHT - (value / safeMax) * PLOT_HEIGHT
}

function buildPath(values: (number | null)[], maxValue: number): string {
  const segments: string[] = []
  values.forEach((value, index) => {
    if (value === null) return
    const x = scaleX(index, values.length)
    const y = scaleY(value, maxValue)
    segments.push(`${segments.length === 0 ? "M" : "L"} ${x} ${y}`)
  })
  return segments.join(" ")
}

function buildAreaPath(values: (number | null)[], maxValue: number): string {
  const linePath = buildPath(values, maxValue)
  if (!linePath) return ""
  const firstIndex = values.findIndex((value) => value !== null)
  const lastIndex = values.length - 1 - [...values].reverse().findIndex((value) => value !== null)
  if (firstIndex < 0) return ""
  const firstX = scaleX(firstIndex, values.length)
  const lastX = scaleX(lastIndex, values.length)
  return `${linePath} L ${lastX} ${PLOT_HEIGHT} L ${firstX} ${PLOT_HEIGHT} Z`
}

function getChartYScale(_chart: SpaceOccupancyChart): { yMax: number; yTicks: number[] } {
  return { yMax: OCCUPANCY_Y_MAX, yTicks: OCCUPANCY_Y_TICKS }
}

function formatValue(value: number | null | undefined): string {
  if (value === null || value === undefined) return "—"
  if (value % 1 === 0) return String(value)
  return value.toFixed(2).replace(/\.?0+$/, "")
}

function findHighlightIndex(chart: SpaceOccupancyChart): number {
  const peakIndex = chart.peakTime ? chart.xAxis.indexOf(chart.peakTime) : -1
  if (peakIndex >= 0 && chart.values[peakIndex] !== null) return peakIndex
  for (let index = chart.values.length - 1; index >= 0; index -= 1) {
    if (chart.values[index] !== null) return index
  }
  return 0
}

function getTooltipTimeLabel(
  label: string,
  index: number,
  values: (number | null)[],
): string {
  let lastIndex = -1
  for (let i = values.length - 1; i >= 0; i -= 1) {
    if (values[i] !== null && values[i] !== undefined) {
      lastIndex = i
      break
    }
  }

  const timeLabel = label || "Now"
  return index === lastIndex ? `${timeLabel} - now` : timeLabel
}

export function SpaceOccupancyTrendChart({
  chart,
  period,
  scope = { type: "all" },
  canExport = true,
  onExportError,
  onExportSuccess,
  title = "Occupancy",
}: SpaceOccupancyTrendChartProps) {
  const [hoveredIndex, setHoveredIndex] = useState<number | null>(null)
  const [isExporting, setIsExporting] = useState(false)

  const timeRange = period ? getEffectiveChartTimeRange(period) : "this_week"
  const chartTimeRange = resolveChartTimeRange(chart.xAxis, timeRange)
  const { yMax: chartYMax, yTicks } = useMemo(() => getChartYScale(chart), [chart])
  const xAxisLabels = useMemo(
    () => getChartXAxisLabels(chart.xAxis, chartTimeRange),
    [chart.xAxis, chartTimeRange],
  )
  const xAxisTitle = getOccupancyChartXAxisTitle(chartTimeRange)
  const yTicksDescending = useMemo(() => [...yTicks].reverse(), [yTicks])

  const highlightIndex = findHighlightIndex(chart)
  const displayIndex = hoveredIndex ?? highlightIndex
  const displayValue = chart.values[displayIndex]
  const displayX = scaleX(displayIndex, chart.xAxis.length)
  const displayY =
    displayValue !== null && displayValue !== undefined
      ? scaleY(displayValue, chartYMax)
      : 0
  const tooltipX = Math.min(
    Math.max(displayX - TOOLTIP_WIDTH / 2, 8),
    INNER_WIDTH - TOOLTIP_WIDTH - 8,
  )
  const tooltipY = Math.max(displayY - TOOLTIP_HEIGHT - 12, 8)
  const tooltipTimeLabel = getTooltipTimeLabel(
    chart.xAxis[displayIndex] ?? "",
    displayIndex,
    chart.values,
  )
  const showTooltip = hoveredIndex !== null && displayValue !== null && displayValue !== undefined

  async function runExport(action: "download" | "email") {
    if (!period) return

    setIsExporting(true)
    try {
      if (action === "download") {
        await downloadSpaceOccupancyTrendCsv(period, scope)
      } else {
        await emailSpaceOccupancyTrendCsv(period, scope)
      }
      onExportSuccess?.(action)
    } catch (exportError) {
      onExportError?.(
        exportError instanceof Error ? exportError.message : "Failed to export occupancy data",
      )
    } finally {
      setIsExporting(false)
    }
  }

  if (chart.xAxis.length === 0) {
    return <p className="py-8 text-center text-sm text-[#9CA3AF]">No occupancy trend data available</p>
  }

  return (
    <div>
      <div className="mb-3 flex items-start justify-between gap-3">
        <div>
          <h2 className="text-base font-semibold text-[#111827]">{title}</h2>
          <p className="mt-1 text-xs text-[#6B7280]">Space utilization over time · all floors</p>
        </div>
        <EnergyExportButton
          disabled={!canExport || !period}
          isLoading={isExporting}
          onDownload={() => runExport("download")}
          onEmail={() => runExport("email")}
        />
      </div>

      <div className="overflow-x-auto">
        <div className="flex min-w-[720px] gap-1">
          {/* Y-axis — HTML text matches dashboard text-xs / Inter */}
          <div className="flex shrink-0 items-stretch">
            <div className="flex w-4 items-center justify-center">
              <span
                className="text-xs text-[#9CA3AF]"
                style={{ writingMode: "vertical-rl", transform: "rotate(180deg)" }}
              >
                Occupancy Count
              </span>
            </div>
            <div
              className="flex w-9 flex-col justify-between text-right text-xs leading-none text-[#9CA3AF]"
              style={{ height: PLOT_HEIGHT }}
              aria-hidden
            >
              {yTicksDescending.map((tick) => (
                <span key={tick}>{formatYTickLabel(tick)}</span>
              ))}
            </div>
          </div>

          <div className="min-w-0 flex-1">
            <svg
              viewBox={`0 0 ${INNER_WIDTH} ${PLOT_HEIGHT}`}
              width={INNER_WIDTH}
              height={PLOT_HEIGHT}
              className="block"
              role="img"
              aria-label="Occupancy trend chart"
              onMouseLeave={() => setHoveredIndex(null)}
            >
              <defs>
                <linearGradient id="occupancyFill" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor={OCCUPANCY_COLOR} stopOpacity="0.35" />
                  <stop offset="100%" stopColor={OCCUPANCY_COLOR} stopOpacity="0.02" />
                </linearGradient>
                <filter id="occupancyTooltipShadow" x="-20%" y="-20%" width="140%" height="140%">
                  <feDropShadow dx="0" dy="2" stdDeviation="3" floodColor="#0F172A" floodOpacity="0.08" />
                </filter>
              </defs>

              {yTicks.map((tick) => {
                const y = scaleY(tick, chartYMax)
                return (
                  <line
                    key={tick}
                    x1={0}
                    x2={INNER_WIDTH}
                    y1={y}
                    y2={y}
                    stroke={GRID_COLOR}
                  />
                )
              })}

              <path d={buildAreaPath(chart.values, chartYMax)} fill="url(#occupancyFill)" />
              <path
                d={buildPath(chart.values, chartYMax)}
                fill="none"
                stroke={OCCUPANCY_COLOR}
                strokeWidth={2}
              />

              {chart.values.map((value, index) => {
                if (value === null || value === undefined) return null

                const pointX = scaleX(index, chart.xAxis.length)
                const pointY = scaleY(value, chartYMax)

                return (
                  <circle
                    key={`hover-${index}`}
                    cx={pointX}
                    cy={pointY}
                    r={10}
                    fill="transparent"
                    className="cursor-pointer"
                    onMouseEnter={() => setHoveredIndex(index)}
                  />
                )
              })}

              {displayValue !== null && displayValue !== undefined && hoveredIndex === null && (
                <circle
                  cx={displayX}
                  cy={displayY}
                  r={4}
                  fill="#FFFFFF"
                  stroke={OCCUPANCY_COLOR}
                  strokeWidth={2}
                />
              )}

              {showTooltip && (
                <>
                  <line
                    x1={displayX}
                    x2={displayX}
                    y1={0}
                    y2={PLOT_HEIGHT}
                    stroke="#E5E7EB"
                    strokeDasharray="4 4"
                  />
                  <circle cx={displayX} cy={displayY} r={12} fill={OCCUPANCY_COLOR} opacity="0.18" />
                  <circle
                    cx={displayX}
                    cy={displayY}
                    r={6}
                    fill="#FFFFFF"
                    stroke={OCCUPANCY_COLOR}
                    strokeWidth={2.5}
                  />

                  <g transform={`translate(${tooltipX}, ${tooltipY})`}>
                    <rect
                      width={TOOLTIP_WIDTH}
                      height={TOOLTIP_HEIGHT}
                      rx={8}
                      fill="#FFFFFF"
                      stroke={TOOLTIP_BORDER_OCCUPANCY}
                      strokeWidth={1}
                      filter="url(#occupancyTooltipShadow)"
                    />
                    <text
                      x={10}
                      y={15}
                      textAnchor="start"
                      fill="#9CA3AF"
                      fontSize={11}
                      fontWeight="400"
                      fontFamily={CHART_AXIS_FONT}
                    >
                      {tooltipTimeLabel}
                    </text>
                    <text
                      x={10}
                      y={32}
                      textAnchor="start"
                      fill="#757575"
                      fontSize={11}
                      fontWeight="400"
                      fontFamily={CHART_AXIS_FONT}
                    >
                      Occupancy
                    </text>
                    <text
                      x={TOOLTIP_WIDTH - 10}
                      y={32}
                      textAnchor="end"
                      fill="#1A1A1A"
                      fontSize={11}
                      fontWeight="600"
                      fontFamily={CHART_AXIS_FONT}
                    >
                      {formatValue(displayValue)}
                    </text>
                  </g>
                </>
              )}
            </svg>

            <div className="relative mt-1 h-5" style={{ width: INNER_WIDTH }}>
              {xAxisLabels.map(({ fraction, label }) => (
                <span
                  key={`${label}-${fraction}`}
                  className="absolute -translate-x-1/2 text-xs text-[#9CA3AF]"
                  style={{ left: `${fraction * 100}%` }}
                >
                  {label}
                </span>
              ))}
            </div>
            <p className="mt-0.5 text-xs text-[#9CA3AF]">{xAxisTitle}</p>
          </div>
        </div>
      </div>

      <div className="mt-3 flex flex-wrap items-center gap-4 text-xs text-[#6B7280]">
        <span className="inline-flex items-center gap-2">
          <span className="h-2.5 w-2.5 rounded-full bg-[#7C3AED]" />
          Occupancy{" "}
          <strong className="font-semibold text-[#111827]">{formatValue(chart.peakValue)}</strong>
        </span>
      </div>
    </div>
  )
}
