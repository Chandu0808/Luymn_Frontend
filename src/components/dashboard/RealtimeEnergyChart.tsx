import { useEffect, useMemo, useState } from "react"
import { fetchUnifiedEnergyData, mapUnifiedEnergyToPeriodMetric } from "../../api/energy"
import { getDefaultPeriod } from "../../lib/energyPeriod"
import type { EnergyChartSeries, EnergyChartTab } from "../../types/energy"

const CHART_WIDTH = 900
const CHART_HEIGHT = 228
const PADDING = { top: 20, right: 36, bottom: 48, left: 44 }
const TODAY_X_HOURS = [0, 2, 4, 6, 8, 10, 12, 14, 16, 18, 20, 22, 24] as const

const TOOLTIP_BORDER = "#FDBA74"
const TOOLTIP_WIDTH = 148
const TOOLTIP_HEIGHT = 46
const HIGHLIGHT_DOT_STROKE = "#FB923C"
const AXIS_TICK_COLOR = "#A1A1AA"
const AXIS_TITLE_COLOR = "#9CA3AF"
const AXIS_TICK_FONT_SIZE = 10
const AXIS_TITLE_FONT_SIZE = 10
const X_TICK_Y = CHART_HEIGHT - 24
const X_TITLE_Y = CHART_HEIGHT - 8
const TODAY_Y_MAX = 100
const TODAY_Y_TICKS = [0, 20, 40, 60, 80, 100]

const ENERGY_CHART_TABS: EnergyChartTab[] = ["Today", "Week", "Month", "Year"]

const TIME_RANGE_BY_TAB: Record<EnergyChartTab, "this_day" | "this_week" | "this_month" | "this_year"> = {
  Today: "this_day",
  Week: "this_week",
  Month: "this_month",
  Year: "this_year",
}

const SAVED_LABEL_BY_TAB: Record<EnergyChartTab, string> = {
  Today: "Saved today",
  Week: "Saved this week",
  Month: "Saved this month",
  Year: "Saved this year",
}

const X_AXIS_TITLE_BY_TAB: Record<EnergyChartTab, string> = {
  Today: "Time (hrs)",
  Week: "Day",
  Month: "Day",
  Year: "Month",
}

function scaleX(index: number, count: number): number {
  const innerWidth = CHART_WIDTH - PADDING.left - PADDING.right
  if (count <= 1) return PADDING.left
  return PADDING.left + (index / (count - 1)) * innerWidth
}

function scaleXByHour(hour: number): number {
  const innerWidth = CHART_WIDTH - PADDING.left - PADDING.right
  const clampedHour = Math.min(Math.max(hour, 0), 24)
  return PADDING.left + (clampedHour / 24) * innerWidth
}

function getTodayXTickX(hour: number): number {
  if (hour === 24) return CHART_WIDTH - PADDING.right
  return scaleXByHour(hour)
}

function getTodayXTickAnchor(hour: number): "start" | "middle" | "end" {
  if (hour === 0) return "start"
  if (hour === 24) return "end"
  return "middle"
}

type XAxisDisplayPoint = {
  label: string
  index?: number
  hour?: number
}

function scaleY(value: number, maxValue: number): number {
  const innerHeight = CHART_HEIGHT - PADDING.top - PADDING.bottom
  const safeMax = maxValue > 0 ? maxValue : 1
  return PADDING.top + innerHeight - (value / safeMax) * innerHeight
}

function parseHourFromLabel(label: string): number | null {
  const hourMatch = label.match(/^(\d{1,2}):(\d{2})/)
  if (!hourMatch) return null

  return Number(hourMatch[1]) + Number(hourMatch[2]) / 60
}

function scaleXForIndex(
  index: number,
  labels: string[],
  tab: EnergyChartTab,
): number {
  if (tab === "Today" && labels[index]) {
    const hour = parseHourFromLabel(labels[index])
    if (hour !== null) return scaleXByHour(Math.min(hour, 24))
  }

  return scaleX(index, Math.max(labels.length, 1))
}

