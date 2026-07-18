import { ChevronDown, X } from "lucide-react"
import { useEffect, useState } from "react"
import { createPortal } from "react-dom"
import { fetchAreasByFloorId } from "../../api/floors"
import type { FloorAreaOption, FloorOption } from "../../types/floor"

interface SelectAreasDialogProps {
  open: boolean
  floor: (Pick<FloorOption, "id" | "name"> & { areas?: FloorAreaOption[] }) | null
  onClose: () => void
  onAdd: (floor: Pick<FloorOption, "id" | "name">, areas: FloorAreaOption[]) => void
}

export function SelectAreasDialog({ open, floor, onClose, onAdd }: SelectAreasDialogProps) {
  const [areas, setAreas] = useState<FloorAreaOption[]>([])
  const [isLoading, setIsLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [selectedIds, setSelectedIds] = useState<Set<number>>(new Set())
  const [menuOpen, setMenuOpen] = useState(false)

  useEffect(() => {
    if (!open || floor?.id == null) {
      setAreas([])
      setSelectedIds(new Set())
      setMenuOpen(false)
      setError(null)
      setIsLoading(false)
      return
    }

    const floorId = floor.id
    const prefetchedAreas = "areas" in floor && floor.areas?.length ? floor.areas : []
    let cancelled = false

    if (prefetchedAreas.length > 0) {
      setAreas(prefetchedAreas)
    }

    async function loadAreas() {
      setIsLoading(prefetchedAreas.length === 0)
      setError(null)
      try {
        const result = await fetchAreasByFloorId(floorId, prefetchedAreas)
        if (!cancelled) setAreas(result)
      } catch (loadError) {
        if (!cancelled) {
          if (prefetchedAreas.length === 0) setAreas([])
          setError(loadError instanceof Error ? loadError.message : "Failed to load areas")
        }
      } finally {
        if (!cancelled) setIsLoading(false)
      }
    }

    loadAreas()
    return () => {
      cancelled = true
    }
  }, [open, floor])

  if (!open || !floor) return null

  const toggleArea = (areaId: number) => {
    setSelectedIds((previous) => {
      const next = new Set(previous)
      if (next.has(areaId)) next.delete(areaId)
      else next.add(areaId)
      return next
    })
  }

  const selectAll = () => {
    setSelectedIds(new Set(areas.map((area) => area.id)))
  }

  const clearAll = () => {
    setSelectedIds(new Set())
  }

  const handleAdd = () => {
    const selectedAreas = areas.filter((area) => selectedIds.has(area.id))
    if (selectedAreas.length === 0) return
    onAdd(floor, selectedAreas)
  }

  return createPortal(
    <div className="floor-dialog__backdrop" role="presentation" onClick={onClose}>
      <div
        className="floor-dialog area-group-dialog area-group-dialog--areas"
        role="dialog"
        aria-modal="true"
        aria-labelledby="select-areas-title"
        onClick={(event) => event.stopPropagation()}
      >
        <div className="area-group-dialog__areas-head">
          <h2 id="select-areas-title" className="floor-dialog__title">
            Select Areas
          </h2>
          <div className="area-group-dialog__areas-actions">
            <button
              type="button"
              className="area-group-dialog__link-btn"
              onClick={selectAll}
              disabled={isLoading || areas.length === 0}
            >
              All
            </button>
            <button
              type="button"
              className="area-group-dialog__link-btn"
              onClick={clearAll}
              disabled={isLoading || areas.length === 0}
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

        <button
          type="button"
          className="area-group-dialog__floor-trigger area-group-dialog__floor-trigger--readonly"
          aria-expanded={menuOpen}
          onClick={() => setMenuOpen((prev) => !prev)}
        >
          <span className="area-group-dialog__floor-trigger-label">
            Choose area within {floor.name}
          </span>
          <ChevronDown
            size={16}
            strokeWidth={2}
            className="area-group-dialog__floor-chevron"
            data-open={menuOpen}
          />
        </button>

        <div className="area-group-dialog__areas-list" role="group" aria-label="Areas">
          {isLoading ? (
            <p className="area-group-dialog__status">Loading areas...</p>
          ) : error ? (
            <p className="area-group-dialog__status area-group-dialog__status--error">{error}</p>
          ) : areas.length === 0 ? (
            <p className="area-group-dialog__status">No areas available on this floor.</p>
          ) : (
            areas.map((area) => (
              <label key={area.id} className="area-group-dialog__area-option">
                <input
                  type="checkbox"
                  className="area-group-dialog__area-checkbox"
                  checked={selectedIds.has(area.id)}
                  onChange={() => toggleArea(area.id)}
                />
                <span>{area.name}</span>
              </label>
            ))
          )}
        </div>

        <div className="floor-dialog__footer">
          <button type="button" className="floor-dialog__cancel" onClick={onClose}>
            Cancel
          </button>
          <button
            type="button"
            className="floor-dialog__confirm"
            onClick={handleAdd}
            disabled={isLoading || selectedIds.size === 0}
          >
            Add
          </button>
        </div>
      </div>
    </div>,
    document.body,
  )
}
