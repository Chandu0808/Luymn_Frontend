export const DASHBOARD_TABS = [
  "Overview",
  "Energy",
  "Space Utilisation",
  "Alerts",
] as const

export type DashboardTab = (typeof DASHBOARD_TABS)[number]

export const DASHBOARD_TAB_PATHS: Record<DashboardTab, string> = {
  Overview: "/dashboard",
  Energy: "/dashboard/energy",
  "Space Utilisation": "/dashboard/space-utilisation",
  Alerts: "/dashboard/alerts",
}

export function getDashboardPathFromTab(tab: DashboardTab): string {
  return DASHBOARD_TAB_PATHS[tab]
}

export function getDashboardTabFromPath(pathname: string): DashboardTab | null {
  if (!isDashboardRoute(pathname)) return null
  if (pathname === "/dashboard/energy") return "Energy"
  if (pathname === "/dashboard/space-utilisation") return "Space Utilisation"
  if (pathname === "/dashboard/alerts") return "Alerts"
  return "Overview"
}

export function isDashboardRoute(pathname: string): boolean {
  return (
    pathname === "/dashboard" ||
    pathname === "/dashboard/energy" ||
    pathname === "/dashboard/space-utilisation" ||
    pathname === "/dashboard/alerts"
  )
}
