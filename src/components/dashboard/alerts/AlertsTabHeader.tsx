import { AlertsFilterToolbar } from "./AlertsFilterToolbar"
import type { AlertTypeOption } from "../../../types/alert"
import type { FloorOption } from "../../../types/floor"

interface AlertsTabHeaderProps {
  totalCount: number
  lastUpdatedLabel: string
  selectedTypes: AlertTypeOption[]
  onTypesApply: (types: AlertTypeOption[]) => void
  floors: FloorOption[]
  selectedFloorIds: number[]
  onFloorsApply: (floorIds: number[]) => void
  floorsLoading?: boolean
}

export function AlertsTabHeader({
  totalCount,
  lastUpdatedLabel,
  selectedTypes,
  onTypesApply,
  floors,
  selectedFloorIds,
  onFloorsApply,
  floorsLoading = false,
}: AlertsTabHeaderProps) {
  return (
    <div className="energy-tab-header alerts-tab-header">
      <div className="energy-tab-header__intro">
        <h1 className="energy-tab-header__title">
          <span className="energy-tab-header__title-main">Alerts</span>
          <span className="energy-tab-header__title-sep"> – </span>
          <span className="energy-tab-header__title-sub">What needs Attention</span>
        </h1>
        <p className="alerts-tab-header__subtitle">
          {totalCount} active alert{totalCount === 1 ? "" : "s"} across the building - last
          updated {lastUpdatedLabel}
        </p>
      </div>

      <AlertsFilterToolbar
        selectedTypes={selectedTypes}
        onTypesApply={onTypesApply}
        floors={floors}
        selectedFloorIds={selectedFloorIds}
        onFloorsApply={onFloorsApply}
        floorsLoading={floorsLoading}
      />
    </div>
  )
}
