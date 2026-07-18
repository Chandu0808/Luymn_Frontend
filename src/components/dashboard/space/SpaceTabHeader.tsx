import { DashboardScopeToolbar } from "../DashboardScopeToolbar"
import type { EnergyPeriodSelection } from "../../../types/energy"
import type { EnergyScopeSelection, FloorOption } from "../../../types/floor"

interface SpaceTabHeaderProps {
  period: EnergyPeriodSelection
  onPeriodChange: (period: EnergyPeriodSelection) => void
  floors: FloorOption[]
  scope: EnergyScopeSelection
  onScopeChange: (scope: EnergyScopeSelection) => void
  floorsLoading?: boolean
  scopeSubtitle?: string | null
}

export function SpaceTabHeader({
  period,
  onPeriodChange,
  floors,
  scope,
  onScopeChange,
  floorsLoading = false,
  scopeSubtitle = null,
}: SpaceTabHeaderProps) {
  return (
    <div className="energy-tab-header">
      <div className="energy-tab-header__intro">
        <h1 className="energy-tab-header__title">
          <span className="energy-tab-header__title-main">Space Utilisation</span>
          <span className="energy-tab-header__title-sep"> – </span>
          <span className="energy-tab-header__title-sub">Live Occupancy Insights</span>
        </h1>
        {scopeSubtitle ? (
          <p className="energy-tab-header__subtitle">{scopeSubtitle}</p>
        ) : null}
      </div>

      <DashboardScopeToolbar
        period={period}
        onPeriodChange={onPeriodChange}
        floors={floors}
        scope={scope}
        onScopeChange={onScopeChange}
        floorsLoading={floorsLoading}
      />
    </div>
  )
}