function formatChartMetricValue(value: number | null | undefined): string {
  if (value === null || value === undefined) return "—"
  if (Math.abs(value % 1) < 0.05) return String(Math.round(value))
  return value.toFixed(1).replace(/\.0$/, "")
}

function toChartValue(value: number): number {
  return value
}

function getChartYScale(
  tab: EnergyChartTab,
  unit: string,
  maxLimit: number,
): { yMax: number; yTicks: number[] } {
  if (tab === "Today" && unit.toLowerCase() === "kwh") {
    return { yMax: TODAY_Y_MAX, yTicks: TODAY_Y_TICKS }
  }

  if (tab === "Today") {
    const yTicks = getYTicks(maxLimit)
    return { yMax: yTicks[yTicks.length - 1] ?? maxLimit, yTicks }
  }

  return { yMax: maxLimit, yTicks: getYTicks(maxLimit) }
}

function buildPath(
  values: (number | null)[],
  labels: string[],
  yMax: number,
  tab: EnergyChartTab,
): string {
  const segments: string[] = []

  values.forEach((value, index) => {
    if (value === null) return

    const x = scaleXForIndex(index, labels, tab)
    const y = scaleY(toChartValue(value), yMax)
    const command = segments.length === 0 ? "M" : "L"
    segments.push(`${command} ${x} ${y}`)
  })

  return segments.join(" ")
}

function buildAreaPath(
  values: (number | null)[],
  labels: string[],
  yMax: number,
  tab: EnergyChartTab,
): string {
  const linePath = buildPath(values, labels, yMax, tab)
  if (!linePath) return ""

  const firstIndex = values.findIndex((value) => value !== null)
  const lastIndex = values.length - 1 - [...values].reverse().findIndex((value) => value !== null)
  if (firstIndex < 0 || lastIndex < 0) return ""

  const firstX = scaleXForIndex(firstIndex, labels, tab)
  const lastX = scaleXForIndex(lastIndex, labels, tab)
  const bottomY = CHART_HEIGHT - PADDING.bottom

  return `${linePath} L ${lastX} ${bottomY} L ${firstX} ${bottomY} Z`
}

function getYTicks(maxLimit: number): number[] {
  const safeMax = maxLimit > 0 ? maxLimit : 100

  if (safeMax <= 120) {
    const step = 20
    const ticks: number[] = []
    for (let value = 0; value <= safeMax; value += step) {
      ticks.push(value)
    }
    if (ticks[ticks.length - 1] !== safeMax) {
      ticks.push(safeMax)
    }
    return ticks
  }

  const step = Math.max(Math.ceil(safeMax / 5), 1)
  const ticks: number[] = []

  for (let value = 0; value <= safeMax; value += step) {
    ticks.push(value)
  }

  if (ticks[ticks.length - 1] !== safeMax) {
    ticks.push(safeMax)
  }

  return ticks
}

function findHighlightIndex(series: EnergyChartSeries): number {
  const peakIndex = series.xAxis.indexOf(series.peakTime)
  if (peakIndex >= 0 && series.consumption[peakIndex] !== null) {
    return peakIndex
  }

  for (let index = series.consumption.length - 1; index >= 0; index -= 1) {
    if (series.consumption[index] !== null) return index
  }

  return 0
}

function getNumericValues(values: (number | null)[]): number[] {
  return values.filter((value): value is number => value !== null && value !== undefined)
}

function formatXAxisLabel(label: string, tab: EnergyChartTab): string {
  if (tab === "Today") {
    const hourMatch = label.match(/^(\d{1,2}):\d{2}/)
    if (hourMatch) return hourMatch[1].padStart(2, "0")

    const numericMatch = label.match(/^(\d{1,2})$/)
    if (numericMatch) return numericMatch[1].padStart(2, "0")

    return label
  }

  if (tab === "Week") {
    const dayMatch = label.match(/^([A-Za-z]{3})/)
    if (dayMatch) return dayMatch[1]
  }

  if (tab === "Year") {
    const monthMatch = label.match(/^([A-Za-z]{3})/)
    if (monthMatch) return monthMatch[1]
  }

  return label
}

