import { useEffect, useMemo, useState } from "react"
import { Check } from "lucide-react"
import { Link, useNavigate, useSearchParams } from "react-router-dom"
import { RequirePermission } from "../components/auth/RequirePermission"
import { usePermissions } from "../contexts/AuthProfileContext"
import { fetchFloorOptions } from "../api/floors"
import { createQuickControl, fetchQuickControlDetails } from "../api/quickControls"
import { SelectFloorDialog } from "../components/floorplan/SelectFloorDialog"
import { AddCommonActionModal } from "../components/schedules/create/AddCommonActionModal"
import { AddScheduleActionModal } from "../components/schedules/create/AddScheduleActionModal"
import { QuickControlDetailsCard } from "../components/quickControls/create/QuickControlDetailsCard"
import { QuickControlWhereWhatCard } from "../components/quickControls/create/QuickControlWhereWhatCard"
import { applyCommonActionToLocations } from "../lib/scheduleCreate"
import { buildQuickControlCreatePayload } from "../lib/quickControlCreate"
import {
  cloneQuickControlFormForCopy,
  enrichFloorsForQuickControlAreas,
  mapQuickControlDetailsToForm,
  parseQuickControlId,
} from "../lib/quickControlEdit"
import type { FloorAreaOption, FloorOption } from "../types/floor"
import type { ScheduleFormAction, ScheduleFormLocation } from "../types/scheduleCreate"

