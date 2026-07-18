import { Check, X } from "lucide-react"
import { createPortal } from "react-dom"

interface FloorPlanAreaApplySuccessToastProps {
  open: boolean
  variant?: "control" | "configuration" | "location" | "occupancy"
  onClose: () => void
}

export function FloorPlanAreaApplySuccessToast({
  open,
  variant = "control",
  onClose,
}: FloorPlanAreaApplySuccessToastProps) {
  if (!open) return null

  const title =
    variant === "occupancy"
      ? "Occupancy Settings Updated!"
      : variant === "location"
        ? "Location Added Successfully!"
        : variant === "configuration"
          ? "Area Configuration Updated!"
          : "Area Controls Updated!"
  const message =
    variant === "occupancy"
      ? "Changes applied successfully."
      : variant === "location"
        ? "The selected areas are now part of this area group."
        : variant === "configuration"
          ? "Changes have been applied successfully."
          : "The settings have been applied successfully."

  return createPortal(
    <div
      className={`floor-plan-area-success-toast${
        variant === "location" || variant === "occupancy"
          ? " floor-plan-area-success-toast--location"
          : ""
      }`}
      role="status"
      aria-live="polite"
      aria-atomic="true"
    >
      <div className="floor-plan-area-success-toast__icon" aria-hidden="true">
        <Check size={18} strokeWidth={2.5} />
      </div>
      <div className="floor-plan-area-success-toast__content">
        <p className="floor-plan-area-success-toast__title">{title}</p>
        <p className="floor-plan-area-success-toast__message">{message}</p>
      </div>
      <button
        type="button"
        className="floor-plan-area-success-toast__close"
        onClick={onClose}
        aria-label="Dismiss notification"
      >
        <X size={16} strokeWidth={2} />
      </button>
    </div>,
    document.body,
  )
}
