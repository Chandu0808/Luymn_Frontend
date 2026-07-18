import { ChevronDown, ChevronRight } from "lucide-react"
import { useEffect, useMemo, useState } from "react"
import { fetchAreaSizeAndLoad, type AreaSizeAndLoadResponse } from "../../api/dashboard"

type AreaSizeAndLoadFloor = AreaSizeAndLoadResponse["floors"][number]
type AreaSizeAndLoadNode = NonNullable<AreaSizeAndLoadFloor["tree"]>[number]

interface FlatAreaRow {
  id: string
  parentIds: string[]
  depth: number
  label: string
  load: number
  sqft: number
  sqm: number
  hasChildren: boolean
  kind: "floor" | "area"
}

function toSafeNumber(value: number | string | null | undefined): number {
  const numeric = Number(value)
  return Number.isFinite(numeric) ? numeric : 0
}

function formatMetric(value: number, maximumFractionDigits = 0): string {
  return value.toLocaleString("en-US", { maximumFractionDigits })
}

function formatLoadWatts(value: number): string {
  return `${formatMetric(Math.round(value))} W`
}

function formatLoadKilowatts(value: number): string {
  const kilowatts = value / 1000
  const maximumFractionDigits =
    Math.abs(kilowatts - Math.round(kilowatts)) < 0.05 ? 0 : 1
  return `${kilowatts.toLocaleString("en-US", { maximumFractionDigits })} kW`
}

function flattenFloorRows(floor: AreaSizeAndLoadFloor): FlatAreaRow[] {
  const rows: FlatAreaRow[] = []
  const floorId = `floor-${floor.floor_id}`
  const floorChildren = floor.tree ?? []

  rows.push({
    id: floorId,
    parentIds: [],
    depth: 0,
    label: floor.floor_name,
    load: toSafeNumber(floor.area_load),
    sqft: toSafeNumber(floor.area_sqft),
    sqm: toSafeNumber(floor.area_sqm),
    hasChildren: floorChildren.length > 0,
    kind: "floor",
  })

  function walk(
    nodes: AreaSizeAndLoadNode[],
    depth: number,
    parentIds: string[],
    pathPrefix: string,
  ) {
    nodes.forEach((node, index) => {
      const baseKey = node.area_id ?? node.area_code ?? node.name ?? index
      const nodeId = `${pathPrefix}-${String(baseKey)}-${index}`
      const children = node.children ?? []

      rows.push({
        id: nodeId,
        parentIds,
        depth,
        label: node.name?.trim() || `Area ${node.area_id ?? index + 1}`,
        load: toSafeNumber(node.area_load),
        sqft: toSafeNumber(node.area_sqft),
        sqm: toSafeNumber(node.area_sqm),
        hasChildren: children.length > 0,
        kind: "area",
      })

      if (children.length > 0) {
        walk(children, depth + 1, [...parentIds, nodeId], nodeId)
      }
    })
  }

  walk(floorChildren, 1, [floorId], floorId)
  return rows
}

function collectExpandableIds(rows: FlatAreaRow[]): Set<string> {
  return new Set(rows.filter((row) => row.hasChildren).map((row) => row.id))
}

function countAllAreas(floors: AreaSizeAndLoadResponse["floors"]): number {
  let total = 0

  function walk(nodes: AreaSizeAndLoadNode[]) {
    nodes.forEach((node) => {
      if (node.area_id != null) total += 1
      const children = node.children ?? []
      if (children.length > 0) walk(children)
    })
  }

  floors.forEach((floor) => walk(floor.tree ?? []))
  return total
}

