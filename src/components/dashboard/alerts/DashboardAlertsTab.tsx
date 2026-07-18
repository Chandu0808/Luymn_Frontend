import { useCallback, useEffect, useMemo, useRef, useState } from "react"
import { RefreshCw, Search } from "lucide-react"
import { useLocation } from "react-router-dom"
import {
  downloadActiveAlertsCsv,
  emailActiveAlertsCsv,
  fetchSystemAlerts,
  formatLastUpdatedLabel,
  matchesSystemAlertRowSearch,
} from "../../../api/alerts"
import { fetchFloorOptions, getCachedFloorOptions } from "../../../api/floors"
import {
  ALERT_TYPE_OPTIONS,
  type AlertFocusState,
  type AlertSortDirection,
  type AlertSortField,
  type AlertTypeOption,
  type SystemAlertRow,
} from "../../../types/alert"
import type { FloorOption } from "../../../types/floor"
import {
  EXPORT_FEEDBACK_MESSAGES,
  type ExportFeedbackAction,
} from "../../../lib/exportFeedback"
import { findMatchingAlertIndex } from "../../../lib/alertFocus"
import { EnergyExportButton } from "../energy/EnergyExportButton"
import { ExportFeedbackToast } from "../ExportFeedbackToast"
import { AlertsPagination, ROWS_PER_PAGE_OPTIONS } from "./AlertsPagination"
import { AlertsTabHeader } from "./AlertsTabHeader"
import { AlertsTable } from "./AlertsTable"

function normalizeFloorMatchText(value: string): string {
  return value
    .toLowerCase()
    .replace(/[/\-_,]+/g, " ")
    .replace(/\s+/g, " ")
    .trim()
}

function alertMatchesFloors(
  alert: SystemAlertRow,
  selectedFloorIds: Set<number>,
  floors: FloorOption[],
): boolean {
  if (floors.length === 0) return true
  if (selectedFloorIds.size === 0 || selectedFloorIds.size >= floors.length) {
    return true
  }

  const locationText = normalizeFloorMatchText(
    [
      alert.location,
      alert.locationPrimary,
      alert.locationSecondary,
      `${alert.locationSecondary} ${alert.locationPrimary}`,
    ]
      .filter(Boolean)
      .join(" "),
  )

  if (!locationText) return false

  return floors.some((floor) => {
    if (!selectedFloorIds.has(floor.id)) return false
    const floorName = normalizeFloorMatchText(floor.name)
    return floorName.length > 0 && locationText.includes(floorName)
  })
}

function sortAlerts(
  rows: SystemAlertRow[],
  field: AlertSortField,
  direction: AlertSortDirection,
): SystemAlertRow[] {
  const multiplier = direction === "asc" ? 1 : -1

  return [...rows].sort((left, right) => {
    if (field === "reportedAt") {
      const leftTime = left.reportedAtDate?.getTime() ?? 0
      const rightTime = right.reportedAtDate?.getTime() ?? 0
      return (leftTime - rightTime) * multiplier
    }

    if (field === "location") {
      const leftValue = `${left.locationSecondary} ${left.locationPrimary}`.toLowerCase()
      const rightValue = `${right.locationSecondary} ${right.locationPrimary}`.toLowerCase()
      return leftValue.localeCompare(rightValue) * multiplier
    }

    return left.alertType.localeCompare(right.alertType) * multiplier
  })
}

function buildTableSubtitle(
  selectedTypes: AlertTypeOption[],
  sortField: AlertSortField,
  sortDirection: AlertSortDirection,
): string {
  const allTypesSelected = selectedTypes.length === ALERT_TYPE_OPTIONS.length
  const typeLabel = allTypesSelected
    ? "all alert types"
    : `${selectedTypes.length} alert type${selectedTypes.length === 1 ? "" : "s"}`

  const sortLabel =
    sortField === "reportedAt"
      ? `Reported At (${sortDirection === "desc" ? "newest first" : "oldest first"})`
      : sortField === "location"
        ? `Location (${sortDirection === "asc" ? "A–Z" : "Z–A"})`
        : `Alert Type (${sortDirection === "asc" ? "A–Z" : "Z–A"})`

  return `Showing ${typeLabel} - sorted by ${sortLabel}`
}

