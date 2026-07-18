import type { SpacePeakMinData } from "../../../types/space"

interface SpacePeakMinWidgetProps {
  data: SpacePeakMinData
}

function formatValue(value: number | null): string {
  if (value === null) return "—"
  if (value % 1 === 0) return String(value)
  return value.toFixed(2).replace(/\.?0+$/, "")
}

function PeakMinMetric({
  label,
  value,
  time,
}: {
  label: string
  value: number | null
  time?: string | null
}) {
  return (
    <div className="flex flex-1 flex-col items-center text-center">
      <p className="text-[0.6875rem] font-bold uppercase tracking-[0.04em] text-[#9CA3AF]">
        {label}
      </p>
      {time ? (
        <p className="mt-1 text-xs text-[#6B7280]">{time}</p>
      ) : (
        <span className="mt-1 block h-4" aria-hidden="true" />
      )}
      <p className="mt-2 text-[2rem] font-bold leading-none text-[#111827]">{formatValue(value)}</p>
    </div>
  )
}

export function SpacePeakMinWidget({ data }: SpacePeakMinWidgetProps) {
  return (
    <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
      <PeakMinMetric label="Peak Occupancy" value={data.peak.value} time={data.peak.time} />
      <PeakMinMetric label="Avg Through the Week" value={data.average} />
      <PeakMinMetric label="Min Occupancy" value={data.min.value} time={data.min.time} />
    </div>
  )
}
