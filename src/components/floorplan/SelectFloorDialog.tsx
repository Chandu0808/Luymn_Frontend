import { ChevronDown, X } from "lucide-react"
import { useEffect, useRef, useState } from "react"
import { createPortal } from "react-dom"
import { fetchAreasByFloorId, fetchFloorOptions } from "../../api/floors"
import type { FloorAreaOption, FloorOption } from "../../types/floor"

interface SelectFloorDialogProps {
  open: boolean
  onClose: () => void
  onAdd: (floor: FloorOption, areas: FloorAreaOption[]) => void
}

export function SelectFloorDialog({ open, onClose, onAdd }: SelectFloorDialogProps) {
  const [floors, setFloors] = useState<FloorOption[]>([])
  const [isLoading, setIsLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [selectedFloorId, setSelectedFloorId] = useState<number | null>(null)
  const [hoveredFloorId, setHoveredFloorId] = useState<number | null>(null)
  const [dropdownOpen, setDropdownOpen] = useState(false)
  const [areas, setAreas] = useState<FloorAreaOption[]>([])
  const [areasLoading, setAreasLoading] = useState(false)
  const [areasError, setAreasError] = useState<string | null>(null)
  const [selectedAreaIds, setSelectedAreaIds] = useState<Set<number>>(new Set())
  const dropdownRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    if (!open) {
      setSelectedFloorId(null)
      setHoveredFloorId(null)
      setDropdownOpen(false)
      setError(null)
      setAreas([])
      setAreasLoading(false)
      setAreasError(null)
      setSelectedAreaIds(new Set())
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
      setAreas([])
      setAreasLoading(false)
      setAreasError(null)
      setSelectedAreaIds(new Set())
      return
    }

    const prefetchedAreas = selectedFloor.areas ?? []
    setAreas(prefetchedAreas)
    setSelectedAreaIds(new Set())
    setAreasError(null)

    if (prefetchedAreas.length > 0) {
      setAreasLoading(false)
      return
    }

    let cancelled = false

    async function loadAreas() {
      setAreasLoading(true)
      try {
        const result = await fetchAreasByFloorId(selectedFloor.id, prefetchedAreas)
        if (!cancelled) setAreas(result)
      } catch (loadError) {
        if (!cancelled) {
          setAreas([])
          setAreasError(loadError instanceof Error ? loadError.message : "Failed to load areas")
        }
      } finally {
        if (!cancelled) setAreasLoading(false)
      }
    }

    loadAreas()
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

  const toggleArea = (areaId: number) => {
    setSelectedAreaIds((previous) => {
      const next = new Set(previous)
      if (next.has(areaId)) next.delete(areaId)
      else next.add(areaId)
      return next
    })
  }

  const selectAllAreas = () => {
    setSelectedAreaIds(new Set(areas.map((area) => area.id)))
  }

  const clearAllAreas = () => {
    setSelectedAreaIds(new Set())
  }

  const handleAdd = () => {
    if (!selectedFloor) return
    const selectedAreas = areas.filter((area) => selectedAreaIds.has(area.id))
    if (selectedAreas.length === 0) return
    onAdd(selectedFloor, selectedAreas)
  }

  return createPortal(
    <div className="floor-dialog__backdrop" role="presentation" onClick={onClose}>
      <div
        className="floor-dialog area-group-dialog area-group-dialog--floor area-group-dialog--floor-with-areas"
        role="dialog"
        aria-modal="true"
        aria-labelledby="select-floor-title"
        onClick={(event) => event.stopPropagation()}
      >
        <div className="floor-dialog__header-row">
          <h2 id="select-floor-title" className="floor-dialog__title">
            Select a Floor
          </h2>
          <button
            type="button"
            className="processor-dialog__close"
            onClick={onClose}
            aria-label="Close"
          >
            <X size={18} strokeWidth={2} />
          </button>
        </div>

        <label className="area-group-dialog__label">Select a floor to choose areas *</label>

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
            <div className="area-group-dialog__areas-head">
              <span className="area-group-dialog__label area-group-dialog__label--inline">
                Choose areas on {selectedFloor.name}
              </span>
              <div className="area-group-dialog__areas-actions">
                <button
                  type="button"
                  className="area-group-dialog__link-btn"
                  onClick={selectAllAreas}
                  disabled={areasLoading || areas.length === 0}
                >
                  All
                </button>
                <button
                  type="button"
                  className="area-group-dialog__link-btn"
                  onClick={clearAllAreas}
                  disabled={areasLoading || areas.length === 0}
                >
                  Clear
                </button>
              </div>
            </div>

            <div className="area-group-dialog__areas-list" role="group" aria-label="Areas">
              {areasLoading ? (
                <p className="area-group-dialog__status">Loading areas...</p>
              ) : areasError ? (
                <p className="area-group-dialog__status area-group-dialog__status--error">
                  {areasError}
                </p>
              ) : areas.length === 0 ? (
                <p className="area-group-dialog__status">No areas available on this floor.</p>
              ) : (
                areas.map((area) => (
                  <label key={area.id} className="area-group-dialog__area-option">
                    <input
                      type="checkbox"
                      className="area-group-dialog__area-checkbox"
                      checked={selectedAreaIds.has(area.id)}
                      onChange={() => toggleArea(area.id)}
                    />
                    <span>{area.name}</span>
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
            disabled={!selectedFloor || areasLoading || selectedAreaIds.size === 0}
          >
            Add
          </button>
        </div>
      </div>
    </div>,
    document.body,
  )
}
