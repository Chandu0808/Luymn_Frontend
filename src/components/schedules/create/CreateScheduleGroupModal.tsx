import { X } from "lucide-react"
import { createPortal } from "react-dom"

interface CreateScheduleGroupModalProps {
  open: boolean
  onClose: () => void
  onCreate: (name: string) => void
}

export function CreateScheduleGroupModal({
  open,
  onClose,
  onCreate,
}: CreateScheduleGroupModalProps) {
  if (!open) return null

  return createPortal(
    <div className="floor-dialog__backdrop" role="presentation" onClick={onClose}>
      <div
        className="floor-dialog schedule-create-modal"
        role="dialog"
        aria-modal="true"
        aria-labelledby="create-schedule-group-title"
        onClick={(event) => event.stopPropagation()}
      >
        <div className="floor-dialog__header-row">
          <h2 id="create-schedule-group-title" className="floor-dialog__title">
            Create New Group
          </h2>
          <button
            type="button"
            className="processor-dialog__close"
            onClick={onClose}
            aria-label="Close"
          >
            <X size={18} strokeWidth={2} />
          </button>
        </div>

        <form
          className="schedule-create-modal__form"
          onSubmit={(event) => {
            event.preventDefault()
            const form = event.currentTarget
            const name = new FormData(form).get("groupName")
            if (typeof name === "string" && name.trim()) {
              onCreate(name.trim())
            }
          }}
        >
          <label className="create-area-group__field">
            <span className="create-area-group__label">Enter group name *</span>
            <input
              name="groupName"
              type="text"
              className="create-area-group__input"
              placeholder="Evening Routine"
              autoFocus
            />
          </label>

          <div className="floor-dialog__footer">
            <button type="button" className="floor-dialog__cancel" onClick={onClose}>
              Cancel
            </button>
            <button type="submit" className="floor-dialog__confirm">
              Create
            </button>
          </div>
        </form>
      </div>
    </div>,
    document.body,
  )
}
