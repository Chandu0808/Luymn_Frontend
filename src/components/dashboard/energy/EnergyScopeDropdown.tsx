import { useEffect, useRef, useState } from "react"
import { createPortal } from "react-dom"
import { Building2, ChevronDown } from "lucide-react"
import type { EnergyScopeSelection, FloorOption } from "../../../types/floor"
import {
  countFullySelectedFloors,
  getScopeLabel,
  resolveScopeFromAreaIds,
  scopeToSelectedAreaIds,
} from "../../../types/floor"

interface EnergyScopeDropdownProps {
  floors: FloorOption[]
  scope: EnergyScopeSelection
  onScopeChange: (scope: EnergyScopeSelection) => void
  isLoading?: boolean
}

function getMenuPosition(trigger: HTMLButtonElement) {
  const rect = trigger.getBoundingClientRect()
  const gap = 8
  const minWidth = 360
  const panelChromeHeight = 132
  const maxListHeight = 320
  const viewportPadding = 16
  const spaceBelow = window.innerHeight - rect.bottom - gap - viewportPadding
  const spaceAbove = rect.top - gap - viewportPadding
  const openUpward = spaceBelow < 180 && spaceAbove > spaceBelow
  const availableHeight = Math.max(
    160,
    Math.min(window.innerHeight - viewportPadding * 2, openUpward ? spaceAbove : spaceBelow),
  )
  const listMaxHeight = Math.max(96, Math.min(maxListHeight, availableHeight - panelChromeHeight))

  return {
    left: rect.left,
    width: Math.max(rect.width, minWidth),
    listMaxHeight,
    ...(openUpward
      ? { bottom: window.innerHeight - rect.top + gap }
      : { top: rect.bottom + gap }),
  }
}

function getFloorCheckboxState(
  floor: FloorOption,
  selectedAreaIds: Set<number>,
): "checked" | "unchecked" | "indeterminate" {
  if (floor.areas.length === 0) return "unchecked"
  const selectedCount = floor.areas.filter((area) => selectedAreaIds.has(area.id)).length
  if (selectedCount === 0) return "unchecked"
  if (selectedCount === floor.areas.length) return "checked"
  return "indeterminate"
}

function FloorCheckbox({
  state,
  onChange,
  label,
}: {
  state: "checked" | "unchecked" | "indeterminate"
  onChange: (checked: boolean) => void
  label: string
}) {
  const inputRef = useRef<HTMLInputElement>(null)

  useEffect(() => {
    if (inputRef.current) {
      inputRef.current.indeterminate = state === "indeterminate"
    }
  }, [state])

  return (
    <label className="energy-scope-dropdown__floor-label">
      <input
        ref={inputRef}
        type="checkbox"
        className="energy-scope-dropdown__checkbox"
        checked={state === "checked"}
        onChange={(event) => onChange(event.target.checked)}
      />
      <span>{label}</span>
    </label>
  )
}

