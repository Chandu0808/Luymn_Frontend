import { useEffect, useRef, useState } from "react"
import { createPortal } from "react-dom"
import { Building2, ChevronDown } from "lucide-react"
import type { FloorOption } from "../../../types/floor"

interface AlertsFloorFilterDropdownProps {
  floors: FloorOption[]
  selectedFloorIds: number[]
  onApply: (floorIds: number[]) => void
  isLoading?: boolean
}

function getMenuPosition(trigger: HTMLButtonElement) {
  const rect = trigger.getBoundingClientRect()
  const gap = 8
  const minWidth = 320
  const viewportPadding = 16
  const panelHeight = 320
  const spaceBelow = window.innerHeight - rect.bottom - gap - viewportPadding
  const spaceAbove = rect.top - gap - viewportPadding
  const openUpward = spaceBelow < panelHeight && spaceAbove > spaceBelow

  return {
    left: rect.left,
    width: Math.max(rect.width, minWidth),
    listMaxHeight: Math.min(280, openUpward ? spaceAbove - 120 : spaceBelow - 120),
    ...(openUpward
      ? { bottom: window.innerHeight - rect.top + gap }
      : { top: rect.bottom + gap }),
  }
}

export function AlertsFloorFilterDropdown({
  floors,
  selectedFloorIds,
  onApply,
  isLoading = false,
}: AlertsFloorFilterDropdownProps) {
  const [open, setOpen] = useState(false)
  const [draftFloorIds, setDraftFloorIds] = useState<Set<number>>(
    () => new Set(selectedFloorIds),
  )
  const [menuPosition, setMenuPosition] = useState<{
    top?: number
    bottom?: number
    left: number
    width: number
    listMaxHeight: number
  } | null>(null)
  const containerRef = useRef<HTMLDivElement>(null)
  const triggerRef = useRef<HTMLButtonElement>(null)
  const menuRef = useRef<HTMLDivElement>(null)

  const allSelected =
    floors.length > 0 && selectedFloorIds.length === floors.length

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

  function openMenu() {
    setDraftFloorIds(new Set(selectedFloorIds))
    const trigger = triggerRef.current
    if (trigger) {
      setMenuPosition(getMenuPosition(trigger))
    }
    setOpen(true)
  }

  function toggleFloor(floorId: number, checked: boolean) {
    setDraftFloorIds((previous) => {
      const next = new Set(previous)
      if (checked) next.add(floorId)
      else next.delete(floorId)
      return next
    })
  }

  function selectAll() {
    setDraftFloorIds(new Set(floors.map((floor) => floor.id)))
  }

  function clearAll() {
    setDraftFloorIds(new Set())
  }

  function handleApply() {
    if (draftFloorIds.size === 0) return
    onApply([...draftFloorIds])
    setOpen(false)
  }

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
          openMenu()
        }}
        className="energy-tab-header__pill energy-tab-header__pill--scope"
        aria-expanded={open}
        aria-haspopup="listbox"
      >
        <Building2 size={15} className="energy-tab-header__pill-icon" />
        <span className="energy-tab-header__pill-text">
          {isLoading ? "Loading..." : "All floors"}
        </span>
        {!isLoading && allSelected && floors.length > 0 && (
          <span className="alerts-filter__selected-badge">
            {selectedFloorIds.length} selected
          </span>
        )}
        {!isLoading && !allSelected && selectedFloorIds.length > 0 && (
          <span className="alerts-filter__selected-badge">
            {selectedFloorIds.length} selected
          </span>
        )}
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
              className="energy-scope-dropdown__panel alerts-filter-dropdown__panel"
              role="dialog"
              aria-label="Select floors"
              style={{
                top: menuPosition.top,
                bottom: menuPosition.bottom,
                left: menuPosition.left,
                width: menuPosition.width,
              }}
            >
              <div className="energy-scope-dropdown__header">
                <p className="energy-scope-dropdown__title">Select floors</p>
                <div className="energy-scope-dropdown__header-actions">
                  <button
                    type="button"
                    className="alerts-filter-dropdown__action-link"
                    onClick={selectAll}
                    disabled={floors.length === 0}
                  >
                    All
                  </button>
                  <button
                    type="button"
                    className="alerts-filter-dropdown__action-link"
                    onClick={clearAll}
                    disabled={floors.length === 0}
                  >
                    Clear
                  </button>
                </div>
              </div>

              <div
                className="energy-scope-dropdown__list"
                style={{ maxHeight: menuPosition.listMaxHeight }}
              >
                {floors.length === 0 ? (
                  <p className="energy-scope-dropdown__empty">No floors available</p>
                ) : (
                  floors.map((floor) => (
                    <label key={floor.id} className="energy-scope-dropdown__floor-label">
                      <input
                        type="checkbox"
                        className="energy-scope-dropdown__checkbox"
                        checked={draftFloorIds.has(floor.id)}
                        onChange={(event) => toggleFloor(floor.id, event.target.checked)}
                      />
                      <span>{floor.name}</span>
                    </label>
                  ))
                )}
              </div>

              <div className="energy-scope-dropdown__footer">
                <span className="energy-scope-dropdown__footer-count">
                  {draftFloorIds.size} floor{draftFloorIds.size === 1 ? "" : "s"} selected
                </span>
                <button
                  type="button"
                  className="energy-scope-dropdown__apply-btn"
                  disabled={draftFloorIds.size === 0}
                  onClick={handleApply}
                >
                  Apply
                </button>
              </div>
            </div>,
            document.body,
          )
        : null}
    </div>
  )
}