export function CreateQuickControlPage() {
  const navigate = useNavigate()
  const { canEditQuickControl } = usePermissions()
  const [searchParams] = useSearchParams()
  const copyFromId = parseQuickControlId(searchParams.get("copyFrom"))
  const isCopyMode = copyFromId != null

  const [name, setName] = useState("")
  const [locations, setLocations] = useState<ScheduleFormLocation[]>([])
  const [isFloorDialogOpen, setIsFloorDialogOpen] = useState(false)
  const [isCommonActionModalOpen, setIsCommonActionModalOpen] = useState(false)
  const [actionLocationId, setActionLocationId] = useState<number | null>(null)
  const [isSaving, setIsSaving] = useState(false)
  const [isLoadingCopy, setIsLoadingCopy] = useState(isCopyMode)
  const [copyError, setCopyError] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    if (!copyFromId) {
      setName("")
      setLocations([])
      setCopyError(null)
      setIsLoadingCopy(false)
      return undefined
    }

    let cancelled = false

    async function loadCopySource() {
      setIsLoadingCopy(true)
      setCopyError(null)
      setName("")
      setLocations([])
      try {
        const [details, floors] = await Promise.all([
          fetchQuickControlDetails(copyFromId as number),
          fetchFloorOptions(),
        ])

        if (cancelled) return

        const enrichedFloors = await enrichFloorsForQuickControlAreas(
          floors,
          details.quick_control_areas ?? [],
        )
        if (cancelled) return

        const formState = mapQuickControlDetailsToForm(details, enrichedFloors)
        if (!formState) {
          setCopyError("Unable to load quick control to copy.")
          return
        }

        const copied = cloneQuickControlFormForCopy(formState)
        setName(copied.name)
        setLocations(copied.locations)
      } catch (loadErr) {
        if (!cancelled) {
          setCopyError(loadErr instanceof Error ? loadErr.message : "Failed to load quick control to copy")
        }
      } finally {
        if (!cancelled) setIsLoadingCopy(false)
      }
    }

    loadCopySource()
    return () => {
      cancelled = true
    }
  }, [copyFromId])

  const actionLocation = locations.find((location) => location.areaId === actionLocationId) ?? null

  const canSave = useMemo(() => {
    return (
      !isLoadingCopy &&
      name.trim().length > 0 &&
      locations.length > 0 &&
      locations.every((location) => location.actions.length > 0)
    )
  }, [isLoadingCopy, locations, name])

  const handleCancel = () => {
    navigate("/quick-controls")
  }

  const handleLocationsAdded = (floor: FloorOption, areas: FloorAreaOption[]) => {
    setLocations((previous) => {
      const next = [...previous]
      for (const area of areas) {
        if (next.some((location) => location.areaId === area.id)) continue
        next.push({
          areaId: area.id,
          areaName: area.name,
          floorId: floor.id,
          floorName: floor.name,
          actions: [],
        })
      }
      return next.sort((left, right) =>
        `${left.floorName} ${left.areaName}`.localeCompare(`${right.floorName} ${right.areaName}`),
      )
    })
    setIsFloorDialogOpen(false)
  }

  const handleRemoveLocation = (areaId: number) => {
    setLocations((previous) => previous.filter((location) => location.areaId !== areaId))
  }

  const handleAddAction = (action: ScheduleFormAction) => {
    if (actionLocationId == null) return
    setLocations((previous) =>
      previous.map((location) =>
        location.areaId === actionLocationId
          ? { ...location, actions: [...location.actions, action] }
          : location,
      ),
    )
    setActionLocationId(null)
  }

  const handleApplyCommonAction = async (action: Omit<ScheduleFormAction, "id">) => {
    const updated = await applyCommonActionToLocations(locations, action)
    setLocations(updated)
  }

  const handleRemoveAction = (areaId: number, actionId: string) => {
    setLocations((previous) =>
      previous.map((location) =>
        location.areaId === areaId
          ? {
              ...location,
              actions: location.actions.filter((action) => action.id !== actionId),
            }
          : location,
      ),
    )
  }

  const handleSave = async () => {
    if (!canSave) return

    setIsSaving(true)
    setError(null)

    try {
      const payload = buildQuickControlCreatePayload({ name, locations })
      await createQuickControl(payload as unknown as Record<string, unknown>)
      navigate("/quick-controls", {
        state: isCopyMode ? { quickControlDuplicated: true } : { quickControlSaved: true },
      })
    } catch (saveError) {
      setError(saveError instanceof Error ? saveError.message : "Failed to create quick control")
    } finally {
      setIsSaving(false)
    }
  }

  return (
    <RequirePermission allowed={canEditQuickControl} redirectTo="/quick-controls">
      <>
      <div className="create-area-group create-schedule create-quick-control">
        <nav className="create-area-group__breadcrumb" aria-label="Breadcrumb">
          <Link to="/quick-controls" className="create-area-group__breadcrumb-link">
            Quick Controls
          </Link>
          <span className="create-area-group__breadcrumb-sep">/</span>
          <span className="create-area-group__breadcrumb-current">
            {isCopyMode ? "Copy Quick Control" : "New Quick Control"}
          </span>
        </nav>

        <div className="create-area-group__title-row">
          <div className="create-area-group__intro">
            <h1 className="create-area-group__title">
              {isCopyMode ? (
                <>
                  Copy <span className="create-area-group__title-accent">Quick Control</span>
                </>
              ) : (
                <>
                  Create <span className="create-area-group__title-accent">Quick Control</span>
                </>
              )}
            </h1>
            <p className="create-area-group__subtitle">
              Configure instant actions for selected areas across your workspace.
            </p>
          </div>

          <div className="create-area-group__actions">
            <button type="button" className="create-area-group__cancel" onClick={handleCancel}>
              Cancel
            </button>
            <button
              type="button"
              className="create-area-group__save"
              disabled={!canSave || isSaving}
              onClick={handleSave}
            >
              <Check size={16} strokeWidth={2.5} />
              Save Quick Control
            </button>
          </div>
        </div>

        {copyError ? <p className="create-schedule__error">{copyError}</p> : null}
        {error ? <p className="create-schedule__error">{error}</p> : null}
        {isLoadingCopy ? <p className="quick-controls-page__loading">Loading quick control...</p> : null}

        {!isLoadingCopy ? (
          <div className="create-quick-control__layout">
            <QuickControlDetailsCard name={name} onNameChange={setName} locations={locations} />
            <QuickControlWhereWhatCard
              locations={locations}
              onAddLocation={() => setIsFloorDialogOpen(true)}
              onAddCommonAction={() => setIsCommonActionModalOpen(true)}
              onAddAction={setActionLocationId}
              onRemoveLocation={handleRemoveLocation}
              onRemoveAction={handleRemoveAction}
            />
          </div>
        ) : null}
      </div>

      <SelectFloorDialog
        open={isFloorDialogOpen}
        onClose={() => setIsFloorDialogOpen(false)}
        onAdd={handleLocationsAdded}
      />

      <AddScheduleActionModal
        open={actionLocationId != null}
        location={actionLocation}
        onClose={() => setActionLocationId(null)}
        onAdd={handleAddAction}
      />

      <AddCommonActionModal
        open={isCommonActionModalOpen}
        locations={locations}
        onClose={() => setIsCommonActionModalOpen(false)}
        onApply={handleApplyCommonAction}
      />
      </>
    </RequirePermission>
  )
}
