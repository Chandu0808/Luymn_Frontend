import { useId } from "react"

export interface RingGradientStop {
  offset: string
  color: string
}

export interface RingGradientVector {
  x1: string
  y1: string
  x2: string
  y2: string
}

interface CircularProgressProps {
  percent: number
  color: string
  percentColor?: string
  size?: number
  strokeWidth?: number
  gradient?: RingGradientStop[]
  gradientVector?: RingGradientVector
}

export function CircularProgress({
  percent,
  color,
  percentColor = "#6B7280",
  size = 120,
  strokeWidth = 10,
  gradient,
  gradientVector = { x1: "0%", y1: "0%", x2: "100%", y2: "100%" },
}: CircularProgressProps) {
  const gradientId = useId().replace(/:/g, "")
  const radius = (size - strokeWidth) / 2
  const circumference = 2 * Math.PI * radius
  const offset = circumference - (percent / 100) * circumference
  const stroke = gradient?.length ? `url(#${gradientId})` : color

  return (
    <div
      className="metric-card__gauge relative inline-flex shrink-0 items-center justify-center"
      style={{ width: size, height: size }}
    >
      <svg width={size} height={size} className="-rotate-90">
        {gradient && gradient.length > 0 && (
          <defs>
            <linearGradient
              id={gradientId}
              x1={gradientVector.x1}
              y1={gradientVector.y1}
              x2={gradientVector.x2}
              y2={gradientVector.y2}
            >
              {gradient.map((stop) => (
                <stop key={stop.offset} offset={stop.offset} stopColor={stop.color} />
              ))}
            </linearGradient>
          </defs>
        )}
        <circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          fill="none"
          stroke="#E8EBF0"
          strokeWidth={strokeWidth}
        />
        <circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          fill="none"
          stroke={stroke}
          strokeWidth={strokeWidth}
          strokeLinecap="round"
          strokeDasharray={circumference}
          strokeDashoffset={offset}
        />
      </svg>
      <span
        className="metric-card__gauge-value absolute"
        style={{ color: percentColor, fontFamily: "Inter, sans-serif" }}
      >
        {percent}%
      </span>
    </div>
  )
}
