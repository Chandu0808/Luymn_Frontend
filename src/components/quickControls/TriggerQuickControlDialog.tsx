interface TriggerQuickControlDialogProps {
  open: boolean
  isTriggering?: boolean
  onClose: () => void
  onConfirm: () => void
}

export function TriggerQuickControlDialog({
  open,
  isTriggering = false,
  onClose,
  onConfirm,
}: TriggerQuickControlDialogProps) {
  if (!open) return null

  return (
    <div className="floor-dialog__backdrop" role="presentation" onClick={onClose}>
      <div
        className="floor-dialog"
        role="dialog"
        aria-modal="true"
        aria-labelledby="trigger-quick-control-dialog-title"
        onClick={(event) => event.stopPropagation()}
      >
        <h2 id="trigger-quick-control-dialog-title" className="floor-dialog__title">
          Trigger Quick Control
        </h2>
        <p className="floor-dialog__message">
          Are you sure? The configured actions will be applied immediately across the selected
          areas.
        </p>
        <div className="floor-dialog__footer">
          <button
            type="button"
            className="floor-dialog__cancel"
            onClick={onClose}
            disabled={isTriggering}
          >
            Cancel
          </button>
          <button
            type="button"
            className="floor-dialog__confirm"
            onClick={onConfirm}
            disabled={isTriggering}
          >
            {isTriggering ? "Triggering..." : "Confirm"}
          </button>
        </div>
      </div>
    </div>
  )
}
