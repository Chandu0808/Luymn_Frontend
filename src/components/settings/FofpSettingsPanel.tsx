import { useCallback, useEffect, useMemo, useRef, useState } from "react"
import {
  fetchFofpConfig,
  fetchFofpLayout,
  generateFofpLayout,
  saveFofpLayout,
  updateFofpConfig,
  type FofpConfig,
  type FofpPosition,
} from "../../api/fofp"
import { fetchFloorLightStatus, fetchFloorPlanFloors, invalidateFloorPlanFloorsCache } from "../../api/floorPlan"
import { usePermissions } from "../../contexts/AuthProfileContext"
import {
  clonePositionMap,
  getDirtyPositions,
  hasUnsavedChanges,
  positionsFromMap,
  positionsToMap,
  type FofpPositionMap,
} from "../../lib/fofp/positionsMap"
import { clearFloorPlanUrlCache } from "../../lib/resolveFloorPlanUrl"
import { buildAreaRingsById, type AreaRingsMap } from "../../lib/fofp/areaRings"
import { isSuperadmin } from "../../lib/permissions"
import {
  DEFAULT_FLOOR_PLAN_BOUNDARY,
  type FloorPlanBoundary,
  type FloorPlanFloorOption,
} from "../../types/floorPlan"
import { SettingsSelectDropdown } from "./SettingsSelectDropdown"
import { FofpLayoutViewer } from "./fofp/FofpLayoutViewer"

function confirmDiscardUnsaved(): boolean {
  return window.confirm("You have unsaved marker changes. Discard them and continue?")
}

