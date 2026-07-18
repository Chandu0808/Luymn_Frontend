import { useCallback, useEffect, useMemo, useState } from "react"
import { fetchFloorOptions } from "../api/floors"
import {
  buildActivityQueryFromFilters,
  downloadActivityReportCsv,
  fetchActivityReportLogs,
  fetchCurrentUserEmail,
  sendActivityReportEmail,
} from "../api/activityReport"
import { mergeFloorSelection } from "../lib/activityReportAreas"
import { todayActivityReportRange } from "../lib/activityReportFormat"
import {
  EXPORT_FEEDBACK_MESSAGES,
  type ExportFeedbackAction,
} from "../lib/exportFeedback"
import { ExportFeedbackToast } from "../components/dashboard/ExportFeedbackToast"
import { ActivityReportFilters } from "../components/activityReport/ActivityReportFilters"
import { ActivityReportPageHeader } from "../components/activityReport/ActivityReportPageHeader"
import { ActivityReportTable } from "../components/activityReport/ActivityReportTable"
import { SelectAreasDialog } from "../components/activityReport/SelectAreasDialog"
import {
  ACTIVITY_REPORT_TYPES,
  type ActivityLogEntry,
  type ActivityReportFloorSelection,
  type ActivityReportQuery,
  type ActivityReportType,
} from "../types/activityReport"
import type { FloorOption } from "../types/floor"

const SUCCESS_TOAST_MS = 5000

