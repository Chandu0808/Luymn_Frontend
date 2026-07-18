import { Copy, Pencil } from "lucide-react"
import {
  SCHEDULE_CATEGORY_COLORS,
  SCHEDULE_DAY_LABELS,
  type ScheduleListItem,
} from "../../types/schedule"
import { ScheduleRowMoreMenu } from "./ScheduleRowMoreMenu"

interface ScheduleListRowProps {
  item: ScheduleListItem
  onEdit?: (item: ScheduleListItem) => void
  onCopy?: (item: ScheduleListItem) => void
  onPause?: (item: ScheduleListItem) => void
  onTrigger?: (item: ScheduleListItem) => void
  onDelete?: (item: ScheduleListItem) => void
  allowManage?: boolean
}

export function ScheduleListRow({
  item,
  onEdit,
  onCopy,
  onPause,
  onTrigger,
  onDelete,
  allowManage = true,
}: ScheduleListRowProps) {
  const actionColor = SCHEDULE_CATEGORY_COLORS[item.actionCategory].text
  const canManage = allowManage && Boolean(item.internalScheduleId)

  return (
    <article className="schedules-list-row">
      <div className="schedules-list-row__time">{item.timeLabel}</div>

      <div className="schedules-list-row__main">
        <p className="schedules-list-row__title">{item.title}</p>
        <p className="schedules-list-row__action" style={{ color: actionColor }}>
          <span className="schedules-list-row__action-dot" style={{ backgroundColor: actionColor }} />
          {item.actionLabel}
        </p>
      </div>

      <div className="schedules-list-row__days" aria-label="Active days">
        {SCHEDULE_DAY_LABELS.map((label, index) => (
          <span
            key={`${item.id}-${label}-${index}`}
            className="schedules-list-row__day"
            data-active={item.days[index]}
          >
            {label}
          </span>
        ))}
      </div>

      <div className="schedules-list-row__location">
        <p className="schedules-list-row__location-primary">{item.locationPrimary}</p>
        <p className="schedules-list-row__location-secondary">{item.locationSecondary}</p>
      </div>

      <div className="schedules-list-row__status" data-status={item.status}>
        {item.status === "active" ? "• ACTIVE" : "• PAUSED"}
      </div>

      <div className="schedules-list-row__actions">
        <button
          type="button"
          className="schedules-list-row__action-btn"
          aria-label="Edit schedule"
          title="Edit"
          onClick={() => onEdit?.(item)}
          disabled={!canManage}
        >
          <Pencil size={15} />
        </button>
        <button
          type="button"
          className="schedules-list-row__action-btn schedules-list-row__action-btn--copy"
          aria-label="Copy"
          title="Copy"
          onClick={() => onCopy?.(item)}
          disabled={!canManage}
        >
          <Copy size={15} />
          <span className="schedules-list-row__copy-tooltip" aria-hidden="true">
            Copy
          </span>
        </button>
        <ScheduleRowMoreMenu
          item={item}
          disabled={!canManage}
          onPause={onPause}
          onTrigger={onTrigger}
          onDelete={onDelete}
        />
      </div>
    </article>
  )
}

interface SchedulesListViewProps {
  groups: { period: string; label: string; items: ScheduleListItem[] }[]
  isLoading: boolean
  onEdit?: (item: ScheduleListItem) => void
  onCopy?: (item: ScheduleListItem) => void
  onPause?: (item: ScheduleListItem) => void
  onTrigger?: (item: ScheduleListItem) => void
  onDelete?: (item: ScheduleListItem) => void
  allowManage?: boolean
}

export function SchedulesListView({
  groups,
  isLoading,
  onEdit,
  onCopy,
  onPause,
  onTrigger,
  onDelete,
  allowManage = true,
}: SchedulesListViewProps) {
  if (isLoading) {
    return <p className="schedules-panel__empty">Loading schedules...</p>
  }

  if (groups.length === 0) {
    return <p className="schedules-panel__empty">No schedules match the selected filters.</p>
  }

  return (
    <div className="schedules-list-view">
      {groups.map((group) => (
        <section key={group.period} className="schedules-list-view__section">
          <h2 className="schedules-list-view__section-title">{group.label}</h2>
          <div className="schedules-list-view__rows">
            {group.items.map((item) => (
              <ScheduleListRow
                key={item.id}
                item={item}
                onEdit={onEdit}
                onCopy={onCopy}
                onPause={onPause}
                onTrigger={onTrigger}
                onDelete={onDelete}
                allowManage={allowManage}
              />
            ))}
          </div>
        </section>
      ))}
    </div>
  )
}
