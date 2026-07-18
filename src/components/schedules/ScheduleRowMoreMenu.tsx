import { MoreHorizontal, Pause, Play, Trash2 } from "lucide-react"
import { useEffect, useRef, useState } from "react"
import type { ScheduleListItem } from "../../types/schedule"

interface ScheduleRowMoreMenuProps {
  item: ScheduleListItem
  disabled?: boolean
  onPause?: (item: ScheduleListItem) => void
  onTrigger?: (item: ScheduleListItem) => void
  onDelete?: (item: ScheduleListItem) => void
}

export function ScheduleRowMoreMenu({
  item,
  disabled,
  onPause,
  onTrigger,
  onDelete,
}: ScheduleRowMoreMenuProps) {
  const [open, setOpen] = useState(false)
  const menuRef = useRef<HTMLDivElement>(null)
  const isPaused = item.status === "paused"

  useEffect(() => {
    if (!open) return undefined

    const handlePointerDown = (event: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(event.target as Node)) {
        setOpen(false)
      }
    }

    document.addEventListener("mousedown", handlePointerDown)
    return () => document.removeEventListener("mousedown", handlePointerDown)
  }, [open])

  const handlePauseToggle = () => {
    setOpen(false)
    onPause?.(item)
  }

  const handleTrigger = () => {
    setOpen(false)
    onTrigger?.(item)
  }

  const handleDelete = () => {
    setOpen(false)
    onDelete?.(item)
  }

  return (
    <div className="schedules-list-row__menu" ref={menuRef}>
      <button
        type="button"
        className="schedules-list-row__action-btn"
        aria-label="More options"
        aria-expanded={open}
        disabled={disabled}
        onClick={() => setOpen((previous) => !previous)}
      >
        <MoreHorizontal size={15} />
      </button>

      {open ? (
        <div className="schedules-list-row__menu-panel" role="menu">
          <button
            type="button"
            className="schedules-list-row__menu-item"
            role="menuitem"
            onClick={handlePauseToggle}
          >
            {isPaused ? <Play size={14} /> : <Pause size={14} />}
            {isPaused ? "Resume Schedule" : "Pause Schedule"}
          </button>
          <button
            type="button"
            className="schedules-list-row__menu-item"
            role="menuitem"
            onClick={handleTrigger}
          >
            <Play size={14} />
            Trigger Schedule
          </button>
          <button
            type="button"
            className="schedules-list-row__menu-item schedules-list-row__menu-item--danger"
            role="menuitem"
            onClick={handleDelete}
          >
            <Trash2 size={14} />
            Delete Schedule
          </button>
        </div>
      ) : null}
    </div>
  )
}
