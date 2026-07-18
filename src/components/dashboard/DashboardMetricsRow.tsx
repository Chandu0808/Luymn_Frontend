import { useEffect, useState } from "react"
import type { ReactNode } from "react"
import { Leaf, LayoutGrid, Zap } from "lucide-react"
import { fetchOverviewSpaceUtilizationPercent } from "../../api/dashboard"
import { fetchUnifiedEnergyData, mapUnifiedEnergyToTodayMetric } from "../../api/energy"
import { useDashboardTab } from "../../contexts/DashboardTabContext"
import { getDefaultPeriod } from "../../lib/energyPeriod"
import {
  carbonMetric,
  energyMetric,
  spaceMetric,
} from "../../data/dashboardMockData"
import type { TodayEnergyMetric } from "../../types/energy"
import type { RingGradientStop, RingGradientVector } from "./CircularProgress"
import { CircularProgress } from "./CircularProgress"

type MetricVariant = "energy" | "carbon" | "space"

interface MetricCardProps {
  variant: MetricVariant
  title: string
  titleColor: string
  percent: number
  ringColor: string
  percentColor: string
  iconBg: string
  icon: ReactNode
  sideContent: ReactNode
  ringGradient?: RingGradientStop[]
  ringGradientVector?: RingGradientVector
  onClick?: () => void
}

function MetricCard({
  variant,
  title,
  titleColor,
  percent,
  ringColor,
  percentColor,
  iconBg,
  icon,
  sideContent,
  ringGradient,
  ringGradientVector,
  onClick,
}: MetricCardProps) {
  const className = `metric-card metric-card--${variant}${onClick ? " metric-card--clickable" : ""}`

  if (onClick) {
    return (
      <button type="button" className={className} onClick={onClick}>
        <div className="metric-card__header">
          <p className="metric-card__title" style={{ color: titleColor }}>
            {title}
          </p>
          <div className="metric-card__icon" style={{ backgroundColor: iconBg }}>
            {icon}
          </div>
        </div>

        <div className="metric-card__body">
          <CircularProgress
            percent={percent}
            color={ringColor}
            percentColor={percentColor}
            size={92}
            strokeWidth={8}
            gradient={ringGradient}
            gradientVector={ringGradientVector}
          />
          <div className="metric-card__side">{sideContent}</div>
        </div>
      </button>
    )
  }

  return (
    <div className={className}>
      <div className="metric-card__header">
        <p className="metric-card__title" style={{ color: titleColor }}>
          {title}
        </p>
        <div className="metric-card__icon" style={{ backgroundColor: iconBg }}>
          {icon}
        </div>
      </div>

      <div className="metric-card__body">
        <CircularProgress
          percent={percent}
          color={ringColor}
          percentColor={percentColor}
          size={92}
          strokeWidth={8}
          gradient={ringGradient}
          gradientVector={ringGradientVector}
        />
        <div className="metric-card__side">{sideContent}</div>
      </div>
    </div>
  )
}

function StatBlock({
  label,
  value,
  unit,
  accent = false,
  accentColor,
}: {
  label: string
  value: string
  unit: string
  accent?: boolean
  accentColor?: string
}) {
  return (
    <div className="metric-card__stat">
      <span className="metric-card__stat-label">{label}</span>
      <div className="metric-card__stat-value-row">
        <span
          className={`metric-card__stat-number${accent ? " metric-card__stat-number--accent" : " metric-card__stat-number--secondary"}`}
          style={accent && accentColor ? { color: accentColor } : undefined}
        >
          {value}
        </span>
        <span className="metric-card__stat-unit">{unit}</span>
      </div>
    </div>
  )
}

