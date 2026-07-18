import type { DonutSegment } from "../../../types/energy"

interface DonutChartProps {
  segments: DonutSegment[]
  centerLabel: string
  centerSubLabel?: string
  size?: number
  variant?: "default" | "strategy" | "areaGroups"
}

function parseCenterPercent(label: string): { value: string; suffix: string } {
  const match = label.trim().match(/^([\d.]+)\s*(%)?$/)
  if (!match) return { value: label, suffix: "" }
  return { value: match[1], suffix: match[2] ?? "%" }
}

function formatSegmentValue(value: number): string {
  if (Number.isInteger(value) || Math.abs(value - Math.round(value)) < 0.05) {
    return value.toFixed(1)
  }
  return value.toFixed(2)
}

function formatSegmentPercentage(percentage: number, variant: DonutChartProps["variant"]): string {
  if (variant === "areaGroups") {
    return `${percentage.toFixed(2)}%`
  }
  return `${percentage.toFixed(0)}%`
}

export function DonutChart({
  segments,
  centerLabel,
  centerSubLabel,
  size,
  variant = "default",
}: DonutChartProps) {
  const isStrategy = variant === "strategy"
  const isAreaGroups = variant === "areaGroups"
  const isStyledVariant = isStrategy || isAreaGroups
  const chartSize = size ?? (isStyledVariant ? 176 : 140)
  const strokeWidth = isStyledVariant ? 11 : 18
  const radius = (chartSize - strokeWidth) / 2
  const circumference = 2 * Math.PI * radius
  const chartSegments = isStrategy
    ? segments.filter((segment) => segment.percentage > 0)
    : segments
  const total = chartSegments.reduce((sum, segment) => sum + segment.percentage, 0)
  let offset = 0
  const centerParts = parseCenterPercent(centerLabel)

  return (
    <div
      className={
        isAreaGroups
          ? "grid w-fit max-w-full grid-cols-[176px_minmax(0,15.5rem)] items-start gap-6"
          : isStyledVariant
            ? "grid grid-cols-[176px_minmax(0,1fr)] items-start gap-6"
            : "flex items-center gap-6"
      }
    >
      <div
        className={`relative shrink-0 ${isStyledVariant ? "justify-self-center" : ""}`}
        style={{ width: chartSize, height: chartSize }}
      >
        <svg width={chartSize} height={chartSize} className="-rotate-90">
          <circle
            cx={chartSize / 2}
            cy={chartSize / 2}
            r={radius}
            fill="none"
            stroke="#F3F4F6"
            strokeWidth={strokeWidth}
          />
          {chartSegments.map((segment) => {
            const length = total > 0 ? (segment.percentage / total) * circumference : 0
            const dasharray = `${length} ${circumference - length}`
            const circle = (
              <circle
                key={segment.label}
                cx={chartSize / 2}
                cy={chartSize / 2}
                r={radius}
                fill="none"
                stroke={segment.color}
                strokeWidth={strokeWidth}
                strokeDasharray={dasharray}
                strokeDashoffset={-offset}
                strokeLinecap="butt"
              />
            )
            offset += length
            return circle
          })}
        </svg>
        <div className="absolute inset-0 flex flex-col items-center justify-center text-center">
          {isStrategy ? (
            <div className="flex items-baseline justify-center">
              <span className="font-semibold leading-none text-[#111827] text-[1.75rem]">
                {centerParts.value}
              </span>
              {centerParts.suffix ? (
                <span className="ml-0.5 font-medium text-[#9CA3AF] text-[0.9375rem] leading-none">
                  {centerParts.suffix}
                </span>
              ) : null}
            </div>
          ) : (
            <span
              className={
                isAreaGroups
                  ? "font-semibold leading-none text-[#111827] text-[1.75rem]"
                  : "text-2xl font-semibold text-[#111827]"
              }
            >
              {centerLabel}
            </span>
          )}
          {centerSubLabel && (
            <span className="text-[10px] uppercase tracking-wide text-[#9CA3AF]">
              {centerSubLabel}
            </span>
          )}
        </div>
      </div>

      {isStrategy ? (
        <div className="min-w-0 w-full max-w-[15.5rem] rounded-[0.625rem] border border-[#E5E7EB] bg-white shadow-[0_1px_2px_rgba(15,23,42,0.04)]">
          {segments.map((segment, index) => (
            <div
              key={segment.label}
              className={`flex items-start justify-between gap-3 px-3.5 py-2.5 ${
                index < segments.length - 1 ? "border-b border-[#F3F4F6]" : ""
              }`}
            >
              <div className="flex min-w-0 items-start gap-2">
                <span
                  className="mt-1 h-2 w-2 shrink-0 rounded-full"
                  style={{ backgroundColor: segment.color }}
                />
                <div className="min-w-0">
                  <p className="font-semibold leading-none text-[#111827] text-[0.8125rem]">
                    {segment.label}
                  </p>
                  <p className="mt-1 font-normal leading-none text-[#9CA3AF] text-[0.6875rem]">
                    {formatSegmentValue(segment.value)} {segment.unit ?? "kWh"}
                  </p>
                </div>
              </div>
              <span className="shrink-0 font-semibold leading-none text-[#111827] text-[0.8125rem]">
                {formatSegmentPercentage(segment.percentage, variant)}
              </span>
            </div>
          ))}
        </div>
      ) : isAreaGroups ? (
        <div className="energy-area-group-list min-w-0 w-full">
          {segments.map((segment, index) => (
            <div
              key={segment.label}
              className={`flex items-start gap-3 py-2.5 ${
                index < segments.length - 1 ? "border-b border-[#F3F4F6]" : ""
              }`}
            >
              <div className="flex min-w-0 flex-1 items-start gap-2.5">
                <span
                  className="mt-1.5 h-2 w-2 shrink-0 rounded-full"
                  style={{ backgroundColor: segment.color }}
                />
                <p className="min-w-0 font-semibold leading-snug text-[#111827] text-[0.8125rem]">
                  {segment.label}
                </p>
              </div>
              <div className="flex shrink-0 items-baseline gap-2 text-right">
                <span className="font-semibold leading-none text-[#111827] text-[0.8125rem]">
                  {formatSegmentValue(segment.value)} {segment.unit ?? "kWh"}
                </span>
                <span className="font-normal leading-none text-[#9CA3AF] text-[0.75rem]">
                  {formatSegmentPercentage(segment.percentage, variant)}
                </span>
              </div>
            </div>
          ))}
        </div>
      ) : (
        <div className="min-w-0 flex-1 space-y-3">
          {segments.map((segment) => (
            <div key={segment.label} className="flex items-start justify-between gap-3">
              <div className="flex min-w-0 items-start gap-2">
                <span
                  className="mt-1 h-2.5 w-2.5 shrink-0 rounded-full"
                  style={{ backgroundColor: segment.color }}
                />
                <span className="text-sm text-[#374151]">{segment.label}</span>
              </div>
              <div className="shrink-0 text-right text-sm">
                <p className="font-medium text-[#111827]">
                  {formatSegmentValue(segment.value)} {segment.unit ?? "kWh"}
                </p>
                <p className="text-xs text-[#9CA3AF]">
                  {formatSegmentPercentage(segment.percentage, variant)}
                </p>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  )
}
