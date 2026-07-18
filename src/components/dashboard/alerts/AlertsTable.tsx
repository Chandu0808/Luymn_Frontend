import { ChevronDown, ChevronUp } from "lucide-react"
import { useLayoutEffect, useRef } from "react"
import { formatAlertReportedAt } from "../../../api/alerts"
import type {
  AlertSortDirection,
  AlertSortField,
  SystemAlertRow,
} from "../../../types/alert"

interface AlertsTableProps {
  rows: SystemAlertRow[]
  sortField: AlertSortField
  sortDirection: AlertSortDirection
  onSortChange: (field: AlertSortField) => void
  isLoading?: boolean
  highlightedRowId?: string | null
  scrollToRowId?: string | null
  onScrolledToRow?: () => void
}

function SortIcon({
  field,
  activeField,
  direction,
}: {
  field: AlertSortField
  activeField: AlertSortField
  direction: AlertSortDirection
}) {
  if (field !== activeField) {
    return <ChevronDown size={14} className="alerts-table__sort-icon alerts-table__sort-icon--idle" />
  }

  return direction === "asc" ? (
    <ChevronUp size={14} className="alerts-table__sort-icon" />
  ) : (
    <ChevronDown size={14} className="alerts-table__sort-icon" />
  )
}

function SortableHeader({
  label,
  field,
  sortField,
  sortDirection,
  onSortChange,
}: {
  label: string
  field: AlertSortField
  sortField: AlertSortField
  sortDirection: AlertSortDirection
  onSortChange: (field: AlertSortField) => void
}) {
  return (
    <button
      type="button"
      className="alerts-table__sort-btn"
      onClick={() => onSortChange(field)}
    >
      <span>{label}</span>
      <SortIcon field={field} activeField={sortField} direction={sortDirection} />
    </button>
  )
}

export function AlertsTable({
  rows,
  sortField,
  sortDirection,
  onSortChange,
  isLoading = false,
  highlightedRowId = null,
  scrollToRowId = null,
  onScrolledToRow,
}: AlertsTableProps) {
  const showLoadingState = isLoading && rows.length === 0
  const rowRefs = useRef<Map<string, HTMLTableRowElement>>(new Map())

  useLayoutEffect(() => {
    if (!scrollToRowId) return
    const row = rowRefs.current.get(scrollToRowId)
    if (!row) return
    row.scrollIntoView({ behavior: "smooth", block: "center" })
    onScrolledToRow?.()
  }, [onScrolledToRow, rows, scrollToRowId])

  return (
    <div className="alerts-table__wrap">
      <table className="alerts-table">
        <thead>
          <tr>
            <th scope="col">
              <SortableHeader
                label="Location"
                field="location"
                sortField={sortField}
                sortDirection={sortDirection}
                onSortChange={onSortChange}
              />
            </th>
            <th scope="col">Alert Type</th>
            <th scope="col">Device Name</th>
            <th scope="col">Serial No.</th>
            <th scope="col">Model No.</th>
            <th scope="col">Description</th>
            <th scope="col">
              <SortableHeader
                label="Reported At"
                field="reportedAt"
                sortField={sortField}
                sortDirection={sortDirection}
                onSortChange={onSortChange}
              />
            </th>
          </tr>
        </thead>
        <tbody>
          {showLoadingState && (
            <tr>
              <td colSpan={7} className="alerts-table__empty">
                Loading alerts...
              </td>
            </tr>
          )}

          {!showLoadingState && rows.length === 0 && (
            <tr>
              <td colSpan={7} className="alerts-table__empty">
                No alerts found
              </td>
            </tr>
          )}

          {!showLoadingState &&
            rows.map((row, index) => {
              const isHighlighted = highlightedRowId != null && row.id === highlightedRowId
              return (
                <tr
                  key={`${row.id}-${index}`}
                  ref={(element) => {
                    if (element) {
                      rowRefs.current.set(row.id, element)
                    } else {
                      rowRefs.current.delete(row.id)
                    }
                  }}
                  className={isHighlighted ? "alerts-table__row--highlighted" : undefined}
                >
                  <td>
                    <div className="alerts-table__location">
                      <span className="alerts-table__location-primary">
                        {row.locationPrimary}
                      </span>
                      {row.locationSecondary ? (
                        <span className="alerts-table__location-secondary">
                          {row.locationSecondary}
                        </span>
                      ) : null}
                    </div>
                  </td>
                  <td className="alerts-table__cell">{row.alertType}</td>
                  <td className="alerts-table__cell">{row.deviceName ?? "—"}</td>
                  <td className="alerts-table__cell">{row.serialNo ?? "—"}</td>
                  <td className="alerts-table__cell">{row.modelNumber ?? "—"}</td>
                  <td className="alerts-table__cell">{row.description}</td>
                  <td className="alerts-table__cell alerts-table__cell--time">
                    {formatAlertReportedAt(row.reportedAtRaw)}
                  </td>
                </tr>
              )
            })}
        </tbody>
      </table>
    </div>
  )
}
