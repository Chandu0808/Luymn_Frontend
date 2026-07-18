import { Check } from "lucide-react"

interface EditScheduleHeaderProps {
  isCopyMode?: boolean
  isActive: boolean
  onStatusChange: (isActive: boolean) => void
  onTriggerNow: () => void
  onCancel: () => void
  onSave: () => void
  canSave: boolean
  isSaving: boolean
  isTriggering: boolean
}

export function EditScheduleHeader({
  isCopyMode = false,
  isActive,
  onStatusChange,
  onTriggerNow,
  onCancel,
  onSave,
  canSave,
  isSaving,
  isTriggering,
}: EditScheduleHeaderProps) {
  return (
    <div className="create-area-group__title-row edit-schedule__title-row">
      <div className="create-area-group__intro">
        <h1 className="create-area-group__title">
          {isCopyMode ? "Copy" : "Edit"}{" "}
          <span className="create-area-group__title-accent">schedule</span>
        </h1>
        <p className="create-area-group__subtitle">
          Configure when, where, and what — Lumyn handles the rest.
        </p>
      </div>

      <div className="edit-schedule__actions">
        <div className="edit-schedule__status">
          <span className="edit-schedule__status-label">Status:</span>
          <div className="edit-schedule__status-toggle" role="group" aria-label="Schedule status">
            <button
              type="button"
              className="edit-schedule__status-btn"
              data-active={!isActive}
              data-value="paused"
              onClick={() => onStatusChange(false)}
            >
              Paused
            </button>
            <button
              type="button"
              className="edit-schedule__status-btn"
              data-active={isActive}
              data-value="active"
              onClick={() => onStatusChange(true)}
            >
              Active
            </button>
          </div>
        </div>

        <button
          type="button"
          className="edit-schedule__trigger-btn"
          onClick={onTriggerNow}
          disabled={isTriggering || isSaving}
        >
          {isTriggering ? "Triggering..." : "Trigger Now"}
        </button>

        <button type="button" className="create-area-group__cancel" onClick={onCancel}>
          Cancel
        </button>

        <button
          type="button"
          className="create-area-group__save"
          disabled={!canSave || isSaving}
          onClick={onSave}
        >
          <Check size={16} strokeWidth={2.5} />
          {isSaving ? "Saving..." : "Save Changes"}
        </button>
      </div>
    </div>
  )
}
