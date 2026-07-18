import { ArrowLeft } from "lucide-react"
import { useEffect, useMemo, useState } from "react"
import { useLocation, useNavigate } from "react-router-dom"
import {
  calculateAreaWithReferenceLength,
  type UpdatedAreaSize,
} from "../../api/areaCalculation"
import { fetchFloorDetails } from "../../api/floors"
import { fetchFloorLightStatus } from "../../api/floorPlan"
import {
  formatEdgeOptionLabel,
  getEdgeCoordinates,
  getEdgeLabels,
  getFirstPolygonRing,
} from "../../lib/areaCalculation/edgeSelection"
import { parseSettingsFloorId } from "../../lib/settingsFloorRoute"
import { getSettingsSectionPath } from "../../lib/settingsRoute"
import type { FloorPlanArea } from "../../types/floorPlan"
import { DEFAULT_FLOOR_PLAN_BOUNDARY } from "../../types/floorPlan"
import { FloorPlanMap } from "../floorplan/FloorPlanMap"
import { SettingsSelectDropdown } from "./SettingsSelectDropdown"
import { AreaPolygonPreview } from "./areaCalculation/AreaPolygonPreview"

type LengthUnit = "meters" | "feet"

const UNIT_OPTIONS: { value: LengthUnit; label: string }[] = [
  { value: "meters", label: "Meters" },
  { value: "feet", label: "Feet" },
]

function parsePositiveLength(raw: string): number | null {
  const trimmed = raw.trim()
  if (!trimmed) return null
  const parsed = Number(trimmed)
  if (!Number.isFinite(parsed) || parsed <= 0) return null
  return parsed
}

