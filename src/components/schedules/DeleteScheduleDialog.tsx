interface DeleteScheduleDialogProps {
  open: boolean
  scheduleName: string
  isDeleting?: boolean
  onClose: () => void
  onConfirm: () => void
}

export function DeleteScheduleDialog({
  open,
  scheduleName: _scheduleName,
  isDeleting = false,
  onClose,
  onConfirm,
}: DeleteScheduleDialogProps) {
  if (!open) return null
  void _scheduleName

  return (
    <div className="floor-dialog__backdrop" role="presentation" onClick={onClose}>
      <div
        className="floor-dialog"
        role="dialog"
        aria-modal="true"
        aria-labelledby="delete-schedule-dialog-title"
        onClick={(event) => event.stopPropagation()}
      >
        <h2 id="delete-schedule-dialog-title" className="floor-dialog__title">
          Delete Schedule
        </h2>
        <p className="floor-dialog__message">
          Remove This Schedule? This schedule and its automation settings will be permanently
          removed.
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
