import { useEffect, useState } from "react"
import {
  cacheSpaceTabDataFromParts,
  downloadSpaceAreaGroupsCsv,
  downloadSpaceAreasCsv,
  emailSpaceAreaGroupsCsv,
  emailSpaceAreasCsv,
  EMPTY_CHART,
  EMPTY_PEAK_MIN,
  fetchSpaceAreaGroups,
  fetchSpaceAreas,
  fetchSpaceOccupancyChart,
  fetchSpacePeakMin,
  getCachedSpaceTabData,
} from "../../../api/space"
import { fetchFloorOptions, getCachedFloorOptions } from "../../../api/floors"
import { fetchDashboardGreetingStats } from "../../../api/dashboard"
import { getDashboardScopeSubtitle } from "../../../lib/dashboardScope"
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
import {
  formatPeriodNavigatorLabel,
  getDefaultPeriod,
  getEnergyPeriodSubtitle,
  isCustomPeriodComplete,
} from "../../../lib/energyPeriod"
import type { EnergyPeriodSelection } from "../../../types/energy"
import type { EnergyScopeSelection, FloorOption } from "../../../types/floor"
import type {
  SpaceAreaGroupItem,
  SpaceAreaItem,
  SpaceOccupancyChart,
  SpacePeakMinData,
} from "../../../types/space"
import { EnergyExportButton } from "../energy/EnergyExportButton"
import { ExportFeedbackToast } from "../ExportFeedbackToast"
import { WidgetBodySkeleton } from "../WidgetBodySkeleton"
import {
  EXPORT_FEEDBACK_MESSAGES,
  type ExportFeedbackAction,
} from "../../../lib/exportFeedback"
import { SpaceOccupancyTrendChart } from "./SpaceOccupancyTrendChart"
import { SpacePeakMinWidget } from "./SpacePeakMinWidget"
import { SpaceTabHeader } from "./SpaceTabHeader"
import { SpaceUtilizationByAreaList } from "./SpaceUtilizationByAreaList"
import { SpaceUtilizationByGroupChart } from "./SpaceUtilizationByGroupChart"
import { SpaceWidgetCard } from "./SpaceWidgetCard"

function applyCachedSpaceData(cached: ReturnType<typeof getCachedSpaceTabData>) {
  if (!cached) {
    return {
      areaGroups: [] as SpaceAreaGroupItem[],
      areas: [] as SpaceAreaItem[],
      peakMin: EMPTY_PEAK_MIN,
      chart: EMPTY_CHART,
    }
  }

  return {
    areaGroups: cached.areaGroups,
    areas: cached.areas,
    peakMin: cached.peakMin,
    chart: cached.chart,
  }
}

