import { useEffect, useMemo, useState } from "react"
import { Link, useNavigate, useParams, useSearchParams } from "react-router-dom"
import { RequirePermission } from "../components/auth/RequirePermission"
import { usePermissions } from "../contexts/AuthProfileContext"
import { fetchFloorOptions } from "../api/floors"
import {
  fetchQuickControlDetails,
  triggerQuickControl,
  updateQuickControl,
} from "../api/quickControls"
import { SelectFloorDialog } from "../components/floorplan/SelectFloorDialog"
import { AddCommonActionModal } from "../components/schedules/create/AddCommonActionModal"
import { AddScheduleActionModal } from "../components/schedules/create/AddScheduleActionModal"
import { QuickControlDetailsCard } from "../components/quickControls/create/QuickControlDetailsCard"
import { QuickControlWhereWhatCard } from "../components/quickControls/create/QuickControlWhereWhatCard"
import { EditQuickControlHeader } from "../components/quickControls/edit/EditQuickControlHeader"
import { applyCommonActionToLocations } from "../lib/scheduleCreate"
import { buildQuickControlCreatePayload } from "../lib/quickControlCreate"
import {
  buildCopyQuickControlName,
  enrichFloorsForQuickControlAreas,
  mapQuickControlDetailsToForm,
  parseQuickControlId,
} from "../lib/quickControlEdit"
import { recordQuickControlLastRun } from "../lib/quickControlLastRun"
import type { FloorAreaOption, FloorOption } from "../types/floor"
import type { ScheduleFormAction, ScheduleFormLocation } from "../types/scheduleCreate"

export function EditQuickControlPage() {
  const navigate = useNavigate()
  const [searchParams] = useSearchParams()
  const { canEditQuickControl } = usePermissions()
  const { controlId: controlIdParam } = useParams<{ controlId: string }>()
  const controlId = parseQuickControlId(controlIdParam)
  const isCopyMode = searchParams.get("copy") === "1"

  const [name, setName] = useState("")
  const [locations, setLocations] = useState<ScheduleFormLocation[]>([])
  const [isLoading, setIsLoading] = useState(true)
  const [loadError, setLoadError] = useState<string | null>(null)
  const [isFloorDialogOpen, setIsFloorDialogOpen] = useState(false)
  const [isCommonActionModalOpen, setIsCommonActionModalOpen] = useState(false)
  const [actionLocationId, setActionLocationId] = useState<number | null>(null)
  const [isSaving, setIsSaving] = useState(false)
  const [isTriggering, setIsTriggering] = useState(false)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    if (!controlId) {
      setLoadError("Invalid quick control.")
      setIsLoading(false)
      return
    }

    let cancelled = false

    async function load() {
      setIsLoading(true)
      setLoadError(null)
      try {
        const [details, floors] = await Promise.all([
          fetchQuickControlDetails(controlId as number),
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
          setLoadError("Unable to load quick control details.")
          return
        }

        setName(isCopyMode ? buildCopyQuickControlName(formState.name) : formState.name)
        setLocations(formState.locations)
      } catch (loadErr) {
        if (!cancelled) {
          setLoadError(loadErr instanceof Error ? loadErr.message : "Failed to load quick control")
        }
      } finally {
        if (!cancelled) setIsLoading(false)
      }
    }

    load()
    return () => {
      cancelled = true
    }
  }, [controlId, isCopyMode])

  const actionLocation = locations.find((location) => location.areaId === actionLocationId) ?? null

  const canSave = useMemo(() => {
    return (
      !isLoading &&
      name.trim().length > 0 &&
      locations.length > 0 &&
      locations.every((location) => location.actions.length > 0)
    )
  }, [isLoading, locations, name])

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

  const handleTriggerNow = async () => {
    if (!controlId) return

    setIsTriggering(true)
    setError(null)
    try {
      await triggerQuickControl(controlId)
      recordQuickControlLastRun(controlId)
    } catch (triggerError) {
      setError(triggerError instanceof Error ? triggerError.message : "Failed to trigger quick control")
    } finally {
      setIsTriggering(false)
    }
  }

  const handleSave = async () => {
    if (!canSave || !controlId) return

    setIsSaving(true)
    setError(null)

    try {
      const payload = buildQuickControlCreatePayload({ name, locations })
      await updateQuickControl(controlId, payload as unknown as Record<string, unknown>)
      navigate("/quick-controls", {
        state: isCopyMode ? { quickControlDuplicated: true } : { quickControlUpdated: true },
      })
    } catch (saveError) {
      setError(saveError instanceof Error ? saveError.message : "Failed to update quick control")
    } finally {
      setIsSaving(false)
    }
  }

  if (isLoading) {
    return <p className="quick-controls-page__loading">Loading quick control…</p>
  }

  if (loadError) {
    return (
      <div className="create-area-group create-quick-control">
        <p className="create-schedule__error">{loadError}</p>
        <button type="button" className="create-area-group__cancel" onClick={handleCancel}>
          Back to Quick Controls
        </button>
      </div>
    )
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
            {isCopyMode ? "Copy Quick Control" : "Edit Quick Control"}
          </span>
        </nav>

        <EditQuickControlHeader
          isCopyMode={isCopyMode}
          onTriggerNow={handleTriggerNow}
          onCancel={handleCancel}
          onSave={handleSave}
          canSave={canSave}
          isSaving={isSaving}
          isTriggering={isTriggering}
        />

        {error ? <p className="create-schedule__error">{error}</p> : null}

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
