import { ActiveAlertsCard } from "./ActiveAlertsCard"
import { DashboardGreeting } from "./DashboardGreeting"
import { DashboardMetricsRow } from "./DashboardMetricsRow"
import { RealtimeEnergyChart } from "./RealtimeEnergyChart"
import { SchedulesCard } from "./SchedulesCard"
import { useDashboardOverviewPage } from "../../hooks/useDashboardOverviewPage"

export function DashboardOverviewTab() {
  const {
    greeting,
    todaySeries,
    todayEnergy,
    spacePercent,
    alerts,
    schedules,
    isLoading,
  } = useDashboardOverviewPage()

  return (
    <>
      <DashboardGreeting stats={greeting} isLoading={isLoading} />
      <DashboardMetricsRow
        useExternalEnergy
        useExternalSpace
        externalTodayEnergy={todayEnergy}
        externalSpacePercent={spacePercent}
        externalEnergyLoading={isLoading}
        externalSpaceLoading={isLoading}
      />

      <div className="dashboard-overview-panels">
        <div className="dashboard-overview-panels__main">
          <div className="dashboard-overview-stack">
            <ActiveAlertsCard
              embedded
              alerts={alerts}
              isLoading={isLoading}
            />
            <RealtimeEnergyChart
              embedded
              usePrefetchedToday
              prefetchedTodaySeries={todaySeries}
              prefetchedTodayLoading={isLoading}
            />
          </div>
        </div>
        <SchedulesCard schedules={schedules} isLoading={isLoading} />
      </div>
    </>
  )
}
