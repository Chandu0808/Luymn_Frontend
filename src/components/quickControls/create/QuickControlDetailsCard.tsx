import { getQuickControlSummary } from "../../../lib/quickControlCreate"
import type { ScheduleFormLocation } from "../../../types/scheduleCreate"

interface QuickControlDetailsCardProps {
  name: string
  onNameChange: (value: string) => void
  locations: ScheduleFormLocation[]
}

export function QuickControlDetailsCard({
  name,
  onNameChange,
  locations,
}: QuickControlDetailsCardProps) {
  const summary = getQuickControlSummary(locations)

  return (
    <div className="create-quick-control__left">
      <section className="create-area-group__card create-schedule__card">
        <div className="create-area-group__card-intro">
          <h2 className="create-area-group__card-title">Quick Control Details</h2>
          <p className="create-area-group__card-subtitle">Name and identity of this group.</p>
        </div>

        <label className="create-area-group__field">
          <span className="create-area-group__label">Quick control name *</span>
          <input
            type="text"
            className="create-area-group__input"
            placeholder="11th Floor: Occupancy"
            value={name}
            onChange={(event) => onNameChange(event.target.value)}
          />
        </label>
      </section>

      <section className="create-area-group__card create-schedule__card create-quick-control__summary">
        <div className="create-area-group__card-intro">
          <h2 className="create-area-group__card-title">Control Summary</h2>
          <p className="create-area-group__card-subtitle">
            Quick overview of the selected locations and configured actions for this control.
          </p>
        </div>

        <dl className="create-quick-control__summary-list">
          <div className="create-quick-control__summary-row">
            <dt>Floors included in this control</dt>
            <dd>{summary.floorsLabel}</dd>
          </div>
          <div className="create-quick-control__summary-row">
            <dt>Areas currently added</dt>
            <dd>{summary.areasLabel}</dd>
          </div>
          <div className="create-quick-control__summary-row">
            <dt>Actions Configured</dt>
            <dd>{summary.actionsLabel}</dd>
          </div>
        </dl>
      </section>
    </div>
  )
}
