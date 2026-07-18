import { useEffect, useMemo, useState } from "react"
import { Check, Map as MapIcon, Plus, X } from "lucide-react"
import { Link, useNavigate } from "react-router-dom"
import { ConfirmAreaSelectionDialog } from "../components/floorplan/ConfirmAreaSelectionDialog"
import { FloorPlanAreaApplySuccessToast } from "../components/floorplan/FloorPlanAreaApplySuccessToast"
import { SelectFloorDialog } from "../components/floorplan/SelectFloorDialog"
import type { FloorAreaOption, FloorOption } from "../types/floor"

type GroupType = "user" | "special"

interface AreaGroupLocationSelection {
  floorId: number
  floorName: string
  areas: FloorAreaOption[]
}

interface PendingAreaSelection {
  floor: FloorOption
  areas: FloorAreaOption[]
}

const SUCCESS_TOAST_MS = 5000

export function CreateAreaGroupPage() {
  const navigate = useNavigate()
  const [groupName, setGroupName] = useState("")
  const [groupType, setGroupType] = useState<GroupType>("user")
  const [selectedLocations, setSelectedLocations] = useState<AreaGroupLocationSelection[]>([])
  const [isFloorDialogOpen, setIsFloorDialogOpen] = useState(false)
  const [pendingSelection, setPendingSelection] = useState<PendingAreaSelection | null>(null)
  const [isConfirmOpen, setIsConfirmOpen] = useState(false)
  const [showSuccessToast, setShowSuccessToast] = useState(false)

  useEffect(() => {
    if (!showSuccessToast) return undefined
    const timer = window.setTimeout(() => setShowSuccessToast(false), SUCCESS_TOAST_MS)
    return () => window.clearTimeout(timer)
  }, [showSuccessToast])

  const floorCount = useMemo(
    () => new Set(selectedLocations.map((location) => location.floorId)).size,
    [selectedLocations],
  )

  const areaCount = useMemo(
    () =>
      new Set(
        selectedLocations.flatMap((location) => location.areas.map((area) => area.id)),
      ).size,
    [selectedLocations],
  )

  const canSave = useMemo(() => groupName.trim().length > 0 && areaCount > 0, [groupName, areaCount])

  const handleCancel = () => {
    navigate("/floor-plan")
  }

  const handleLocationsRequested = (floor: FloorOption, areas: FloorAreaOption[]) => {
    setIsFloorDialogOpen(false)
    setPendingSelection({ floor, areas })
    setIsConfirmOpen(true)
  }

  const handleConfirmCancel = () => {
    setIsConfirmOpen(false)
    setPendingSelection(null)
  }

  const handleConfirmAdd = () => {
    if (!pendingSelection) return

    const { floor, areas } = pendingSelection

    setSelectedLocations((previous) => {
      const next = [...previous]
      const existingIndex = next.findIndex((location) => location.floorId === floor.id)

      if (existingIndex >= 0) {
        const existing = next[existingIndex]
        const merged = new Map(existing.areas.map((area) => [area.id, area]))
        for (const area of areas) {
          merged.set(area.id, area)
        }
        next[existingIndex] = {
          ...existing,
          areas: [...merged.values()].sort((a, b) => a.name.localeCompare(b.name)),
        }
        return next
      }

      return [
        ...next,
        {
          floorId: floor.id,
          floorName: floor.name,
          areas: [...areas].sort((a, b) => a.name.localeCompare(b.name)),
        },
      ].sort((a, b) => a.floorName.localeCompare(b.floorName))
    })

    setIsConfirmOpen(false)
    setPendingSelection(null)
    setShowSuccessToast(true)
  }

  const handleRemoveArea = (floorId: number, areaId: number) => {
    setSelectedLocations((previous) =>
      previous
        .map((location) => {
          if (location.floorId !== floorId) return location
          return {
            ...location,
            areas: location.areas.filter((area) => area.id !== areaId),
          }
        })
        .filter((location) => location.areas.length > 0),
    )
  }

  return (
    <>
      <div className="create-area-group">
        <nav className="create-area-group__breadcrumb" aria-label="Breadcrumb">
          <Link to="/floor-plan" className="create-area-group__breadcrumb-link">
            Floor Plan
          </Link>
          <span className="create-area-group__breadcrumb-sep">/</span>
          <span className="create-area-group__breadcrumb-current">New Area Group</span>
        </nav>

        <div className="create-area-group__title-row">
          <div className="create-area-group__intro">
            <h1 className="create-area-group__title">
              Create <span className="create-area-group__title-accent">Area Group</span>
            </h1>
            <p className="create-area-group__subtitle">
              Group multiple areas for shared lighting control and scene management.
            </p>
          </div>

          <div className="create-area-group__actions">
            <button type="button" className="create-area-group__cancel" onClick={handleCancel}>
              Cancel
            </button>
            <button type="button" className="create-area-group__save" disabled={!canSave}>
              <Check size={16} strokeWidth={2.5} />
              Save Area Group
            </button>
          </div>
        </div>

        <div className="create-area-group__grid">
          <section className="create-area-group__card">
            <div className="create-area-group__card-intro">
              <h2 className="create-area-group__card-title">Group Details</h2>
              <p className="create-area-group__card-subtitle">
                Name and identity of this area group.
              </p>
            </div>

            <label className="create-area-group__field">
              <span className="create-area-group__label">Area group name *</span>
              <input
                type="text"
                className="create-area-group__input"
                placeholder="Passage Area 1st Floor"
                value={groupName}
                onChange={(event) => setGroupName(event.target.value)}
              />
            </label>

            <div className="create-area-group__field">
              <span className="create-area-group__label">Group type *</span>
              <div className="create-area-group__segmented" role="group" aria-label="Group type">
                <button
                  type="button"
                  className="create-area-group__segment"
                  data-active={groupType === "user"}
                  onClick={() => setGroupType("user")}
                >
                  User
                </button>
                <button
                  type="button"
                  className="create-area-group__segment"
                  data-active={groupType === "special"}
                  onClick={() => setGroupType("special")}
                >
                  Special
                </button>
              </div>
            </div>

            <div className="create-area-group__summary">
              <h3 className="create-area-group__summary-title">Group Summary</h3>
              <p className="create-area-group__summary-subtitle">
                Overview of the areas currently included in this group.
              </p>
              <div className="create-area-group__summary-box">
                <p>
                  Floors included in this group: <strong>{floorCount} Floors</strong>
                </p>
                <p>
                  Areas currently added: <strong>{areaCount} Areas</strong>
                </p>
              </div>
            </div>
          </section>

          <section className="create-area-group__card create-area-group__card--areas">
            <div className="create-area-group__card-head">
              <div className="create-area-group__card-intro">
                <h2 className="create-area-group__card-title">Selected Areas</h2>
                <p className="create-area-group__card-subtitle">
                  Pick which areas belong to this group across all floors.
                </p>
              </div>
              <button
                type="button"
                className="create-area-group__add-location"
                onClick={() => setIsFloorDialogOpen(true)}
              >
                <Plus size={16} strokeWidth={2.5} />
                Add Location
              </button>
            </div>

            {selectedLocations.length === 0 ? (
              <div className="create-area-group__empty">
                <span className="create-area-group__empty-icon" aria-hidden>
                  <MapIcon size={28} strokeWidth={1.75} />
                </span>
                <p className="create-area-group__empty-title">No areas added yet</p>
                <p className="create-area-group__empty-text">
                  Click <strong>+ Add Location</strong> to choose a floor and select the rooms or
                  areas to include in this area group.
                </p>
              </div>
            ) : (
              <div className="create-area-group__selected-list">
                {selectedLocations.map((location) => (
                  <div key={location.floorId} className="create-area-group__selected-floor">
                    <h3 className="create-area-group__selected-floor-title">{location.floorName}</h3>
                    <ul className="create-area-group__selected-areas">
                      {location.areas.map((area) => (
                        <li key={area.id} className="create-area-group__selected-area">
                          <span>{area.name}</span>
                          <button
                            type="button"
                            className="create-area-group__remove-area"
                            onClick={() => handleRemoveArea(location.floorId, area.id)}
                            aria-label={`Remove ${area.name}`}
                          >
                            <X size={14} strokeWidth={2} />
                          </button>
                        </li>
                      ))}
                    </ul>
                  </div>
                ))}
              </div>
            )}
          </section>
        </div>
      </div>

      <SelectFloorDialog
        open={isFloorDialogOpen}
        onClose={() => setIsFloorDialogOpen(false)}
        onAdd={handleLocationsRequested}
      />

      <ConfirmAreaSelectionDialog
        open={isConfirmOpen}
        floorName={pendingSelection?.floor.name ?? ""}
        areaCount={pendingSelection?.areas.length ?? 0}
        onClose={handleConfirmCancel}
        onConfirm={handleConfirmAdd}
      />

      <FloorPlanAreaApplySuccessToast
        open={showSuccessToast}
        variant="location"
        onClose={() => setShowSuccessToast(false)}
      />
    </>
  )
}
