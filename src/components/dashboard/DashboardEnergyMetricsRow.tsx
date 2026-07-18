import type { ReactNode } from "react"
import { Leaf, Zap } from "lucide-react"
import { carbonMetric, energyMetric } from "../../data/dashboardMockData"
import { dashboardTokens } from "../../styles/dashboardTokens"
import { CircularProgress } from "./CircularProgress"

interface MetricCardProps {
  title: string
  percent: number
  color: string
  icon: ReactNode
  footer: ReactNode
}

function MetricCard({ title, percent, color, icon, footer }: MetricCardProps) {
  const { colors } = dashboardTokens

  return (
    <div className="dashboard-card flex flex-col p-5">
      <div className="mb-4 flex items-start justify-between gap-3">
        <p className="text-sm font-medium" style={{ color: colors.heading }}>
          {title}
        </p>
        <div
          className="flex h-9 w-9 items-center justify-center rounded-xl"
          style={{ backgroundColor: `${color}18`, color }}
        >
          {icon}
        </div>
      </div>

      <div className="flex flex-1 flex-col items-center justify-center py-2">
        <CircularProgress percent={percent} color={color} />
      </div>

      <div className="mt-4 space-y-1 text-center text-sm">{footer}</div>
    </div>
  )
}

export function DashboardEnergyMetricsRow() {
  const { colors } = dashboardTokens

  return (
    <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
      <MetricCard
        title={energyMetric.title}
        percent={energyMetric.percent}
        color={energyMetric.color}
        icon={<Zap size={18} />}
        footer={
          <>
            <p style={{ color: colors.subtitle }}>
              Saved:{" "}
              <span className="font-semibold" style={{ color: colors.heading }}>
                {energyMetric.saved.value} {energyMetric.saved.unit}
              </span>
            </p>
            <p style={{ color: colors.subtitle }}>
              Using:{" "}
              <span className="font-semibold" style={{ color: colors.heading }}>
                {energyMetric.using.value} {energyMetric.using.unit}
              </span>
            </p>
          </>
        }
      />

      <MetricCard
        title={carbonMetric.title}
        percent={carbonMetric.percent}
        color={carbonMetric.color}
        icon={<Leaf size={18} />}
        footer={
          <>
            <p style={{ color: colors.subtitle }}>
              Saved:{" "}
              <span className="font-semibold" style={{ color: colors.heading }}>
                {carbonMetric.saved.value} {carbonMetric.saved.unit}
              </span>
            </p>
            <p style={{ color: colors.subtitle }}>
              Emitted:{" "}
              <span className="font-semibold" style={{ color: colors.heading }}>
                {carbonMetric.emitted.value} {carbonMetric.emitted.unit}
              </span>
            </p>
          </>
        }
      />
    </div>
  )
}