function getXAxisDisplay(
  labels: string[],
  tab: EnergyChartTab,
): XAxisDisplayPoint[] {
  if (tab === "Today") {
    return TODAY_X_HOURS.map((hour) => ({
      hour,
      label: String(hour).padStart(2, "0"),
    }))
  }

  if (labels.length === 0) return []

  const step = Math.max(1, Math.floor(labels.length / 12))
  const points: XAxisDisplayPoint[] = []

  labels.forEach((label, index) => {
    if (index % step === 0 || index === labels.length - 1) {
      points.push({ index, label: formatXAxisLabel(label, tab) })
    }
  })

  return points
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
  return index === lastIndex ? `${timeLabel} · now` : timeLabel
}

function getDisplayX(
  point: XAxisDisplayPoint,
  labelCount: number,
  tab: EnergyChartTab,
): number {
  if (tab === "Today" && point.hour !== undefined) {
    return getTodayXTickX(point.hour)
  }

  return scaleX(point.index ?? 0, labelCount)
}

export function RealtimeEnergyChart({
  embedded = false,
  usePrefetchedToday = false,
  prefetchedTodaySeries = null,
  prefetchedTodayLoading = false,
}: {
  embedded?: boolean
  usePrefetchedToday?: boolean
  prefetchedTodaySeries?: EnergyChartSeries | null
  prefetchedTodayLoading?: boolean
}) {
  const [activeTab, setActiveTab] = useState<EnergyChartTab>("Today")
  const [series, setSeries] = useState<EnergyChartSeries | null>(null)
  const [isLoading, setIsLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [hoveredIndex, setHoveredIndex] = useState<number | null>(null)

  useEffect(() => {
    let cancelled = false

    async function loadEnergyData() {
      if (
        embedded &&
        usePrefetchedToday &&
        activeTab === "Today"
      ) {
        if (!cancelled) {
          setSeries(prefetchedTodaySeries)
          setIsLoading(prefetchedTodayLoading)
          setError(null)
          setHoveredIndex(null)
        }
        return
      }

      setIsLoading(true)
      setError(null)
      setHoveredIndex(null)

      try {
        const data = await fetchUnifiedEnergyData(getDefaultPeriod(TIME_RANGE_BY_TAB[activeTab]))
        if (!cancelled) {
          setSeries(data)
        }
      } catch (loadError) {
        if (!cancelled) {
          setSeries(null)
          setError(
            loadError instanceof Error ? loadError.message : "Failed to load energy data",
          )
        }
      } finally {
        if (!cancelled) {
          setIsLoading(false)
        }
      }
    }

    loadEnergyData()

    return () => {
      cancelled = true
    }
  }, [
    activeTab,
    embedded,
    usePrefetchedToday,
    prefetchedTodaySeries,
    prefetchedTodayLoading,
  ])

  const maxValue = series?.maxLimit ?? 100
  const liveValues = series?.consumption ?? []
  const xAxisLabels = series?.xAxis ?? []
  const unit = series?.unit ?? "kWh"
  const { yMax: chartYMax, yTicks } = getChartYScale(activeTab, unit, maxValue)
  const highlightIndex = series ? findHighlightIndex(series) : 0
  const displayIndex = hoveredIndex ?? highlightIndex
  const displayLive = liveValues[displayIndex]
  const displayX = scaleXForIndex(displayIndex, xAxisLabels, activeTab)
  const displayY =
    displayLive !== null && displayLive !== undefined
      ? scaleY(toChartValue(displayLive), chartYMax)
      : PADDING.top
  const tooltipTimeLabel = getTooltipTimeLabel(
    xAxisLabels[displayIndex] ?? "",
    displayIndex,
    liveValues,
  )
  const tooltipX = Math.min(
    Math.max(displayX - TOOLTIP_WIDTH / 2, 8),
    CHART_WIDTH - TOOLTIP_WIDTH - 8,
  )
  const tooltipY = Math.max(displayY - TOOLTIP_HEIGHT - 16, 10)
  const plotWidth = CHART_WIDTH - PADDING.left - PADDING.right
  const plotHeight = CHART_HEIGHT - PADDING.top - PADDING.bottom

  const { peakValue, minValue } = useMemo(() => {
    if (series?.peakConsumption !== null && series?.peakConsumption !== undefined) {
      if (series.minConsumption !== null && series.minConsumption !== undefined) {
        return {
          peakValue: series.peakConsumption,
          minValue: series.minConsumption,
        }
      }
    }

    const numeric = getNumericValues(liveValues)
    if (numeric.length === 0) {
      return { peakValue: null, minValue: null }
    }
    return {
      peakValue: Math.max(...numeric),
      minValue: Math.min(...numeric),
    }
  }, [liveValues, series])

  const xAxisDisplay = useMemo(
    () => getXAxisDisplay(xAxisLabels, activeTab),
    [xAxisLabels, activeTab],
  )
  const savedPeriodTotal = useMemo(() => {
    if (!series) return null
    return mapUnifiedEnergyToPeriodMetric(series).saved
  }, [series])
  const yAxisUnitY = CHART_HEIGHT - PADDING.bottom - 6

  return (
    <section
      className={`energy-chart-section${embedded ? " energy-chart-section--embedded" : ""}`}
    >
      <div className="energy-chart-section__header">
        <div>
          <h2 className="dashboard-panel-header__title energy-chart-section__title">
            <span className="dashboard-panel-header__dot" aria-hidden="true" />
            Real-time Energy
          </h2>
          <p className="energy-chart-section__subtitle">Consumption · all floors</p>
        </div>

        <div className="energy-chart-section__tabs">
          {ENERGY_CHART_TABS.map((tab) => {
            const isActive = tab === activeTab
            return (
              <button
                key={tab}
                type="button"
                onClick={() => setActiveTab(tab)}
                className={`energy-chart-section__tab${isActive ? " energy-chart-section__tab--active" : ""}`}
              >
                {tab}
              </button>
            )
          })}
        </div>
      </div>

      {error && (
        <p className="mb-3 text-xs text-red-500" role="alert">
          {error}
        </p>
      )}

      <div className="energy-chart-section__box">
        <div className="energy-chart-section__canvas">
          <svg
            viewBox={`0 0 ${CHART_WIDTH} ${CHART_HEIGHT}`}
            className="block h-auto w-full overflow-visible"
            preserveAspectRatio="xMidYMid meet"
            role="img"
            aria-label="Real-time energy consumption chart"
            onMouseLeave={() => setHoveredIndex(null)}
          >
            <defs>
              <radialGradient
                id="energyPlotBg"
                cx="0%"
                cy="0%"
                r="95%"
                fx="0%"
                fy="0%"
              >
                <stop offset="0%" stopColor="#FBCFE8" stopOpacity="0.5" />
                <stop offset="32%" stopColor="#E9D5FF" stopOpacity="0.34" />
                <stop offset="62%" stopColor="#FDF2F8" stopOpacity="0.18" />
                <stop offset="100%" stopColor="#FFFFFF" stopOpacity="0" />
              </radialGradient>
              <linearGradient id="energyLine" x1="0%" y1="0%" x2="100%" y2="0%">
                <stop offset="0%" stopColor="#FB923C" />
                <stop offset="35%" stopColor="#F472B6" />
                <stop offset="70%" stopColor="#C084FC" />
                <stop offset="100%" stopColor="#6366F1" />
              </linearGradient>
              <linearGradient id="energyFill" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor="#FDBA74" stopOpacity="0.52" />
                <stop offset="42%" stopColor="#F9A8D4" stopOpacity="0.32" />
                <stop offset="100%" stopColor="#F3E8FF" stopOpacity="0.12" />
              </linearGradient>
              <filter id="energyDotGlow" x="-50%" y="-50%" width="200%" height="200%">
                <feGaussianBlur stdDeviation="2.5" result="blur" />
                <feMerge>
                  <feMergeNode in="blur" />
                  <feMergeNode in="SourceGraphic" />
                </feMerge>
              </filter>
              <filter id="tooltipShadow" x="-20%" y="-20%" width="140%" height="140%">
                <feDropShadow dx="0" dy="2" stdDeviation="4" floodColor="#0F172A" floodOpacity="0.1" />
              </filter>
            </defs>

            <rect
              x={PADDING.left}
              y={PADDING.top}
              width={plotWidth}
              height={plotHeight}
              fill="url(#energyPlotBg)"
              rx="6"
            />

            <text
              x={10}
              y={yAxisUnitY}
              fill={AXIS_TICK_COLOR}
              fontSize={AXIS_TICK_FONT_SIZE}
              fontWeight="400"
              fontFamily="Inter, sans-serif"
              transform={`rotate(-90 10 ${yAxisUnitY})`}
              textAnchor="middle"
            >
              {unit}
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
                    stroke="#E5E7EB"
                    strokeWidth="1"
                    strokeDasharray="4 6"
                  />
                  <text
                    x={PADDING.left - 8}
                    y={y + 3}
                    textAnchor="end"
                    fill={AXIS_TICK_COLOR}
                    fontSize={AXIS_TICK_FONT_SIZE}
                    fontWeight="400"
                    fontFamily="Inter, sans-serif"
                  >
                    {tick}
                  </text>
                </g>
              )
            })}

            {xAxisDisplay.map((point) => {
              const x = getDisplayX(point, xAxisLabels.length, activeTab)
              return (
                <line
                  key={`grid-${point.label}-${point.hour ?? point.index}`}
                  x1={x}
                  x2={x}
                  y1={PADDING.top}
                  y2={CHART_HEIGHT - PADDING.bottom}
                  stroke="#E5E7EB"
                  strokeWidth="1"
                  strokeDasharray="4 6"
                />
              )
            })}

            {xAxisDisplay.map((point) => {
              const x = getDisplayX(point, xAxisLabels.length, activeTab)
              const textAnchor =
                activeTab === "Today" && point.hour !== undefined
                  ? getTodayXTickAnchor(point.hour)
                  : "middle"

              return (
                <text
                  key={`tick-${point.label}-${point.hour ?? point.index}`}
                  x={x}
                  y={X_TICK_Y}
                  textAnchor={textAnchor}
                  fill={AXIS_TICK_COLOR}
                  fontSize={AXIS_TICK_FONT_SIZE}
                  fontWeight="400"
                  fontFamily="Inter, sans-serif"
                >
                  {point.label}
                </text>
              )
            })}

            <text
              x={PADDING.left}
              y={X_TITLE_Y}
              textAnchor="start"
              fill={AXIS_TITLE_COLOR}
              fontSize={AXIS_TITLE_FONT_SIZE}
              fontWeight="400"
              fontFamily="Inter, sans-serif"
            >
              {X_AXIS_TITLE_BY_TAB[activeTab]}
            </text>

            {isLoading && (
              <>
                {series && liveValues.length > 0 && (
                  <rect
                    x={PADDING.left}
                    y={PADDING.top}
                    width={plotWidth}
                    height={plotHeight}
                    fill="#FFFFFF"
                    opacity="0.72"
                    rx="6"
                  />
                )}
              <text
                x={CHART_WIDTH / 2}
                y={CHART_HEIGHT / 2}
                textAnchor="middle"
                fill="#9CA3AF"
                fontSize="13"
                fontFamily="Inter, sans-serif"
              >
                Loading energy data...
              </text>
              </>
            )}

            {!isLoading && liveValues.length > 0 && (
              <>
                <path
                  d={buildAreaPath(liveValues, xAxisLabels, chartYMax, activeTab)}
                  fill="url(#energyFill)"
                />
                <path
                  d={buildPath(liveValues, xAxisLabels, chartYMax, activeTab)}
                  fill="none"
                  stroke="url(#energyLine)"
                  strokeWidth="2.5"
                />

                {liveValues.map((value, index) => {
                  if (value === null || value === undefined) return null

                  const pointX = scaleXForIndex(index, xAxisLabels, activeTab)
                  const pointY = scaleY(toChartValue(value), chartYMax)

                  return (
                    <circle
                      key={`hover-${index}`}
                      cx={pointX}
                      cy={pointY}
                      r="10"
                      fill="transparent"
                      className="cursor-pointer"
                      onMouseEnter={() => setHoveredIndex(index)}
                    />
                  )
                })}

                {hoveredIndex !== null &&
                  displayLive !== null &&
                  displayLive !== undefined && (
                  <>
                    <line
                      x1={displayX}
                      x2={displayX}
                      y1={PADDING.top}
                      y2={CHART_HEIGHT - PADDING.bottom}
                      stroke="#E5E7EB"
                      strokeDasharray="4 4"
                    />
                    <circle
                      cx={displayX}
                      cy={displayY}
                      r="12"
                      fill="#FB923C"
                      opacity="0.18"
                    />
                    <circle
                      cx={displayX}
                      cy={displayY}
                      r="6"
                      fill="#FFFFFF"
                      stroke={HIGHLIGHT_DOT_STROKE}
                      strokeWidth="2.5"
                    />

                    <g transform={`translate(${tooltipX}, ${tooltipY})`}>
                      <rect
                        width={TOOLTIP_WIDTH}
                        height={TOOLTIP_HEIGHT}
                        rx="10"
                        fill="#FFFFFF"
                        stroke={TOOLTIP_BORDER}
                        strokeWidth="1"
                        filter="url(#tooltipShadow)"
                      />
                      <text
                        x={TOOLTIP_WIDTH / 2}
                        y="17"
                        textAnchor="middle"
                        fill="#9CA3AF"
                        fontSize="10"
                        fontWeight="400"
                        fontFamily="Inter, sans-serif"
                      >
                        {tooltipTimeLabel}
                      </text>
                      <text
                        x="12"
                        y="34"
                        textAnchor="start"
                        fill="#757575"
                        fontSize="11"
                        fontWeight="400"
                        fontFamily="Inter, sans-serif"
                      >
                        Live
                      </text>
                      <text
                        x={TOOLTIP_WIDTH - 12}
                        y="34"
                        textAnchor="end"
                        fill="#1A1A1A"
                        fontSize="11"
                        fontWeight="600"
                        fontFamily="Inter, sans-serif"
                      >
                        {displayLive} {unit}
                      </text>
                    </g>
                  </>
                )}
              </>
            )}
          </svg>
        </div>

        {series && !isLoading && (
          <div className="energy-chart-section__legend">
            <div className="energy-chart-section__legend-items">
              <span className="energy-chart-section__legend-item">
                <span className="energy-chart-section__legend-dot energy-chart-section__legend-dot--live" />
                Consumption{" "}
                <strong className="energy-chart-section__legend-value">
                  {formatChartMetricValue(displayLive)} {unit}
                </strong>
              </span>
              <span className="energy-chart-section__legend-item">
                <span className="energy-chart-section__legend-dot energy-chart-section__legend-dot--saved" />
                {SAVED_LABEL_BY_TAB[activeTab]}{" "}
                <strong className="energy-chart-section__legend-value">
                  {savedPeriodTotal !== null ? savedPeriodTotal.toFixed(1) : "—"} {unit}
                </strong>
              </span>
            </div>
            {peakValue !== null && minValue !== null && (
              <span className="energy-chart-section__legend-stats">
                Peak {peakValue.toFixed(1)} - Min {minValue.toFixed(1)}
              </span>
            )}
          </div>
        )}
      </div>
    </section>
  )
}
