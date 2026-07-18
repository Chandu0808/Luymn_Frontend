import { useEffect, useState, type ReactNode } from "react"
import {
  formatPeriodNavigatorLabel,
  getDefaultPeriod,
  getEnergyPeriodSubtitle,
  isCustomPeriodComplete,
} from "../../../lib/energyPeriod"
import {
  downloadAreaGroupConsumptionCsv,
  emailAreaGroupConsumptionCsv,
  fetchEnergyTabData,
  getCachedEnergyTabData,
} from "../../../api/energy"
import {
  fetchWidgetTitleMap,
  getWidgetTitleOrDefault,
  type RenameableWidgetKey,
  type WidgetTitleRecord,
} from "../../../api/widgetTitles"
import {
  fetchWidgetVisibilityMap,
  isWidgetVisible,
  type WidgetVisibilityMap,
} from "../../../api/widgetConfiguration"
import { fetchFloorOptions, getCachedFloorOptions } from "../../../api/floors"
import { fetchDashboardGreetingStats } from "../../../api/dashboard"
import { getDashboardScopeSubtitle } from "../../../lib/dashboardScope"
import { dashboardTokens } from "../../../styles/dashboardTokens"
import {
  type EnergyPeriodSelection,
  type EnergyTabData,
} from "../../../types/energy"
import type { EnergyScopeSelection, FloorOption } from "../../../types/floor"
import { DonutChart } from "./DonutChart"
import { EnergyExportButton } from "./EnergyExportButton"
import { EnergyTabHeader } from "./EnergyTabHeader"
import { EnergyTrendChart } from "./EnergyTrendChart"
import { ExportFeedbackToast } from "../ExportFeedbackToast"
import { WidgetBodySkeleton } from "../WidgetBodySkeleton"
import {
  EXPORT_FEEDBACK_MESSAGES,
  type ExportFeedbackAction,
} from "../../../lib/exportFeedback"

function toDisplayNumber(value: number | string | undefined): number | undefined {
  if (value === undefined || value === null) return undefined
  const amount = typeof value === "number" ? value : Number(value)
  return Number.isFinite(amount) ? amount : undefined
}

function formatPeakMinValue(value: number | string | undefined): string {
  const amount = toDisplayNumber(value) ?? 0
  if (amount % 1 === 0) return String(amount)
  return amount.toFixed(2).replace(/\.?0+$/, "")
}

function PeakMinLoadBox({
  label,
  value,
  time,
}: {
  label: string
  value: number | string | undefined
  time: string | null | undefined
}) {
  return (
    <div className="flex min-h-[5.25rem] flex-col rounded-xl border border-[#E5E7EB] bg-white px-3.5 py-3">
      <div className="flex items-start justify-between gap-3">
        <p className="text-[0.6875rem] font-bold uppercase tracking-[0.04em] text-[#9CA3AF]">
          {label}
        </p>
        <p className="shrink-0 text-xs font-normal text-[#374151]">
          At {time ?? "—"}
        </p>
      </div>
      <div className="mt-auto flex items-baseline gap-1.5 pt-3">
        <span className="font-bold leading-none text-[#111827] text-[1.75rem]">
          {formatPeakMinValue(value)}
        </span>
        <span className="font-normal leading-none text-[#4B5563] text-sm">kWh</span>
      </div>
    </div>
  )
}

function WidgetCard({
  title,
  subtitle,
  action,
  children,
  compact = false,
}: {
  title: string
  subtitle?: string
  action?: React.ReactNode
  children: ReactNode
  compact?: boolean
}) {
  const { colors } = dashboardTokens

  return (
    <div className={`dashboard-card ${compact ? "p-4" : "p-5"}`}>
      <div className={`flex items-start justify-between gap-3 ${compact ? "mb-3" : "mb-4"}`}>
        <div>
          <h2 className="text-base font-semibold" style={{ color: colors.heading }}>
            {title}
          </h2>
          {subtitle && (
            <p className="mt-1 text-xs" style={{ color: colors.subtitle }}>
              {subtitle}
            </p>
          )}
        </div>
        {action ? <div className="shrink-0">{action}</div> : null}
      </div>
      {children}
    </div>
  )
}

