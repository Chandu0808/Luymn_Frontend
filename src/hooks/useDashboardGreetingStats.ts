import { useEffect, useState } from "react"
import {
  fetchDashboardGreetingStats,
  mapDashboardGreetingStats,
  type DashboardGreetingStats,
} from "../api/dashboard"
import { fetchFloorOptions } from "../api/floors"

const EMPTY_GREETING_STATS: DashboardGreetingStats = {
  floorCount: 0,
  sqftLabel: "—",
  connectedLoadLabel: "—",
}

export function useDashboardGreetingStats(enabled = true) {
  const [stats, setStats] = useState<DashboardGreetingStats | null>(null)

  useEffect(() => {
    if (!enabled) return

    let cancelled = false

    fetchDashboardGreetingStats()
      .then((result) => {
        if (!cancelled) setStats(result)
      })
      .catch(async () => {
        if (cancelled) return
        try {
          const floors = await fetchFloorOptions()
          setStats(mapDashboardGreetingStats(null, null, floors.length, null))
        } catch {
          setStats(EMPTY_GREETING_STATS)
        }
      })

    return () => {
      cancelled = true
    }
  }, [enabled])

  return stats
}
