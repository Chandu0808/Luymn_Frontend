import type { ScheduleStatusFilter } from "../../types/schedule"

interface SchedulesStatusPillsProps {
  statusFilter: ScheduleStatusFilter
  onStatusFilterChange: (value: ScheduleStatusFilter) => void
  counts: Record<ScheduleStatusFilter, number>
}

export function SchedulesStatusPills({
  statusFilter,
  onStatusFilterChange,
  counts,
}: SchedulesStatusPillsProps) {
  const pills: { value: ScheduleStatusFilter; label: string }[] = [
    { value: "all", label: "All" },
    { value: "active", label: "Active" },
    { value: "paused", label: "Paused" },
  ]

  return (
    <div className="schedules-status-pills">
      {pills.map((pill) => (
        <button
          key={pill.value}
          type="button"
          className="schedules-status-pills__pill"
          data-active={statusFilter === pill.value}
          onClick={() => onStatusFilterChange(pill.value)}
        >
          {pill.label}
          <span className="schedules-status-pills__count">{counts[pill.value]}</span>
        </button>
      ))}
    </div>
  )
}
