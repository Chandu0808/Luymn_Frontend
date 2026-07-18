interface DeleteFloorDialogProps {
  open: boolean
  floorName: string
  isDeleting?: boolean
  onClose: () => void
  onConfirm: () => void
}

export function DeleteFloorDialog({
  open,
  floorName,
  isDeleting = false,
  onClose,
  onConfirm,
}: DeleteFloorDialogProps) {
  if (!open) return null

  return (
    <div className="floor-dialog__backdrop" role="presentation" onClick={onClose}>
      <div
        className="floor-dialog"
        role="dialog"
        aria-modal="true"
        aria-labelledby="delete-floor-dialog-title"
        onClick={(event) => event.stopPropagation()}
      >
        <h2 id="delete-floor-dialog-title" className="floor-dialog__title">
          Delete Floor
        </h2>
        <p className="floor-dialog__message">
          Are you sure you want to delete floor &apos;{floorName}&apos;?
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
            {isDeleting ? "Deleting..." : "Delete"}
          </button>
        </div>
      </div>
    </div>
  )
}
