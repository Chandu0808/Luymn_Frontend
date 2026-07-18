import { useEffect, useRef, useState } from "react"
import { createPortal } from "react-dom"
import { CalendarDays, ChevronDown } from "lucide-react"
import {
  SCHEDULE_ROUTINE_OPTIONS,
  type ScheduleRoutineFilter,
} from "../../types/schedule"

interface ScheduleRoutineFilterDropdownProps {
  value: ScheduleRoutineFilter
  onChange: (value: ScheduleRoutineFilter) => void
}

function getMenuPosition(trigger: HTMLButtonElement) {
  const rect = trigger.getBoundingClientRect()
  const gap = 8
  const minWidth = 280
  const viewportPadding = 16
  const panelHeight = 280
  const spaceBelow = window.innerHeight - rect.bottom - gap - viewportPadding
  const spaceAbove = rect.top - gap - viewportPadding
  const openUpward = spaceBelow < panelHeight && spaceAbove > spaceBelow

  return {
    left: rect.left,
    width: Math.max(rect.width, minWidth),
    ...(openUpward
      ? { bottom: window.innerHeight - rect.top + gap }
      : { top: rect.bottom + gap }),
  }
}

export function ScheduleRoutineFilterDropdown({
  value,
  onChange,
}: ScheduleRoutineFilterDropdownProps) {
  const [open, setOpen] = useState(false)
  const [menuPosition, setMenuPosition] = useState<{
    top?: number
    bottom?: number
    left: number
    width: number
  } | null>(null)
  const containerRef = useRef<HTMLDivElement>(null)
  const triggerRef = useRef<HTMLButtonElement>(null)
  const menuRef = useRef<HTMLDivElement>(null)

  const selectedLabel =
    SCHEDULE_ROUTINE_OPTIONS.find((option) => option.value === value)?.label ?? "All Schedules"

  useEffect(() => {
    function handleClickOutside(event: MouseEvent) {
      const target = event.target as Node
      if (containerRef.current?.contains(target) || menuRef.current?.contains(target)) return
      setOpen(false)
    }

    document.addEventListener("mousedown", handleClickOutside)
    return () => document.removeEventListener("mousedown", handleClickOutside)
  }, [])

  useEffect(() => {
    if (!open) {
      setMenuPosition(null)
      return
    }

    const updatePosition = () => {
      const trigger = triggerRef.current
      if (!trigger) return
      setMenuPosition(getMenuPosition(trigger))
    }

    updatePosition()
    window.addEventListener("resize", updatePosition)
    window.addEventListener("scroll", updatePosition, true)
    return () => {
      window.removeEventListener("resize", updatePosition)
      window.removeEventListener("scroll", updatePosition, true)
    }
  }, [open])

  return (
    <div ref={containerRef} className="schedules-filter-dropdown">
      <button
        ref={triggerRef}
        type="button"
        className="energy-tab-header__pill energy-tab-header__pill--select schedules-filter-dropdown__trigger"
        onClick={() => setOpen((prev) => !prev)}
        aria-expanded={open}
      >
        <CalendarDays size={14} className="energy-tab-header__pill-icon" />
        <span className="energy-tab-header__pill-text">{selectedLabel}</span>
        <ChevronDown size={14} className="energy-tab-header__pill-chevron" />
      </button>

      {open &&
        menuPosition &&
        createPortal(
          <div
            ref={menuRef}
            className="schedules-filter-dropdown__menu"
            style={{
              position: "fixed",
              left: menuPosition.left,
              width: menuPosition.width,
              top: menuPosition.top,
              bottom: menuPosition.bottom,
              zIndex: 1200,
            }}
          >
            <p className="schedules-filter-dropdown__menu-label">Select schedule type</p>
            <ul className="schedules-filter-dropdown__menu-list">
              {SCHEDULE_ROUTINE_OPTIONS.map((option) => (
                <li key={option.value}>
                  <button
                    type="button"
                    className="schedules-filter-dropdown__option"
                    data-selected={value === option.value}
                    onClick={() => {
                      onChange(option.value)
                      setOpen(false)
                    }}
                  >
                    {option.label}
                  </button>
                </li>
              ))}
            </ul>
          </div>,
          document.body,
        )}
    </div>
  )
}
