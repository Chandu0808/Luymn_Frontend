import type { SpaceAreaItem } from "../../../types/space"

const BAR_COLORS = ["#7C3AED", "#F97316", "#14B8A6", "#6366F1", "#EC4899", "#0EA5E9", "#A855F7"]

interface SpaceUtilizationByAreaListProps {
  areas: SpaceAreaItem[]
}

function formatPercent(value: number): string {
  if (value % 1 === 0) return `${value}%`
  return `${value.toFixed(2).replace(/\.?0+$/, "")}%`
}

export function SpaceUtilizationByAreaList({ areas }: SpaceUtilizationByAreaListProps) {
  if (areas.length === 0) {
    return <p className="py-8 text-center text-sm text-[#9CA3AF]">No area utilisation data available</p>
  }

  const maxPercent = Math.max(...areas.map((area) => area.percent), 1)

  return (
    <div className="space-area-list">
      <div className="space-area-list__items space-y-3">
        {areas.map((area, index) => {
          const widthPercent = Math.max((area.percent / maxPercent) * 100, 4)
          const color = BAR_COLORS[index % BAR_COLORS.length]

          return (
            <div key={`${area.rank}-${area.name}`} className="space-area-list__item space-y-1.5">
              <div className="flex items-center justify-between gap-3 text-xs">
                <span className="min-w-0 truncate font-medium text-[#374151]">
                  <span className="mr-2 text-[#9CA3AF]">{String(area.rank).padStart(2, "0")}</span>
                  {area.name}
                </span>
                <span className="shrink-0 font-semibold text-[#111827]">
                  {formatPercent(area.percent)}
                </span>
              </div>
              <div className="h-2 rounded-full bg-[#F3F4F6]">
                <div
                  className="h-2 rounded-full transition-all"
                  style={{ width: `${widthPercent}%`, backgroundColor: color }}
                />
              </div>
            </div>
          )
        })}
      </div>
    </div>
  )
}
