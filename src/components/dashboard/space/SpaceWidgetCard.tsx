import type { ReactNode } from "react"
import { dashboardTokens } from "../../../styles/dashboardTokens"

interface SpaceWidgetCardProps {
  title: string
  subtitle?: string
  action?: ReactNode
  children: ReactNode
  compact?: boolean
}

export function SpaceWidgetCard({
  title,
  subtitle,
  action,
  children,
  compact = false,
}: SpaceWidgetCardProps) {
  const { colors } = dashboardTokens

  return (
    <div className={`dashboard-card ${compact ? "p-4" : "p-5"}`}>
      <div className={`flex items-start justify-between gap-3 ${compact ? "mb-3" : "mb-4"}`}>
        <div>
          <h2 className="text-base font-semibold" style={{ color: colors.heading }}>
            {title}
          </h2>
          {subtitle && (
            <p className="mt-1 text-xs" style={{ color: colors.subtitle }}>
              {subtitle}
            </p>
          )}
        </div>
        {action ? <div className="shrink-0">{action}</div> : null}
      </div>
      {children}
    </div>
  )
}
