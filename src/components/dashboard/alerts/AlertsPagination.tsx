import { ChevronDown, ChevronLeft, ChevronRight } from "lucide-react"
import { useEffect, useRef, useState } from "react"

const ROWS_PER_PAGE_OPTIONS = [25, 50, 100] as const

interface AlertsPaginationProps {
  page: number
  rowsPerPage: number
  totalCount: number
  onPageChange: (page: number) => void
  onRowsPerPageChange: (rowsPerPage: number) => void
  showAllResults?: boolean
  hidden?: boolean
}

function getPageNumbers(page: number, totalPages: number): (number | "ellipsis")[] {
  if (totalPages <= 7) {
    return Array.from({ length: totalPages }, (_, index) => index + 1)
  }

  const pages: (number | "ellipsis")[] = [1]

  if (page > 3) {
    pages.push("ellipsis")
  }

  const start = Math.max(2, page - 1)
  const end = Math.min(totalPages - 1, page + 1)

  for (let current = start; current <= end; current += 1) {
    pages.push(current)
  }

  if (page < totalPages - 2) {
    pages.push("ellipsis")
  }

  pages.push(totalPages)
  return pages
}

export function AlertsPagination({
  page,
  rowsPerPage,
  totalCount,
  onPageChange,
  onRowsPerPageChange,
  showAllResults = false,
  hidden = false,
}: AlertsPaginationProps) {
  const [rowsMenuOpen, setRowsMenuOpen] = useState(false)
  const rowsMenuRef = useRef<HTMLDivElement | null>(null)

  useEffect(() => {
    if (!rowsMenuOpen) return undefined

    function handlePointerDown(event: MouseEvent) {
      if (rowsMenuRef.current && !rowsMenuRef.current.contains(event.target as Node)) {
        setRowsMenuOpen(false)
      }
    }

    document.addEventListener("mousedown", handlePointerDown)
    return () => document.removeEventListener("mousedown", handlePointerDown)
  }, [rowsMenuOpen])

  if (hidden) return null

  if (showAllResults) {
    return (
      <div className="alerts-pagination">
        <p className="alerts-pagination__summary">
          {totalCount === 0
            ? "No matching alerts"
            : `Showing all ${totalCount} matching alert${totalCount === 1 ? "" : "s"}`}
        </p>
      </div>
    )
  }

  const totalPages = Math.max(1, Math.ceil(totalCount / rowsPerPage))
  const safePage = Math.min(page, totalPages)
  const start = totalCount === 0 ? 0 : (safePage - 1) * rowsPerPage + 1
  const end = Math.min(safePage * rowsPerPage, totalCount)
  const pageNumbers = getPageNumbers(safePage, totalPages)

  return (
    <div className="alerts-pagination">
      <p className="alerts-pagination__summary">
        Showing {start}-{end} of {totalCount} alert{totalCount === 1 ? "" : "s"}
      </p>

      <div className="alerts-pagination__rows">
        <span className="alerts-pagination__rows-label">Rows per page</span>
        <div className="alerts-pagination__rows-select-wrap" ref={rowsMenuRef}>
          <button
            type="button"
            className="alerts-pagination__rows-trigger"
            aria-haspopup="listbox"
            aria-expanded={rowsMenuOpen}
            onClick={() => setRowsMenuOpen((previous) => !previous)}
          >
            {rowsPerPage}
            <ChevronDown size={14} className="alerts-pagination__rows-chevron" aria-hidden />
          </button>
          {rowsMenuOpen ? (
            <div className="alerts-pagination__rows-menu" role="listbox" aria-label="Rows per page">
              {ROWS_PER_PAGE_OPTIONS.map((option) => (
                <button
                  key={option}
                  type="button"
                  className="alerts-pagination__rows-option"
                  data-selected={option === rowsPerPage}
                  aria-selected={option === rowsPerPage}
                  onClick={() => {
                    onRowsPerPageChange(option)
                    setRowsMenuOpen(false)
                  }}
                >
                  {option}
                </button>
              ))}
            </div>
          ) : null}
        </div>
      </div>

      <div className="alerts-pagination__controls">
        <button
          type="button"
          className="alerts-pagination__nav-btn"
          aria-label="Previous page"
          disabled={safePage <= 1}
          onClick={() => onPageChange(safePage - 1)}
        >
          <ChevronLeft size={16} />
        </button>

        {pageNumbers.map((item, index) =>
          item === "ellipsis" ? (
            <span key={`ellipsis-${index}`} className="alerts-pagination__ellipsis">
              ...
            </span>
          ) : (
            <button
              key={item}
              type="button"
              className="alerts-pagination__page-btn"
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
          className="alerts-pagination__nav-btn"
          aria-label="Next page"
          disabled={safePage >= totalPages}
          onClick={() => onPageChange(safePage + 1)}
        >
          <ChevronRight size={16} />
        </button>
      </div>
    </div>
  )
}

export { ROWS_PER_PAGE_OPTIONS }
