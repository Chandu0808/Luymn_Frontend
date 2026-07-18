import { useCallback, useEffect, useMemo, useState } from "react"
import { ChevronLeft, ChevronRight, Plus, Search, Settings } from "lucide-react"
import { useNavigate } from "react-router-dom"
import {
  fetchFloorPlanData,
  fetchFloorPlanFloors,
  fetchFloorStatusByMode,
  getCachedFloorPlanFloors,
  hasValidFloorPlanBoundary,
  mergeFloorPlanData,
  mergeStatusIntoAreas,
} from "../api/floorPlan"
import { fetchActiveAlertItems } from "../api/alerts"
import { updateAreaGroupOccupancySetting, type AreaGroupOption } from "../api/areaGroups"
import { EditOccupancyDialog } from "../components/floorplan/EditOccupancyDialog"
import { FloorPlanAreaApplySuccessToast } from "../components/floorplan/FloorPlanAreaApplySuccessToast"
import { FloorPlanFloorDropdown } from "../components/floorplan/FloorPlanFloorDropdown"
import { FloorPlanMap } from "../components/floorplan/FloorPlanMap"
import { FloorPlanAreaPanel } from "../components/floorplan/FloorPlanAreaPanel"
import { OccupancySettingConfirmDialog } from "../components/floorplan/OccupancySettingConfirmDialog"
import type { OccupancyMode } from "../types/areaConfiguration"
import type { ActiveAlertApiItem } from "../types/alert"
import type {
  FloorPlanData,
  FloorPlanFloorOption,
  FloorPlanViewMode,
  FloorPlanArea,
  FofpLivePosition,
} from "../types/floorPlan"
import type { FofpHighlight } from "../lib/fofpZoneInteraction"
import { DEFAULT_FLOOR_PLAN_BOUNDARY } from "../types/floorPlan"

const SUCCESS_TOAST_MS = 5000

const VIEW_MODES: { id: FloorPlanViewMode; label: string; dotColor: string }[] = [
  { id: "light", label: "Light", dotColor: "#f0b429" },
  { id: "occupancy", label: "Occupancy", dotColor: "#4fb0b0" },
  { id: "energy", label: "Energy", dotColor: "#22c55e" },
]