export function DashboardEnergyTab() {
  const [period, setPeriod] = useState<EnergyPeriodSelection>(() => getDefaultPeriod("this_day"))
  const [scope, setScope] = useState<EnergyScopeSelection>({ type: "all" })
  const [floors, setFloors] = useState<FloorOption[]>(() => getCachedFloorOptions() ?? [])
  const [floorsLoading, setFloorsLoading] = useState(() => getCachedFloorOptions() === null)
  const [scopeSubtitle, setScopeSubtitle] = useState<string | null>(null)
  const [data, setData] = useState<EnergyTabData | null>(() =>
    getCachedEnergyTabData(getDefaultPeriod("this_day"), { type: "all" }),
  )
  const [isLoading, setIsLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [densityUnit, setDensityUnit] = useState<"sqft" | "sqm">("sqm")
  const [isAreaGroupExporting, setIsAreaGroupExporting] = useState(false)
  const [widgetTitles, setWidgetTitles] = useState<
    Partial<Record<RenameableWidgetKey, WidgetTitleRecord>>
  >({})
  const [widgetVisibility, setWidgetVisibility] = useState<Partial<WidgetVisibilityMap>>({})
  const [exportToast, setExportToast] = useState<{
    open: boolean
    action: ExportFeedbackAction | null
  }>({ open: false, action: null })
  const canExport = isCustomPeriodComplete(period)

  function showExportSuccess(action: ExportFeedbackAction) {
    setExportToast({ open: true, action })
  }

  async function runAreaGroupExport(action: "download" | "email") {
    setIsAreaGroupExporting(true)
    setError(null)
    try {
      if (action === "download") {
        await downloadAreaGroupConsumptionCsv(period, scope)
      } else {
        await emailAreaGroupConsumptionCsv(period, scope)
      }
      showExportSuccess(action)
    } catch (exportError) {
      setError(
        exportError instanceof Error
          ? exportError.message
          : "Failed to export area group consumption",
      )
    } finally {
      setIsAreaGroupExporting(false)
    }
  }

  useEffect(() => {
    if (!exportToast.open) return
    const timer = window.setTimeout(() => {
      setExportToast({ open: false, action: null })
    }, 5000)
    return () => window.clearTimeout(timer)
  }, [exportToast.open])

  useEffect(() => {
    let cancelled = false

    fetchDashboardGreetingStats()
      .then((stats) => {
        if (cancelled) return
        setScopeSubtitle(
          getDashboardScopeSubtitle(scope, stats.floorCount, stats.sqftLabel),
        )
      })
      .catch(() => {
        if (!cancelled) setScopeSubtitle(null)
      })

    return () => {
      cancelled = true
    }
  }, [scope])

  useEffect(() => {
    let cancelled = false

    Promise.all([fetchWidgetTitleMap(), fetchWidgetVisibilityMap()])
      .then(([titles, visibility]) => {
        if (cancelled) return
        setWidgetTitles(titles)
        setWidgetVisibility(visibility)
      })
      .catch(() => {
        if (!cancelled) {
          setWidgetTitles({})
          setWidgetVisibility({})
        }
      })

    return () => {
      cancelled = true
    }
  }, [])

  useEffect(() => {
    let cancelled = false

    async function loadFloors() {
      if (!getCachedFloorOptions()) {
        setFloorsLoading(true)
      }
      try {
        const result = await fetchFloorOptions()
        if (!cancelled) setFloors(result)
      } catch {
        if (!cancelled) setFloors([])
      } finally {
        if (!cancelled) setFloorsLoading(false)
      }
    }

    loadFloors()
    return () => {
      cancelled = true
    }
  }, [])

  useEffect(() => {
    let cancelled = false

    async function load() {
      if (!isCustomPeriodComplete(period)) {
        setData(null)
        setError(null)
        setIsLoading(false)
        return
      }

      const cached = getCachedEnergyTabData(period, scope)
      if (cached) {
        setData(cached)
      }

      setIsLoading(!cached)
      setError(null)
      try {
        const result = await fetchEnergyTabData(period, scope)
        if (!cancelled) setData(result)
      } catch (loadError) {
        if (!cancelled && !cached) {
          setData(null)
          setError(loadError instanceof Error ? loadError.message : "Failed to load energy data")
        }
      } finally {
        if (!cancelled) setIsLoading(false)
      }
    }

    load()
    return () => {
      cancelled = true
    }
  }, [period, scope])

  const densityValue =
    densityUnit === "sqm"
      ? data?.lightPowerDensity?.watt_per_sqm
      : data?.lightPowerDensity?.watt_per_sqft
  const densityNumber = toDisplayNumber(densityValue)
  const showWidgetSkeletons = isLoading && !data
  const showStrategy = isWidgetVisible(widgetVisibility, "savings_by_strategy")
  const showAreaGroups = isWidgetVisible(widgetVisibility, "consumption_by_area_groups")
  const showLpd = isWidgetVisible(widgetVisibility, "light_power_density")
  const showPeakMin = isWidgetVisible(widgetVisibility, "peak_and_minimum_consumption")
  const showConsumption = isWidgetVisible(widgetVisibility, "consumption")
  const showSavings = isWidgetVisible(widgetVisibility, "savings")
  const showTrendChart = showConsumption || showSavings

  return (
    <div className="space-y-6">
      <EnergyTabHeader
        period={period}
        onPeriodChange={setPeriod}
        floors={floors}
        scope={scope}
        onScopeChange={setScope}
        floorsLoading={floorsLoading}
        scopeSubtitle={scopeSubtitle}
      />

      {error && (
        <p className="text-sm text-red-500" role="alert">
          {error}
        </p>
      )}

      {!isCustomPeriodComplete(period) ? null : (
        <>
          <div className="grid grid-cols-1 gap-4 xl:grid-cols-2">
            {showStrategy ? (
              <WidgetCard
                title={getWidgetTitleOrDefault(widgetTitles, "savings_by_strategy")}
                subtitle="How today's reductions were achieved"
              >
                {showWidgetSkeletons ? (
                  <WidgetBodySkeleton />
                ) : data && data.strategySegments.length > 0 ? (
                  <DonutChart
                    variant="strategy"
                    segments={data.strategySegments}
                    centerLabel={`${data.strategyCenterPercent}%`}
                  />
                ) : (
                  <p className="py-8 text-center text-sm text-[#9CA3AF]">No strategy data available</p>
                )}
              </WidgetCard>
            ) : null}

            {showAreaGroups ? (
              <div className="self-start w-full">
                <WidgetCard
                  title={getWidgetTitleOrDefault(widgetTitles, "consumption_by_area_groups")}
                  subtitle={
                    data
                      ? `${getEnergyPeriodSubtitle(period)} · ${data.areaGroupTotalLabel}`
                      : getEnergyPeriodSubtitle(period)
                  }
                  action={
                    <EnergyExportButton
                      disabled={!canExport || !data || data.areaGroupSegments.length === 0}
                      isLoading={isAreaGroupExporting}
                      onDownload={() => runAreaGroupExport("download")}
                      onEmail={() => runAreaGroupExport("email")}
                    />
                  }
                >
                  {showWidgetSkeletons ? (
                    <WidgetBodySkeleton />
                  ) : data && data.areaGroupSegments.length > 0 ? (
                    <DonutChart
                      variant="areaGroups"
                      segments={data.areaGroupSegments}
                      centerLabel="100%"
                    />
                  ) : (
                    <p className="py-8 text-center text-sm text-[#9CA3AF]">
                      No area group data available
                    </p>
                  )}
                </WidgetCard>
              </div>
            ) : null}

            {showLpd ? (
              <WidgetCard
                compact
                title={getWidgetTitleOrDefault(widgetTitles, "light_power_density")}
                subtitle="Connected load per usable area"
              >
                {showWidgetSkeletons ? (
                  <WidgetBodySkeleton className="h-20" />
                ) : (
                  <div className="flex items-center justify-between gap-3">
                    <p className="font-bold leading-none text-[#111827] text-[2.75rem]">
                      {densityNumber?.toFixed(4) ?? "0.0000"}
                    </p>
                    <div className="inline-flex shrink-0 rounded-full border border-[#E5E7EB] bg-[#F3F4F6] p-1 text-xs font-medium">
                      <button
                        type="button"
                        onClick={() => setDensityUnit("sqft")}
                        className={`rounded-full px-2.5 py-1 transition-colors ${
                          densityUnit === "sqft"
                            ? "border border-[#E5E7EB] bg-white text-[#111827] shadow-sm"
                            : "border border-transparent bg-transparent text-[#6B7280]"
                        }`}
                      >
                        W/sqft
                      </button>
                      <button
                        type="button"
                        onClick={() => setDensityUnit("sqm")}
                        className={`rounded-full px-2.5 py-1 transition-colors ${
                          densityUnit === "sqm"
                            ? "border border-[#E5E7EB] bg-white text-[#111827] shadow-sm"
                            : "border border-transparent bg-transparent text-[#6B7280]"
                        }`}
                      >
                        W/m²
                      </button>
                    </div>
                  </div>
                )}
              </WidgetCard>
            ) : null}

            {showPeakMin ? (
              <WidgetCard
                compact
                title={getWidgetTitleOrDefault(widgetTitles, "peak_and_minimum_consumption")}
                subtitle={`Across the day · ${getEnergyPeriodSubtitle(period)} · ${formatPeriodNavigatorLabel(period)}`}
              >
                {showWidgetSkeletons ? (
                  <WidgetBodySkeleton className="h-28" />
                ) : (
                  <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                    <PeakMinLoadBox
                      label="Peak Load"
                      value={data?.peakMin?.peak.value}
                      time={data?.peakMin?.peak.time}
                    />
                    <PeakMinLoadBox
                      label="Min Load"
                      value={data?.peakMin?.min.value}
                      time={data?.peakMin?.min.time}
                    />
                  </div>
                )}
              </WidgetCard>
            ) : null}
          </div>

          {showTrendChart ? (
            showWidgetSkeletons ? (
              <WidgetBodySkeleton className="h-72" />
            ) : data ? (
              <EnergyTrendChart
                chart={data.chart}
                widgetTitles={widgetTitles}
                showConsumption={showConsumption}
                showSavings={showSavings}
                period={period}
                scope={scope}
                canExport={canExport}
                onExportError={setError}
                onExportSuccess={showExportSuccess}
              />
            ) : null
          ) : null}
        </>
      )}

      {exportToast.action ? (
        <ExportFeedbackToast
          open={exportToast.open}
          title={EXPORT_FEEDBACK_MESSAGES[exportToast.action].title}
          message={EXPORT_FEEDBACK_MESSAGES[exportToast.action].message}
          onClose={() => setExportToast({ open: false, action: null })}
        />
      ) : null}
    </div>
  )
}
