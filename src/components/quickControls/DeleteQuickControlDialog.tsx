interface DeleteQuickControlDialogProps {
  open: boolean
  controlName: string
  isDeleting?: boolean
  onClose: () => void
  onConfirm: () => void
}

export function DeleteQuickControlDialog({
  open,
  controlName,
  isDeleting = false,
  onClose,
  onConfirm,
}: DeleteQuickControlDialogProps) {
  if (!open) return null

  return (
    <div className="floor-dialog__backdrop" role="presentation" onClick={onClose}>
      <div
        className="floor-dialog"
        role="dialog"
        aria-modal="true"
        aria-labelledby="delete-quick-control-dialog-title"
        onClick={(event) => event.stopPropagation()}
      >
        <h2 id="delete-quick-control-dialog-title" className="floor-dialog__title">
          Delete Quick Control
        </h2>
        <p className="floor-dialog__message">
          Are you sure? This quick control will be permanently removed and will no longer be
          available for operational use.
        </p>
        <div className="floor-dialog__footer">
          <button
            type="button"
            className="floor-dialog__cancel"
            onClick={onClose}
            disabled={isDeleting}
          >
            Cancel
          </button>
          <button
            type="button"
            className="floor-dialog__confirm"
            onClick={onConfirm}
            disabled={isDeleting}
          >
            {isDeleting ? "Deleting..." : "Confirm"}
          </button>
        </div>
      </div>
    </div>
  )
}
