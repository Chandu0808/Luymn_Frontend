import { useEffect, useMemo, useState } from "react"
import { useLocation, useNavigate } from "react-router-dom"
import { usePermissions } from "../contexts/AuthProfileContext"
import {
  deleteInternalSchedule,
  disableInternalSchedule,
  enableInternalSchedule,
  fetchSchedulesPageList,
  triggerInternalSchedule,
} from "../api/schedules"
import {
  addDays,
  endOfWeek,
  formatWeekRangeLabel,
  startOfWeek,
} from "../lib/scheduleCalendar"
import {
  formatNextRunMinutes,
  groupSchedulesByPeriod,
  matchesActionFilter,
  matchesRoutineFilter,
  matchesStatusFilter,
} from "../lib/scheduleFilters"
import type { ActionToastContent } from "../lib/actionMessages"
import { getCrudToast } from "../lib/actionMessages"
import type {
  ScheduleActionCategory,
  ScheduleListItem,
  ScheduleRoutineFilter,
  ScheduleStatusFilter,
  ScheduleViewMode,
} from "../types/schedule"
import { ActionSuccessToast } from "../components/feedback/ActionSuccessToast"
import { SchedulesCalendarView } from "../components/schedules/SchedulesCalendarView"
import { SchedulesListView } from "../components/schedules/SchedulesListView"
import { SchedulesPageHeader } from "../components/schedules/SchedulesPageHeader"
import { SchedulesStatusPills } from "../components/schedules/SchedulesStatusPills"
import { DeleteScheduleDialog } from "../components/schedules/DeleteScheduleDialog"
import { TriggerScheduleDialog } from "../components/schedules/TriggerScheduleDialog"

const SUCCESS_TOAST_MS = 5000

