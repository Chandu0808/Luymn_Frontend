import { Check } from "lucide-react"

interface EditQuickControlHeaderProps {
  isCopyMode?: boolean
  onTriggerNow: () => void
  onCancel: () => void
  onSave: () => void
  canSave: boolean
  isSaving: boolean
  isTriggering: boolean
}

export function EditQuickControlHeader({
  isCopyMode = false,
  onTriggerNow,
  onCancel,
  onSave,
  canSave,
  isSaving,
  isTriggering,
}: EditQuickControlHeaderProps) {
  return (
    <div className="create-area-group__title-row edit-schedule__title-row">
      <div className="create-area-group__intro">
        <h1 className="create-area-group__title">
          {isCopyMode ? "Copy" : "Edit"}{" "}
          <span className="create-area-group__title-accent">Quick Control</span>
        </h1>
        <p className="create-area-group__subtitle">
          Configure instant actions for selected areas across your workspace.
        </p>
      </div>

      <div className="edit-schedule__actions">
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
          {isSaving ? "Saving..." : "Save Quick Control"}
        </button>
      </div>
    </div>
  )
}
