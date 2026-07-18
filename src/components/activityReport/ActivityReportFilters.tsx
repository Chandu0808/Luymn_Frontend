import { ArrowRight, Clock, Plus, X } from "lucide-react"
import {
  ACTIVITY_REPORT_TYPES,
  type ActivityReportFloorSelection,
  type ActivityReportType,
} from "../../types/activityReport"
import { ActivityReportDateField } from "./ActivityReportDateField"

interface ActivityReportFiltersProps {
  floorSelections: ActivityReportFloorSelection[]
  activityTypes: Set<ActivityReportType>
  startDate: string
  startTime: string
  endDate: string
  endTime: string
  isGenerating?: boolean
  onAddAreas: () => void
  onRemoveFloorSelection: (floorId: number) => void
  onToggleActivityType: (type: ActivityReportType) => void
  onStartDateChange: (value: string) => void
  onStartTimeChange: (value: string) => void
  onEndDateChange: (value: string) => void
  onEndTimeChange: (value: string) => void
  onGenerate: () => void
}

export function ActivityReportFilters({
  floorSelections,
  activityTypes,
  startDate,
  startTime,
  endDate,
  endTime,
  isGenerating = false,
  onAddAreas,
  onRemoveFloorSelection,
  onToggleActivityType,
  onStartDateChange,
  onStartTimeChange,
  onEndDateChange,
  onEndTimeChange,
  onGenerate,
}: ActivityReportFiltersProps) {
  return (
    <div className="activity-report-filters">
      <div className="activity-report-filters__row">
        <span className="activity-report-filters__label">Areas</span>
        <div className="activity-report-filters__value">
          {floorSelections.length === 0 ? (
            <span className="activity-report-filters__all-label">All areas</span>
          ) : null}
          <button type="button" className="activity-report-filters__add-btn" onClick={onAddAreas}>
            <Plus size={14} strokeWidth={2.5} />
            Add Areas
          </button>
          {floorSelections.map((selection) => (
            <span key={selection.floorId} className="activity-report-filters__tag">
              {selection.floorName} ({selection.areaIds.length}{" "}
              {selection.areaIds.length === 1 ? "Area" : "Areas"})
              <button
                type="button"
                className="activity-report-filters__tag-remove"
                onClick={() => onRemoveFloorSelection(selection.floorId)}
                aria-label={`Remove ${selection.floorName}`}
              >
                <X size={12} strokeWidth={2.5} />
              </button>
            </span>
          ))}
        </div>
      </div>

      <div className="activity-report-filters__row">
        <span className="activity-report-filters__label">Activity Type</span>
        <div className="activity-report-filters__checkboxes">
          {ACTIVITY_REPORT_TYPES.map((type) => (
            <label key={type} className="activity-report-filters__checkbox">
              <input
                type="checkbox"
                checked={activityTypes.has(type)}
                onChange={() => onToggleActivityType(type)}
              />
              <span>{formatActivityTypeCheckboxLabel(type)}</span>
            </label>
          ))}
        </div>
      </div>

      <div className="activity-report-filters__row activity-report-filters__row--duration">
        <span className="activity-report-filters__label">Duration</span>
        <div className="activity-report-filters__duration">
          <div className="activity-report-filters__datetime">
            <ActivityReportDateField
              label="Start date"
              value={startDate}
              max={endDate || undefined}
              onChange={onStartDateChange}
            />
            <Clock size={15} className="activity-report-filters__field-icon" aria-hidden />
            <input
              type="time"
              className="activity-report-filters__time-input"
              value={startTime}
              onChange={(event) => onStartTimeChange(event.target.value)}
              aria-label="Start time"
            />
          </div>

          <span className="activity-report-filters__duration-sep">to</span>

          <div className="activity-report-filters__datetime">
            <ActivityReportDateField
              label="End date"
              value={endDate}
              min={startDate || undefined}
              onChange={onEndDateChange}
            />
            <Clock size={15} className="activity-report-filters__field-icon" aria-hidden />
            <input
              type="time"
              className="activity-report-filters__time-input"
              value={endTime}
              onChange={(event) => onEndTimeChange(event.target.value)}
              aria-label="End time"
            />
          </div>

          <button
            type="button"
            className="activity-report-filters__generate-btn"
            onClick={onGenerate}
            disabled={isGenerating || activityTypes.size === 0}
          >
            <ArrowRight size={16} strokeWidth={2.5} />
            {isGenerating ? "Generating..." : "Generate"}
          </button>
        </div>
      </div>
    </div>
  )
}

function formatActivityTypeCheckboxLabel(type: ActivityReportType): string {
  switch (type) {
    case "QuickControl":
      return "Quick Control"
    case "AreaGroup":
      return "Area Group"
    case "DeviceControl":
      return "Device Control"
    default:
      return type
  }
}