export function SchedulesPage() {
  const navigate = useNavigate()
  const location = useLocation()
  const { canCreateSchedule, canEditSchedule } = usePermissions()
  const [schedules, setSchedules] = useState<ScheduleListItem[]>([])
  const [isLoading, setIsLoading] = useState(true)
  const [routineFilter, setRoutineFilter] = useState<ScheduleRoutineFilter>("all")
  const [actionFilter, setActionFilter] = useState<ScheduleActionCategory | "all">("all")
  const [statusFilter, setStatusFilter] = useState<ScheduleStatusFilter>("all")
  const [viewMode, setViewMode] = useState<ScheduleViewMode>("list")
  const [weekAnchor, setWeekAnchor] = useState(() => startOfWeek(new Date()))
  const [toast, setToast] = useState<ActionToastContent | null>(null)
  const [reloadKey, setReloadKey] = useState(0)
  const [scheduleToDelete, setScheduleToDelete] = useState<ScheduleListItem | null>(null)
  const [scheduleToTrigger, setScheduleToTrigger] = useState<ScheduleListItem | null>(null)
  const [isDeleting, setIsDeleting] = useState(false)
  const [isTriggering, setIsTriggering] = useState(false)
  const [actionError, setActionError] = useState<string | null>(null)

  useEffect(() => {
    const saved = (location.state as { scheduleSaved?: boolean } | null)?.scheduleSaved
    if (saved) {
      setToast(getCrudToast("Schedule", "updated"))
      setReloadKey((key) => key + 1)
      navigate(location.pathname, { replace: true, state: null })
    }
  }, [location.pathname, location.state, navigate])

  useEffect(() => {
    let cancelled = false

    setIsLoading(true)
    fetchSchedulesPageList()
      .then((data) => {
        if (!cancelled) setSchedules(data)
      })
      .catch(() => {
        if (!cancelled) setSchedules([])
      })
      .finally(() => {
        if (!cancelled) setIsLoading(false)
      })

    return () => {
      cancelled = true
    }
  }, [reloadKey])

  const handleEditSchedule = (item: ScheduleListItem) => {
    if (!item.internalScheduleId) return
    navigate(`/schedules/edit/${item.internalScheduleId}`)
  }

  const handleCopySchedule = (item: ScheduleListItem) => {
    if (!item.internalScheduleId) return
    navigate(`/schedules/edit/${item.internalScheduleId}?copy=1`)
  }

  const handlePauseToggle = async (item: ScheduleListItem) => {
    if (!item.internalScheduleId) return

    setActionError(null)
    const willPause = item.status === "active"
    try {
      if (willPause) {
        await disableInternalSchedule(item.internalScheduleId)
        setToast({
          title: "Schedule is paused successfully!",
          message: "The schedule will not run until it is resumed.",
        })
      } else {
        await enableInternalSchedule(item.internalScheduleId)
        setToast({
          title: "Schedule is active successfully!",
          message: "The schedule will run on its configured days and time.",
        })
      }
      setReloadKey((key) => key + 1)
    } catch (pauseErr) {
      setActionError(
        pauseErr instanceof Error
          ? pauseErr.message
          : willPause
            ? "Failed to pause schedule"
            : "Failed to resume schedule",
      )
    }
  }

  const handleTriggerRequest = (item: ScheduleListItem) => {
    if (!item.internalScheduleId) return
    setActionError(null)
    setScheduleToTrigger(item)
  }

  const handleTriggerConfirm = async () => {
    if (!scheduleToTrigger?.internalScheduleId) return

    setIsTriggering(true)
    setActionError(null)
    try {
      await triggerInternalSchedule(scheduleToTrigger.internalScheduleId)
      setScheduleToTrigger(null)
      setToast({
        title: "Schedule Triggered!",
        message: "The automation has been executed successfully.",
      })
    } catch (triggerErr) {
      setActionError(
        triggerErr instanceof Error ? triggerErr.message : "Failed to trigger schedule",
      )
    } finally {
      setIsTriggering(false)
    }
  }

  const handleDeleteRequest = (item: ScheduleListItem) => {
    if (!item.internalScheduleId) return
    setActionError(null)
    setScheduleToDelete(item)
  }

  const handleDeleteConfirm = async () => {
    if (!scheduleToDelete?.internalScheduleId) return

    setIsDeleting(true)
    setActionError(null)
    try {
      await deleteInternalSchedule(scheduleToDelete.internalScheduleId)
      setScheduleToDelete(null)
      setToast(getCrudToast("Schedule", "deleted"))
      setReloadKey((key) => key + 1)
    } catch (deleteErr) {
      setActionError(deleteErr instanceof Error ? deleteErr.message : "Failed to delete schedule")
    } finally {
      setIsDeleting(false)
    }
  }

  const filteredSchedules = useMemo(() => {
    return schedules.filter(
      (item) =>
        matchesRoutineFilter(item, routineFilter) &&
        matchesActionFilter(item, actionFilter) &&
        matchesStatusFilter(item, statusFilter),
    )
  }, [schedules, routineFilter, actionFilter, statusFilter])

  const statusCounts = useMemo(
    () => ({
      all: schedules.length,
      active: schedules.filter((item) => item.status === "active").length,
      paused: schedules.filter((item) => item.status === "paused").length,
    }),
    [schedules],
  )

  const nextRunLabel = useMemo(() => {
    const nextRuns = schedules
      .filter((item) => item.status === "active" && item.nextRunTimestamp !== null)
      .map((item) => item.nextRunTimestamp as number)
      .sort((left, right) => left - right)

    return formatNextRunMinutes(nextRuns[0] ?? null)
  }, [schedules])

  const groupedList = useMemo(
    () => groupSchedulesByPeriod(filteredSchedules),
    [filteredSchedules],
  )

  const weekStart = weekAnchor
  const weekEnd = endOfWeek(weekAnchor)
  const weekRangeLabel = formatWeekRangeLabel(weekStart, weekEnd)

  return (
    <div className="schedules-page">
      <SchedulesPageHeader
        activeCount={statusCounts.active}
        nextRunLabel={nextRunLabel}
        totalCount={schedules.length}
        routineFilter={routineFilter}
        onRoutineFilterChange={setRoutineFilter}
        actionFilter={actionFilter}
        onActionFilterChange={setActionFilter}
        weekRangeLabel={weekRangeLabel}
        onPreviousWeek={() => setWeekAnchor((prev) => addDays(prev, -7))}
        onNextWeek={() => setWeekAnchor((prev) => addDays(prev, 7))}
        viewMode={viewMode}
        onViewModeChange={setViewMode}
        canCreate={canCreateSchedule}
      />

      <div className="schedules-panel dashboard-card">
        <SchedulesStatusPills
          statusFilter={statusFilter}
          onStatusFilterChange={setStatusFilter}
          counts={statusCounts}
        />

        {actionError ? <p className="create-schedule__error">{actionError}</p> : null}

        {viewMode === "list" ? (
          <SchedulesListView
            groups={groupedList}
            isLoading={isLoading}
            onEdit={handleEditSchedule}
            onCopy={handleCopySchedule}
            onPause={handlePauseToggle}
            onTrigger={handleTriggerRequest}
            onDelete={handleDeleteRequest}
            allowManage={canEditSchedule}
          />
        ) : (
          <SchedulesCalendarView
            items={filteredSchedules}
            weekStart={weekStart}
            isLoading={isLoading}
          />
        )}
      </div>

      <ActionSuccessToast
        toast={toast}
        onClose={() => setToast(null)}
        autoDismissMs={SUCCESS_TOAST_MS}
      />

      <DeleteScheduleDialog
        open={scheduleToDelete !== null}
        scheduleName={scheduleToDelete?.title ?? ""}
        isDeleting={isDeleting}
        onClose={() => {
          if (!isDeleting) setScheduleToDelete(null)
        }}
        onConfirm={handleDeleteConfirm}
      />

      <TriggerScheduleDialog
        open={scheduleToTrigger !== null}
        isTriggering={isTriggering}
        onClose={() => {
          if (!isTriggering) setScheduleToTrigger(null)
        }}
        onConfirm={handleTriggerConfirm}
      />
    </div>
  )
}
