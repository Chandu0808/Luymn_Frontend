import { X } from "lucide-react"
import { createPortal } from "react-dom"

interface FloorPlanAreaConfigurationConfirmDialogProps {
  open: boolean
  isSubmitting?: boolean
  onClose: () => void
  onConfirm: () => void
}

export function FloorPlanAreaConfigurationConfirmDialog({
  open,
  isSubmitting = false,
  onClose,
  onConfirm,
}: FloorPlanAreaConfigurationConfirmDialogProps) {
  if (!open) return null

  const handleClose = () => {
    if (isSubmitting) return
    onClose()
  }

  return createPortal(
    <div className="floor-dialog__backdrop floor-dialog__backdrop--stacked" role="presentation" onClick={handleClose}>
      <div
        className="floor-dialog floor-plan-area-config-confirm-dialog"
        role="dialog"
        aria-modal="true"
        aria-labelledby="area-configuration-confirm-title"
        onClick={(event) => event.stopPropagation()}
      >
        <div className="floor-dialog__header-row">
          <h2 id="area-configuration-confirm-title" className="floor-dialog__title">
            Area Configuration
          </h2>
          <button
            type="button"
            className="processor-dialog__close"
            onClick={handleClose}
            disabled={isSubmitting}
            aria-label="Close"
          >
            <X size={18} strokeWidth={2} />
          </button>
        </div>
        <p className="floor-dialog__message floor-dialog__message--left floor-plan-area-config-confirm-dialog__message">
          <strong>Apply Area Configuration Changes?</strong> Updated settings will be applied and
          may affect lighting, occupancy, and automation behavior.
        </p>
        <div className="floor-dialog__footer">
          <button
            type="button"
            className="floor-dialog__cancel"
            onClick={handleClose}
            disabled={isSubmitting}
          >
            Cancel
          </button>
          <button
            type="button"
            className="floor-dialog__confirm"
            onClick={onConfirm}
            disabled={isSubmitting}
          >
            {isSubmitting ? "Applying..." : "Confirm"}
          </button>
        </div>
      </div>
    </div>,
    document.body,
  )
}
