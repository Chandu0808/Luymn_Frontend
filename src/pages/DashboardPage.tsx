import { lazy, Suspense, type ReactNode } from "react"
import { DashboardOverviewTab } from "../components/dashboard/DashboardOverviewTab"
import { DashboardWidgetsSkeleton } from "../components/dashboard/DashboardWidgetsSkeleton"
import { useDashboardTab } from "../contexts/DashboardTabContext"
import type { DashboardTab } from "../types/dashboard"

const DashboardEnergyTab = lazy(() =>
  import("../components/dashboard/energy/DashboardEnergyTab").then((module) => ({
    default: module.DashboardEnergyTab,
  })),
)

const DashboardSpaceTab = lazy(() =>
  import("../components/dashboard/space/DashboardSpaceTab").then((module) => ({
    default: module.DashboardSpaceTab,
  })),
)

const DashboardAlertsTab = lazy(() =>
  import("../components/dashboard/alerts/DashboardAlertsTab").then((module) => ({
    default: module.DashboardAlertsTab,
  })),
)

function DashboardTabFallback() {
  return <DashboardWidgetsSkeleton />
}

function renderActiveTab(activeTab: DashboardTab): ReactNode {
  switch (activeTab) {
    case "Overview":
      return <DashboardOverviewTab />
    case "Energy":
      return (
        <Suspense fallback={<DashboardTabFallback />}>
          <DashboardEnergyTab />
        </Suspense>
      )
    case "Space Utilisation":
      return (
        <Suspense fallback={<DashboardTabFallback />}>
          <DashboardSpaceTab />
        </Suspense>
      )
    case "Alerts":
      return (
        <Suspense fallback={<DashboardTabFallback />}>
          <DashboardAlertsTab />
        </Suspense>
      )
    default:
      return <DashboardOverviewTab />
  }
}

export function DashboardPage() {
  const { activeTab } = useDashboardTab()

  return <div className="space-y-6">{renderActiveTab(activeTab ?? "Overview")}</div>
}
