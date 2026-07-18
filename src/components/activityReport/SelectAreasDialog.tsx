import { ChevronDown, X } from "lucide-react"
import { useEffect, useRef, useState } from "react"
import { createPortal } from "react-dom"
import { fetchFloorOptions } from "../../api/floors"
import {
  fetchSelectableAreaGroupsForFloor,
  type SelectableAreaGroup,
} from "../../lib/activityReportAreas"
import type { FloorOption } from "../../types/floor"

interface SelectAreasDialogProps {
  open: boolean
  onClose: () => void
  onAdd: (floor: FloorOption, areaIds: number[]) => void
}

export function SelectAreasDialog({ open, onClose, onAdd }: SelectAreasDialogProps) {
  const [floors, setFloors] = useState<FloorOption[]>([])
  const [isLoading, setIsLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [selectedFloorId, setSelectedFloorId] = useState<number | null>(null)
  const [hoveredFloorId, setHoveredFloorId] = useState<number | null>(null)
  const [dropdownOpen, setDropdownOpen] = useState(false)
  const [groups, setGroups] = useState<SelectableAreaGroup[]>([])
  const [groupsLoading, setGroupsLoading] = useState(false)
  const [groupsError, setGroupsError] = useState<string | null>(null)
  const [selectedGroupIds, setSelectedGroupIds] = useState<Set<string>>(new Set())
  const dropdownRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    if (!open) {
      setSelectedFloorId(null)
      setHoveredFloorId(null)
      setDropdownOpen(false)
      setError(null)
      setGroups([])
      setGroupsLoading(false)
      setGroupsError(null)
      setSelectedGroupIds(new Set())
      return
    }

    let cancelled = false

    async function load() {
      setIsLoading(true)
      setError(null)
      try {
        const result = await fetchFloorOptions()
        if (!cancelled) setFloors(result)
      } catch (loadError) {
        if (!cancelled) {
          setFloors([])
          setError(loadError instanceof Error ? loadError.message : "Failed to load floors")
        }
      } finally {
        if (!cancelled) setIsLoading(false)
      }
    }

    load()
    return () => {
      cancelled = true
    }
  }, [open])

  const selectedFloor = floors.find((floor) => floor.id === selectedFloorId) ?? null

  useEffect(() => {
    if (!open || !selectedFloor) {
      setGroups([])
      setGroupsLoading(false)
      setGroupsError(null)
      setSelectedGroupIds(new Set())
      return
    }

    let cancelled = false

    async function loadGroups() {
      setGroupsLoading(true)
      setGroupsError(null)
      setSelectedGroupIds(new Set())
      try {
        const result = await fetchSelectableAreaGroupsForFloor(
          selectedFloor.id,
          selectedFloor.areas,
        )
        if (!cancelled) setGroups(result)
      } catch (loadError) {
        if (!cancelled) {
          setGroups([])
          setGroupsError(loadError instanceof Error ? loadError.message : "Failed to load areas")
        }
      } finally {
        if (!cancelled) setGroupsLoading(false)
      }
    }

    loadGroups()
    return () => {
      cancelled = true
    }
  }, [open, selectedFloor])

  useEffect(() => {
    if (!open) return

    function handleClickOutside(event: MouseEvent) {
      if (dropdownRef.current && !dropdownRef.current.contains(event.target as Node)) {
        setDropdownOpen(false)
      }
    }

    document.addEventListener("mousedown", handleClickOutside)
    return () => document.removeEventListener("mousedown", handleClickOutside)
  }, [open])

  if (!open) return null

  const toggleGroup = (groupId: string) => {
    setSelectedGroupIds((previous) => {
      const next = new Set(previous)
      if (next.has(groupId)) next.delete(groupId)
      else next.add(groupId)
      return next
    })
  }

  const selectAllGroups = () => {
    setSelectedGroupIds(new Set(groups.map((group) => group.id)))
  }

  const clearAllGroups = () => {
    setSelectedGroupIds(new Set())
  }

  const handleAdd = () => {
    if (!selectedFloor) return
    const areaIds = [
      ...new Set(
        groups
          .filter((group) => selectedGroupIds.has(group.id))
          .flatMap((group) => group.areaIds),
      ),
    ]
    if (areaIds.length === 0) return
    onAdd(selectedFloor, areaIds)
  }

  return createPortal(
    <div className="floor-dialog__backdrop" role="presentation" onClick={onClose}>
      <div
        className="floor-dialog area-group-dialog area-group-dialog--floor area-group-dialog--floor-with-areas"
        role="dialog"
        aria-modal="true"
        aria-labelledby="select-areas-title"
        onClick={(event) => event.stopPropagation()}
      >
        <div className="floor-dialog__header-row">
          <h2 id="select-areas-title" className="floor-dialog__title">
            Select Areas
          </h2>
          <div className="area-group-dialog__areas-actions">
            <button
              type="button"
              className="area-group-dialog__link-btn"
              onClick={selectAllGroups}
              disabled={groupsLoading || groups.length === 0}
            >
              All
            </button>
            <button
              type="button"
              className="area-group-dialog__link-btn"
              onClick={clearAllGroups}
              disabled={groupsLoading || groups.length === 0}
            >
              Clear
            </button>
            <button
              type="button"
              className="processor-dialog__close"
              onClick={onClose}
              aria-label="Close"
            >
              <X size={18} strokeWidth={2} />
            </button>
          </div>
        </div>

        <label className="area-group-dialog__label">Choose which area to add &gt;</label>

        {isLoading ? (
          <p className="area-group-dialog__status">Loading floors...</p>
        ) : error ? (
          <p className="area-group-dialog__status area-group-dialog__status--error">{error}</p>
        ) : (
          <div ref={dropdownRef} className="area-group-dialog__floor-picker">
            <button
              type="button"
              className="area-group-dialog__floor-trigger"
              aria-expanded={dropdownOpen}
              aria-haspopup="listbox"
              onClick={() => setDropdownOpen((prev) => !prev)}
            >
              <span
                className="area-group-dialog__floor-trigger-label"
                data-placeholder={selectedFloor == null}
              >
                {selectedFloor?.name ?? "Select floor"}
              </span>
              <ChevronDown
                size={16}
                strokeWidth={2}
                className="area-group-dialog__floor-chevron"
                data-open={dropdownOpen}
              />
            </button>

            {dropdownOpen ? (
              <div className="area-group-dialog__floor-menu" role="listbox" aria-label="Select floor">
                {floors.length === 0 ? (
                  <p className="area-group-dialog__status">No floors available</p>
                ) : (
                  floors.map((floor) => {
                    const isSelected = selectedFloorId === floor.id
                    const isHighlighted = hoveredFloorId === floor.id

                    return (
                      <button
                        key={floor.id}
                        type="button"
                        role="option"
                        aria-selected={isSelected}
                        className="area-group-dialog__floor-option"
                        data-selected={isSelected}
                        data-highlighted={isHighlighted}
                        onMouseEnter={() => setHoveredFloorId(floor.id)}
                        onMouseLeave={() => setHoveredFloorId(null)}
                        onClick={() => {
                          setSelectedFloorId(floor.id)
                          setDropdownOpen(false)
                        }}
                      >
                        {floor.name}
                      </button>
                    )
                  })
                )}
              </div>
            ) : null}
          </div>
        )}

        {selectedFloor ? (
          <div className="area-group-dialog__floor-areas">
            <div className="area-group-dialog__areas-list" role="group" aria-label="Areas">
              {groupsLoading ? (
                <p className="area-group-dialog__status">Loading areas...</p>
              ) : groupsError ? (
                <p className="area-group-dialog__status area-group-dialog__status--error">
                  {groupsError}
                </p>
              ) : groups.length === 0 ? (
                <p className="area-group-dialog__status">No areas available on this floor.</p>
              ) : (
                groups.map((group) => (
                  <label key={group.id} className="area-group-dialog__area-option">
                    <input
                      type="checkbox"
                      className="area-group-dialog__area-checkbox"
                      checked={selectedGroupIds.has(group.id)}
                      onChange={() => toggleGroup(group.id)}
                    />
                    <span>{group.name}</span>
                  </label>
                ))
              )}
            </div>
          </div>
        ) : null}

        <div className="floor-dialog__footer">
          <button type="button" className="floor-dialog__cancel" onClick={onClose}>
            Cancel
          </button>
          <button
            type="button"
            className="floor-dialog__confirm"
            onClick={handleAdd}
            disabled={!selectedFloor || groupsLoading || selectedGroupIds.size === 0}
          >
            Add
          </button>
        </div>
      </div>
    </div>,
    document.body,
  )
}
