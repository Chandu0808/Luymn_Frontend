interface TriggerScheduleDialogProps {
  open: boolean
  isTriggering?: boolean
  onClose: () => void
  onConfirm: () => void
}

export function TriggerScheduleDialog({
  open,
  isTriggering = false,
  onClose,
  onConfirm,
}: TriggerScheduleDialogProps) {
  if (!open) return null

  return (
    <div className="floor-dialog__backdrop" role="presentation" onClick={onClose}>
      <div
        className="floor-dialog"
        role="dialog"
        aria-modal="true"
        aria-labelledby="trigger-schedule-dialog-title"
        onClick={(event) => event.stopPropagation()}
      >
        <h2 id="trigger-schedule-dialog-title" className="floor-dialog__title">
          Trigger Schedule
        </h2>
        <p className="floor-dialog__message">
          Trigger this schedule now? This schedule will be triggered immediately and may affect
          active lighting or occupancy states.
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
