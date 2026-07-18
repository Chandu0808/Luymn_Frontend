import { useEffect, useRef, useState } from "react"
import { createPortal } from "react-dom"
import { CalendarDays, ChevronDown } from "lucide-react"
import { getPeriodModeLabel } from "../../../lib/energyPeriod"
import { ENERGY_TIME_RANGE_OPTIONS, type EnergyPeriodMode, type EnergyPeriodSelection } from "../../../types/energy"

interface EnergyTimeRangeDropdownProps {
  period: EnergyPeriodSelection
  onPeriodModeChange: (mode: EnergyPeriodMode) => void
}

function getMenuPosition(trigger: HTMLButtonElement) {
  const rect = trigger.getBoundingClientRect()
  const gap = 8
  const minWidth = 220

  return {
    left: rect.left,
    width: Math.max(rect.width, minWidth),
    top: rect.bottom + gap,
  }
}

export function EnergyTimeRangeDropdown({
  period,
  onPeriodModeChange,
}: EnergyTimeRangeDropdownProps) {
  const [open, setOpen] = useState(false)
  const [menuPosition, setMenuPosition] = useState<{
    top: number
    left: number
    width: number
  } | null>(null)
  const containerRef = useRef<HTMLDivElement>(null)
  const triggerRef = useRef<HTMLButtonElement>(null)
  const menuRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    function handleClickOutside(event: MouseEvent) {
      const target = event.target as Node
      if (containerRef.current?.contains(target) || menuRef.current?.contains(target)) {
        return
      }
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
    <div ref={containerRef} className="relative">
      <button
        ref={triggerRef}
        type="button"
        onClick={() => {
          if (open) {
            setOpen(false)
            return
          }

          const trigger = triggerRef.current
          if (trigger) {
            setMenuPosition(getMenuPosition(trigger))
          }
          setOpen(true)
        }}
        className="energy-tab-header__pill energy-tab-header__pill--scope energy-tab-header__pill--select"
        aria-expanded={open}
        aria-haspopup="listbox"
      >
        <CalendarDays size={15} className="energy-tab-header__pill-icon" />
        <span className="energy-tab-header__pill-text">{getPeriodModeLabel(period.mode)}</span>
        <ChevronDown
          size={15}
          className="energy-tab-header__pill-chevron"
          style={{
            transform: open ? "rotate(180deg)" : "none",
            transition: "transform 0.15s ease",
          }}
        />
      </button>

      {open && menuPosition
        ? createPortal(
            <div
              ref={menuRef}
              className="energy-time-range-dropdown__panel"
              role="listbox"
              aria-label="Select duration"
              style={{
                top: menuPosition.top,
                left: menuPosition.left,
                width: menuPosition.width,
              }}
            >
              <p className="energy-time-range-dropdown__title">Select duration</p>
              {ENERGY_TIME_RANGE_OPTIONS.map((option) => {
                const isSelected = period.mode === option.value
                return (
                  <button
                    key={option.value}
                    type="button"
                    role="option"
                    aria-selected={isSelected}
                    className="energy-time-range-dropdown__option"
                    data-selected={isSelected}
                    onClick={() => {
                      onPeriodModeChange(option.value)
                      setOpen(false)
                    }}
                  >
                    {option.label}
                  </button>
                )
              })}
            </div>,
            document.body,
          )
        : null}
    </div>
  )
}