const FOCUS_HIGHLIGHT_MS = 6000

function readFocusAlertFromLocation(state: unknown): AlertFocusState | null {
  if (!state || typeof state !== "object") return null
  const focusAlert = (state as { focusAlert?: AlertFocusState }).focusAlert
  if (!focusAlert || typeof focusAlert !== "object") return null
  if (!focusAlert.areaName?.trim() && !focusAlert.location?.trim()) return null
  return focusAlert
}

export function DashboardAlertsTab() {
  const location = useLocation()
  const focusAlert = useMemo(
    () => readFocusAlertFromLocation(location.state),
    [location.state],
  )
  const focusHandledKeyRef = useRef<string | null>(null)
  const [focusRevision, setFocusRevision] = useState(0)
  const [alerts, setAlerts] = useState<SystemAlertRow[]>([])
  const [selectedTypes, setSelectedTypes] = useState<AlertTypeOption[]>([
    ...ALERT_TYPE_OPTIONS,
  ])
  const [floors, setFloors] = useState<FloorOption[]>(() => getCachedFloorOptions() ?? [])
  const [selectedFloorIds, setSelectedFloorIds] = useState<number[]>([])
  const [floorsLoading, setFloorsLoading] = useState(() => getCachedFloorOptions() === null)
  const [searchQuery, setSearchQuery] = useState("")
  const [sortField, setSortField] = useState<AlertSortField>("reportedAt")
  const [sortDirection, setSortDirection] = useState<AlertSortDirection>("desc")
  const [page, setPage] = useState(1)
  const [rowsPerPage, setRowsPerPage] = useState<number>(ROWS_PER_PAGE_OPTIONS[2])
  const [isLoading, setIsLoading] = useState(true)
  const [isRefreshing, setIsRefreshing] = useState(false)
  const [isExporting, setIsExporting] = useState(false)
  const [exportError, setExportError] = useState<string | null>(null)
  const [exportToast, setExportToast] = useState<{
    open: boolean
    action: ExportFeedbackAction | null
  }>({ open: false, action: null })
  const [lastUpdatedAt, setLastUpdatedAt] = useState<Date | null>(null)
  const [tick, setTick] = useState(0)
  const [highlightedRowId, setHighlightedRowId] = useState<string | null>(null)
  const [scrollToRowId, setScrollToRowId] = useState<string | null>(null)

  const loadAlerts = useCallback(async (types: AlertTypeOption[], showSpinner: boolean) => {
    if (showSpinner) setIsLoading(true)
    else setIsRefreshing(true)

    try {
      const allSelected = types.length === ALERT_TYPE_OPTIONS.length
      const rows = await fetchSystemAlerts(allSelected ? undefined : types)
      setAlerts(rows)
      setLastUpdatedAt(new Date())
    } catch {
      setAlerts([])
    } finally {
      setIsLoading(false)
      setIsRefreshing(false)
    }
  }, [])

  useEffect(() => {
    let cancelled = false

    fetchFloorOptions()
      .then((data) => {
        if (cancelled) return
        setFloors(data)
        setSelectedFloorIds(data.map((floor) => floor.id))
      })
      .catch(() => {
        if (!cancelled) {
          setFloors([])
          setSelectedFloorIds([])
        }
      })
      .finally(() => {
        if (!cancelled) setFloorsLoading(false)
      })

    return () => {
      cancelled = true
    }
  }, [])

  useEffect(() => {
    loadAlerts(selectedTypes, true)
  }, [loadAlerts, selectedTypes])

  useEffect(() => {
    if (!focusAlert) return
    focusHandledKeyRef.current = null
    setSelectedTypes([...ALERT_TYPE_OPTIONS])
    setSearchQuery("")
    if (floors.length > 0) {
      setSelectedFloorIds(floors.map((floor) => floor.id))
    }
    setFocusRevision((previous) => previous + 1)
  }, [focusAlert, floors])

  useEffect(() => {
    const intervalId = window.setInterval(() => {
      setTick((previous) => previous + 1)
    }, 10_000)
    return () => window.clearInterval(intervalId)
  }, [])

  useEffect(() => {
    const intervalId = window.setInterval(() => {
      loadAlerts(selectedTypes, false)
    }, 30_000)
    return () => window.clearInterval(intervalId)
  }, [loadAlerts, selectedTypes])

  useEffect(() => {
    if (!exportToast.open) return
    const timer = window.setTimeout(() => {
      setExportToast({ open: false, action: null })
    }, 5000)
    return () => window.clearTimeout(timer)
  }, [exportToast.open])

  const isSearchActive = searchQuery.trim().length > 0

  const filteredAlerts = useMemo(() => {
    const floorSet = new Set(selectedFloorIds)
    const filtered = alerts.filter((alert) => {
      if (!matchesSystemAlertRowSearch(alert, searchQuery, floors)) {
        return false
      }

      // While searching, scan all loaded alerts so device/location/serial matches
      // are not blocked by floor-name string mismatches.
      if (isSearchActive) {
        return true
      }

      return alertMatchesFloors(alert, floorSet, floors)
    })
    return sortAlerts(filtered, sortField, sortDirection)
  }, [alerts, floors, isSearchActive, searchQuery, selectedFloorIds, sortDirection, sortField])

  const visibleAlerts = useMemo(() => {
    if (isSearchActive) {
      return filteredAlerts
    }

    const start = (page - 1) * rowsPerPage
    return filteredAlerts.slice(start, start + rowsPerPage)
  }, [filteredAlerts, isSearchActive, page, rowsPerPage])

  useEffect(() => {
    setPage(1)
  }, [searchQuery, selectedFloorIds, selectedTypes, rowsPerPage, sortField, sortDirection])

  useEffect(() => {
    const totalPages = Math.max(1, Math.ceil(filteredAlerts.length / rowsPerPage))
    if (page > totalPages) {
      setPage(totalPages)
    }
  }, [filteredAlerts.length, page, rowsPerPage])

  useEffect(() => {
    if (!focusAlert || isLoading || filteredAlerts.length === 0) return

    const focusKey = JSON.stringify(focusAlert)
    if (focusHandledKeyRef.current === focusKey) return

    const matchedIndex = findMatchingAlertIndex(filteredAlerts, focusAlert)
    if (matchedIndex < 0) return

    const matchedRow = filteredAlerts[matchedIndex]
    focusHandledKeyRef.current = focusKey
    setPage(Math.floor(matchedIndex / rowsPerPage) + 1)
    setHighlightedRowId(matchedRow.id)
    setScrollToRowId(matchedRow.id)

    const timer = window.setTimeout(() => {
      setHighlightedRowId(null)
    }, FOCUS_HIGHLIGHT_MS)

    return () => window.clearTimeout(timer)
  }, [filteredAlerts, focusAlert, focusRevision, isLoading, rowsPerPage])

  function handleSortChange(field: AlertSortField) {
    if (field === sortField) {
      setSortDirection((previous) => (previous === "asc" ? "desc" : "asc"))
      return
    }
    setSortField(field)
    setSortDirection(field === "reportedAt" ? "desc" : "asc")
  }

  function handleTypesApply(types: AlertTypeOption[]) {
    setSelectedTypes(types)
  }

  function handleFloorsApply(floorIds: number[]) {
    setSelectedFloorIds(floorIds)
  }

  function showExportSuccess(action: ExportFeedbackAction) {
    setExportToast({ open: true, action })
  }

  async function runExport(action: "download" | "email") {
    setIsExporting(true)
    setExportError(null)
    try {
      const allSelected = selectedTypes.length === ALERT_TYPE_OPTIONS.length
      const types = allSelected ? undefined : selectedTypes
      if (action === "download") {
        await downloadActiveAlertsCsv(types)
      } else {
        await emailActiveAlertsCsv(types)
      }
      showExportSuccess(action)
    } catch (exportFailure) {
      setExportError(
        exportFailure instanceof Error ? exportFailure.message : "Failed to export alerts",
      )
    } finally {
      setIsExporting(false)
    }
  }

  function handleRefresh() {
    loadAlerts(selectedTypes, false)
  }

  const lastUpdatedLabel = useMemo(
    () => formatLastUpdatedLabel(lastUpdatedAt),
    [lastUpdatedAt, tick],
  )

  return (
    <>
      <AlertsTabHeader
        totalCount={alerts.length}
        lastUpdatedLabel={lastUpdatedLabel}
        selectedTypes={selectedTypes}
        onTypesApply={handleTypesApply}
        floors={floors}
        selectedFloorIds={selectedFloorIds}
        onFloorsApply={handleFloorsApply}
        floorsLoading={floorsLoading}
      />

      <section className="dashboard-card alerts-panel">
        <div className="alerts-panel__header">
          <div>
            <h2 className="alerts-panel__title">System Alerts</h2>
            <p className="alerts-panel__subtitle">
              {isSearchActive
                ? `Search results across all active alerts - ${filteredAlerts.length} match${filteredAlerts.length === 1 ? "" : "es"}`
                : buildTableSubtitle(selectedTypes, sortField, sortDirection)}
            </p>
          </div>

          <div className="alerts-panel__actions">
            <label className="alerts-panel__search">
              <Search size={16} className="alerts-panel__search-icon" aria-hidden />
              <input
                type="search"
                className="alerts-panel__search-input"
                placeholder="Search by device, location, or serial number"
                value={searchQuery}
                onChange={(event) => setSearchQuery(event.target.value)}
              />
            </label>

            <button
              type="button"
              className="alerts-panel__refresh-btn"
              aria-label="Refresh alerts"
              disabled={isRefreshing}
              onClick={handleRefresh}
            >
              <RefreshCw
                size={16}
                className={isRefreshing ? "alerts-panel__refresh-icon--spinning" : undefined}
              />
            </button>

            <EnergyExportButton
              isLoading={isExporting}
              onDownload={() => runExport("download")}
              onEmail={() => runExport("email")}
            />
          </div>
        </div>

        {exportError ? (
          <p className="px-5 pb-3 text-sm text-red-500" role="alert">
            {exportError}
          </p>
        ) : null}

        <AlertsTable
          rows={visibleAlerts}
          sortField={sortField}
          sortDirection={sortDirection}
          onSortChange={handleSortChange}
          isLoading={isLoading}
          highlightedRowId={highlightedRowId}
          scrollToRowId={scrollToRowId}
          onScrolledToRow={() => setScrollToRowId(null)}
        />

        <AlertsPagination
          page={page}
          rowsPerPage={rowsPerPage}
          totalCount={filteredAlerts.length}
          onPageChange={setPage}
          onRowsPerPageChange={setRowsPerPage}
          showAllResults={isSearchActive}
          hidden={isLoading && alerts.length === 0}
        />
      </section>

      {exportToast.action ? (
        <ExportFeedbackToast
          open={exportToast.open}
          title={EXPORT_FEEDBACK_MESSAGES[exportToast.action].title}
          message={EXPORT_FEEDBACK_MESSAGES[exportToast.action].message}
          onClose={() => setExportToast({ open: false, action: null })}
        />
      ) : null}
    </>
  )
}
