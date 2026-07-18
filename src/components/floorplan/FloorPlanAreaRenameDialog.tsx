import { X } from "lucide-react"
import { useEffect, useState, type FormEvent } from "react"
import { createPortal } from "react-dom"
import { validateAreaName } from "../../lib/areaRename"

interface FloorPlanAreaRenameDialogProps {
  open: boolean
  areaName: string
  isSubmitting?: boolean
  error?: string | null
  onClose: () => void
  onSave: (newName: string) => void
}

export function FloorPlanAreaRenameDialog({
  open,
  areaName,
  isSubmitting = false,
  error = null,
  onClose,
  onSave,
}: FloorPlanAreaRenameDialogProps) {
  const [draftName, setDraftName] = useState(areaName)
  const [localError, setLocalError] = useState<string | null>(null)

  useEffect(() => {
    if (open) {
      setDraftName(areaName)
      setLocalError(null)
    }
  }, [areaName, open])

  if (!open) return null

  const trimmedName = draftName.trim()
  const validationError = validateAreaName(draftName)
  const displayError = error ?? localError
  const canSave =
    !validationError && trimmedName.length > 0 && trimmedName !== areaName.trim()

  const handleClose = () => {
    if (isSubmitting) return
    onClose()
  }

  const handleSubmit = (event: FormEvent) => {
    event.preventDefault()
    const nextError = validateAreaName(draftName)
    if (nextError) {
      setLocalError(nextError)
      return
    }
    if (!canSave || isSubmitting) return
    setLocalError(null)
    onSave(trimmedName)
  }

  return createPortal(
    <div
      className="floor-dialog__backdrop floor-dialog__backdrop--stacked"
      role="presentation"
      onClick={handleClose}
    >
      <div
        className="floor-dialog floor-plan-area-rename-dialog"
        role="dialog"
        aria-modal="true"
        aria-labelledby="area-rename-title"
        onClick={(event) => event.stopPropagation()}
      >
        <div className="floor-dialog__header-row">
          <h2 id="area-rename-title" className="floor-dialog__title">
            Rename area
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

        <form onSubmit={handleSubmit}>
          {displayError ? (
            <p className="floor-plan-area-rename-dialog__error" role="alert">
              {displayError}
            </p>
          ) : (
            <p className="floor-plan-area-rename-dialog__hint">
              Names are saved on the Lutron processor first, then in the database.
            </p>
          )}

          <label className="floor-plan-area-rename-dialog__field" htmlFor="area-rename-input">
            <span className="floor-plan-area-rename-dialog__label">Area name</span>
            <input
              id="area-rename-input"
              type="text"
              className="floor-plan-area-rename-dialog__input"
              value={draftName}
              onChange={(event) => {
                setDraftName(event.target.value)
                if (localError) setLocalError(null)
              }}
              disabled={isSubmitting}
              autoFocus
              maxLength={512}
            />
          </label>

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
              type="submit"
              className="floor-dialog__confirm"
              disabled={isSubmitting || !canSave}
            >
              {isSubmitting ? "Saving..." : "Save Changes"}
            </button>
          </div>
        </form>
      </div>
    </div>,
    document.body,
  )
}
