import { ArrowLeft } from "lucide-react"
import { useEffect, useMemo, useState } from "react"
import { useLocation, useNavigate } from "react-router-dom"
import { fetchFloorDetails } from "../../api/floors"
import {
  modifyFloorCoordinates,
  type CoordinateMoveUnit,
  type CoordinateOperation,
} from "../../api/floorCoordinates"
import { fetchFloorLightStatus } from "../../api/floorPlan"
import { FloorPlanMap } from "../floorplan/FloorPlanMap"
import { DEFAULT_FLOOR_PLAN_BOUNDARY } from "../../types/floorPlan"
import { parseSettingsFloorId } from "../../lib/settingsFloorRoute"
import { getSettingsSectionPath } from "../../lib/settingsRoute"
import { SettingsSelectDropdown } from "./SettingsSelectDropdown"

const ACTION_OPTIONS: { value: CoordinateOperation; label: string }[] = [
  { value: "move_x", label: "Move-X" },
  { value: "move_y", label: "Move-Y" },
  { value: "scale_x", label: "Scale-X" },
  { value: "scale_y", label: "Scale-Y" },
]

const MOVE_TYPE_OPTIONS: { value: CoordinateMoveUnit; label: string }[] = [
  { value: "pixels", label: "Move by Pixels" },
  { value: "percentage", label: "Move by Percent" },
]

const SCALE_TYPE_OPTIONS = [{ value: "scale_factor" as const, label: "Scale Factor" }]

function isMoveOperation(operation: CoordinateOperation): operation is "move_x" | "move_y" {
  return operation === "move_x" || operation === "move_y"
}

function getActionLabel(operation: CoordinateOperation): string {
  return ACTION_OPTIONS.find((option) => option.value === operation)?.label ?? operation
}

function getTypeLabel(moveUnit: CoordinateMoveUnit, isMove: boolean): string {
  if (!isMove) return "Scale Factor"
  return MOVE_TYPE_OPTIONS.find((option) => option.value === moveUnit)?.label ?? moveUnit
}

function getValueSectionTitle(
  operation: CoordinateOperation,
  moveUnit: CoordinateMoveUnit,
  isMove: boolean,
): string {
  return `${getActionLabel(operation)} - ${getTypeLabel(moveUnit, isMove)}`
}

function getValueHint(moveUnit: CoordinateMoveUnit, isMove: boolean): string {
  if (!isMove) {
    return "Enter scale factor (e.g., 1.5 = 150% scale, 0.5 = 50% scale)"
  }

  if (moveUnit === "percentage") {
    return "Enter percentage to move (e.g., 10 = 10%)"
  }

  return "Enter pixels to move (positive = right/down, negative = left/up)"
}

function parseValueInput(raw: string, isScale: boolean): number | null {
  const trimmed = raw.trim()
  if (!trimmed) return null
  const parsed = Number(trimmed)
  if (!Number.isFinite(parsed)) return null
  if (isScale && parsed <= 0) return null
  return parsed
}