export function ActivityReportPage() {
  const [floorSelections, setFloorSelections] = useState<ActivityReportFloorSelection[]>([])
  const [activityTypes, setActivityTypes] = useState<Set<ActivityReportType>>(
    () => new Set(ACTIVITY_REPORT_TYPES),
  )
  const [startDate, setStartDate] = useState("")
  const [startTime, setStartTime] = useState("00:00")
  const [endDate, setEndDate] = useState("")
  const [endTime, setEndTime] = useState("23:59")
  const [areaDialogOpen, setAreaDialogOpen] = useState(false)
  const [floors, setFloors] = useState<FloorOption[]>([])
  const [entries, setEntries] = useState<ActivityLogEntry[]>([])
  const [hasGenerated, setHasGenerated] = useState(false)
  const [isGenerating, setIsGenerating] = useState(false)
  const [isExporting, setIsExporting] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [page, setPage] = useState(1)
  const [rowsPerPage, setRowsPerPage] = useState(10)
  const [exportToast, setExportToast] = useState<{
    open: boolean
    action: ExportFeedbackAction | null
  }>({ open: false, action: null })
  const [activeQuery, setActiveQuery] = useState<ActivityReportQuery | null>(null)

  useEffect(() => {
    let cancelled = false
    fetchFloorOptions()
      .then((result) => {
        if (!cancelled) setFloors(result)
      })
      .catch(() => {
        if (!cancelled) setFloors([])
      })
    return () => {
      cancelled = true
    }
  }, [])

  const floorAreaCounts = useMemo(() => {
    const counts = new Map<number, number>()
    for (const floor of floors) {
      counts.set(floor.id, floor.areas.length)
    }
    return counts
  }, [floors])

  const buildQuery = useCallback((): ActivityReportQuery => {
    return buildActivityQueryFromFilters({
      floorSelections,
      floorAreaCounts,
      activityTypes: [...activityTypes],
      startDate,
      startTime,
      endDate,
      endTime,
    })
  }, [
    activityTypes,
    endDate,
    endTime,
    floorAreaCounts,
    floorSelections,
    startDate,
    startTime,
  ])

  const handleGenerate = async () => {
    let resolvedStartDate = startDate
    let resolvedEndDate = endDate
    let resolvedStartTime = startTime
    let resolvedEndTime = endTime

    if (!resolvedStartDate && !resolvedEndDate) {
      const today = todayActivityReportRange()
      resolvedStartDate = today.startDate
      resolvedEndDate = today.endDate
      resolvedStartTime = today.startTime
      resolvedEndTime = today.endTime
      setStartDate(resolvedStartDate)
      setEndDate(resolvedEndDate)
      setStartTime(resolvedStartTime)
      setEndTime(resolvedEndTime)
    } else if (!resolvedStartDate || !resolvedEndDate) {
      setError("Please select a start and end date for the report duration.")
      setHasGenerated(true)
      return
    }

    const query = buildActivityQueryFromFilters({
      floorSelections,
      floorAreaCounts,
      activityTypes: [...activityTypes],
      startDate: resolvedStartDate,
      startTime: resolvedStartTime,
      endDate: resolvedEndDate,
      endTime: resolvedEndTime,
    })
    setIsGenerating(true)
    setError(null)
    setPage(1)

    try {
      const logs = await fetchActivityReportLogs(query)
      setEntries(logs)
      setActiveQuery(query)
      setHasGenerated(true)
    } catch (generateError) {
      setEntries([])
      setError(
        generateError instanceof Error ? generateError.message : "Failed to generate report",
      )
      setHasGenerated(true)
    } finally {
      setIsGenerating(false)
    }
  }

  const handleAddAreas = (floor: FloorOption, areaIds: number[]) => {
    setFloorSelections((previous) => mergeFloorSelection(previous, floor.id, floor.name, areaIds))
    setAreaDialogOpen(false)
  }

  const handleToggleActivityType = (type: ActivityReportType) => {
    setActivityTypes((previous) => {
      const next = new Set(previous)
      if (next.has(type)) next.delete(type)
      else next.add(type)
      return next
    })
  }

  function showExportSuccess(action: ExportFeedbackAction) {
    setExportToast({ open: true, action })
  }

  const runExport = async (mode: "download" | "email") => {
    const query = activeQuery ?? buildQuery()
    if (!query.startDate || !query.endDate) {
      setError("Please select a start and end date before exporting.")
      return
    }

    setIsExporting(true)
    setError(null)
    try {
      if (mode === "download") {
        await downloadActivityReportCsv(query)
      } else {
        const email = await fetchCurrentUserEmail()
        if (!email) {
          throw new Error("No email address found for your account")
        }
        await sendActivityReportEmail(query, email)
      }
      showExportSuccess(mode)
    } catch (exportError) {
      setError(exportError instanceof Error ? exportError.message : "Export failed")
    } finally {
      setIsExporting(false)
    }
  }

  useEffect(() => {
    if (!exportToast.open) return
    const timer = window.setTimeout(() => {
      setExportToast({ open: false, action: null })
    }, SUCCESS_TOAST_MS)
    return () => window.clearTimeout(timer)
  }, [exportToast.open])

  return (
    <div className="activity-report-page">
      <div className="activity-report-page__card">
        <ActivityReportPageHeader
          exportDisabled={!hasGenerated || entries.length === 0}
          exportLoading={isExporting}
          onDownload={() => runExport("download")}
          onEmail={() => runExport("email")}
        />

        <ActivityReportFilters
          floorSelections={floorSelections}
          activityTypes={activityTypes}
          startDate={startDate}
          startTime={startTime}
          endDate={endDate}
          endTime={endTime}
          isGenerating={isGenerating}
          onAddAreas={() => setAreaDialogOpen(true)}
          onRemoveFloorSelection={(floorId) =>
            setFloorSelections((previous) => previous.filter((item) => item.floorId !== floorId))
          }
          onToggleActivityType={handleToggleActivityType}
          onStartDateChange={setStartDate}
          onStartTimeChange={setStartTime}
          onEndDateChange={setEndDate}
          onEndTimeChange={setEndTime}
          onGenerate={handleGenerate}
        />

        <ActivityReportTable
          entries={entries}
          page={page}
          rowsPerPage={rowsPerPage}
          onPageChange={setPage}
          onRowsPerPageChange={(value) => {
            setRowsPerPage(value)
            setPage(1)
          }}
          isLoading={isGenerating}
          error={error}
          hasGenerated={hasGenerated}
        />
      </div>

      <SelectAreasDialog
        open={areaDialogOpen}
        onClose={() => setAreaDialogOpen(false)}
        onAdd={handleAddAreas}
      />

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