export function AreaSizeLoadPanel() {
  const [data, setData] = useState<AreaSizeAndLoadResponse | null>(null)
  const [isLoading, setIsLoading] = useState(true)
  const [errorMessage, setErrorMessage] = useState<string | null>(null)
  const [expandedRowIds, setExpandedRowIds] = useState<Set<string>>(() => new Set())

  useEffect(() => {
    let cancelled = false

    async function load() {
      setIsLoading(true)
      setErrorMessage(null)

      try {
        const response = await fetchAreaSizeAndLoad()
        if (cancelled) return
        if (!response) {
          setData(null)
          setErrorMessage("Area size and load data is not available.")
          return
        }

        setData(response)
      } catch (error) {
        if (cancelled) return
        setData(null)
        setErrorMessage(
          error instanceof Error ? error.message : "Failed to load area size and load data",
        )
      } finally {
        if (!cancelled) setIsLoading(false)
      }
    }

    void load()

    return () => {
      cancelled = true
    }
  }, [])

  const flatRows = useMemo(() => (data ? data.floors.flatMap(flattenFloorRows) : []), [data])

  const expandableIds = useMemo(() => collectExpandableIds(flatRows), [flatRows])

  const visibleRows = useMemo(
    () =>
      flatRows.filter((row) => row.parentIds.every((parentId) => expandedRowIds.has(parentId))),
    [expandedRowIds, flatRows],
  )

  const totalAreaCount = useMemo(() => countAllAreas(data?.floors ?? []), [data])

  function toggleRow(rowId: string) {
    setExpandedRowIds((previous) => {
      const next = new Set(previous)
      if (next.has(rowId)) next.delete(rowId)
      else next.add(rowId)
      return next
    })
  }

  function handleExpandAll() {
    setExpandedRowIds(new Set(expandableIds))
  }

  function handleCollapseAll() {
    setExpandedRowIds(new Set())
  }

  return (
    <section className="settings-area-size">
      <div className="settings-area-size__header">
        <div>
          <h2 className="settings-about__title">Area Size &amp; Load</h2>
          <p className="settings-about__description">
            Every area&apos;s floor area and connected electrical load, grouped by floor. Use
            this to review energy density and compare spaces quickly.
          </p>
        </div>

        <div className="settings-area-size__actions">
          <button
            type="button"
            className="settings-area-size__action-btn"
            onClick={handleExpandAll}
            disabled={!flatRows.length}
          >
            Expand all
          </button>
          <button
            type="button"
            className="settings-area-size__action-btn"
            onClick={handleCollapseAll}
            disabled={!flatRows.length}
          >
            Collapse all
          </button>
        </div>
      </div>

      {errorMessage ? <p className="settings-about__error">{errorMessage}</p> : null}

      {isLoading ? (
        <p className="settings-floor__status">Loading area size and load...</p>
      ) : data ? (
        <>
          <div className="settings-area-size__summary-grid">
            <div className="settings-area-size__summary-card">
              <span className="settings-area-size__summary-label">Total Connected Load</span>
              <strong className="settings-area-size__summary-value">
                {formatLoadKilowatts(toSafeNumber(data.total.total_area_load))}
              </strong>
            </div>
            <div className="settings-area-size__summary-card">
              <span className="settings-area-size__summary-label">Total Area</span>
              <strong className="settings-area-size__summary-value">
                {formatMetric(toSafeNumber(data.total.total_area_sqm), 2)} sq m
              </strong>
            </div>
            <div className="settings-area-size__summary-card">
              <span className="settings-area-size__summary-label">Total Number of Floors</span>
              <strong className="settings-area-size__summary-value">
                {data.floors.length} Floors
              </strong>
            </div>
            <div className="settings-area-size__summary-card">
              <span className="settings-area-size__summary-label">Total Areas</span>
              <strong className="settings-area-size__summary-value">{totalAreaCount} Areas</strong>
            </div>
          </div>

          <div className="settings-area-size__table-wrap">
            <table className="settings-area-size__table">
              <thead>
                <tr>
                  <th>Area</th>
                  <th>Connected Load (W)</th>
                  <th>Area Size (sqft)</th>
                  <th>Area Size (sqm)</th>
                </tr>
              </thead>
              <tbody>
                {visibleRows.map((row) => {
                  const isExpanded = expandedRowIds.has(row.id)
                  return (
                    <tr key={row.id} className="settings-area-size__row" data-kind={row.kind}>
                      <td>
                        <div
                          className="settings-area-size__name"
                          style={{ paddingLeft: `${row.depth * 1.125}rem` }}
                        >
                          {row.hasChildren ? (
                            <button
                              type="button"
                              className="settings-area-size__toggle"
                              onClick={() => toggleRow(row.id)}
                              aria-label={isExpanded ? `Collapse ${row.label}` : `Expand ${row.label}`}
                              aria-expanded={isExpanded}
                            >
                              {isExpanded ? <ChevronDown size={14} /> : <ChevronRight size={14} />}
                            </button>
                          ) : (
                            <span className="settings-area-size__dot" aria-hidden />
                          )}
                          <span className="settings-area-size__name-text">{row.label}</span>
                        </div>
                      </td>
                      <td>{formatLoadWatts(row.load)}</td>
                      <td>{formatMetric(row.sqft, 2)}</td>
                      <td>{formatMetric(row.sqm, 2)}</td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
        </>
      ) : null}
    </section>
  )
}
