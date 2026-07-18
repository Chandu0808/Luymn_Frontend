import { useEffect, useMemo, useState } from "react"
import { X } from "lucide-react"
import { createPortal } from "react-dom"
import {
  fetchAreaActionOptionsForSchedule,
  mapZoneTypeForApi,
  parseShadeLevel,
  parseZoneKelvin,
  parseZoneLevel,
} from "../../../api/areaControl"
import { ScheduleFormSelect } from "./ScheduleFormSelect"
import type {
  ScheduleActionKind,
  ScheduleFormAction,
  ScheduleFormLocation,
  ScheduleLightStatus,
  ScheduleOccupancySetting,
} from "../../../types/scheduleCreate"

interface AddCommonActionModalProps {
  open: boolean
  locations: ScheduleFormLocation[]
  onClose: () => void
  onApply: (action: Omit<ScheduleFormAction, "id">) => void
}

const ACTION_OPTIONS: { value: ScheduleActionKind; label: string }[] = [
  { value: "light", label: "Light Status" },
  { value: "occupancy", label: "Occupancy Setting" },
  { value: "scene", label: "Scene" },
  { value: "zone", label: "Zone" },
  { value: "shade", label: "Shade" },
]

const OCCUPANCY_OPTIONS: ScheduleOccupancySetting[] = ["Disabled", "Auto", "Vacancy"]

