import { Clock3 } from "lucide-react"
import {
  buildCalendarPlacements,
  formatCalendarDayHeader,
  formatHourLabel,
  getCalendarHourSlots,
  getWeekDays,
} from "../../lib/scheduleCalendar"
import {
  SCHEDULE_CATEGORY_COLORS,
  type ScheduleListItem,
} from "../../types/schedule"

interface SchedulesCalendarViewProps {
  items: ScheduleListItem[]
  weekStart: Date
  isLoading: boolean
}

export function SchedulesCalendarView({
  items,
  weekStart,
  isLoading,
}: SchedulesCalendarViewProps) {
  const startHour = 7
  const endHour = 22
  const hourSlots = getCalendarHourSlots(startHour, endHour)
  const weekDays = getWeekDays(weekStart)
  const placements = buildCalendarPlacements(items, weekStart, startHour, endHour)

  if (isLoading) {
    return <p className="schedules-panel__empty">Loading calendar...</p>
  }

  return (
    <div className="schedules-calendar">
      <div className="schedules-calendar__header">
        <div className="schedules-calendar__time-spacer" />
        {weekDays.map((day) => {
          const header = formatCalendarDayHeader(day)
          return (
            <div key={day.toISOString()} className="schedules-calendar__day-header">
              <span className="schedules-calendar__day-name">{header.day}</span>
              <span className="schedules-calendar__day-date">{header.date}</span>
            </div>
          )
        })}
      </div>

      <div className="schedules-calendar__body">
        <div className="schedules-calendar__times">
          {hourSlots.map((hour) => (
            <div key={hour} className="schedules-calendar__time-label">
              {formatHourLabel(hour)}
            </div>
          ))}
        </div>

        <div className="schedules-calendar__grid">
          {weekDays.map((day, dayIndex) => (
            <div key={day.toISOString()} className="schedules-calendar__column">
              {hourSlots.map((hour) => (
                <div key={`${dayIndex}-${hour}`} className="schedules-calendar__cell" />
              ))}

              {placements
                .filter((placement) => placement.dayIndex === dayIndex)
                .map((placement) => {
                  const colors = SCHEDULE_CATEGORY_COLORS[placement.item.actionCategory]
                  return (
                    <div
                      key={`${placement.item.id}-${dayIndex}`}
                      className="schedules-calendar__event"
                      style={{
                        top: `${placement.topPercent}%`,
                        height: `${placement.heightPercent}%`,
                        backgroundColor: colors.bg,
                        borderLeftColor: colors.border,
                        color: colors.text,
                      }}
                    >
                      <p className="schedules-calendar__event-title">{placement.item.title}</p>
                      <p className="schedules-calendar__event-time">
                        <Clock3 size={12} />
                        {placement.item.timeLabel}
                      </p>
                    </div>
                  )
                })}
            </div>
          ))}
        </div>
      </div>

      <div className="schedules-calendar__legend">
        <span className="schedules-calendar__legend-item">
          <span className="schedules-calendar__legend-dot" style={{ backgroundColor: "#f472b6" }} />
          Lights
        </span>
        <span className="schedules-calendar__legend-item">
          <span className="schedules-calendar__legend-dot" style={{ backgroundColor: "#4fb0b0" }} />
          Occupancy
        </span>
        <span className="schedules-calendar__legend-item">
          <span className="schedules-calendar__legend-dot" style={{ backgroundColor: "#60a5fa" }} />
          Scene
        </span>
        <span className="schedules-calendar__legend-item">
          <span className="schedules-calendar__legend-dot" style={{ backgroundColor: "#ef4444" }} />
          Zone
        </span>
      </div>
    </div>
  )
}
