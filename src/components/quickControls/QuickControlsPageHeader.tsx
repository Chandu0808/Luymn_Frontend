import { Plus } from "lucide-react"
import { useNavigate } from "react-router-dom"
import { QuickControlsFilterChips } from "./QuickControlsFilterChips"
import type { QuickControlFilterCategory } from "../../types/quickControl"

interface QuickControlsPageHeaderProps {
  totalCount: number
  filter: QuickControlFilterCategory
  onFilterChange: (value: QuickControlFilterCategory) => void
  lightCount: number
  occupancyCount: number
  canCreate?: boolean
}

export function QuickControlsPageHeader({
  totalCount,
  filter,
  onFilterChange,
  lightCount,
  occupancyCount,
  canCreate = true,
}: QuickControlsPageHeaderProps) {
  const navigate = useNavigate()

  return (
    <div className="energy-tab-header quick-controls-page-header">
      <div className="quick-controls-page-header__top">
        <div className="energy-tab-header__intro quick-controls-page-header__intro">
          <h1 className="energy-tab-header__title">
            <span className="energy-tab-header__title-main">Quick Controls</span>
            <span className="energy-tab-header__title-sep"> – </span>
            <span className="energy-tab-header__title-sub">One tap, Runs now</span>
          </h1>
          <p className="quick-controls-page-header__subtitle">
            Saved presets that execute immediately. No scheduling.
          </p>
        </div>

        {canCreate ? (
          <button
            type="button"
            className="quick-controls-page-header__new-btn"
            onClick={() => navigate("/quick-controls/new")}
          >
            <Plus size={16} />
            Create New
          </button>
        ) : null}
      </div>

      <QuickControlsFilterChips
        filter={filter}
        onFilterChange={onFilterChange}
        totalCount={totalCount}
        lightCount={lightCount}
        occupancyCount={occupancyCount}
      />
    </div>
  )
}