export function AddCommonActionModal({
  open,
  locations,
  onClose,
  onApply,
}: AddCommonActionModalProps) {
  const [actionKind, setActionKind] = useState<ScheduleActionKind>("occupancy")
  const [lightStatus, setLightStatus] = useState<ScheduleLightStatus>("On")
  const [occupancySetting, setOccupancySetting] = useState<ScheduleOccupancySetting>("Auto")
  const [sceneName, setSceneName] = useState<string>("")
  const [zoneName, setZoneName] = useState<string>("")
  const [zoneBrightness, setZoneBrightness] = useState("45")
  const [shadeName, setShadeName] = useState<string>("")
  const [shadeLevel, setShadeLevel] = useState("50")
  const [scenes, setScenes] = useState<{ id: number; name: string }[]>([])
  const [zones, setZones] = useState<{ id: number; name: string; type: string }[]>([])
  const [shadeGroups, setShadeGroups] = useState<{ id: number; name: string; level?: string }[]>([])
  const [isLoading, setIsLoading] = useState(false)

  const referenceLocation = locations[0] ?? null

  useEffect(() => {
    if (!open || !referenceLocation) return undefined

    let cancelled = false
    setIsLoading(true)

    fetchAreaActionOptionsForSchedule(referenceLocation.areaId)
      .then((options) => {
        if (cancelled) return
        setScenes(options.scenes)
        setZones(
          options.zones.map((zone) => ({
            id: zone.id,
            name: zone.name,
            type: mapZoneTypeForApi(zone.type),
          })),
        )
        setShadeGroups(options.shadeGroups)
        setSceneName(options.scenes[0]?.name ?? "")
        setZoneName(options.zones[0]?.name ?? "")
        setShadeName(options.shadeGroups[0]?.name ?? "")
        if (options.zones[0]) {
          setZoneBrightness(String(parseZoneLevel(options.zones[0])))
        }
        if (options.shadeGroups[0]) {
          setShadeLevel(String(parseShadeLevel(options.shadeGroups[0])))
        }
      })
      .catch(() => {
        if (!cancelled) {
          setScenes([])
          setZones([])
          setShadeGroups([])
        }
      })
      .finally(() => {
        if (!cancelled) setIsLoading(false)
      })

    return () => {
      cancelled = true
    }
  }, [open, referenceLocation])

  const selectedZone = useMemo(
    () => zones.find((zone) => zone.name === zoneName) ?? null,
    [zoneName, zones],
  )

  const selectedShade = useMemo(
    () => shadeGroups.find((shade) => shade.name === shadeName) ?? null,
    [shadeName, shadeGroups],
  )

  useEffect(() => {
    if (!selectedShade) return
    setShadeLevel(String(parseShadeLevel(selectedShade)))
  }, [selectedShade])

  if (!open) return null

  const handleApply = () => {
    if (actionKind === "light") {
      onApply({ kind: "light", lightStatus })
    } else if (actionKind === "occupancy") {
      onApply({ kind: "occupancy", occupancySetting })
    } else if (actionKind === "scene") {
      if (!sceneName) return
      onApply({ kind: "scene", sceneName })
    } else if (actionKind === "zone") {
      if (!zoneName) return
      const kelvin = selectedZone ? parseZoneKelvin(selectedZone) : undefined
      onApply({
        kind: "zone",
        zoneName,
        zoneType: selectedZone?.type ?? "dimmed",
        zoneBrightness: `${zoneBrightness}%`,
        zoneTemperature: kelvin ? `${kelvin}K` : undefined,
      })
    } else if (actionKind === "shade") {
      if (!shadeName) return
      onApply({
        kind: "shade",
        shadeGroupName: shadeName,
        shadeLevel: `${shadeLevel}%`,
      })
    }
    onClose()
  }

  const canApply =
    actionKind === "light" ||
    actionKind === "occupancy" ||
    (actionKind === "scene" && sceneName.length > 0) ||
    (actionKind === "zone" && zoneName.length > 0) ||
    (actionKind === "shade" && shadeName.length > 0)

  return createPortal(
    <div className="floor-dialog__backdrop" role="presentation" onClick={onClose}>
      <div
        className="floor-dialog schedule-create-modal"
        role="dialog"
        aria-modal="true"
        aria-labelledby="add-common-action-title"
        onClick={(event) => event.stopPropagation()}
      >
        <div className="floor-dialog__header-row">
          <h2 id="add-common-action-title" className="floor-dialog__title">
            Add Common Action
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

        <label className="create-area-group__field">
          <span className="create-area-group__label">Select action to apply to all locations</span>
          <ScheduleFormSelect
            value={actionKind}
            onChange={(value) => setActionKind(value as ScheduleActionKind)}
            options={ACTION_OPTIONS.map((option) => ({
              value: option.value,
              label: option.label,
            }))}
            ariaLabel="Select action to apply to all locations"
          />
        </label>

        {actionKind === "light" && (
          <div className="schedule-create-modal__options">
            <p className="create-area-group__label">Select light status</p>
            {(["On", "Off"] as ScheduleLightStatus[]).map((status) => (
              <button
                key={status}
                type="button"
                className="schedule-create-modal__option"
                data-selected={lightStatus === status}
                onClick={() => setLightStatus(status)}
              >
                Light Status {status}
              </button>
            ))}
          </div>
        )}

        {actionKind === "occupancy" && (
          <div className="schedule-create-modal__options">
            <p className="create-area-group__label">Select occupancy type</p>
            {OCCUPANCY_OPTIONS.map((option) => (
              <button
                key={option}
                type="button"
                className="schedule-create-modal__option"
                data-selected={occupancySetting === option}
                onClick={() => setOccupancySetting(option)}
              >
                {option}
              </button>
            ))}
          </div>
        )}

        {actionKind === "scene" && (
          <label className="create-area-group__field">
            <span className="create-area-group__label">Select scene (matched by name on each location)</span>
            <ScheduleFormSelect
              value={sceneName}
              onChange={setSceneName}
              options={scenes.map((scene) => ({
                value: scene.name,
                label: scene.name,
              }))}
              placeholder={isLoading ? "Loading scenes..." : "No scenes available"}
              disabled={isLoading || scenes.length === 0}
              ariaLabel="Select scene"
            />
          </label>
        )}

        {actionKind === "zone" && (
          <>
            <label className="create-area-group__field">
              <span className="create-area-group__label">Select zone (matched by name on each location)</span>
              <ScheduleFormSelect
                value={zoneName}
                onChange={setZoneName}
                options={zones.map((zone) => ({
                  value: zone.name,
                  label: zone.name,
                }))}
                placeholder={isLoading ? "Loading zones..." : "No zones available"}
                disabled={isLoading || zones.length === 0}
                ariaLabel="Select zone"
              />
            </label>
            <label className="create-area-group__field">
              <span className="create-area-group__label">Brightness</span>
              <input
                type="number"
                min={0}
                max={100}
                className="create-area-group__input"
                value={zoneBrightness}
                onChange={(event) => setZoneBrightness(event.target.value)}
              />
            </label>
          </>
        )}

        {actionKind === "shade" && (
          <>
            <label className="create-area-group__field">
              <span className="create-area-group__label">
                Select shade group (matched by name on each location)
              </span>
              <ScheduleFormSelect
                value={shadeName}
                onChange={setShadeName}
                options={shadeGroups.map((shade) => ({
                  value: shade.name,
                  label: shade.name,
                }))}
                placeholder={isLoading ? "Loading shade groups..." : "No shade groups available"}
                disabled={isLoading || shadeGroups.length === 0}
                ariaLabel="Select shade group"
              />
            </label>
            <label className="create-area-group__field">
              <span className="create-area-group__label">Shade level</span>
              <input
                type="number"
                min={0}
                max={100}
                className="create-area-group__input"
                value={shadeLevel}
                onChange={(event) => setShadeLevel(event.target.value)}
              />
            </label>
          </>
        )}

        <div className="floor-dialog__footer">
          <button type="button" className="floor-dialog__cancel" onClick={onClose}>
            Cancel
          </button>
          <button
            type="button"
            className="floor-dialog__confirm"
            onClick={handleApply}
            disabled={!canApply || isLoading}
          >
            Apply to All
          </button>
        </div>
      </div>
    </div>,
    document.body,
  )
}
