import { useMemo, useState, useRef, useEffect } from "react"
import {
  downloadEnergyTrendCsv,
  emailEnergyTrendCsv,
} from "../../../api/energy"
import { getEffectiveChartTimeRange } from "../../../lib/energyPeriod"
import { getWidgetTitleOrDefault, type RenameableWidgetKey, type WidgetTitleRecord } from "../../../api/widgetTitles"
import {
  formatYTickLabel,
  getChartXAxisLabels,
  getEnergyChartXAxisTitle,
  getNiceYScale,
  fractionToChartX,
  resolveChartTimeRange,
} from "../../../lib/chartAxisLabels"
import type { EnergyChartSeries, EnergyPeriodSelection, EnergyTrendMode } from "../../../types/energy"
import type { EnergyScopeSelection } from "../../../types/floor"
import { dashboardTokens } from "../../../styles/dashboardTokens"
import { EnergyExportButton } from "./EnergyExportButton"

const CHART_WIDTH = 900
const CHART_HEIGHT = 228
const PADDING = { top: 18, right: 52, bottom: 44, left: 52 }
const TOOLTIP_WIDTH = 148
const TOOLTIP_HEIGHT = 46
const TOOLTIP_BORDER_CONSUMPTION = "#FDBA74"
const TOOLTIP_BORDER_SAVINGS = "#5EEAD4"
const AXIS_COLOR = "#9CA3AF"
const GRID_COLOR = "#F3F4F6"
const AXIS_FONT = "Inter, sans-serif"
const AXIS_TICK_SIZE = 11
const AXIS_TITLE_SIZE = 10

const KWH_Y_MAX = 100
const KWH_Y_TICKS = [0, 20, 40, 60, 80, 100]

interface EnergyTrendChartProps {
  chart: EnergyChartSeries
  period?: EnergyPeriodSelection
  scope?: EnergyScopeSelection
  canExport?: boolean
  onExportError?: (message: string) => void
  onExportSuccess?: (action: "download" | "email") => void
  widgetTitles?: Partial<Record<RenameableWidgetKey, WidgetTitleRecord>>
  /** When false, hides the Consumption mode tab. Defaults to true. */
  showConsumption?: boolean
  /** When false, hides the Savings mode tab. Defaults to true. */
  showSavings?: boolean
}

function scaleX(index: number, count: number): number {
  const innerWidth = CHART_WIDTH - PADDING.left - PADDING.right
  if (count <= 1) return PADDING.left
  return PADDING.left + (index / (count - 1)) * innerWidth
}

function scaleY(value: number, maxValue: number): number {
  const innerHeight = CHART_HEIGHT - PADDING.top - PADDING.bottom
  const safeMax = maxValue > 0 ? maxValue : 1
  return PADDING.top + innerHeight - (value / safeMax) * innerHeight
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
  const bottomY = CHART_HEIGHT - PADDING.bottom
  return `${linePath} L ${lastX} ${bottomY} L ${firstX} ${bottomY} Z`
}

function getChartYScale(
  chart: EnergyChartSeries,
  primary: (number | null)[],
): { yMax: number; yTicks: number[] } {
  const actualMax = Math.max(
    ...primary.filter((value): value is number => value !== null),
    0,
  )
  const dataMax = actualMax > 0 && actualMax < 1 ? actualMax : Math.max(chart.maxLimit, actualMax, 0)

  if (chart.unit.toLowerCase() === "kwh" && actualMax >= 1 && dataMax <= KWH_Y_MAX) {
    return { yMax: KWH_Y_MAX, yTicks: KWH_Y_TICKS }
  }

  return getNiceYScale(dataMax)
}

function findHighlightIndex(chart: EnergyChartSeries, primary: (number | null)[]): number {
  const peakIndex = chart.xAxis.indexOf(chart.peakTime)
  if (peakIndex >= 0 && primary[peakIndex] !== null) return peakIndex
  for (let index = primary.length - 1; index >= 0; index -= 1) {
    if (primary[index] !== null) return index
  }
  return 0
}

