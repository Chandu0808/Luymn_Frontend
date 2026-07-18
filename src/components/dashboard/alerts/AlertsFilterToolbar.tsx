import type { AlertTypeOption } from "../../../types/alert"
import type { FloorOption } from "../../../types/floor"
import { AlertTypeFilterDropdown } from "./AlertTypeFilterDropdown"
import { AlertsFloorFilterDropdown } from "./AlertsFloorFilterDropdown"

interface AlertsFilterToolbarProps {
  selectedTypes: AlertTypeOption[]
  onTypesApply: (types: AlertTypeOption[]) => void
  floors: FloorOption[]
  selectedFloorIds: number[]
  onFloorsApply: (floorIds: number[]) => void
  floorsLoading?: boolean
}

export function AlertsFilterToolbar({
  selectedTypes,
  onTypesApply,
  floors,
  selectedFloorIds,
  onFloorsApply,
  floorsLoading = false,
}: AlertsFilterToolbarProps) {
  return (
    <div className="energy-tab-header__toolbar alerts-filter-toolbar">
      <span className="energy-tab-header__scope-label">Filter</span>
      <span className="energy-tab-header__scope-divider" aria-hidden="true" />

      <AlertTypeFilterDropdown selectedTypes={selectedTypes} onApply={onTypesApply} />

      <AlertsFloorFilterDropdown
        floors={floors}
        selectedFloorIds={selectedFloorIds}
        onApply={onFloorsApply}
        isLoading={floorsLoading}
      />
    </div>
  )
}
