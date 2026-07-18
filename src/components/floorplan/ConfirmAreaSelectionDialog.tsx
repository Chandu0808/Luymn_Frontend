import { X } from "lucide-react"
import { createPortal } from "react-dom"

interface ConfirmAreaSelectionDialogProps {
  open: boolean
  floorName: string
  areaCount: number
  isSubmitting?: boolean
  onClose: () => void
  onConfirm: () => void
}

export function ConfirmAreaSelectionDialog({
  open,
  floorName,
  areaCount,
  isSubmitting = false,
  onClose,
  onConfirm,
}: ConfirmAreaSelectionDialogProps) {
  if (!open) return null

  const handleClose = () => {
    if (isSubmitting) return
    onClose()
  }

  return createPortal(
    <div
      className="floor-dialog__backdrop floor-dialog__backdrop--stacked"
      role="presentation"
      onClick={handleClose}
    >
      <div
        className="floor-dialog area-group-confirm-dialog"
        role="dialog"
        aria-modal="true"
        aria-labelledby="confirm-area-selection-title"
        onClick={(event) => event.stopPropagation()}
      >
        <div className="floor-dialog__header-row">
          <h2 id="confirm-area-selection-title" className="floor-dialog__title">
            Confirm Area Selection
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

        <p className="floor-dialog__message floor-dialog__message--left">
          The selected areas will be added to this area group.
        </p>

        <dl className="area-group-confirm-dialog__details">
          <div className="area-group-confirm-dialog__detail">
            <dt>Floor</dt>
            <dd>{floorName}</dd>
          </div>
          <div className="area-group-confirm-dialog__detail">
            <dt>Areas Selected</dt>
            <dd>{areaCount}</dd>
          </div>
        </dl>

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
            disabled={isSubmitting || areaCount === 0}
          >
            {isSubmitting ? "Adding..." : "Add Areas"}
          </button>
        </div>
      </div>
    </div>,
    document.body,
  )
}
