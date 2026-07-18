import { fetchFloorPlanFloors, getCachedFloorPlanFloors } from "../api/floorPlan"
import { fetchFloorOptions, getCachedFloorOptions } from "../api/floors"

const prefetched = new Set<string>()

function prefetchOnce(key: string, loader: () => Promise<unknown>) {
  if (prefetched.has(key)) return
  prefetched.add(key)
  void loader()
}

export function prefetchDashboardPage() {
  prefetchOnce("dashboard-page", () => import("../pages/DashboardPage"))
  if (!getCachedFloorOptions()) {
    void fetchFloorOptions().catch(() => undefined)
  }
}

export function prefetchFloorPlanPage() {
  prefetchOnce("floor-plan-page", () => import("../pages/FloorPlanPage"))
  if (!getCachedFloorPlanFloors()) {
    void fetchFloorPlanFloors().catch(() => undefined)
  }
}

export function prefetchSettingsPage() {
  prefetchOnce("settings-page", () => import("../pages/SettingsPage"))
}

export function prefetchWorkspacePage() {
  prefetchOnce("workspace-page", () => import("../pages/WorkspacePage"))
}

export function prefetchCreateAreaGroupPage() {
  prefetchOnce("create-area-group-page", () => import("../pages/CreateAreaGroupPage"))
}

export function prefetchDashboardEnergyTab() {
  prefetchOnce("dashboard-energy-tab", () =>
    import("../components/dashboard/energy/DashboardEnergyTab"),
  )
}

export function prefetchDashboardSpaceTab() {
  prefetchOnce("dashboard-space-tab", () =>
    import("../components/dashboard/space/DashboardSpaceTab"),
  )
}

export function prefetchEditSchedulePage() {
  prefetchOnce("edit-schedule-page", () => import("../pages/EditSchedulePage"))
}

export function prefetchCreateSchedulePage() {
  prefetchOnce("create-schedule-page", () => import("../pages/CreateSchedulePage"))
}

export function prefetchSchedulesPage() {
  prefetchOnce("schedules-page", () => import("../pages/SchedulesPage"))
}

export function prefetchEditQuickControlPage() {
  prefetchOnce("edit-quick-control-page", () => import("../pages/EditQuickControlPage"))
}

export function prefetchCreateQuickControlPage() {
  prefetchOnce("create-quick-control-page", () => import("../pages/CreateQuickControlPage"))
}

export function prefetchQuickControlsPage() {
  prefetchOnce("quick-controls-page", () => import("../pages/QuickControlsPage"))
}

export function prefetchActivityReportPage() {
  prefetchOnce("activity-report-page", () => import("../pages/ActivityReportPage"))
}

export function prefetchHelpPage() {
  prefetchOnce("help-page", () => import("../pages/HelpPage"))
}

export function prefetchRoutePath(path: string) {
  if (path === "/dashboard" || path.startsWith("/dashboard/")) {
    prefetchDashboardPage()
    if (path === "/dashboard/energy") prefetchDashboardEnergyTab()
    if (path === "/dashboard/space-utilisation") prefetchDashboardSpaceTab()
    return
  }
  if (path.startsWith("/floor-plan")) {
    prefetchFloorPlanPage()
    if (path.includes("/area-group/new")) prefetchCreateAreaGroupPage()
    return
  }
  if (path.startsWith("/settings")) {
    prefetchSettingsPage()
    return
  }
  if (path.startsWith("/workspace")) {
    prefetchWorkspacePage()
    return
  }
  if (path.startsWith("/schedules")) {
    prefetchSchedulesPage()
    if (path === "/schedules/new") prefetchCreateSchedulePage()
    if (path.startsWith("/schedules/edit/")) prefetchEditSchedulePage()
    return
  }
  if (path.startsWith("/quick-controls")) {
    prefetchQuickControlsPage()
    if (path === "/quick-controls/new") prefetchCreateQuickControlPage()
    if (path.startsWith("/quick-controls/edit/")) prefetchEditQuickControlPage()
    return
  }
  if (path.startsWith("/activity-report")) {
    prefetchActivityReportPage()
    return
  }
  if (path.startsWith("/help")) {
    prefetchHelpPage()
  }
}
