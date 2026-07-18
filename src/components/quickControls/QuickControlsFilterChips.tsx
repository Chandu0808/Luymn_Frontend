import type { QuickControlFilterCategory } from "../../types/quickControl"

interface QuickControlsFilterChipsProps {
  filter: QuickControlFilterCategory
  onFilterChange: (value: QuickControlFilterCategory) => void
  totalCount: number
  lightCount: number
  occupancyCount: number
}

const FILTERS: Array<{
  value: QuickControlFilterCategory
  label: string
  count?: (props: QuickControlsFilterChipsProps) => number
}> = [
  { value: "all", label: "All", count: (props) => props.totalCount },
  { value: "light", label: "Light", count: (props) => props.lightCount },
  { value: "occupancy", label: "Occupancy", count: (props) => props.occupancyCount },
]

export function QuickControlsFilterChips({
  filter,
  onFilterChange,
  totalCount,
  lightCount,
  occupancyCount,
}: QuickControlsFilterChipsProps) {
  const props = { filter, onFilterChange, totalCount, lightCount, occupancyCount }

  return (
    <div className="quick-controls-filter-chips">
      {FILTERS.map(({ value, label, count }) => (
        <button
          key={value}
          type="button"
          className="quick-controls-filter-chips__chip"
          data-active={filter === value}
          onClick={() => onFilterChange(value)}
        >
          {label}
          {count ? <span className="quick-controls-filter-chips__count">({count(props)})</span> : null}
        </button>
      ))}
    </div>
  )
}
