import { CalendarDays, ChevronLeft, ChevronRight, LayoutGrid, List } from "lucide-react"
import { ScheduleActionFilterDropdown } from "./ScheduleActionFilterDropdown"
import { ScheduleRoutineFilterDropdown } from "./ScheduleRoutineFilterDropdown"
import type { ScheduleActionCategory, ScheduleRoutineFilter, ScheduleViewMode } from "../../types/schedule"

interface SchedulesFilterToolbarProps {
  routineFilter: ScheduleRoutineFilter
  onRoutineFilterChange: (value: ScheduleRoutineFilter) => void
  actionFilter: ScheduleActionCategory | "all"
  onActionFilterChange: (value: ScheduleActionCategory | "all") => void
  weekRangeLabel: string
  onPreviousWeek: () => void
  onNextWeek: () => void
  viewMode: ScheduleViewMode
  onViewModeChange: (mode: ScheduleViewMode) => void
}

export function SchedulesFilterToolbar({
  routineFilter,
  onRoutineFilterChange,
  actionFilter,
  onActionFilterChange,
  weekRangeLabel,
  onPreviousWeek,
  onNextWeek,
  viewMode,
  onViewModeChange,
}: SchedulesFilterToolbarProps) {
  return (
    <div className="energy-tab-header__toolbar schedules-filter-toolbar">
      <span className="energy-tab-header__scope-label">Filter</span>
      <span className="energy-tab-header__scope-divider" aria-hidden="true" />

      <ScheduleRoutineFilterDropdown value={routineFilter} onChange={onRoutineFilterChange} />
      <ScheduleActionFilterDropdown value={actionFilter} onChange={onActionFilterChange} />

      <div className="energy-tab-header__pill energy-tab-header__pill--date schedules-filter-toolbar__date">
        <button
          type="button"
          className="energy-tab-header__date-nav"
          onClick={onPreviousWeek}
          aria-label="Previous week"
        >
          <ChevronLeft size={14} />
        </button>
        <CalendarDays size={14} className="energy-tab-header__pill-icon" />
        <span className="energy-tab-header__date-label">{weekRangeLabel}</span>
        <button
          type="button"
          className="energy-tab-header__date-nav"
          onClick={onNextWeek}
          aria-label="Next week"
        >
          <ChevronRight size={14} />
        </button>
      </div>

      <div className="schedules-filter-toolbar__view-toggle">
        <button
          type="button"
          className="schedules-filter-toolbar__view-btn"
          data-active={viewMode === "list"}
          onClick={() => onViewModeChange("list")}
          aria-label="List view"
        >
          <List size={16} />
        </button>
        <button
          type="button"
          className="schedules-filter-toolbar__view-btn"
          data-active={viewMode === "calendar"}
          onClick={() => onViewModeChange("calendar")}
          aria-label="Calendar view"
        >
          <LayoutGrid size={16} />
        </button>
      </div>
    </div>
  )
}
