import type { EnergyPeriodSelection } from "../types/energy"
import type { EnergyScopeSelection } from "../types/floor"
import { getScopeQueryParams } from "../types/floor"
import { buildCacheKey } from "./apiCache"

export function buildDashboardQueryKey(
  prefix: string,
  period: EnergyPeriodSelection,
  scope: EnergyScopeSelection,
): string {
  return buildCacheKey(prefix, {
    mode: period.mode,
    startDate: period.startDate ?? null,
    endDate: period.endDate ?? null,
    scopeType: scope.type,
    ...getScopeQueryParams(scope),
  })
}
