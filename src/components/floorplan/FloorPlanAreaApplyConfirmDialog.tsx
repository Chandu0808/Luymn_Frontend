import { X } from "lucide-react"
import { createPortal } from "react-dom"

interface FloorPlanAreaApplyConfirmDialogProps {
  open: boolean
  isSubmitting?: boolean
  canConfirm?: boolean
  onClose: () => void
  onConfirm: () => void
}

export function FloorPlanAreaApplyConfirmDialog({
  open,
  isSubmitting = false,
  canConfirm = true,
  onClose,
  onConfirm,
}: FloorPlanAreaApplyConfirmDialogProps) {
  if (!open) return null

  const handleClose = () => {
    if (isSubmitting) return
    onClose()
  }

  return createPortal(
    <div className="floor-dialog__backdrop" role="presentation" onClick={handleClose}>
      <div
        className="floor-dialog floor-plan-area-confirm-dialog"
        role="dialog"
        aria-modal="true"
        aria-labelledby="area-control-confirm-title"
        onClick={(event) => event.stopPropagation()}
      >
        <div className="floor-dialog__header-row">
          <h2 id="area-control-confirm-title" className="floor-dialog__title">
            Confirm Area Control Changes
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
        <p className="floor-dialog__message floor-dialog__message--left floor-plan-area-confirm-dialog__message">
          <strong>Apply Area Control Changes?</strong> The selected control changes will now be
          applied to this area.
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
            disabled={isSubmitting || !canConfirm}
          >
            {isSubmitting ? "Applying..." : "Confirm"}
          </button>
        </div>
      </div>
    </div>,
    document.body,
  )
}