export function EnergyScopeDropdown({
  floors,
  scope,
  onScopeChange,
  isLoading = false,
}: EnergyScopeDropdownProps) {
  const [open, setOpen] = useState(false)
  const [draftAreaIds, setDraftAreaIds] = useState<Set<number>>(() => new Set())
  const [expandedFloorIds, setExpandedFloorIds] = useState<Set<number>>(() => new Set())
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

  const draftSelectedFloorCount = countFullySelectedFloors(floors, draftAreaIds)

  function openMenu() {
    const selectedAreaIds = scopeToSelectedAreaIds(scope, floors)
    setDraftAreaIds(new Set(selectedAreaIds))

    const nextExpanded = new Set<number>()
    for (const floor of floors) {
      const floorState = getFloorCheckboxState(floor, selectedAreaIds)
      if (floorState !== "unchecked") {
        nextExpanded.add(floor.id)
      }
    }
    if (nextExpanded.size === 0 && floors[0]) {
      nextExpanded.add(floors[0].id)
    }
    setExpandedFloorIds(nextExpanded)

    const trigger = triggerRef.current
    if (trigger) {
      setMenuPosition(getMenuPosition(trigger))
    }
    setOpen(true)
  }

  function toggleFloor(floor: FloorOption, checked: boolean) {
    setDraftAreaIds((previous) => {
      const next = new Set(previous)
      for (const area of floor.areas) {
        if (checked) next.add(area.id)
        else next.delete(area.id)
      }
      return next
    })
    if (checked) {
      setExpandedFloorIds((previous) => new Set(previous).add(floor.id))
    }
  }

  function toggleArea(areaId: number, checked: boolean) {
    setDraftAreaIds((previous) => {
      const next = new Set(previous)
      if (checked) next.add(areaId)
      else next.delete(areaId)
      return next
    })
  }

  function selectAll() {
    setDraftAreaIds(new Set(floors.flatMap((floor) => floor.areas.map((area) => area.id))))
    setExpandedFloorIds(new Set(floors.map((floor) => floor.id)))
  }

  function clearAll() {
    setDraftAreaIds(new Set())
  }

  function handleApply() {
    if (draftAreaIds.size === 0) return
    onScopeChange(resolveScopeFromAreaIds(floors, draftAreaIds))
    setOpen(false)
  }

  return (
    <div ref={containerRef} className="relative">
      <button
        ref={triggerRef}
        type="button"
        onClick={() => {
          if (isLoading) return
          if (open) {
            setOpen(false)
            return
          }
          openMenu()
        }}
        disabled={isLoading}
        aria-busy={isLoading}
        className="energy-tab-header__pill energy-tab-header__pill--scope"
        aria-expanded={open}
        aria-haspopup="listbox"
      >
        <Building2 size={15} className="energy-tab-header__pill-icon" />
        <span className="energy-tab-header__pill-text">{getScopeLabel(scope)}</span>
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
              className="energy-scope-dropdown__panel"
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
                    className="energy-scope-dropdown__action-link"
                    onClick={selectAll}
                    disabled={floors.length === 0}
                  >
                    All
                  </button>
                  <button
                    type="button"
                    className="energy-scope-dropdown__action-link"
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
                  floors.map((floor) => {
                    const floorState = getFloorCheckboxState(floor, draftAreaIds)
                    const isExpanded = expandedFloorIds.has(floor.id)

                    return (
                      <div key={floor.id}>
                        <div className="energy-scope-dropdown__floor-row">
                          <FloorCheckbox
                            state={floorState}
                            label={floor.name}
                            onChange={(checked) => toggleFloor(floor, checked)}
                          />
                          {floor.areas.length > 0 ? (
                            <button
                              type="button"
                              className="energy-scope-dropdown__expand-btn"
                              data-open={isExpanded}
                              aria-label={`${isExpanded ? "Collapse" : "Expand"} ${floor.name}`}
                              aria-expanded={isExpanded}
                              onClick={() => {
                                setExpandedFloorIds((previous) => {
                                  const next = new Set(previous)
                                  if (next.has(floor.id)) next.delete(floor.id)
                                  else next.add(floor.id)
                                  return next
                                })
                              }}
                            >
                              <ChevronDown size={16} />
                            </button>
                          ) : null}
                        </div>

                        {isExpanded
                          ? floor.areas.map((area) => (
                              <label key={area.id} className="energy-scope-dropdown__area-label">
                                <input
                                  type="checkbox"
                                  className="energy-scope-dropdown__checkbox"
                                  checked={draftAreaIds.has(area.id)}
                                  onChange={(event) => toggleArea(area.id, event.target.checked)}
                                />
                                <span>{area.name}</span>
                              </label>
                            ))
                          : null}
                      </div>
                    )
                  })
                )}
              </div>

              <div className="energy-scope-dropdown__footer">
                <span className="energy-scope-dropdown__footer-count">
                  {draftSelectedFloorCount} floor{draftSelectedFloorCount === 1 ? "" : "s"} selected
                </span>
                <button
                  type="button"
                  className="energy-scope-dropdown__apply-btn"
                  onClick={handleApply}
                  disabled={draftAreaIds.size === 0}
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
