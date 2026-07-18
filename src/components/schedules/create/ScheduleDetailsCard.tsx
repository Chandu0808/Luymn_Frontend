import type {
  ScheduleGroupOption,
  ScheduleKeepUntilMode,
  ScheduleRunOnMode,
} from "../../../types/scheduleCreate"
import { SCHEDULE_WEEKDAY_SHORT } from "../../../types/scheduleCreate"
import { formatScheduleRunOnHelp } from "../../../lib/scheduleCreate"
import { ScheduleFormSelect } from "./ScheduleFormSelect"

interface ScheduleDetailsCardProps {
  name: string
  onNameChange: (value: string) => void
  groups: ScheduleGroupOption[]
  groupId: number | null
  onGroupIdChange: (value: number | null) => void
  onCreateGroupClick: () => void
  runOnMode: ScheduleRunOnMode
  onRunOnModeChange: (value: ScheduleRunOnMode) => void
  weeklyDays: boolean[]
  onWeeklyDayToggle: (index: number) => void
  specificDates: string[]
  onAddSpecificDate: (value: string) => void
  onRemoveSpecificDate: (value: string) => void
  hour: string
  minute: string
  onHourChange: (value: string) => void
  onMinuteChange: (value: string) => void
  keepUntil: ScheduleKeepUntilMode
  onKeepUntilChange: (value: ScheduleKeepUntilMode) => void
  beginDate: string
  endDate: string
  onBeginDateChange: (value: string) => void
  onEndDateChange: (value: string) => void
}

export function ScheduleDetailsCard({
  name,
  onNameChange,
  groups,
  groupId,
  onGroupIdChange,
  onCreateGroupClick,
  runOnMode,
  onRunOnModeChange,
  weeklyDays,
  onWeeklyDayToggle,
  specificDates,
  onAddSpecificDate,
  onRemoveSpecificDate,
  hour,
  minute,
  onHourChange,
  onMinuteChange,
  keepUntil,
  onKeepUntilChange,
  beginDate,
  endDate,
  onBeginDateChange,
  onEndDateChange,
}: ScheduleDetailsCardProps) {
  return (
    <section className="create-area-group__card create-schedule__card">
      <div className="create-area-group__card-intro">
        <h2 className="create-area-group__card-title">Schedule Details</h2>
        <p className="create-area-group__card-subtitle">Name, timing, and recurrence.</p>
      </div>

      <label className="create-area-group__field">
        <span className="create-area-group__label">Schedule name *</span>
        <input
          type="text"
          className="create-area-group__input"
          placeholder="Evening Lighting Transition"
          value={name}
          onChange={(event) => onNameChange(event.target.value)}
        />
      </label>

      <div className="create-area-group__field">
        <div className="create-schedule__field-head">
          <span className="create-area-group__label">Part of</span>
          <button type="button" className="create-schedule__link-btn" onClick={onCreateGroupClick}>
            + Create New Group
          </button>
        </div>
        <ScheduleFormSelect
          value={groupId != null ? String(groupId) : ""}
          onChange={(value) => onGroupIdChange(value ? Number(value) : null)}
          options={groups.map((group) => ({
            value: String(group.id),
            label: group.name,
          }))}
          placeholder="Select group"
          ariaLabel="Select schedule group"
        />
      </div>

      <div className="create-area-group__field">
        <span className="create-area-group__label">Run on *</span>
        <div className="create-area-group__segmented" role="group" aria-label="Run on">
          <button
            type="button"
            className="create-area-group__segment"
            data-active={runOnMode === "weekly"}
            onClick={() => onRunOnModeChange("weekly")}
          >
            Weekly
          </button>
          <button
            type="button"
            className="create-area-group__segment"
            data-active={runOnMode === "fixed"}
            onClick={() => onRunOnModeChange("fixed")}
          >
            Fixed Dates
          </button>
        </div>

        {runOnMode === "weekly" ? (
          <>
            <div className="create-schedule__day-picker">
              {SCHEDULE_WEEKDAY_SHORT.map((label, index) => (
                <button
                  key={`${label}-${index}`}
                  type="button"
                  className="create-schedule__day-btn"
                  data-active={weeklyDays[index]}
                  onClick={() => onWeeklyDayToggle(index)}
                >
                  {label}
                </button>
              ))}
            </div>
            <p className="create-schedule__help">{formatScheduleRunOnHelp(weeklyDays)}</p>
          </>
        ) : (
          <div className="create-schedule__date-tags">
            <input
              type="date"
              className="create-schedule__date-input"
              onChange={(event) => {
                if (event.target.value) onAddSpecificDate(event.target.value)
                event.target.value = ""
              }}
            />
            {specificDates.map((date) => (
              <span key={date} className="create-schedule__date-tag">
                {date}
                <button
                  type="button"
                  className="create-schedule__date-tag-remove"
                  onClick={() => onRemoveSpecificDate(date)}
                  aria-label={`Remove ${date}`}
                >
                  ×
                </button>
              </span>
            ))}
          </div>
        )}
      </div>

      <div className="create-area-group__field">
        <span className="create-area-group__label">Time *</span>
        <div className="create-schedule__time">
          <input
            type="text"
            inputMode="numeric"
            maxLength={2}
            className="create-schedule__time-input"
            value={hour}
            onChange={(event) => onHourChange(event.target.value.replace(/\D/g, "").slice(0, 2))}
          />
          <span className="create-schedule__time-sep">:</span>
          <input
            type="text"
            inputMode="numeric"
            maxLength={2}
            className="create-schedule__time-input"
            value={minute}
            onChange={(event) => onMinuteChange(event.target.value.replace(/\D/g, "").slice(0, 2))}
          />
        </div>
        <p className="create-schedule__help">Local time · Asia/Kolkata</p>
      </div>

      <div className="create-area-group__field">
        <span className="create-area-group__label">Keep until</span>
        <div className="create-area-group__segmented" role="group" aria-label="Keep until">
          <button
            type="button"
            className="create-area-group__segment"
            data-active={keepUntil === "forever"}
            onClick={() => onKeepUntilChange("forever")}
          >
            Forever
          </button>
          <button
            type="button"
            className="create-area-group__segment"
            data-active={keepUntil === "custom"}
            onClick={() => onKeepUntilChange("custom")}
          >
            Custom Dates
          </button>
        </div>
        {keepUntil === "forever" ? (
          <p className="create-schedule__help">
            Schedule runs indefinitely until paused or deleted.
          </p>
        ) : (
          <div className="create-schedule__date-range">
            <input
              type="date"
              className="create-area-group__input"
              value={beginDate}
              onChange={(event) => onBeginDateChange(event.target.value)}
            />
            <span className="create-schedule__date-range-sep">to</span>
            <input
              type="date"
              className="create-area-group__input"
              value={endDate}
              onChange={(event) => onEndDateChange(event.target.value)}
            />
          </div>
        )}
      </div>
    </section>
  )
}