export function DashboardMetricsRow({
  useExternalEnergy = false,
  useExternalSpace = false,
  externalTodayEnergy = null,
  externalSpacePercent = null,
  externalEnergyLoading = false,
  externalSpaceLoading = false,
}: {
  useExternalEnergy?: boolean
  useExternalSpace?: boolean
  externalTodayEnergy?: TodayEnergyMetric | null
  externalSpacePercent?: number | null
  externalEnergyLoading?: boolean
  externalSpaceLoading?: boolean
} = {}) {
  const { setActiveTab } = useDashboardTab()
  const [todayEnergy, setTodayEnergy] = useState<TodayEnergyMetric | null>(null)
  const [spacePercent, setSpacePercent] = useState<number | null>(null)

  useEffect(() => {
    if (useExternalEnergy) return

    let cancelled = false

    fetchUnifiedEnergyData(getDefaultPeriod("this_day"))
      .then((series) => {
        if (!cancelled) {
          setTodayEnergy(mapUnifiedEnergyToTodayMetric(series))
        }
      })
      .catch(() => {
        if (!cancelled) {
          setTodayEnergy(null)
        }
      })

    return () => {
      cancelled = true
    }
  }, [useExternalEnergy])

  useEffect(() => {
    if (useExternalSpace) return

    let cancelled = false

    fetchOverviewSpaceUtilizationPercent(getDefaultPeriod("this_day"))
      .then((percent) => {
        if (!cancelled) {
          setSpacePercent(percent)
        }
      })
      .catch(() => {
        if (!cancelled) {
          setSpacePercent(null)
        }
      })

    return () => {
      cancelled = true
    }
  }, [useExternalSpace])

  const resolvedTodayEnergy = useExternalEnergy ? externalTodayEnergy : todayEnergy
  const resolvedSpacePercent = useExternalSpace ? externalSpacePercent : spacePercent
  const energyStillLoading = useExternalEnergy ? externalEnergyLoading : false
  const spaceStillLoading = useExternalSpace ? externalSpaceLoading : false

  const energyPercent = resolvedTodayEnergy?.percent ?? 0
  const energySavedValue =
    energyStillLoading ? "—" : resolvedTodayEnergy !== null ? resolvedTodayEnergy.saved.toFixed(1) : "—"
  const energyUsingValue =
    energyStillLoading ? "—" : resolvedTodayEnergy !== null ? resolvedTodayEnergy.using.toFixed(1) : "—"
  const energyUnit = resolvedTodayEnergy?.unit ?? energyMetric.saved.unit
  const spaceUtilizationPercent = spaceStillLoading ? 0 : (resolvedSpacePercent ?? 0)

  return (
    <div className="metric-card-row">
      <MetricCard
        variant="energy"
        title={energyMetric.title}
        titleColor={energyMetric.titleColor}
        percent={energyPercent}
        ringColor={energyMetric.color}
        percentColor={energyMetric.percentColor}
        iconBg={energyMetric.iconBg}
        ringGradient={energyMetric.ringGradient}
        icon={<Zap size={14} strokeWidth={2} color={energyMetric.iconColor} fill="none" />}
        onClick={() => setActiveTab("Energy")}
        sideContent={
          <div className="metric-card__stats-row">
            <StatBlock
              label="Saved"
              value={energySavedValue}
              unit={energyUnit}
              accent
              accentColor={energyMetric.accentColor}
            />
            <StatBlock
              label="Using"
              value={energyUsingValue}
              unit={energyUnit}
            />
          </div>
        }
      />

      <MetricCard
        variant="carbon"
        title={carbonMetric.title}
        titleColor={carbonMetric.titleColor}
        percent={carbonMetric.percent}
        ringColor={carbonMetric.color}
        percentColor={carbonMetric.percentColor}
        iconBg={carbonMetric.iconBg}
        ringGradient={carbonMetric.ringGradient}
        ringGradientVector={carbonMetric.ringGradientVector}
        icon={<Leaf size={14} strokeWidth={2} color={carbonMetric.iconColor} fill="none" />}
        sideContent={
          <div className="metric-card__stats-row">
            <StatBlock
              label="Saved"
              value={carbonMetric.saved.value}
              unit={carbonMetric.saved.unit}
              accent
              accentColor={carbonMetric.accentColor}
            />
            <StatBlock
              label="Emitted"
              value={carbonMetric.emitted.value}
              unit={carbonMetric.emitted.unit}
            />
          </div>
        }
      />

      <MetricCard
        variant="space"
        title={spaceMetric.title}
        titleColor={spaceMetric.titleColor}
        percent={spaceUtilizationPercent}
        ringColor={spaceMetric.color}
        percentColor={spaceMetric.percentColor}
        iconBg={spaceMetric.iconBg}
        ringGradient={spaceMetric.ringGradient}
        ringGradientVector={spaceMetric.ringGradientVector}
        icon={<LayoutGrid size={14} strokeWidth={2} color={spaceMetric.iconColor} fill="none" />}
        onClick={() => setActiveTab("Space Utilisation")}
        sideContent={
          <p className="metric-card__description">{spaceMetric.description}</p>
        }
      />
    </div>
  )
}