export function AreaCalculationPanel() {
  const navigate = useNavigate()
  const location = useLocation()
  const parsedFloorId = useMemo(
    () => parseSettingsFloorId(location.pathname) ?? NaN,
    [location.pathname],
  )

  const [floorName, setFloorName] = useState("")
  const [imagePath, setImagePath] = useState<string | null>(null)
  const [boundary, setBoundary] = useState(DEFAULT_FLOOR_PLAN_BOUNDARY)
  const [areas, setAreas] = useState<FloorPlanArea[]>([])

  const [isLoading, setIsLoading] = useState(true)
  const [loadError, setLoadError] = useState<string | null>(null)

  const [selectedArea, setSelectedArea] = useState<FloorPlanArea | null>(null)
  const [selectedEdge, setSelectedEdge] = useState("")
  const [lengthInput, setLengthInput] = useState("")
  const [lengthUnit, setLengthUnit] = useState<LengthUnit>("meters")
  const [isCalculating, setIsCalculating] = useState(false)
  const [calculateError, setCalculateError] = useState<string | null>(null)
  const [calculationResults, setCalculationResults] = useState<UpdatedAreaSize[] | null>(null)
  const [statusMessage, setStatusMessage] = useState<string | null>(null)

  const selectedRing = useMemo(
    () => (selectedArea ? getFirstPolygonRing(selectedArea) : []),
    [selectedArea],
  )

  const edgeOptions = useMemo(() => {
    const labels = getEdgeLabels(selectedRing)
    return labels.map((label) => ({
      value: label,
      label: formatEdgeOptionLabel(label, selectedRing),
    }))
  }, [selectedRing])

  const parsedLength = useMemo(() => parsePositiveLength(lengthInput), [lengthInput])
  const canCalculate =
    selectedArea !== null &&
    selectedEdge !== "" &&
    parsedLength !== null &&
    !isCalculating &&
    !isLoading

  const resultsByAreaId = useMemo(() => {
    const map = new Map<number, UpdatedAreaSize>()
    for (const result of calculationResults ?? []) {
      map.set(result.area_id, result)
    }
    return map
  }, [calculationResults])

  const loadFloorData = async (floorIdToLoad: number) => {
    const [floor, planData] = await Promise.all([
      fetchFloorDetails(floorIdToLoad),
      fetchFloorLightStatus(floorIdToLoad),
    ])
    setFloorName(floor.name)
    setImagePath(planData.floorPlanPath ?? floor.imagePath)
    setBoundary(planData.boundary)
    setAreas(planData.areas)
    return planData.areas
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
        await loadFloorData(parsedFloorId)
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

  const handleAreaSelect = (area: FloorPlanArea) => {
    setSelectedArea(area)
    setSelectedEdge("")
    setLengthInput("")
    setCalculateError(null)
    setStatusMessage(null)
    setCalculationResults(null)
  }

  const handleReset = () => {
    setSelectedArea(null)
    setSelectedEdge("")
    setLengthInput("")
    setLengthUnit("meters")
    setCalculateError(null)
    setStatusMessage(null)
    setCalculationResults(null)
  }

  const handleCalculate = async () => {
    if (!selectedArea || !selectedEdge || parsedLength === null || !Number.isFinite(parsedFloorId)) {
      return
    }

    const edgeCoords = getEdgeCoordinates(selectedRing, selectedEdge)
    if (!edgeCoords) {
      setCalculateError("Invalid edge selection")
      return
    }

    setIsCalculating(true)
    setCalculateError(null)
    setStatusMessage(null)

    try {
      const response = await calculateAreaWithReferenceLength({
        first_point: edgeCoords.first_point,
        second_point: edgeCoords.second_point,
        floor_id: parsedFloorId,
        length_in_meters: lengthUnit === "meters" ? parsedLength : null,
        length_in_feet: lengthUnit === "feet" ? parsedLength : null,
      })

      setCalculationResults(response.updated_areas)
      setStatusMessage(
        `Calculated sizes for ${response.updated_areas.length} area${response.updated_areas.length === 1 ? "" : "s"} on ${floorName}.`,
      )
      await loadFloorData(parsedFloorId)
    } catch (error) {
      setCalculateError(error instanceof Error ? error.message : "Failed to calculate area")
    } finally {
      setIsCalculating(false)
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
    <section className="settings-area-calculation">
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
            Area Calculation - {floorName}
          </h2>
        </div>
      </div>

      {calculateError ? <p className="settings-about__error">{calculateError}</p> : null}
      {statusMessage ? (
        <p className="settings-floor__status settings-maintenance__status settings-area-calculation__success">
          {statusMessage}
        </p>
      ) : null}

      <div className="settings-area-calculation__layout">
        <div className="settings-maintenance__card settings-area-calculation__map-card">
          <h3 className="settings-area-calculation__panel-title">Select an Area here</h3>
          <p className="settings-area-calculation__map-meta">
            Areas: {areas.length} | PDF: {imagePath ? "Loaded" : "Missing"}
          </p>
          <div className="settings-area-calculation__preview">
            <FloorPlanMap
              key={`${parsedFloorId}-${imagePath ?? "none"}`}
              imagePath={imagePath}
              boundary={boundary}
              areas={areas}
              viewMode="light"
              searchQuery=""
              selectedAreaId={selectedArea?.id ?? null}
              onAreaSelect={handleAreaSelect}
              areaHighlightMode="area-calculation"
            />
          </div>
        </div>

        <div className="settings-maintenance__card settings-area-calculation__form-card">
          {!selectedArea ? (
            <p className="settings-area-calculation__placeholder">
              Click on any area in the heatmap to select it
            </p>
          ) : (
            <>
              <h3 className="settings-area-calculation__panel-title">
                Selected Area: {selectedArea.name}
              </h3>

              <div className="settings-area-calculation__polygon-block">
                <span className="settings-maintenance__field-label">Area Polygon:</span>
                <AreaPolygonPreview coordinates={selectedRing} />
              </div>

              <SettingsSelectDropdown
                id="area-calculation-edge"
                label="Select Edge to Update:"
                value={selectedEdge}
                placeholder="Select an edge..."
                options={edgeOptions}
                disabled={isCalculating || edgeOptions.length === 0}
                onChange={setSelectedEdge}
              />

              <div className="settings-area-calculation__length-row">
                <label className="settings-area-calculation__length-field" htmlFor="area-calculation-length">
                  <span className="settings-area-calculation__length-label">Enter Edge Length:</span>
                  <input
                    id="area-calculation-length"
                    type="number"
                    step="any"
                    min="0"
                    className="settings-correct-coordinate__input"
                    placeholder="Enter length"
                    value={lengthInput}
                    disabled={isCalculating}
                    onChange={(event) => {
                      setLengthInput(event.target.value)
                      setCalculateError(null)
                      setStatusMessage(null)
                    }}
                  />
                </label>
                <div className="settings-area-calculation__unit-field">
                  <SettingsSelectDropdown
                    id="area-calculation-unit"
                    label="Unit"
                    value={lengthUnit}
                    options={UNIT_OPTIONS}
                    disabled={isCalculating}
                    onChange={(value) => setLengthUnit(value)}
                  />
                </div>
              </div>

              {selectedEdge && parsedLength !== null ? (
                <div className="settings-area-calculation__edge-info" role="note">
                  <p>
                    <strong>Edge:</strong> {selectedEdge}
                  </p>
                  <p>
                    <strong>Length:</strong> {parsedLength} {lengthUnit}
                  </p>
                  <p>This will calculate areas for all areas on floor {floorName}</p>
                </div>
              ) : null}

              <div className="settings-area-calculation__actions">
                <button
                  type="button"
                  className="settings-processors__btn settings-processors__btn--primary settings-area-calculation__calculate"
                  disabled={!canCalculate}
                  onClick={() => void handleCalculate()}
                >
                  {isCalculating ? "Calculating…" : "Calculate Area"}
                </button>
                <button
                  type="button"
                  className="settings-processors__btn settings-area-calculation__reset"
                  disabled={isCalculating}
                  onClick={handleReset}
                >
                  Reset
                </button>
              </div>

              {calculationResults && calculationResults.length > 0 ? (
                <div className="settings-area-calculation__results">
                  <h4 className="settings-area-calculation__results-title">Calculated Areas</h4>
                  <div className="settings-area-calculation__results-table-wrap">
                    <table className="settings-area-calculation__results-table">
                      <thead>
                        <tr>
                          <th scope="col">Area</th>
                          <th scope="col">m²</th>
                          <th scope="col">ft²</th>
                        </tr>
                      </thead>
                      <tbody>
                        {areas.map((area) => {
                          const result = resultsByAreaId.get(area.id)
                          if (!result) return null
                          return (
                            <tr
                              key={area.id}
                              data-selected={selectedArea.id === area.id}
                            >
                              <td>{area.name}</td>
                              <td>{result.area_sqm.toFixed(2)}</td>
                              <td>{result.area_sqft.toFixed(2)}</td>
                            </tr>
                          )
                        })}
                      </tbody>
                    </table>
                  </div>
                </div>
              ) : null}
            </>
          )}
        </div>
      </div>
    </section>
  )
}