export function FofpSettingsPanel() {
  const { role } = usePermissions()
  const [config, setConfig] = useState<FofpConfig | null>(null)
  const [floors, setFloors] = useState<FloorPlanFloorOption[]>([])
  const [selectedFloorId, setSelectedFloorId] = useState<number | null>(null)
  const [floorPlanPath, setFloorPlanPath] = useState<string | null>(null)
  const [boundary, setBoundary] = useState<FloorPlanBoundary>(DEFAULT_FLOOR_PLAN_BOUNDARY)
  const [areaRingsById, setAreaRingsById] = useState<AreaRingsMap>(() => new Map())
  const [isLoadingInitial, setIsLoadingInitial] = useState(true)
  const [isLoadingLayout, setIsLoadingLayout] = useState(false)
  const [errorMessage, setErrorMessage] = useState<string | null>(null)
  const [statusMessage, setStatusMessage] = useState<string | null>(null)
  const [isUpdatingConfig, setIsUpdatingConfig] = useState(false)
  const [isGenerating, setIsGenerating] = useState(false)
  const [isSaving, setIsSaving] = useState(false)
  const [isEditMode, setIsEditMode] = useState(false)
  const [originalMap, setOriginalMap] = useState<FofpPositionMap>(() => new Map())
  const [workingMap, setWorkingMap] = useState<FofpPositionMap>(() => new Map())
  const floorsRef = useRef(floors)
  const layoutRequestRef = useRef(0)

  floorsRef.current = floors

  const selectedFloor = useMemo(
    () => floors.find((floor) => floor.id === selectedFloorId) ?? null,
    [floors, selectedFloorId],
  )

  const workingPositions = useMemo(() => positionsFromMap(workingMap), [workingMap])
  const isDirty = useMemo(
    () => hasUnsavedChanges(originalMap, workingMap),
    [originalMap, workingMap],
  )
  const isBusy = isUpdatingConfig || isGenerating || isSaving

  const resetLayoutState = useCallback((map: FofpPositionMap) => {
    setOriginalMap(clonePositionMap(map))
    setWorkingMap(clonePositionMap(map))
    setIsEditMode(false)
  }, [])

  const loadFloorLayout = useCallback(
    async (floorId: number) => {
      const requestId = ++layoutRequestRef.current
      const floor = floorsRef.current.find((item) => item.id === floorId) ?? null

      setIsLoadingLayout(true)
      setErrorMessage(null)
      setFloorPlanPath(floor?.imagePath ?? null)

      try {
        const [layout, floorData] = await Promise.all([
          fetchFofpLayout(floorId),
          fetchFloorLightStatus(floorId),
        ])

        if (layoutRequestRef.current !== requestId) return

        setFloorPlanPath(floorData.floorPlanPath ?? floor?.imagePath ?? null)
        setBoundary(floorData.boundary)
        setAreaRingsById(buildAreaRingsById(floorData.areas))
        resetLayoutState(positionsToMap(layout.positions))
      } catch (error) {
        if (layoutRequestRef.current !== requestId) return

        resetLayoutState(new Map())
        setFloorPlanPath(floor?.imagePath ?? null)
        setBoundary(DEFAULT_FLOOR_PLAN_BOUNDARY)
        setAreaRingsById(new Map())
        setErrorMessage(error instanceof Error ? error.message : "Failed to load FOFP layout")
      } finally {
        if (layoutRequestRef.current === requestId) {
          setIsLoadingLayout(false)
        }
      }
    },
    [resetLayoutState],
  )

  const loadInitialData = useCallback(async () => {
    setIsLoadingInitial(true)
    setErrorMessage(null)
    invalidateFloorPlanFloorsCache()
    clearFloorPlanUrlCache()

    try {
      const [nextConfig, nextFloors] = await Promise.all([
        fetchFofpConfig(),
        fetchFloorPlanFloors(),
      ])

      setConfig(nextConfig)
      setFloors(nextFloors)

      if (nextFloors.length > 0) {
        setSelectedFloorId((current) => current ?? nextFloors[0].id)
      }
    } catch (error) {
      setConfig(null)
      setFloors([])
      setErrorMessage(error instanceof Error ? error.message : "Failed to load FOFP settings")
    } finally {
      setIsLoadingInitial(false)
    }
  }, [])

  useEffect(() => {
    if (!isSuperadmin(role)) return
    void loadInitialData()
  }, [loadInitialData, role])

  useEffect(() => {
    if (!isSuperadmin(role) || selectedFloorId == null) return
    void loadFloorLayout(selectedFloorId)
  }, [loadFloorLayout, role, selectedFloorId])

  useEffect(() => {
    if (selectedFloorId == null) return
    const floor = floors.find((item) => item.id === selectedFloorId)
    if (floor?.imagePath) {
      setFloorPlanPath(floor.imagePath)
    }
  }, [floors, selectedFloorId])

  const handleEnableToggle = async () => {
    if (!config || isUpdatingConfig) return

    setIsUpdatingConfig(true)
    setErrorMessage(null)
    setStatusMessage(null)

    try {
      const nextConfig = await updateFofpConfig({ fofp_enabled: !config.fofp_enabled })
      setConfig(nextConfig)
      setStatusMessage(nextConfig.fofp_enabled ? "FOFP enabled." : "FOFP disabled.")
    } catch (error) {
      setErrorMessage(error instanceof Error ? error.message : "Failed to update FOFP setting")
    } finally {
      setIsUpdatingConfig(false)
    }
  }

  const handleFloorChange = (nextFloorId: number) => {
    if (nextFloorId === selectedFloorId) return
    if (isEditMode && isDirty && !confirmDiscardUnsaved()) return
    setSelectedFloorId(nextFloorId)
  }

  const handleGenerate = async () => {
    if (selectedFloorId == null || isGenerating) return
    if (isEditMode && isDirty && !confirmDiscardUnsaved()) return

    setIsGenerating(true)
    setErrorMessage(null)
    setStatusMessage(null)

    try {
      const summary = await generateFofpLayout(selectedFloorId)
      const nextConfig = await fetchFofpConfig()
      setConfig(nextConfig)
      await loadFloorLayout(selectedFloorId)
      setStatusMessage(
        `Generated ${summary.generated} marker${summary.generated === 1 ? "" : "s"} ` +
          `(${summary.skipped} skipped, ${summary.failed} failed).`,
      )
    } catch (error) {
      setErrorMessage(error instanceof Error ? error.message : "Failed to generate FOFP layout")
    } finally {
      setIsGenerating(false)
    }
  }

  const handleEdit = () => {
    if (workingPositions.length === 0) return
    setIsEditMode(true)
    setStatusMessage(null)
  }

  const handleDiscard = () => {
    if (!isDirty && !isEditMode) return
    if (isDirty && !confirmDiscardUnsaved()) return
    setWorkingMap(clonePositionMap(originalMap))
    setIsEditMode(false)
    setStatusMessage("Changes discarded.")
  }

  const handleSave = async () => {
    if (selectedFloorId == null || isSaving) return

    const dirtyPositions = getDirtyPositions(originalMap, workingMap)
    if (dirtyPositions.length === 0) {
      setIsEditMode(false)
      return
    }

    setIsSaving(true)
    setErrorMessage(null)
    setStatusMessage(null)

    try {
      const result = await saveFofpLayout(selectedFloorId, dirtyPositions)
      await loadFloorLayout(selectedFloorId)
      setStatusMessage(
        `Saved ${result.updated + result.created} marker${result.updated + result.created === 1 ? "" : "s"}.`,
      )
    } catch (error) {
      setErrorMessage(error instanceof Error ? error.message : "Failed to save FOFP layout")
    } finally {
      setIsSaving(false)
    }
  }

  const handlePositionChange = (zoneId: number, x: number, y: number) => {
    setWorkingMap((previous) => {
      const current = previous.get(zoneId)
      if (!current) return previous
      const next = clonePositionMap(previous)
      next.set(zoneId, { ...current, x, y })
      return next
    })
  }

  const handleMarkerUpdate = (zoneId: number, patch: Partial<FofpPosition>) => {
    setWorkingMap((previous) => {
      const current = previous.get(zoneId)
      if (!current) return previous
      const next = clonePositionMap(previous)
      next.set(zoneId, { ...current, ...patch })
      return next
    })
  }

  if (!isSuperadmin(role)) {
    return null
  }

  return (
    <section className="settings-fofp">
      <div className="settings-fofp__header">
        <h2 className="settings-about__title">FOFP</h2>
        <p className="settings-about__description">
          Configure floor overlay marker placement for zone-level floor plan positions.
        </p>
      </div>

      {errorMessage ? <p className="settings-about__error">{errorMessage}</p> : null}
      {statusMessage ? (
        <p className="settings-floor__status settings-fofp__status">{statusMessage}</p>
      ) : null}

      {isLoadingInitial ? (
        <p className="settings-floor__status">Loading FOFP settings...</p>
      ) : (
        <>
          <div className="settings-fofp__toolbar">
            <div className="settings-fofp__toolbar-field settings-fofp__enable">
              <span className="settings-fofp__toolbar-label">Enable</span>
              <div className="settings-fofp__toolbar-control">
                <label className="settings-alerts__toggle">
                  <input
                    type="checkbox"
                    className="settings-alerts__toggle-input"
                    checked={config?.fofp_enabled ?? false}
                    disabled={isBusy || !config}
                    onChange={() => void handleEnableToggle()}
                    aria-label="Enable FOFP"
                  />
                  <span className="settings-alerts__toggle-track" />
                </label>
              </div>
            </div>

            <div className="settings-fofp__toolbar-field settings-fofp__floor">
              <SettingsSelectDropdown
                id="fofp-floor-select"
                label="Floor"
                value={selectedFloorId != null ? String(selectedFloorId) : ""}
                options={floors.map((floor) => ({
                  value: String(floor.id),
                  label: floor.name,
                }))}
                placeholder={floors.length === 0 ? "No floors available" : "Select floor"}
                disabled={floors.length === 0 || isBusy || isEditMode}
                onChange={(value) => handleFloorChange(Number(value))}
              />
            </div>

            <div className="settings-fofp__toolbar-field settings-fofp__actions">
              <span
                className="settings-fofp__toolbar-label settings-fofp__toolbar-label--spacer"
                aria-hidden="true"
              >
                &nbsp;
              </span>
              <div className="settings-fofp__toolbar-control settings-fofp__actions-row">
              <button
                type="button"
                className="settings-processors__btn settings-processors__btn--primary"
                disabled={selectedFloorId == null || isBusy || isEditMode}
                onClick={() => void handleGenerate()}
              >
                {isGenerating ? "Generating..." : "Generate"}
              </button>

              {!isEditMode ? (
                <button
                  type="button"
                  className="settings-processors__btn settings-processors__btn--secondary"
                  disabled={workingPositions.length === 0 || isBusy}
                  onClick={handleEdit}
                >
                  Edit
                </button>
              ) : (
                <>
                  <button
                    type="button"
                    className="settings-processors__btn settings-processors__btn--primary"
                    disabled={!isDirty || isBusy}
                    onClick={() => void handleSave()}
                  >
                    {isSaving ? "Saving..." : "Save"}
                  </button>
                  <button
                    type="button"
                    className="settings-processors__btn settings-processors__btn--secondary"
                    disabled={isBusy}
                    onClick={handleDiscard}
                  >
                    Discard
                  </button>
                </>
              )}
              </div>
            </div>
          </div>

          {config?.generation_status ? (
            <p className="settings-floor__status settings-floor__status--muted settings-fofp__meta">
              Status: {config.generation_status}
              {config.last_generated_at ? ` · Last generated ${config.last_generated_at}` : ""}
            </p>
          ) : null}

          <FofpLayoutViewer
            floorId={selectedFloorId}
            imagePath={floorPlanPath ?? selectedFloor?.imagePath ?? null}
            boundary={boundary}
            areaRingsById={areaRingsById}
            positions={workingPositions}
            markerColor={config?.marker_color ?? "#4fb0b0"}
            defaultMarkerSize={config?.marker_size ?? 5}
            defaultShape={config?.shape ?? "circle"}
            editMode={isEditMode}
            onPositionChange={handlePositionChange}
            onMarkerUpdate={handleMarkerUpdate}
            isLoadingPositions={isLoadingLayout}
          />
        </>
      )}
    </section>
  )
}
