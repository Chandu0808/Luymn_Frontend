import { useRef, useState, type ReactNode } from "react"
import { createPortal } from "react-dom"

interface FloorPlanIconTooltipProps {
  label: string
  children: ReactNode
}

export function FloorPlanIconTooltip({ label, children }: FloorPlanIconTooltipProps) {
  const anchorRef = useRef<HTMLSpanElement>(null)
  const [isVisible, setIsVisible] = useState(false)
  const [position, setPosition] = useState({ top: 0, left: 0 })

  const updatePosition = () => {
    const anchor = anchorRef.current
    if (!anchor) return

    const rect = anchor.getBoundingClientRect()
    setPosition({
      top: rect.top,
      left: rect.left + rect.width / 2,
    })
  }

  const showTooltip = () => {
    updatePosition()
    setIsVisible(true)
  }

  const hideTooltip = () => {
    setIsVisible(false)
  }

  return (
    <>
      <span
        ref={anchorRef}
        className="floor-plan-area-panel__icon-tooltip-wrap"
        onMouseEnter={showTooltip}
        onMouseLeave={hideTooltip}
        onFocus={showTooltip}
        onBlur={hideTooltip}
      >
        {children}
      </span>
      {isVisible
        ? createPortal(
            <span
              className="floor-plan-area-panel__tooltip-floating"
              style={{ top: position.top, left: position.left }}
              role="tooltip"
            >
              {label}
            </span>,
            document.body,
          )
        : null}
    </>
  )
}