export function CorrectCoordinatePanel() {
  const navigate = useNavigate()
  const location = useLocation()
  const parsedFloorId = useMemo(
    () => parseSettingsFloorId(location.pathname) ?? NaN,
    [location.pathname],
  )

  const [floorName, setFloorName] = useState("")
  const [imagePath, setImagePath] = useState<string | null>(null)
  const [boundary, setBoundary] = useState(DEFAULT_FLOOR_PLAN_BOUNDARY)
  const [areas, setAreas] = useState<Awaited<ReturnType<typeof fetchFloorLightStatus>>["areas"]>([])

  const [isLoading, setIsLoading] = useState(true)
  const [loadError, setLoadError] = useState<string | null>(null)

  const [operation, setOperation] = useState<CoordinateOperation>("move_x")
  const [moveUnit, setMoveUnit] = useState<CoordinateMoveUnit>("pixels")
  const [valueInput, setValueInput] = useState("")
  const [isApplying, setIsApplying] = useState(false)
  const [applyError, setApplyError] = useState<string | null>(null)
  const [statusMessage, setStatusMessage] = useState<string | null>(null)

  const isMove = isMoveOperation(operation)
  const parsedValue = useMemo(
    () => parseValueInput(valueInput, !isMove),
    [isMove, valueInput],
  )
  const canApply = parsedValue !== null && !isApplying && !isLoading

  const valueSectionTitle = getValueSectionTitle(operation, moveUnit, isMove)
  const valueHint = getValueHint(moveUnit, isMove)
  const valueLabel = isMove ? "Move Value:" : "Scale Factor:"
  const valuePlaceholder = isMove ? "Enter move value" : "Enter scale factor"

  const loadPreview = async (floorIdToLoad: number) => {
    const [floor, planData] = await Promise.all([
      fetchFloorDetails(floorIdToLoad),
      fetchFloorLightStatus(floorIdToLoad),
    ])
    setFloorName(floor.name)
    setImagePath(planData.floorPlanPath ?? floor.imagePath)
    setBoundary(planData.boundary)
    setAreas(planData.areas)
  }

  useEffect(() => {
    if (!Number.isFinite(parsedFloorId)) {
      setLoadError("Invalid floor id")
      setIsLoading(false)
      return
    }

    let cancelled = false

    async function load() {
      setIsLoading(true)
      setLoadError(null)
      try {
        await loadPreview(parsedFloorId)
      } catch (error) {
        if (!cancelled) {
          setLoadError(error instanceof Error ? error.message : "Failed to load floor")
        }
      } finally {
        if (!cancelled) setIsLoading(false)
      }
    }

    void load()
    return () => {
      cancelled = true
    }
  }, [parsedFloorId])

  const handleBack = () => {
    navigate(getSettingsSectionPath("floor"))
  }

  const handleOperationChange = (nextOperation: CoordinateOperation) => {
    setOperation(nextOperation)
    setValueInput("")
    setApplyError(null)
    setStatusMessage(null)
    if (!isMoveOperation(nextOperation)) {
      setMoveUnit("pixels")
    }
  }

  const handleApply = async () => {
    if (!Number.isFinite(parsedFloorId) || parsedValue === null) return

    setIsApplying(true)
    setApplyError(null)
    setStatusMessage(null)

    try {
      const response = isMove
        ? await modifyFloorCoordinates({
            floor_id: parsedFloorId,
            operation,
            move_by: moveUnit,
            move_value: parsedValue,
          })
        : await modifyFloorCoordinates({
            floor_id: parsedFloorId,
            operation,
            scale_factor: parsedValue,
          })

      await loadPreview(parsedFloorId)
      setStatusMessage(
        `Applied ${ACTION_OPTIONS.find((option) => option.value === operation)?.label ?? operation}. Updated ${response.affected_coordinates} coordinate point${response.affected_coordinates === 1 ? "" : "s"}.`,
      )
    } catch (error) {
      setApplyError(error instanceof Error ? error.message : "Failed to apply coordinate action")
    } finally {
      setIsApplying(false)
    }
  }

  if (!Number.isFinite(parsedFloorId)) {
    return <p className="create-floor__loading create-floor__loading--error">Invalid floor id</p>
  }

  if (isLoading) {
    return <p className="create-floor__loading">Loading floor layout...</p>
  }

  if (loadError) {
    return <p className="create-floor__loading create-floor__loading--error">{loadError}</p>
  }

  return (
    <section className="settings-correct-coordinate">
      <div className="settings-correct-coordinate__header">
        <button
          type="button"
          className="settings-correct-coordinate__back"
          onClick={handleBack}
        >
          <ArrowLeft size={16} strokeWidth={2} />
          Back to Floor
        </button>
        <div>
          <h2 className="settings-correct-coordinate__title">
            Correct Coordinate - {floorName}
          </h2>
        </div>
      </div>

      {applyError ? <p className="settings-about__error">{applyError}</p> : null}
      {statusMessage ? (
        <p className="settings-floor__status settings-maintenance__status">{statusMessage}</p>
      ) : null}

      <div className="settings-correct-coordinate__layout">
        <div className="settings-correct-coordinate__preview">
          <FloorPlanMap
            key={`${parsedFloorId}-${imagePath ?? "none"}`}
            imagePath={imagePath}
            boundary={boundary}
            areas={areas}
            viewMode="light"
            searchQuery=""
          />
        </div>

        <div className="settings-maintenance__card settings-correct-coordinate__actions">
          <h3 className="settings-correct-coordinate__actions-title">Coordinate Actions</h3>

          <SettingsSelectDropdown
            id="correct-coordinate-action"
            label="Select Action"
            value={operation}
            options={ACTION_OPTIONS}
            disabled={isApplying}
            onChange={handleOperationChange}
          />

          <SettingsSelectDropdown
            id="correct-coordinate-type"
            label="Select Type"
            value={isMove ? moveUnit : "scale_factor"}
            options={isMove ? MOVE_TYPE_OPTIONS : SCALE_TYPE_OPTIONS}
            disabled={isApplying || !isMove}
            onChange={(nextValue) => {
              if (isMove) setMoveUnit(nextValue as CoordinateMoveUnit)
            }}
          />

          <div className="settings-correct-coordinate__value-section">
            <h4 className="settings-correct-coordinate__value-title">{valueSectionTitle}</h4>
            <label className="settings-correct-coordinate__value-field" htmlFor="correct-coordinate-value">
              <span className="settings-correct-coordinate__value-label">{valueLabel}</span>
              <input
                id="correct-coordinate-value"
                type="number"
                step="any"
                className="settings-correct-coordinate__input"
                placeholder={valuePlaceholder}
                value={valueInput}
                disabled={isApplying}
                onChange={(event) => {
                  setValueInput(event.target.value)
                  setApplyError(null)
                  setStatusMessage(null)
                }}
              />
              <span className="settings-correct-coordinate__hint">{valueHint}</span>
            </label>
          </div>

          <div className="settings-maintenance__actions">
            <button
              type="button"
              className="settings-processors__btn settings-processors__btn--primary settings-correct-coordinate__apply"
              disabled={!canApply}
              onClick={() => void handleApply()}
            >
              {isApplying ? "Applying…" : "Apply Action"}
            </button>
          </div>
        </div>
      </div>
    </section>
  )
}
