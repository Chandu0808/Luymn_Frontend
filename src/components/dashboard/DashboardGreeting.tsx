import { SlidersHorizontal } from "lucide-react"
import { getStoredSession } from "../../lib/authSession"
import { normalizeRole } from "../../lib/permissions"
import { useDashboardGreetingStats } from "../../hooks/useDashboardGreetingStats"
import type { DashboardGreetingStats } from "../../api/dashboard"
import { dashboardTokens } from "../../styles/dashboardTokens"

function getGreeting(): string {
  const hour = new Date().getHours()
  if (hour < 12) return "Good morning"
  if (hour < 17) return "Good afternoon"
  return "Good evening"
}

function getFirstName(fullName: string): string {
  return fullName.trim().split(/\s+/)[0] ?? fullName
}

function getGreetingDisplayName(name: string, role: string | undefined): string {
  if (normalizeRole(role ?? "") === "Superadmin") {
    return "Aivara"
  }
  return getFirstName(name)
}

export function DashboardGreeting({
  stats: externalStats,
  isLoading = false,
}: {
  stats?: DashboardGreetingStats | null
  isLoading?: boolean
} = {}) {
  const session = getStoredSession()
  const greetingName = getGreetingDisplayName(session?.name ?? "User", session?.role)
  const fetchedStats = useDashboardGreetingStats(externalStats === undefined)
  const stats = externalStats !== undefined ? externalStats : fetchedStats
  const { colors } = dashboardTokens

  const subtitle = isLoading
    ? "— floors · — sqft · — connected load"
    : stats
      ? `${stats.floorCount} floors · ${stats.sqftLabel} sqft · ${stats.connectedLoadLabel} connected load`
      : "— floors · — sqft · — connected load"

  return (
    <div className="flex flex-wrap items-end justify-between gap-4">
      <div>
        <h1
          className="text-3xl font-normal sm:text-4xl"
          style={{
            color: colors.heading,
            fontFamily: "Inter, sans-serif",
            letterSpacing: "-0.02em",
          }}
        >
          {getGreeting()},{" "}
          <span style={{ color: colors.headingAccent, fontWeight: 500 }}>{greetingName}</span>
        </h1>
        <p className="mt-2 text-sm" style={{ color: colors.subtitle }}>
          {subtitle}
        </p>
      </div>

      <button
        type="button"
        className="dashboard-card inline-flex items-center gap-2 px-4 py-2.5 text-sm font-medium"
        style={{ color: colors.heading }}
      >
        <SlidersHorizontal size={16} />
        Customise
      </button>
    </div>
  )
}
