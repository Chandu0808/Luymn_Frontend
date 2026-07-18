import { Building2, ChevronDown } from "lucide-react"
import { useEffect, useRef, useState } from "react"
import { createPortal } from "react-dom"
import type { FloorPlanFloorOption } from "../../types/floorPlan"

interface FloorPlanFloorDropdownProps {
  floors: FloorPlanFloorOption[]
  selectedFloorId: number | null
  disabled?: boolean
  onFloorSelect: (floorId: number) => void
}

function getFloorMenuPosition(trigger: HTMLButtonElement) {
  const rect = trigger.getBoundingClientRect()
  const gap = 6
  const maxMenuHeight = 224
  const viewportPadding = 16
  const spaceBelow = window.innerHeight - rect.bottom - gap - viewportPadding
  const spaceAbove = rect.top - gap - viewportPadding
  const openUpward = spaceBelow < 120 && spaceAbove > spaceBelow
  const availableHeight = Math.max(
    96,
    Math.min(maxMenuHeight, openUpward ? spaceAbove : spaceBelow),
  )

  return {
    left: rect.left,
    width: rect.width,
    maxHeight: availableHeight,
    ...(openUpward
      ? { bottom: window.innerHeight - rect.top + gap }
      : { top: rect.bottom + gap }),
  }
}

export function FloorPlanFloorDropdown({
  floors,
  selectedFloorId,
  disabled = false,
  onFloorSelect,
}: FloorPlanFloorDropdownProps) {
  const [open, setOpen] = useState(false)
  const [hoveredFloorId, setHoveredFloorId] = useState<number | null>(null)
  const [menuPosition, setMenuPosition] = useState<{
    top?: number
    bottom?: number
    left: number
    width: number
    maxHeight: number
  } | null>(null)
  const containerRef = useRef<HTMLDivElement>(null)
  const triggerRef = useRef<HTMLButtonElement>(null)
  const menuRef = useRef<HTMLDivElement>(null)

  const selectedFloor = floors.find((floor) => floor.id === selectedFloorId) ?? null
  const triggerLabel =
    floors.length === 0 ? "No floors" : (selectedFloor?.name ?? "Select floor")
  const isDisabled = disabled || floors.length === 0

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
    if (isDisabled) setOpen(false)
  }, [isDisabled])

  useEffect(() => {
    if (!open) {
      setMenuPosition(null)
      return
    }

    const updatePosition = () => {
      const trigger = triggerRef.current
      if (!trigger) return
      setMenuPosition(getFloorMenuPosition(trigger))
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
    <div ref={containerRef} className="floor-plan-page__floor-dropdown">
      <button
        ref={triggerRef}
        type="button"
        id="floor-plan-floor-select"
        className="floor-plan-page__floor-trigger"
        aria-expanded={open}
        aria-haspopup="listbox"
        aria-label="Select floor"
        disabled={isDisabled}
        onClick={() => {
          if (isDisabled) return

          if (open) {
            setOpen(false)
            return
          }

          const trigger = triggerRef.current
          if (trigger) {
            setMenuPosition(getFloorMenuPosition(trigger))
          }
          setOpen(true)
        }}
      >
        <Building2 size={16} strokeWidth={2} className="floor-plan-page__floor-icon" aria-hidden />
        <span className="floor-plan-page__floor-trigger-label">{triggerLabel}</span>
        <ChevronDown
          size={16}
          strokeWidth={2}
          className="floor-plan-page__floor-chevron"
          data-open={open}
          aria-hidden
        />
      </button>

      {open && menuPosition
        ? createPortal(
            <div
              ref={menuRef}
              className="floor-plan-page__floor-menu"
              role="listbox"
              aria-label="Select floor"
              style={{
                top: menuPosition.top,
                bottom: menuPosition.bottom,
                left: menuPosition.left,
                width: menuPosition.width,
              }}
            >
              <p className="floor-plan-page__floor-menu-label">SELECT FLOOR</p>
              <div
                className="floor-plan-page__floor-menu-list"
                style={{ maxHeight: menuPosition.maxHeight }}
              >
                {floors.map((floor) => {
                  const isSelected = floor.id === selectedFloorId
                  const isHighlighted = hoveredFloorId === floor.id

                  return (
                    <button
                      key={floor.id}
                      type="button"
                      role="option"
                      aria-selected={isSelected}
                      className="floor-plan-page__floor-option"
                      data-selected={isSelected}
                      data-highlighted={isHighlighted}
                      onMouseEnter={() => setHoveredFloorId(floor.id)}
                      onMouseLeave={() => setHoveredFloorId(null)}
                      onClick={() => {
                        onFloorSelect(floor.id)
                        setOpen(false)
                      }}
                    >
                      {floor.name}
                    </button>
                  )
                })}
              </div>
            </div>,
            document.body,
          )
        : null}
    </div>
  )
}
