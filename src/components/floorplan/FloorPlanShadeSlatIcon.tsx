const SLAT_COUNT = 6

interface FloorPlanShadeSlatIconProps {
  level: number
}

export function FloorPlanShadeSlatIcon({ level }: FloorPlanShadeSlatIconProps) {
  const openFraction = Math.max(0, Math.min(100, level)) / 100

  return (
    <div className="floor-plan-area-panel__shade-icon" aria-hidden="true">
      <span className="floor-plan-area-panel__shade-icon-rail floor-plan-area-panel__shade-icon-rail--left" />
      <span className="floor-plan-area-panel__shade-icon-rail floor-plan-area-panel__shade-icon-rail--right" />
      <span className="floor-plan-area-panel__shade-icon-headrail" />
      <div className="floor-plan-area-panel__shade-icon-slats">
        {Array.from({ length: SLAT_COUNT }, (_, index) => {
          const slatPosition = (index + 1) / SLAT_COUNT
          const isOpen = slatPosition > 1 - openFraction
          return (
            <span
              key={index}
              className="floor-plan-area-panel__shade-icon-slat"
              data-open={isOpen ? "true" : "false"}
            />
          )
        })}
      </div>
    </div>
  )
}
