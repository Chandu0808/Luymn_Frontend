import { Plus } from "lucide-react"
import { useNavigate } from "react-router-dom"
import { SchedulesFilterToolbar } from "./SchedulesFilterToolbar"
import type {
  ScheduleActionCategory,
  ScheduleRoutineFilter,
  ScheduleViewMode,
} from "../../types/schedule"

interface SchedulesPageHeaderProps {
  activeCount: number
  nextRunLabel: string | null
  totalCount: number
  routineFilter: ScheduleRoutineFilter
  onRoutineFilterChange: (value: ScheduleRoutineFilter) => void
  actionFilter: ScheduleActionCategory | "all"
  onActionFilterChange: (value: ScheduleActionCategory | "all") => void
  weekRangeLabel: string
  onPreviousWeek: () => void
  onNextWeek: () => void
  viewMode: ScheduleViewMode
  onViewModeChange: (mode: ScheduleViewMode) => void
  canCreate?: boolean
}

export function SchedulesPageHeader({
  activeCount,
  nextRunLabel,
  totalCount,
  routineFilter,
  onRoutineFilterChange,
  actionFilter,
  onActionFilterChange,
  weekRangeLabel,
  onPreviousWeek,
  onNextWeek,
  viewMode,
  onViewModeChange,
  canCreate = true,
}: SchedulesPageHeaderProps) {
  const navigate = useNavigate()
  const subtitleParts = [
    `${activeCount} active schedule${activeCount === 1 ? "" : "s"}`,
    nextRunLabel ? `next run in ${nextRunLabel}` : null,
    `${totalCount} schedule${totalCount === 1 ? "" : "s"} total`,
  ].filter(Boolean)

  return (
    <div className="energy-tab-header schedules-page-header">
      <div className="schedules-page-header__top">
        <div className="energy-tab-header__intro schedules-page-header__intro">
          <h1 className="energy-tab-header__title">
            <span className="energy-tab-header__title-main">Schedules</span>
            <span className="energy-tab-header__title-sep"> – </span>
            <span className="energy-tab-header__title-sub">Lighting &amp; Occupancy</span>
          </h1>
          <p className="schedules-page-header__subtitle">{subtitleParts.join(" · ")}</p>
        </div>

        {canCreate ? (
          <button
            type="button"
            className="schedules-page-header__new-btn"
            onClick={() => navigate("/schedules/new")}
          >
            <Plus size={16} />
            New Schedule
          </button>
        ) : null}
      </div>

      <SchedulesFilterToolbar
        routineFilter={routineFilter}
        onRoutineFilterChange={onRoutineFilterChange}
        actionFilter={actionFilter}
        onActionFilterChange={onActionFilterChange}
        weekRangeLabel={weekRangeLabel}
        onPreviousWeek={onPreviousWeek}
        onNextWeek={onNextWeek}
        viewMode={viewMode}
        onViewModeChange={onViewModeChange}
      />
    </div>
  )
}
