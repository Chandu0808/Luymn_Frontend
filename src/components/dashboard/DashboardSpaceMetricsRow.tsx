import { LayoutGrid } from "lucide-react"
import { spaceMetric } from "../../data/dashboardMockData"
import { dashboardTokens } from "../../styles/dashboardTokens"
import { CircularProgress } from "./CircularProgress"

interface DashboardSpaceMetricsRowProps {
  percent: number
}

export function DashboardSpaceMetricsRow({ percent }: DashboardSpaceMetricsRowProps) {
  const { colors } = dashboardTokens

  return (
    <div className="grid grid-cols-1 gap-4 md:max-w-md">
      <div className="dashboard-card flex flex-col p-5">
        <div className="mb-4 flex items-start justify-between gap-3">
          <p className="text-sm font-medium" style={{ color: colors.heading }}>
            {spaceMetric.title}
          </p>
          <div
            className="flex h-9 w-9 items-center justify-center rounded-xl"
            style={{ backgroundColor: `${spaceMetric.color}18`, color: spaceMetric.color }}
          >
            <LayoutGrid size={18} />
          </div>
        </div>

        <div className="flex flex-1 flex-col items-center justify-center py-2">
          <CircularProgress percent={percent} color={spaceMetric.color} />
        </div>

        <p className="mt-4 text-sm leading-relaxed" style={{ color: colors.subtitle }}>
          {spaceMetric.description}
        </p>
      </div>
    </div>
  )
}