function formatChartValue(value: number | null | undefined): string {
  if (value === null || value === undefined) return "—"
  if (value % 1 === 0) return String(value)
  return value.toFixed(2).replace(/\.?0+$/, "")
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

export function EnergyTrendChart({
  chart,
  period,
  scope = { type: "all" },
  canExport = true,
  onExportError,
  onExportSuccess,
  widgetTitles,
  showConsumption = true,
  showSavings = true,
}: EnergyTrendChartProps) {
  const initialMode: EnergyTrendMode =
    showConsumption ? "Consumption" : showSavings ? "Savings" : "Consumption"
  const [mode, setMode] = useState<EnergyTrendMode>(initialMode)
  const [hoveredIndex, setHoveredIndex] = useState<number | null>(null)
  const [hoveredSeries, setHoveredSeries] = useState<string | null>(null)
  const [hoveredSvgX, setHoveredSvgX] = useState<number | null>(null)
  const [hoveredInterpolatedValue, setHoveredInterpolatedValue] = useState<number | null>(null)
  const [isExporting, setIsExporting] = useState(false)
  const { colors } = dashboardTokens
  const hoverDebounceRef = useRef<number | null>(null)
  const pendingHoverRef = useRef<{ series: string | null; index: number | null; svgX: number | null; interp: number | null } | null>(null)

  useEffect(() => {
    return () => {
      if (hoverDebounceRef.current) window.clearTimeout(hoverDebounceRef.current)
    }
  }, [])

  function commitPendingHover() {
    const pending = pendingHoverRef.current
    if (!pending) return
    setHoveredSeries(pending.series)
    setHoveredIndex(pending.index)
    setHoveredSvgX(pending.svgX)
    setHoveredInterpolatedValue(pending.interp)
    pendingHoverRef.current = null
    if (hoverDebounceRef.current) {
      window.clearTimeout(hoverDebounceRef.current)
      hoverDebounceRef.current = null
    }
  }

  const availableModes = useMemo(() => {
    const modes: { mode: EnergyTrendMode; label: string }[] = []
    if (showConsumption) {
      modes.push({
        mode: "Consumption",
        label: getWidgetTitleOrDefault(widgetTitles, "consumption"),
      })
    }
    if (showSavings) {
      modes.push({
        mode: "Savings",
        label: getWidgetTitleOrDefault(widgetTitles, "savings"),
      })
    }
    return modes
  }, [showConsumption, showSavings, widgetTitles])

  const activeMode: EnergyTrendMode =
    availableModes.some((entry) => entry.mode === mode)
      ? mode
      : (availableModes[0]?.mode ?? "Consumption")

  const scopeLabel = useMemo(() => {
    if (!scope) return "Combined Areas"
    switch (scope.type) {
      case "all":
        return "All floors"
      case "floor":
        return scope.floorName
      case "area":
        return scope.areaName
      case "multi":
        return scope.areaIds.length === 1 ? "Selected Area" : "Selected Areas"
      default:
        return "Combined Areas"
    }
  }, [scope])

  async function runTrendExport(action: "download" | "email") {
    if (!period) return

    setIsExporting(true)
    try {
      if (action === "download") {
        await downloadEnergyTrendCsv(activeMode, period, scope)
      } else {
        await emailEnergyTrendCsv(activeMode, period, scope)
      }
      onExportSuccess?.(action)
    } catch (exportError) {
      onExportError?.(
        exportError instanceof Error ? exportError.message : "Failed to export energy data",
      )
    } finally {
      setIsExporting(false)
    }
  }

  const primary = activeMode === "Consumption" ? chart.consumption : chart.savings
  const primaryColor = activeMode === "Consumption" ? "#F97316" : "#14B8A6"
  const tooltipBorder =
    activeMode === "Consumption" ? TOOLTIP_BORDER_CONSUMPTION : TOOLTIP_BORDER_SAVINGS
  const highlightDotStroke = activeMode === "Consumption" ? "#FB923C" : "#14B8A6"
  const consumptionLabel = getWidgetTitleOrDefault(widgetTitles, "consumption")
  const savingsLabel = getWidgetTitleOrDefault(widgetTitles, "savings")
  const primaryLabel = activeMode === "Consumption" ? consumptionLabel : savingsLabel
  const fillId = activeMode === "Consumption" ? "consumptionFill" : "savingsFill"
  const timeRange = period ? getEffectiveChartTimeRange(period) : "this_week"
  const chartTimeRange = resolveChartTimeRange(chart.xAxis, timeRange)

  const hasMultiSeries = Boolean(chart.multiSeries && Object.keys(chart.multiSeries).length > 0)
  const seriesEntries = hasMultiSeries ? Object.entries(chart.multiSeries!) : []
  const seriesColors = ["#F97316", "#3B82F6", "#10B981", "#8B5CF6"]
  const chartValues = hasMultiSeries
    ? seriesEntries.flatMap(([, series]) =>
        activeMode === "Consumption" ? series.consumption : series.savings,
      )
    : primary

  const highlightIndex = findHighlightIndex(chart, primary)
  const displayIndex = hoveredIndex ?? highlightIndex
  const tooltipSeriesItems = hasMultiSeries
    ? seriesEntries
        .map(([label, series], entryIndex) => ({
          label,
          value:
            activeMode === "Consumption"
              ? series.consumption[displayIndex]
              : series.savings[displayIndex],
          color: seriesColors[entryIndex % seriesColors.length],
        }))
        .filter((item) => item.value !== null && item.value !== undefined)
    : []
  const hoveredSeriesItem = hoveredSeries
    ? tooltipSeriesItems.find((item) => item.label === hoveredSeries)
    : tooltipSeriesItems[0]
  const displayValue = hoveredInterpolatedValue ?? hoveredSeriesItem?.value ?? primary[displayIndex]
  const tooltipHeight = hoveredSeriesItem ? 56 : TOOLTIP_HEIGHT
  // compute dynamic label sizing/truncation to avoid overlap when labels are long
  const rawTooltipLabel = hoveredSeriesItem?.label ?? primaryLabel
  const tooltipLabelMaxChars = 18
  const truncatedTooltipLabel = rawTooltipLabel.length > tooltipLabelMaxChars
    ? `${rawTooltipLabel.slice(0, tooltipLabelMaxChars - 1)}…`
    : rawTooltipLabel
  let tooltipLabelFontSize = 11
  if (rawTooltipLabel.length > 18) tooltipLabelFontSize = 7
  else if (rawTooltipLabel.length > 12) tooltipLabelFontSize = 8
  const { yMax: chartYMax, yTicks } = getChartYScale(chart, chartValues)
  const xAxisLabels = useMemo(
    () => getChartXAxisLabels(chart.xAxis, chartTimeRange),
    [chart.xAxis, chartTimeRange],
  )
  const xAxisTitle = getEnergyChartXAxisTitle(chartTimeRange)
  const displayX = hoveredSvgX ?? scaleX(displayIndex, chart.xAxis.length)
  const displayY =
    displayValue !== null && displayValue !== undefined
      ? scaleY(displayValue, chartYMax)
      : PADDING.top
  const tooltipTimeLabel = getTooltipTimeLabel(
    chart.xAxis[displayIndex] ?? "",
    displayIndex,
    primary,
  )
  const tooltipX = Math.min(
    Math.max(displayX - TOOLTIP_WIDTH / 2, 8),
    CHART_WIDTH - TOOLTIP_WIDTH - 8,
  )
  const tooltipY = Math.max(tooltipHeight ? displayY - tooltipHeight - 16 : displayY - TOOLTIP_HEIGHT - 16, 8)

  return (
    <div className="dashboard-card p-4">
      <div className="mb-3 flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-2 rounded-xl bg-[#F9FAFB] p-1">
          {availableModes.map((tab) => {
            const isActive = tab.mode === activeMode
            return (
              <button
                key={tab.mode}
                type="button"
                onClick={() => {
                  setMode(tab.mode)
                  setHoveredIndex(null)
                }}
                className="rounded-lg px-4 py-1.5 text-xs font-medium transition-colors"
                style={{
                  backgroundColor: isActive ? "#FFFFFF" : "transparent",
                  color: isActive ? colors.heading : colors.subtitle,
                  boxShadow: isActive ? "0 1px 2px rgba(15, 23, 42, 0.08)" : "none",
                }}
              >
                {tab.label}
              </button>
            )
          })}
        </div>

        <EnergyExportButton
          disabled={!canExport || !period}
          isLoading={isExporting}
          onDownload={() => runTrendExport("download")}
          onEmail={() => runTrendExport("email")}
        />
      </div>

      <div className="overflow-x-auto">
        <svg
          viewBox={`0 0 ${CHART_WIDTH} ${CHART_HEIGHT}`}
          className="w-full min-w-[720px]"
          role="img"
          aria-label="Energy trend chart"
          onMouseLeave={() => {
            setHoveredIndex(null)
            setHoveredSeries(null)
          }}
        >
          <defs>
            <linearGradient id={fillId} x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor={primaryColor} stopOpacity="0.35" />
              <stop offset="100%" stopColor={primaryColor} stopOpacity="0.02" />
            </linearGradient>
            <filter id="energyTrendTooltipShadow" x="-20%" y="-20%" width="140%" height="140%">
              <feDropShadow dx="0" dy="2" stdDeviation="3" floodColor="#0F172A" floodOpacity="0.08" />
            </filter>
          </defs>

          <text
            x={14}
            y={CHART_HEIGHT / 2}
            fill={AXIS_COLOR}
            fontSize={AXIS_TICK_SIZE}
            fontFamily={AXIS_FONT}
            transform={`rotate(-90 14 ${CHART_HEIGHT / 2})`}
            textAnchor="middle"
          >
            {chart.unit}
          </text>

          {yTicks.map((tick) => {
            const y = scaleY(tick, chartYMax)
            return (
              <g key={tick}>
                <line
                  x1={PADDING.left}
                  x2={CHART_WIDTH - PADDING.right}
                  y1={y}
                  y2={y}
                  stroke={GRID_COLOR}
                />
                <text
                  x={PADDING.left - 10}
                  y={y + 4}
                  textAnchor="end"
                  fill={AXIS_COLOR}
                  fontSize={AXIS_TICK_SIZE}
                  fontFamily={AXIS_FONT}
                >
                  {formatYTickLabel(tick)}
                </text>
              </g>
            )
          })}

          {hasMultiSeries ? (
            seriesEntries.map(([label, series], entryIndex) => {
              const values = activeMode === "Consumption" ? series.consumption : series.savings
              const linePath = buildPath(values, chartYMax)
              return (
                <g key={label}>
                  <path
                    d={buildAreaPath(values, chartYMax)}
                    fill="none"
                    stroke={seriesColors[entryIndex % seriesColors.length]}
                    strokeWidth={2}
                    opacity={0.35}
                    pointerEvents="none"
                  />
                  <path
                    d={linePath}
                    fill="none"
                    stroke={seriesColors[entryIndex % seriesColors.length]}
                    strokeWidth={2.5}
                    pointerEvents="none"
                  />
                  {/* per-line overlay removed in favor of a single top-level hover rect */}
                </g>
              )
            })
          ) : (
            <>
              <path d={buildAreaPath(primary, chartYMax)} fill={`url(#${fillId})`} />
              <path
                d={buildPath(primary, chartYMax)}
                fill="none"
                stroke={primaryColor}
                strokeWidth={2.5}
              />
            </>
          )}

          {xAxisLabels.map(({ fraction, label }) => (
            <text
              key={`${label}-${fraction}`}
              x={fractionToChartX(fraction, CHART_WIDTH, PADDING.left, PADDING.right)}
              y={CHART_HEIGHT - 18}
              textAnchor="middle"
              fill={AXIS_COLOR}
              fontSize={AXIS_TICK_SIZE}
              fontFamily={AXIS_FONT}
            >
              {label}
            </text>
          ))}

          <text
            x={PADDING.left}
            y={CHART_HEIGHT - 4}
            fill={AXIS_COLOR}
            fontSize={AXIS_TITLE_SIZE}
            fontFamily={AXIS_FONT}
          >
            {xAxisTitle}
          </text>

          {hasMultiSeries
            ? seriesEntries.flatMap(([label, series]) => {
                const values = activeMode === "Consumption" ? series.consumption : series.savings
                return values.map((value, index) => {
                  if (value === null || value === undefined) return null

                  const pointX = scaleX(index, chart.xAxis.length)
                  const pointY = scaleY(value, chartYMax)

                  return (
                    <circle
                      key={`hover-${label}-${index}`}
                      cx={pointX}
                      cy={pointY}
                      r={16}
                      fill="rgba(255,255,255,0.01)"
                      pointerEvents="all"
                      className="cursor-pointer"
                      onMouseEnter={() => {
                        setHoveredIndex(index)
                        setHoveredSeries(label)
                      }}
                    />
                  )
                })
              })
            : primary.map((value, index) => {
                if (value === null || value === undefined) return null

                const pointX = scaleX(index, chart.xAxis.length)
                const pointY = scaleY(value, chartYMax)

                return (
                  <circle
                    key={`hover-${index}`}
                    cx={pointX}
                    cy={pointY}
                    r={16}
                    fill="rgba(255,255,255,0.01)"
                    pointerEvents="all"
                    className="cursor-pointer"
                    onMouseEnter={() => {
                      setHoveredIndex(index)
                      setHoveredSeries(null)
                    }}
                  />
                )
              })}

          {hasMultiSeries && (
            <rect
              x={PADDING.left}
              y={PADDING.top}
              width={CHART_WIDTH - PADDING.left - PADDING.right}
              height={CHART_HEIGHT - PADDING.top - PADDING.bottom}
              fill="transparent"
              pointerEvents="all"
              onMouseMove={(e) => {

                const svg = (e.currentTarget.ownerSVGElement as SVGSVGElement)
                const rect = svg.getBoundingClientRect()
                const clientX = e.clientX
                const clientY = e.clientY
                const relativeX = clientX - rect.left
                const relativeY = clientY - rect.top

                // Convert client (pixel) coordinates to SVG viewBox coordinates
                const svgX = (relativeX / rect.width) * CHART_WIDTH
                const svgY = (relativeY / rect.height) * CHART_HEIGHT

                const innerWidth = CHART_WIDTH - PADDING.left - PADDING.right
                const count = chart.xAxis.length
                if (count <= 1) {
                  setHoveredIndex(0)
                  return
                }
                const fraction = Math.max(0, Math.min(1, (svgX - PADDING.left) / innerWidth))
                const targetIndex = Math.round(fraction * (count - 1))

                // Keep the active hover x anchored to the selected data point.
                const prevSvgX = hoveredSvgX

                // For each series, compute an interpolated value at fractional index and
                // pick the series whose interpolated point is closest (euclidean) to the cursor.
                let bestLabel: string | null = null
                let bestIndex: number | null = null
                let bestDist = Number.POSITIVE_INFINITY
                let bestInterpolatedValue: number | null = null

                for (const [otherLabel, otherSeries] of seriesEntries) {
                  const values = activeMode === "Consumption" ? otherSeries.consumption : otherSeries.savings
                  // Interpolate value at fractional index
                  const fracIdx = (svgX - PADDING.left) / (CHART_WIDTH - PADDING.left - PADDING.right) * (count - 1)
                  if (isNaN(fracIdx) || !isFinite(fracIdx)) continue
                  const leftIdx = Math.floor(fracIdx)
                  const rightIdx = Math.ceil(fracIdx)
                  let interpVal: number | null = null

                  // find nearest non-null to the left
                  let li = leftIdx
                  while (li >= 0 && (values[li] === null || values[li] === undefined)) li -= 1
                  // find nearest non-null to the right
                  let ri = rightIdx
                  while (ri < count && (values[ri] === null || values[ri] === undefined)) ri += 1

                  if (li >= 0 && ri < count && li !== ri) {
                    const leftVal = values[li] as number
                    const rightVal = values[ri] as number
                    const t = (fracIdx - li) / (ri - li)
                    interpVal = leftVal + (rightVal - leftVal) * t
                  } else if (li >= 0) {
                    interpVal = values[li] as number
                  } else if (ri < count) {
                    interpVal = values[ri] as number
                  } else {
                    continue
                  }

                  const py = scaleY(interpVal as number, chartYMax)
                  const dy = py - svgY
                  const dist = Math.abs(dy)
                  if (dist < bestDist) {
                    bestDist = dist
                    bestLabel = otherLabel
                    bestIndex = Math.round(fracIdx)
                    bestInterpolatedValue = interpVal
                  }
                }

                if (bestLabel) {
                  // Hysteresis: avoid switching when distances are similar to prevent jitter.
                  const SWITCH_THRESHOLD_PX = 6
                  let shouldSwitch = true
                  // If the cursor moved significantly from previous position, allow switching.
                  if (prevSvgX !== null && Math.abs(svgX - prevSvgX) > 10) {
                    shouldSwitch = true
                  }

                  if (hoveredSeries && hoveredIndex !== null) {
                    const prevSeries = hoveredSeries
                    const prevIdx = hoveredIndex
                    const prevValues = seriesEntries.find(([l]) => l === prevSeries)?.[1]
                    if (prevValues) {
                      const prevVals = activeMode === "Consumption" ? prevValues.consumption : prevValues.savings
                      const prevVal = prevVals[prevIdx]
                      if (prevVal !== null && prevVal !== undefined) {
                        const prevPx = scaleX(prevIdx, chart.xAxis.length)
                        const prevPy = scaleY(prevVal, chartYMax)
                        const prevDx = prevPx - svgX
                        const prevDy = prevPy - svgY
                        const prevDist = Math.sqrt(prevDx * prevDx + prevDy * prevDy)
                        if (prevDist <= bestDist + SWITCH_THRESHOLD_PX) {
                          shouldSwitch = false
                        }
                      }
                    }
                  }

                  if (shouldSwitch) {
                    // schedule debounce commit with the exact selected point X coordinate,
                    // so the tooltip stays anchored to the data point.
                    pendingHoverRef.current = {
                      series: bestLabel,
                      index: bestIndex,
                      svgX: bestIndex !== null ? scaleX(bestIndex, chart.xAxis.length) : null,
                      interp: bestInterpolatedValue,
                    }
                    if (hoverDebounceRef.current) window.clearTimeout(hoverDebounceRef.current)
                    hoverDebounceRef.current = window.setTimeout(commitPendingHover, 80)
                  } else {
                    // keep previous hoveredIndex/series; but still update index if previous series has a nearer point
                    // (no-op here to retain UX)
                  }
                } else {
                  setHoveredIndex(targetIndex)
                  setHoveredSeries(null)
                  setHoveredSvgX(scaleX(targetIndex, chart.xAxis.length))
                  setHoveredInterpolatedValue(null)
                }
              }}
              onMouseLeave={() => {
                setHoveredIndex(null)
                setHoveredSeries(null)
                setHoveredSvgX(null)
                setHoveredInterpolatedValue(null)
              }}
            />
          )}

          {displayValue !== null && displayValue !== undefined && (
            <circle
              cx={displayX}
              cy={displayY}
              r={hoveredIndex !== null ? 4 : 3}
              fill="#FFFFFF"
              stroke={highlightDotStroke}
              strokeWidth={2.5}
            />
          )}

          {hoveredIndex !== null && displayValue !== null && displayValue !== undefined && (
            <>
              <line
                x1={displayX}
                x2={displayX}
                y1={PADDING.top}
                y2={CHART_HEIGHT - PADDING.bottom}
                stroke="#E5E7EB"
                strokeDasharray="4 4"
              />

              <g transform={`translate(${tooltipX}, ${tooltipY})`}>
                <rect
                  width={TOOLTIP_WIDTH}
                  height={tooltipHeight}
                  rx={10}
                  fill="#FFFFFF"
                  stroke={tooltipBorder}
                  strokeWidth={1}
                  filter="url(#energyTrendTooltipShadow)"
                />
                <text
                  x="12"
                  y="14"
                  textAnchor="start"
                  fill="#6B7280"
                  fontSize={10}
                  fontWeight={500}
                  fontFamily={AXIS_FONT}
                >
                  {tooltipTimeLabel}
                </text>
                {hoveredSeriesItem ? (
                  <>
                    <text
                      x="12"
                      y="30"
                      textAnchor="start"
                      fill="#6B7280"
                      fontSize={tooltipLabelFontSize}
                      fontWeight={400}
                      fontFamily={AXIS_FONT}
                    >
                      {truncatedTooltipLabel}
                    </text>
                    <text
                      x={TOOLTIP_WIDTH - 12}
                      y="46"
                      textAnchor="end"
                      fill="#111827"
                      fontSize={13}
                      fontWeight={700}
                      fontFamily={AXIS_FONT}
                    >
                      {formatChartValue(hoveredSeriesItem.value)} {chart.unit}
                    </text>
                  </>
                ) : (
                  <>
                    <text
                      x="12"
                      y="34"
                      textAnchor="start"
                      fill="#757575"
                      fontSize={AXIS_TICK_SIZE}
                      fontWeight={400}
                      fontFamily={AXIS_FONT}
                    >
                      {primaryLabel}
                    </text>
                    <text
                      x={TOOLTIP_WIDTH - 12}
                      y="34"
                      textAnchor="end"
                      fill="#1A1A1A"
                      fontSize={AXIS_TICK_SIZE}
                      fontWeight={600}
                      fontFamily={AXIS_FONT}
                    >
                      {formatChartValue(displayValue)} {chart.unit}
                    </text>
                  </>
                )}
              </g>
            </>
          )}
        </svg>
      </div>

      <div className="mt-3 flex flex-wrap items-center justify-between gap-3">
        {hasMultiSeries ? (
          <div className="flex flex-wrap items-center gap-3 text-xs text-[#6B7280]">
            {seriesEntries.map(([label], index) => (
              <span key={label} className="inline-flex items-center gap-2">
                <span
                  className="h-2 w-2 rounded-full"
                  style={{ backgroundColor: seriesColors[index % seriesColors.length] }}
                />
                {label}
              </span>
            ))}
          </div>
        ) : (
          <div className="flex flex-wrap items-center gap-4 text-xs text-[#6B7280]">
            <span className="inline-flex items-center gap-2">
              <span className="h-2 w-2 rounded-full" style={{ backgroundColor: primaryColor }} />
              {primaryLabel}{" "}
              <strong className="font-semibold text-[#111827]">
                {displayValue !== null && displayValue !== undefined
                  ? `${formatChartValue(displayValue)} ${chart.unit}`
                  : ""}
              </strong>
            </span>
          </div>
        )}

        <span className="rounded-full bg-[#F3F4F6] px-3 py-1 text-xs font-medium text-[#374151]">
          {scopeLabel}
        </span>
      </div>
    </div>
  )
}