export function DashboardSpaceTab() {
  const [period, setPeriod] = useState<EnergyPeriodSelection>(() => getDefaultPeriod("this_day"))
  const [scope, setScope] = useState<EnergyScopeSelection>({ type: "all" })
  const [floors, setFloors] = useState<FloorOption[]>(() => getCachedFloorOptions() ?? [])
  const [floorsLoading, setFloorsLoading] = useState(() => getCachedFloorOptions() === null)
  const [scopeSubtitle, setScopeSubtitle] = useState<string | null>(null)

  const initialCached = getCachedSpaceTabData(getDefaultPeriod("this_day"), { type: "all" })
  const initialData = applyCachedSpaceData(initialCached)

  const [areaGroups, setAreaGroups] = useState<SpaceAreaGroupItem[]>(initialData.areaGroups)
  const [areas, setAreas] = useState<SpaceAreaItem[]>(initialData.areas)
  const [peakMin, setPeakMin] = useState<SpacePeakMinData>(initialData.peakMin)
  const [chart, setChart] = useState<SpaceOccupancyChart>(initialData.chart)

  const [loadingGroups, setLoadingGroups] = useState(false)
  const [loadingAreas, setLoadingAreas] = useState(false)
  const [loadingPeakMin, setLoadingPeakMin] = useState(false)
  const [loadingChart, setLoadingChart] = useState(false)
  const [widgetTitles, setWidgetTitles] = useState<
    Partial<Record<RenameableWidgetKey, WidgetTitleRecord>>
  >({})
  const [widgetVisibility, setWidgetVisibility] = useState<Partial<WidgetVisibilityMap>>({})
  const [error, setError] = useState<string | null>(null)
  const [isAreaGroupExporting, setIsAreaGroupExporting] = useState(false)
  const [isAreaExporting, setIsAreaExporting] = useState(false)
  const [exportToast, setExportToast] = useState<{
    open: boolean
    action: ExportFeedbackAction | null
  }>({ open: false, action: null })

  const canExport = isCustomPeriodComplete(period)
  const customIncomplete = !canExport
  const periodSubtitle = getEnergyPeriodSubtitle(period)
  const showAreaGroups = isWidgetVisible(widgetVisibility, "utilization_by_area_group")
  const showAreas = isWidgetVisible(widgetVisibility, "utilization_by_area")
  const showPeakMin = isWidgetVisible(widgetVisibility, "peak_and_minimum_utilization")
  const showOccupancy = isWidgetVisible(widgetVisibility, "instant_occupancy_count")

  function showExportSuccess(action: ExportFeedbackAction) {
    setExportToast({ open: true, action })
  }

  async function runAreaGroupExport(action: "download" | "email") {
    setIsAreaGroupExporting(true)
    setError(null)
    try {
      if (action === "download") {
        await downloadSpaceAreaGroupsCsv(period, scope)
      } else {
        await emailSpaceAreaGroupsCsv(period, scope)
      }
      showExportSuccess(action)
    } catch (exportError) {
      setError(
        exportError instanceof Error
          ? exportError.message
          : "Failed to export utilisation by area group",
      )
    } finally {
      setIsAreaGroupExporting(false)
    }
  }

  async function runAreaExport(action: "download" | "email") {
    setIsAreaExporting(true)
    setError(null)
    try {
      if (action === "download") {
        await downloadSpaceAreasCsv(period, scope)
      } else {
        await emailSpaceAreasCsv(period, scope)
      }
      showExportSuccess(action)
    } catch (exportError) {
      setError(
        exportError instanceof Error ? exportError.message : "Failed to export utilisation by area",
      )
    } finally {
      setIsAreaExporting(false)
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
    if (!isCustomPeriodComplete(period)) {
      setAreaGroups([])
      setAreas([])
      setPeakMin(EMPTY_PEAK_MIN)
      setChart(EMPTY_CHART)
      setLoadingGroups(false)
      setLoadingAreas(false)
      setLoadingPeakMin(false)
      setLoadingChart(false)
      setError(null)
      return
    }

    let cancelled = false
    const cached = getCachedSpaceTabData(period, scope)

    if (cached) {
      setAreaGroups(cached.areaGroups)
      setAreas(cached.areas)
      setPeakMin(cached.peakMin)
      setChart(cached.chart)
    } else {
      setAreaGroups([])
      setAreas([])
      setPeakMin(EMPTY_PEAK_MIN)
      setChart(EMPTY_CHART)
    }

    setError(null)
    setLoadingGroups(true)
    setLoadingAreas(true)
    setLoadingPeakMin(true)
    setLoadingChart(true)

    let latestChart = cached?.chart ?? EMPTY_CHART
    let latestGroups = cached?.areaGroups ?? []
    let latestAreas = cached?.areas ?? []
    let latestPeakMin = cached?.peakMin ?? EMPTY_PEAK_MIN

    const syncCache = () => {
      cacheSpaceTabDataFromParts(period, scope, {
        areaGroups: latestGroups,
        areas: latestAreas,
        peakMin: latestPeakMin,
        chart: latestChart,
      })
    }

    fetchSpaceAreaGroups(period, scope)
      .then((result) => {
        if (cancelled) return
        latestGroups = result
        setAreaGroups(result)
      })
      .finally(() => {
        if (!cancelled) {
          setLoadingGroups(false)
          syncCache()
        }
      })

    fetchSpaceAreas(period, scope)
      .then((result) => {
        if (cancelled) return
        latestAreas = result
        setAreas(result)
      })
      .finally(() => {
        if (!cancelled) {
          setLoadingAreas(false)
          syncCache()
        }
      })

    fetchSpaceOccupancyChart(period, scope)
      .then((result) => {
        if (cancelled) return
        latestChart = result
        setChart(result)
        return fetchSpacePeakMin(period, scope, result)
      })
      .then((peakResult) => {
        if (cancelled || peakResult === undefined) return
        latestPeakMin = peakResult
        setPeakMin(peakResult)
      })
      .finally(() => {
        if (!cancelled) {
          setLoadingChart(false)
          setLoadingPeakMin(false)
          syncCache()
        }
      })

    return () => {
      cancelled = true
    }
  }, [period, scope])

  return (
    <div className="space-y-6">
      <SpaceTabHeader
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

      {customIncomplete ? (
        <div className="py-16 text-center text-sm text-[#6B7280]">
          Select start and end dates to view space utilisation.
        </div>
      ) : (
        <>
          {showAreaGroups || showAreas ? (
            <div className="grid grid-cols-1 gap-4 xl:grid-cols-2 xl:items-start">
              {showAreaGroups ? (
                <SpaceWidgetCard
                  title={getWidgetTitleOrDefault(widgetTitles, "utilization_by_area_group")}
                  subtitle={`${periodSubtitle} · share of occupancy across ${areaGroups.length} area groups`}
                  action={
                    <EnergyExportButton
                      disabled={!canExport || areaGroups.length === 0}
                      isLoading={isAreaGroupExporting}
                      onDownload={() => runAreaGroupExport("download")}
                      onEmail={() => runAreaGroupExport("email")}
                    />
                  }
                >
                  {loadingGroups && areaGroups.length === 0 ? (
                    <WidgetBodySkeleton className="h-[12.25rem]" />
                  ) : (
                    <div className="space-utilization-pair__body">
                      <SpaceUtilizationByGroupChart groups={areaGroups} />
                    </div>
                  )}
                </SpaceWidgetCard>
              ) : null}

              {showAreas ? (
                <SpaceWidgetCard
                  title={getWidgetTitleOrDefault(widgetTitles, "utilization_by_area")}
                  subtitle={`Top performing areas · most used ${periodSubtitle.toLowerCase()}`}
                  action={
                    <EnergyExportButton
                      disabled={!canExport || areas.length === 0}
                      isLoading={isAreaExporting}
                      onDownload={() => runAreaExport("download")}
                      onEmail={() => runAreaExport("email")}
                    />
                  }
                >
                  {loadingAreas && areas.length === 0 ? (
                    <WidgetBodySkeleton className="h-[12.25rem]" />
                  ) : (
                    <div className="space-utilization-pair__body">
                      <SpaceUtilizationByAreaList areas={areas} />
                    </div>
                  )}
                </SpaceWidgetCard>
              ) : null}
            </div>
          ) : null}

          {showPeakMin ? (
            <SpaceWidgetCard
              compact
              title={getWidgetTitleOrDefault(widgetTitles, "peak_and_minimum_utilization")}
              subtitle={`Highest and lowest occupancy moments · ${formatPeriodNavigatorLabel(period)}`}
            >
              {loadingPeakMin && peakMin.peak.value === null && peakMin.min.value === null ? (
                <WidgetBodySkeleton className="h-28" />
              ) : (
                <SpacePeakMinWidget data={peakMin} />
              )}
            </SpaceWidgetCard>
          ) : null}

          {showOccupancy ? (
            <div className="dashboard-card p-4">
              {loadingChart && chart.values.length === 0 ? (
                <WidgetBodySkeleton className="h-72" />
              ) : (
                <SpaceOccupancyTrendChart
                  chart={chart}
                  title={getWidgetTitleOrDefault(widgetTitles, "instant_occupancy_count")}
                  period={period}
                  scope={scope}
                  canExport={canExport}
                  onExportError={setError}
                  onExportSuccess={showExportSuccess}
                />
              )}
            </div>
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