export function FloorPlanPage() {
  const navigate = useNavigate()
  const [floors, setFloors] = useState<FloorPlanFloorOption[]>(() => getCachedFloorPlanFloors() ?? [])
  const [selectedFloorIndex, setSelectedFloorIndex] = useState(0)
  const [viewMode, setViewMode] = useState<FloorPlanViewMode>("light")
  const [searchQuery, setSearchQuery] = useState("")
  const [planData, setPlanData] = useState<FloorPlanData | null>(null)
  const [isLoadingFloors, setIsLoadingFloors] = useState(() => getCachedFloorPlanFloors() === null)
  const [isLoadingPlan, setIsLoadingPlan] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [selectedArea, setSelectedArea] = useState<FloorPlanArea | null>(null)
  const [highlightedFofpZone, setHighlightedFofpZone] = useState<FofpHighlight | null>(null)
  const highlightedFofpZoneId = highlightedFofpZone?.zoneId ?? null
  const [isEditOccupancyOpen, setIsEditOccupancyOpen] = useState(false)
  const [isOccupancyConfirmOpen, setIsOccupancyConfirmOpen] = useState(false)
  const [isOccupancySaving, setIsOccupancySaving] = useState(false)
  const [showOccupancyToast, setShowOccupancyToast] = useState(false)
  const [pendingOccupancy, setPendingOccupancy] = useState<{
    group: AreaGroupOption
    mode: OccupancyMode
  } | null>(null)
  const [activeAlerts, setActiveAlerts] = useState<ActiveAlertApiItem[]>([])

  const selectedFloor = floors[selectedFloorIndex] ?? null

  const loadFloors = useCallback(async () => {
    if (!getCachedFloorPlanFloors()) {
      setIsLoadingFloors(true)
    }
    setError(null)
    try {
      const result = await fetchFloorPlanFloors()
      setFloors(result)
      setSelectedFloorIndex(0)
    } catch (loadError) {
      setFloors([])
      setError(loadError instanceof Error ? loadError.message : "Failed to load floors")
    } finally {
      setIsLoadingFloors(false)
    }
  }, [])

  useEffect(() => {
    loadFloors()
  }, [loadFloors])

  useEffect(() => {
    let cancelled = false

    async function loadAlerts() {
      try {
        const alerts = await fetchActiveAlertItems()
        if (!cancelled) setActiveAlerts(alerts)
      } catch {
        // Keep the last known alerts on transient failures.
      }
    }

    void loadAlerts()
    const timer = window.setInterval(loadAlerts, 30000)
    return () => {
      cancelled = true
      window.clearInterval(timer)
    }
  }, [])

  useEffect(() => {
    setPlanData(null)
    setSelectedArea(null)
    setHighlightedFofpZone(null)
  }, [selectedFloor?.id, viewMode])

  useEffect(() => {
    if (!selectedFloor) {
      setPlanData(null)
      return
    }

    let cancelled = false

    async function loadPlan() {
      setIsLoadingPlan(true)
      setError(null)
      try {
        const data = await fetchFloorPlanData(
          selectedFloor.id,
          viewMode,
          selectedFloor.imagePath,
        )
        if (!cancelled) {
          setPlanData((previous) => mergeFloorPlanData(previous, data))
        }
      } catch (loadError) {
        if (!cancelled) {
          const message =
            loadError instanceof Error ? loadError.message : "Failed to load floor plan"

          if (selectedFloor.imagePath) {
            setPlanData({
              floorPlanPath: selectedFloor.imagePath,
              boundary: { ...DEFAULT_FLOOR_PLAN_BOUNDARY },
              areas: [],
              notice: message,
            })
            setError(null)
          } else {
            setPlanData((previous) => (previous ?? null))
            setError(message)
          }
        }
      } finally {
        if (!cancelled) setIsLoadingPlan(false)
      }
    }

    loadPlan()
    const timer = window.setInterval(loadPlan, 30000)
    return () => {
      cancelled = true
      window.clearInterval(timer)
    }
  }, [selectedFloor, viewMode])

  useEffect(() => {
    if (!selectedFloor) return

    let cancelled = false

    async function pollStatus() {
      try {
        const data = await fetchFloorStatusByMode(selectedFloor.id, viewMode)
        if (cancelled) return

        setPlanData((previous) => {
          if (!previous) {
            return mergeFloorPlanData(null, {
              ...data,
              floorPlanPath: data.floorPlanPath ?? selectedFloor.imagePath,
            })
          }

          const next: FloorPlanData = {
            ...previous,
            areas: mergeStatusIntoAreas(previous.areas, data.areas, viewMode),
            boundary: hasValidFloorPlanBoundary(data.boundary) ? data.boundary : previous.boundary,
            notice: data.areas.length > 0 ? null : previous.notice,
          }

          if (viewMode === "light") {
            if (data.fofpEnabled != null) next.fofpEnabled = data.fofpEnabled
            if (data.fofpConfig != null) next.fofpConfig = data.fofpConfig
            if (data.fofpPositions != null) next.fofpPositions = data.fofpPositions
          }

          return next
        })
      } catch {
        // Keep the last known status on transient poll failures.
      }
    }

    const timer = window.setInterval(pollStatus, 15000)
    return () => {
      cancelled = true
      window.clearInterval(timer)
    }
  }, [selectedFloor, viewMode])

  useEffect(() => {
    if (!selectedArea || !planData?.areas.length) return
    const updated = planData.areas.find((entry) => entry.id === selectedArea.id)
    if (!updated) return

    const statusChanged =
      updated.lightStatus !== selectedArea.lightStatus ||
      updated.lightLevel !== selectedArea.lightLevel ||
      updated.occupancyStatus !== selectedArea.occupancyStatus ||
      updated.loadPercentage !== selectedArea.loadPercentage ||
      updated.name !== selectedArea.name

    if (statusChanged) {
      setSelectedArea(updated)
    }
  }, [planData?.areas, selectedArea])

  const floorSubtitle = useMemo(() => {
    const count = floors.length
    const suffix = count === 1 ? "floor" : "floors"
    return `${count} ${suffix} · real-time visibility across all connected areas`
  }, [floors.length])

  const goToPreviousFloor = () => {
    if (floors.length === 0) return
    setSelectedFloorIndex((index) => (index - 1 + floors.length) % floors.length)
  }

  const goToNextFloor = () => {
    if (floors.length === 0) return
    setSelectedFloorIndex((index) => (index + 1) % floors.length)
  }

  const mapImagePath = planData?.floorPlanPath ?? selectedFloor?.imagePath ?? null
  const canShowMap = Boolean(selectedFloor && mapImagePath)
  const isInitialLoading =
    isLoadingFloors || (isLoadingPlan && !planData && !canShowMap)

  const refreshPlanStatus = useCallback(async () => {
    if (!selectedFloor) return
    try {
      const data = await fetchFloorStatusByMode(selectedFloor.id, viewMode)
      setPlanData((previous) => {
        if (!previous) return previous

        const next: FloorPlanData = {
          ...previous,
          areas: mergeStatusIntoAreas(previous.areas, data.areas, viewMode),
        }

        if (viewMode === "light") {
          if (data.fofpEnabled != null) next.fofpEnabled = data.fofpEnabled
          if (data.fofpConfig != null) next.fofpConfig = data.fofpConfig
          if (data.fofpPositions != null) next.fofpPositions = data.fofpPositions
        }

        return next
      })
    } catch {
      // Keep last known values on refresh failure.
    }
  }, [selectedFloor, viewMode])

  const handleAreaRenamed = useCallback((areaId: number, newName: string) => {
    setPlanData((previous) => {
      if (!previous) return previous
      return {
        ...previous,
        areas: previous.areas.map((entry) =>
          entry.id === areaId ? { ...entry, name: newName } : entry,
        ),
      }
    })
    setSelectedArea((previous) =>
      previous?.id === areaId ? { ...previous, name: newName } : previous,
    )
  }, [])

  const handleAreaSelect = useCallback((area: FloorPlanArea) => {
    setSelectedArea(area)
    setHighlightedFofpZone(null)
  }, [])

  const handleFofpZoneClick = useCallback(
    (position: FofpLivePosition) => {
      const area = planData?.areas.find((entry) => entry.id === position.area_id)
      if (!area) return

      setSelectedArea(area)
      setHighlightedFofpZone({
        areaId: Number(position.area_id),
        zoneId: position.zone_id != null ? Number(position.zone_id) : null,
        zoneName: position.zone_name ?? "",
        lightLevel: position.light_level ?? null,
      })
    },
    [planData?.areas],
  )

  const handleAlertClick = useCallback(
    (area: FloorPlanArea, alert: ActiveAlertApiItem) => {
      navigate("/dashboard/alerts", {
        state: {
          focusAlert: {
            areaName: area.name,
            location: alert.location,
            alertType: alert.alert_type,
            deviceName: alert.device_name,
            serialNo: alert.serial_no ?? alert.serial_number ?? null,
            reportedTime: alert.reported_time ?? alert.time ?? null,
            time: alert.time ?? null,
          },
        },
      })
    },
    [navigate],
  )

  const handleAreaPanelClose = useCallback(() => {
    setSelectedArea(null)
    setHighlightedFofpZone(null)
  }, [])

  useEffect(() => {
    if (!showOccupancyToast) return undefined
    const timer = window.setTimeout(() => setShowOccupancyToast(false), SUCCESS_TOAST_MS)
    return () => window.clearTimeout(timer)
  }, [showOccupancyToast])

  const handleOccupancyApplyRequest = (group: AreaGroupOption, mode: OccupancyMode) => {
    setIsEditOccupancyOpen(false)
    setPendingOccupancy({ group, mode })
    setIsOccupancyConfirmOpen(true)
  }

  const handleOccupancyConfirmCancel = () => {
    setIsOccupancyConfirmOpen(false)
    setPendingOccupancy(null)
  }

  const handleOccupancyConfirm = async () => {
    if (!pendingOccupancy || isOccupancySaving) return

    setIsOccupancySaving(true)
    try {
      await updateAreaGroupOccupancySetting(pendingOccupancy.group.id, pendingOccupancy.mode)
      setIsOccupancyConfirmOpen(false)
      setPendingOccupancy(null)
      setShowOccupancyToast(true)
      await refreshPlanStatus()
    } catch (saveError) {
      setError(saveError instanceof Error ? saveError.message : "Failed to update occupancy setting")
      setIsOccupancyConfirmOpen(false)
      setPendingOccupancy(null)
    } finally {
      setIsOccupancySaving(false)
    }
  }

  return (
    <div className="floor-plan-page">
      <div className="floor-plan-page__intro">
        <h1 className="floor-plan-page__title">
          Floor Plan <span className="floor-plan-page__title-accent">- Live Space Control</span>
        </h1>
        <p className="floor-plan-page__subtitle">{floorSubtitle}</p>
      </div>

      <div className="floor-plan-page__toolbar">
        <div className="floor-plan-page__floor-select">
          <label className="floor-plan-page__floor-label" htmlFor="floor-plan-floor-select">
            Floor
          </label>
          <FloorPlanFloorDropdown
            floors={floors}
            selectedFloorId={selectedFloor?.id ?? null}
            disabled={isLoadingFloors}
            onFloorSelect={(floorId) => {
              const nextIndex = floors.findIndex((floor) => floor.id === floorId)
              if (nextIndex >= 0) setSelectedFloorIndex(nextIndex)
            }}
          />
        </div>

        <label className="floor-plan-page__search">
          <Search size={16} strokeWidth={2} className="floor-plan-page__search-icon" aria-hidden />
          <input
            type="text"
            role="searchbox"
            aria-label="Search area, zone, or device"
            className="floor-plan-page__search-input"
            placeholder="Search area, zone, or device"
            value={searchQuery}
            onChange={(event) => setSearchQuery(event.target.value)}
          />
        </label>

        <div className="floor-plan-page__modes" role="tablist" aria-label="Floor plan view mode">
          {VIEW_MODES.map((mode) => (
            <button
              key={mode.id}
              type="button"
              role="tab"
              aria-selected={viewMode === mode.id}
              className="floor-plan-page__mode"
              data-active={viewMode === mode.id}
              onClick={() => setViewMode(mode.id)}
            >
              <span
                className="floor-plan-page__mode-dot"
                style={{ backgroundColor: mode.dotColor }}
              />
              {mode.label}
            </button>
          ))}
        </div>

        {viewMode === "light" ? (
          <button
            type="button"
            className="floor-plan-page__toolbar-action floor-plan-page__create-group"
            onClick={() => navigate("/floor-plan/area-group/new")}
          >
            <Plus size={16} strokeWidth={2.5} />
            Create Area Group
          </button>
        ) : viewMode === "occupancy" ? (
          <button
            type="button"
            className="floor-plan-page__toolbar-action floor-plan-page__mode-setting floor-plan-page__mode-setting--occupancy"
            onClick={() => setIsEditOccupancyOpen(true)}
          >
            <Settings size={16} strokeWidth={2} />
            Occupancy Setting
          </button>
        ) : null}
      </div>

      <div
        className={`floor-plan-page__workspace${
          selectedArea && canShowMap && !isInitialLoading
            ? " floor-plan-page__workspace--split"
            : ""
        }`}
      >
        <div className="floor-plan-page__map-card">
          {isInitialLoading ? (
            <p className="floor-plan-page__status">Loading floor plan...</p>
          ) : !selectedFloor ? (
            <p className="floor-plan-page__status">No floors available. Create a floor in Settings.</p>
          ) : canShowMap ? (
            <>
              {planData?.notice ? (
                <p className="floor-plan-page__notice">{planData.notice}</p>
              ) : null}
              {error ? (
                <p className="floor-plan-page__status floor-plan-page__status--error">{error}</p>
              ) : null}
              <FloorPlanMap
                imagePath={mapImagePath}
                boundary={planData?.boundary ?? DEFAULT_FLOOR_PLAN_BOUNDARY}
                areas={planData?.areas ?? []}
                viewMode={viewMode}
                searchQuery={searchQuery}
                selectedAreaId={selectedArea?.id ?? null}
                onAreaSelect={handleAreaSelect}
                fofpEnabled={planData?.fofpEnabled === true}
                fofpConfig={planData?.fofpConfig ?? null}
                fofpPositions={planData?.fofpPositions ?? []}
                highlightedFofpZoneId={highlightedFofpZoneId}
                onFofpZoneClick={handleFofpZoneClick}
                activeAlerts={activeAlerts}
                floorName={selectedFloor?.name ?? ""}
                onAlertClick={handleAlertClick}
              />
              <div className="floor-plan-page__footer">
                <div className="floor-plan-page__legend">
                  {viewMode === "light" ? (
                    <>
                      <span className="floor-plan-page__legend-item">
                        <span className="floor-plan-page__legend-swatch floor-plan-page__legend-swatch--on" />
                        Light ON
                      </span>
                      <span className="floor-plan-page__legend-item">
                        <span className="floor-plan-page__legend-swatch floor-plan-page__legend-swatch--off" />
                        Light OFF
                      </span>
                    </>
                  ) : viewMode === "occupancy" ? (
                    <>
                      <span className="floor-plan-page__legend-item">
                        <span className="floor-plan-page__legend-swatch floor-plan-page__legend-swatch--occupied" />
                        Occupied
                      </span>
                      <span className="floor-plan-page__legend-item">
                        <span className="floor-plan-page__legend-swatch floor-plan-page__legend-swatch--off" />
                        Unoccupied
                      </span>
                    </>
                  ) : (
                    <>
                      <span className="floor-plan-page__legend-item">
                        <span className="floor-plan-page__legend-swatch floor-plan-page__legend-swatch--high" />
                        High load
                      </span>
                      <span className="floor-plan-page__legend-item">
                        <span className="floor-plan-page__legend-swatch floor-plan-page__legend-swatch--low" />
                        Low load
                      </span>
                    </>
                  )}
                </div>

                <div className="floor-plan-page__pager">
                  <button
                    type="button"
                    className="floor-plan-page__pager-btn"
                    onClick={goToPreviousFloor}
                    disabled={floors.length <= 1}
                    aria-label="Previous floor"
                  >
                    <ChevronLeft size={18} strokeWidth={2} />
                  </button>
                  <span className="floor-plan-page__pager-label">{selectedFloor?.name ?? "—"}</span>
                  <button
                    type="button"
                    className="floor-plan-page__pager-btn"
                    onClick={goToNextFloor}
                    disabled={floors.length <= 1}
                    aria-label="Next floor"
                  >
                    <ChevronRight size={18} strokeWidth={2} />
                  </button>
                </div>
              </div>
            </>
          ) : error ? (
            <p className="floor-plan-page__status floor-plan-page__status--error">{error}</p>
          ) : (
            <p className="floor-plan-page__status">No floor plan image available.</p>
          )}
        </div>

        {selectedArea && canShowMap && !isInitialLoading ? (
          <FloorPlanAreaPanel
            area={selectedArea}
            floorId={selectedFloor.id}
            highlightedFofpZone={highlightedFofpZone}
            onClose={handleAreaPanelClose}
            onStatusChange={refreshPlanStatus}
            onAreaRenamed={handleAreaRenamed}
          />
        ) : null}
      </div>

      <EditOccupancyDialog
        open={isEditOccupancyOpen}
        onClose={() => setIsEditOccupancyOpen(false)}
        onApply={handleOccupancyApplyRequest}
      />

      <OccupancySettingConfirmDialog
        open={isOccupancyConfirmOpen}
        isSubmitting={isOccupancySaving}
        onClose={handleOccupancyConfirmCancel}
        onConfirm={handleOccupancyConfirm}
      />

      <FloorPlanAreaApplySuccessToast
        open={showOccupancyToast}
        variant="occupancy"
        onClose={() => setShowOccupancyToast(false)}
      />
    </div>
  )
}
