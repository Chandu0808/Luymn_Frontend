import { ChevronDown, ChevronLeft, ChevronRight } from "lucide-react"
import type { ActivityLogEntry } from "../../types/activityReport"
import {
  formatActivityAreaName,
  formatActivityReportDate,
  formatActivityReportTime,
  formatActivityTypeLabel,
  formatActivityUserName,
} from "../../lib/activityReportFormat"

const ROWS_PER_PAGE_OPTIONS = [10, 25, 50] as const

interface ActivityReportTableProps {
  entries: ActivityLogEntry[]
  page: number
  rowsPerPage: number
  onPageChange: (page: number) => void
  onRowsPerPageChange: (rowsPerPage: number) => void
  isLoading?: boolean
  error?: string | null
  hasGenerated: boolean
}

function getPageNumbers(page: number, totalPages: number): (number | "ellipsis")[] {
  if (totalPages <= 7) {
    return Array.from({ length: totalPages }, (_, index) => index + 1)
  }

  const pages: (number | "ellipsis")[] = [1]
  if (page > 3) pages.push("ellipsis")

  const start = Math.max(2, page - 1)
  const end = Math.min(totalPages - 1, page + 1)
  for (let current = start; current <= end; current += 1) {
    pages.push(current)
  }

  if (page < totalPages - 2) pages.push("ellipsis")
  pages.push(totalPages)
  return pages
}

export function ActivityReportTable({
  entries,
  page,
  rowsPerPage,
  onPageChange,
  onRowsPerPageChange,
  isLoading = false,
  error = null,
  hasGenerated,
}: ActivityReportTableProps) {
  const totalCount = entries.length
  const totalPages = Math.max(1, Math.ceil(totalCount / rowsPerPage))
  const safePage = Math.min(page, totalPages)
  const startIndex = (safePage - 1) * rowsPerPage
  const pageEntries = entries.slice(startIndex, startIndex + rowsPerPage)
  const start = totalCount === 0 ? 0 : startIndex + 1
  const end = Math.min(safePage * rowsPerPage, totalCount)
  const pageNumbers = getPageNumbers(safePage, totalPages)

  return (
    <section className="activity-report-results">
      <div className="activity-report-results__header">
        <h2 className="activity-report-results__title">Activities</h2>
        <p className="activity-report-results__subtitle">
          Showing all activity captured across the selected locations and reporting period.
        </p>
      </div>

      {!hasGenerated ? (
        <div className="activity-report-results__empty">
          <div className="activity-report-results__empty-icon" aria-hidden />
          <p className="activity-report-results__empty-text">
            Set your filters and duration, then click <strong>Generate</strong>. Activity logs will
            appear here.
          </p>
        </div>
      ) : isLoading ? (
        <p className="activity-report-results__status">Loading activity logs...</p>
      ) : error ? (
        <p className="activity-report-results__status activity-report-results__status--error">
          {error}
        </p>
      ) : totalCount === 0 ? (
        <p className="activity-report-results__status">No activity found for the selected filters.</p>
      ) : (
        <>
          <div className="activity-report-table-wrap">
            <table className="activity-report-table">
              <thead>
                <tr>
                  <th>Date</th>
                  <th>Time</th>
                  <th>Area</th>
                  <th>Type</th>
                  <th>User</th>
                  <th>Activity</th>
                </tr>
              </thead>
              <tbody>
                {pageEntries.map((entry) => (
                  <tr key={entry.id}>
                    <td>{formatActivityReportDate(entry.createdAt)}</td>
                    <td>{formatActivityReportTime(entry.createdAt)}</td>
                    <td>{formatActivityAreaName(entry.areaName)}</td>
                    <td>{formatActivityTypeLabel(entry.activityType)}</td>
                    <td>{formatActivityUserName(entry.userName)}</td>
                    <td>{entry.activityDescription || "—"}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <div className="activity-report-pagination">
            <p className="activity-report-pagination__summary">
              Showing {start}-{end} of {totalCount}
            </p>

            <div className="activity-report-pagination__rows">
              <span className="activity-report-pagination__rows-label">Rows per page</span>
              <div className="activity-report-pagination__rows-select-wrap">
                <select
                  className="activity-report-pagination__rows-select"
                  value={rowsPerPage}
                  onChange={(event) => onRowsPerPageChange(Number(event.target.value))}
                  aria-label="Rows per page"
                >
                  {ROWS_PER_PAGE_OPTIONS.map((option) => (
                    <option key={option} value={option}>
                      {option}
                    </option>
                  ))}
                </select>
                <ChevronDown size={14} className="activity-report-pagination__rows-chevron" aria-hidden />
              </div>
            </div>

            <div className="activity-report-pagination__controls">
              <button
                type="button"
                className="activity-report-pagination__nav-btn"
                aria-label="Previous page"
                disabled={safePage <= 1}
                onClick={() => onPageChange(safePage - 1)}
              >
                <ChevronLeft size={16} />
              </button>

              {pageNumbers.map((item, index) =>
                item === "ellipsis" ? (
                  <span key={`ellipsis-${index}`} className="activity-report-pagination__ellipsis">
                    ...
                  </span>
                ) : (
                  <button
                    key={item}
                    type="button"
                    className="activity-report-pagination__page-btn"
                    data-active={item === safePage}
                    aria-current={item === safePage ? "page" : undefined}
                    onClick={() => onPageChange(item)}
                  >
                    {item}
                  </button>
                ),
              )}

              <button
                type="button"
                className="activity-report-pagination__nav-btn"
                aria-label="Next page"
                disabled={safePage >= totalPages}
                onClick={() => onPageChange(safePage + 1)}
              >
                <ChevronRight size={16} />
              </button>
            </div>
          </div>
        </>
      )}
    </section>
  )
}
