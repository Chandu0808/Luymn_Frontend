import { Map as MapIcon, Pencil, Plus, X } from "lucide-react"
import {
  formatQuickControlActionValue,
  getActionCategoryLabel,
} from "../../../lib/scheduleCreate"
import type { ScheduleFormLocation } from "../../../types/scheduleCreate"

interface QuickControlWhereWhatCardProps {
  locations: ScheduleFormLocation[]
  onAddLocation: () => void
  onAddCommonAction: () => void
  onAddAction: (areaId: number) => void
  onRemoveLocation: (areaId: number) => void
  onRemoveAction: (areaId: number, actionId: string) => void
}

export function QuickControlWhereWhatCard({
  locations,
  onAddLocation,
  onAddCommonAction,
  onAddAction,
  onRemoveLocation,
  onRemoveAction,
}: QuickControlWhereWhatCardProps) {
  return (
    <section className="create-area-group__card create-area-group__card--areas create-schedule__card">
      <div className="create-area-group__card-head">
        <div className="create-area-group__card-intro">
          <h2 className="create-area-group__card-title">Selected Areas</h2>
          <p className="create-area-group__card-subtitle">
            Pick which areas belong to this quick control across all floors.
          </p>
        </div>
        <div className="create-schedule__where-actions">
          <button type="button" className="create-schedule__link-btn" onClick={onAddLocation}>
            <Plus size={14} />
            Add Location
          </button>
          <button
            type="button"
            className="create-schedule__link-btn"
            onClick={onAddCommonAction}
            disabled={locations.length === 0}
          >
            <Plus size={14} />
            Add Common Action
          </button>
        </div>
      </div>

      {locations.length === 0 ? (
        <div className="create-area-group__empty">
          <div className="create-area-group__empty-icon">
            <MapIcon size={18} strokeWidth={2} />
          </div>
          <p className="create-area-group__empty-title">No areas added yet</p>
          <p className="create-area-group__empty-text">
            Click <strong>+ Add Location</strong> to choose a floor and select the rooms or areas to
            include in this quick action.
          </p>
        </div>
      ) : (
        <div className="create-schedule__location-list">
          {locations.map((location) => (
            <div
              key={location.areaId}
              className="create-schedule__location-row create-schedule__location-row--quick-control"
            >
              <p className="create-schedule__location-name">
                {location.floorName} – {location.areaName}
              </p>

              <div className="create-schedule__qc-action-column">
                {location.actions.map((action) => (
                  <div key={action.id} className="create-schedule__qc-action-row">
                    <span className="create-schedule__qc-action-kind">
                      {getActionCategoryLabel(action.kind)}
                    </span>
                    <span className="create-schedule__qc-action-value">
                      {formatQuickControlActionValue(action)}
                    </span>
                    <button
                      type="button"
                      className="create-schedule__action-edit"
                      aria-label="Edit action"
                    >
                      <Pencil size={13} />
                    </button>
                    <button
                      type="button"
                      className="create-schedule__action-remove"
                      onClick={() => onRemoveAction(location.areaId, action.id)}
                      aria-label="Remove action"
                    >
                      <X size={13} />
                    </button>
                  </div>
                ))}
                <button
                  type="button"
                  className="create-schedule__qc-add-action-btn"
                  onClick={() => onAddAction(location.areaId)}
                >
                  <Plus size={14} strokeWidth={2} aria-hidden />
                  Add Action
                </button>
              </div>

              <button
                type="button"
                className="create-schedule__remove-location"
                onClick={() => onRemoveLocation(location.areaId)}
                aria-label="Remove location"
              >
                <X size={16} />
              </button>
            </div>
          ))}
        </div>
      )}
    </section>
  )
}
