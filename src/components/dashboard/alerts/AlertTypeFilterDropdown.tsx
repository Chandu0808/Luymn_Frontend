import { useEffect, useRef, useState } from "react"
import { createPortal } from "react-dom"
import { ChevronDown, Filter } from "lucide-react"
import { ALERT_TYPE_OPTIONS, type AlertTypeOption } from "../../../types/alert"

interface AlertTypeFilterDropdownProps {
  selectedTypes: AlertTypeOption[]
  onApply: (types: AlertTypeOption[]) => void
}

function getMenuPosition(trigger: HTMLButtonElement) {
  const rect = trigger.getBoundingClientRect()
  const gap = 8
  const minWidth = 320
  const viewportPadding = 16
  const panelHeight = 340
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

export function AlertTypeFilterDropdown({
  selectedTypes,
  onApply,
}: AlertTypeFilterDropdownProps) {
  const [open, setOpen] = useState(false)
  const [draftTypes, setDraftTypes] = useState<Set<AlertTypeOption>>(
    () => new Set(selectedTypes),
  )
  const [menuPosition, setMenuPosition] = useState<{
    top?: number
    bottom?: number
    left: number
    width: number
  } | null>(null)
  const containerRef = useRef<HTMLDivElement>(null)
  const triggerRef = useRef<HTMLButtonElement>(null)
  const menuRef = useRef<HTMLDivElement>(null)

  const allSelected = selectedTypes.length === ALERT_TYPE_OPTIONS.length
  const triggerLabel = allSelected ? "All types" : `${selectedTypes.length} selected`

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
    setDraftTypes(new Set(selectedTypes))
    const trigger = triggerRef.current
    if (trigger) {
      setMenuPosition(getMenuPosition(trigger))
    }
    setOpen(true)
  }

  function toggleType(type: AlertTypeOption, checked: boolean) {
    setDraftTypes((previous) => {
      const next = new Set(previous)
      if (checked) next.add(type)
      else next.delete(type)
      return next
    })
  }

  function selectAll() {
    setDraftTypes(new Set(ALERT_TYPE_OPTIONS))
  }

  function clearAll() {
    setDraftTypes(new Set())
  }

  function handleApply() {
    if (draftTypes.size === 0) return
    onApply([...draftTypes])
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
        <Filter size={15} className="energy-tab-header__pill-icon" />
        <span className="energy-tab-header__pill-text">Alert Type</span>
        <span className="alerts-filter__pill-value">{triggerLabel}</span>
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
              aria-label="Select alert types"
              style={{
                top: menuPosition.top,
                bottom: menuPosition.bottom,
                left: menuPosition.left,
                width: menuPosition.width,
              }}
            >
              <div className="energy-scope-dropdown__header">
                <p className="energy-scope-dropdown__title">Select alert</p>
                <div className="energy-scope-dropdown__header-actions">
                  <button
                    type="button"
                    className="alerts-filter-dropdown__action-link"
                    onClick={selectAll}
                  >
                    All
                  </button>
                  <button
                    type="button"
                    className="alerts-filter-dropdown__action-link"
                    onClick={clearAll}
                  >
                    Clear
                  </button>
                </div>
              </div>

              <div className="energy-scope-dropdown__list alerts-filter-dropdown__list">
                {ALERT_TYPE_OPTIONS.map((type) => (
                  <label key={type} className="energy-scope-dropdown__floor-label">
                    <input
                      type="checkbox"
                      className="energy-scope-dropdown__checkbox"
                      checked={draftTypes.has(type)}
                      onChange={(event) => toggleType(type, event.target.checked)}
                    />
                    <span>{type}</span>
                  </label>
                ))}
              </div>

              <div className="energy-scope-dropdown__footer">
                <span className="energy-scope-dropdown__footer-count">
                  {draftTypes.size} alert type{draftTypes.size === 1 ? "" : "s"} selected
                </span>
                <button
                  type="button"
                  className="energy-scope-dropdown__apply-btn"
                  disabled={draftTypes.size === 0}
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
