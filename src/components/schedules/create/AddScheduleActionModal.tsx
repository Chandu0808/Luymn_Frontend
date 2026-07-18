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

interface AddScheduleActionModalProps {
  open: boolean
  location: ScheduleFormLocation | null
  onClose: () => void
  onAdd: (action: ScheduleFormAction) => void
}

const ACTION_OPTIONS: { value: ScheduleActionKind; label: string }[] = [
  { value: "light", label: "Light Status" },
  { value: "occupancy", label: "Occupancy" },
  { value: "scene", label: "Scene" },
  { value: "zone", label: "Zone" },
  { value: "shade", label: "Shade" },
]

const OCCUPANCY_OPTIONS: ScheduleOccupancySetting[] = ["Disabled", "Auto", "Vacancy"]

export function AddScheduleActionModal({
  open,
  location,
  onClose,
  onAdd,
}: AddScheduleActionModalProps) {
  const [actionKind, setActionKind] = useState<ScheduleActionKind>("occupancy")
  const [lightStatus, setLightStatus] = useState<ScheduleLightStatus>("On")
  const [occupancySetting, setOccupancySetting] = useState<ScheduleOccupancySetting>("Auto")
  const [sceneCode, setSceneCode] = useState<number | null>(null)
  const [zoneId, setZoneId] = useState<number | null>(null)
  const [zoneBrightness, setZoneBrightness] = useState("45")
  const [fadeTime, setFadeTime] = useState("02")
  const [delayTime, setDelayTime] = useState("02")
  const [scenes, setScenes] = useState<{ id: number; name: string }[]>([])
  const [zones, setZones] = useState<{ id: number; name: string; type: string; brightness?: string; temperature?: string }[]>([])
  const [shadeGroups, setShadeGroups] = useState<{ id: number; name: string; level?: string }[]>([])
  const [shadeGroupId, setShadeGroupId] = useState<number | null>(null)
  const [shadeLevel, setShadeLevel] = useState("50")
  const [isLoading, setIsLoading] = useState(false)
  const [loadError, setLoadError] = useState<string | null>(null)

  useEffect(() => {
    if (!open || !location) return undefined

    let cancelled = false
    setIsLoading(true)
    setLoadError(null)

    fetchAreaActionOptionsForSchedule(location.areaId)
      .then((options) => {
        if (cancelled) return
        setScenes(options.scenes)
        setZones(
          options.zones.map((zone) => ({
            id: zone.id,
            name: zone.name,
            type: mapZoneTypeForApi(zone.type),
            brightness: zone.brightness,
            temperature: zone.temperature,
          })),
        )
        setShadeGroups(options.shadeGroups)
        setSceneCode(options.scenes[0]?.id ?? null)
        const firstZone = options.zones[0]
        setZoneId(firstZone?.id ?? null)
        if (firstZone) {
          setZoneBrightness(String(parseZoneLevel(firstZone)))
        }
        const firstShade = options.shadeGroups[0]
        setShadeGroupId(firstShade?.id ?? null)
        if (firstShade) {
          setShadeLevel(String(parseShadeLevel(firstShade)))
        }
      })
      .catch((error) => {
        if (!cancelled) {
          setScenes([])
          setZones([])
          setShadeGroups([])
          setLoadError(error instanceof Error ? error.message : "Failed to load area actions")
        }
      })
      .finally(() => {
        if (!cancelled) setIsLoading(false)
      })

    return () => {
      cancelled = true
    }
  }, [open, location])

  const selectedZone = useMemo(
    () => zones.find((zone) => zone.id === zoneId) ?? null,
    [zoneId, zones],
  )

  useEffect(() => {
    if (!selectedZone) return
    setZoneBrightness(String(parseZoneLevel(selectedZone)))
  }, [selectedZone])

  const selectedShade = useMemo(
    () => shadeGroups.find((shade) => shade.id === shadeGroupId) ?? null,
    [shadeGroupId, shadeGroups],
  )

  useEffect(() => {
    if (!selectedShade) return
    setShadeLevel(String(parseShadeLevel(selectedShade)))
  }, [selectedShade])

  if (!open || !location) return null

  const brightnessValue = Math.min(100, Math.max(0, Number(zoneBrightness) || 0))

  const handleAdd = () => {
    const id = `${location.areaId}-${actionKind}-${Date.now()}`
    if (actionKind === "light") {
      onAdd({ id, kind: "light", lightStatus })
    } else if (actionKind === "occupancy") {
      onAdd({ id, kind: "occupancy", occupancySetting })
    } else if (actionKind === "scene") {
      const scene = scenes.find((item) => item.id === sceneCode)
      if (!scene) return
      onAdd({ id, kind: "scene", sceneCode: scene.id, sceneName: scene.name })
    } else if (actionKind === "zone") {
      const zone = zones.find((item) => item.id === zoneId)
      if (!zone) return
      const kelvin = parseZoneKelvin(zone)
      onAdd({
        id,
        kind: "zone",
        zoneId: zone.id,
        zoneName: zone.name,
        zoneType: zone.type,
        zoneBrightness: `${brightnessValue}%`,
        zoneTemperature: kelvin ? `${kelvin}K` : undefined,
        fadeTime: `${fadeTime} s`,
        delayTime: `${delayTime} s`,
      })
    } else if (actionKind === "shade") {
      const shade = shadeGroups.find((item) => item.id === shadeGroupId)
      if (!shade) return
      onAdd({
        id,
        kind: "shade",
        shadeGroupId: shade.id,
        shadeGroupName: shade.name,
        shadeLevel: `${shadeLevel}%`,
      })
    }
    onClose()
  }

  const canAdd =
    actionKind === "light" ||
    actionKind === "occupancy" ||
    (actionKind === "scene" && sceneCode != null) ||
    (actionKind === "zone" && zoneId != null) ||
    (actionKind === "shade" && shadeGroupId != null)

  return createPortal(
    <div className="floor-dialog__backdrop" role="presentation" onClick={onClose}>
      <div
        className="floor-dialog schedule-create-modal schedule-create-modal--wide"
        role="dialog"
        aria-modal="true"
        aria-labelledby="add-schedule-action-title"
        onClick={(event) => event.stopPropagation()}
      >
        <div className="floor-dialog__header-row">
          <h2 id="add-schedule-action-title" className="floor-dialog__title">
            Add Action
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
          <span className="create-area-group__label">Select action to apply to this location *</span>
          <ScheduleFormSelect
            value={actionKind}
            onChange={(value) => setActionKind(value as ScheduleActionKind)}
            options={ACTION_OPTIONS.map((option) => ({
              value: option.value,
              label: option.label,
            }))}
            ariaLabel="Select action to apply to this location"
          />
        </label>

        {loadError ? <p className="create-schedule__error">{loadError}</p> : null}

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
            <span className="create-area-group__label">Select scene</span>
            <ScheduleFormSelect
              value={sceneCode != null ? String(sceneCode) : ""}
              onChange={(value) => setSceneCode(Number(value))}
              options={scenes.map((scene) => ({
                value: String(scene.id),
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
              <span className="create-area-group__label">Select a zone</span>
              <ScheduleFormSelect
                value={zoneId != null ? String(zoneId) : ""}
                onChange={(value) => setZoneId(Number(value))}
                options={zones.map((zone) => ({
                  value: String(zone.id),
                  label: zone.name,
                }))}
                placeholder={isLoading ? "Loading zones..." : "No zones available"}
                disabled={isLoading || zones.length === 0}
                ariaLabel="Select a zone"
              />
            </label>
            {selectedZone ? (
              <div className="schedule-create-modal__zone-config">
                <p className="schedule-create-modal__zone-name">{selectedZone.name}</p>

                <div className="schedule-create-modal__zone-brightness">
                  <span className="schedule-create-modal__zone-brightness-label">Brightness</span>
                  <input
                    type="range"
                    min={0}
                    max={100}
                    value={brightnessValue}
                    className="schedule-create-modal__zone-slider"
                    onChange={(event) => setZoneBrightness(event.target.value)}
                    aria-label="Zone brightness"
                  />
                  <span className="schedule-create-modal__zone-brightness-value">
                    {brightnessValue}%
                  </span>
                </div>

                <div className="schedule-create-modal__zone-meta">
                  <label className="schedule-create-modal__zone-meta-field">
                    <span>FADE</span>
                    <input
                      type="text"
                      inputMode="numeric"
                      className="schedule-create-modal__zone-meta-input"
                      value={fadeTime}
                      onChange={(event) =>
                        setFadeTime(event.target.value.replace(/\D/g, "").slice(0, 2))
                      }
                      aria-label="Fade time in seconds"
                    />
                    <span className="schedule-create-modal__zone-meta-suffix">s</span>
                  </label>
                  <label className="schedule-create-modal__zone-meta-field">
                    <span>DELAY</span>
                    <input
                      type="text"
                      inputMode="numeric"
                      className="schedule-create-modal__zone-meta-input"
                      value={delayTime}
                      onChange={(event) =>
                        setDelayTime(event.target.value.replace(/\D/g, "").slice(0, 2))
                      }
                      aria-label="Delay time in seconds"
                    />
                    <span className="schedule-create-modal__zone-meta-suffix">s</span>
                  </label>
                </div>
              </div>
            ) : null}
          </>
        )}

        {actionKind === "shade" && (
          <>
            <label className="create-area-group__field">
              <span className="create-area-group__label">Select shade group</span>
              <ScheduleFormSelect
                value={shadeGroupId != null ? String(shadeGroupId) : ""}
                onChange={(value) => setShadeGroupId(Number(value))}
                options={shadeGroups.map((shade) => ({
                  value: String(shade.id),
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
            onClick={handleAdd}
            disabled={!canAdd || isLoading}
          >
            Add Action
          </button>
        </div>
      </div>
    </div>,
    document.body,
  )
}
