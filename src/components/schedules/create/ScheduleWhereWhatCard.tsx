import { Map as MapIcon, Pencil, Plus, X } from "lucide-react"
import { formatActionLabel, getActionCategoryLabel } from "../../../lib/scheduleCreate"
import type { ScheduleFormAction, ScheduleFormLocation } from "../../../types/scheduleCreate"

interface ScheduleWhereWhatCardProps {
  locations: ScheduleFormLocation[]
  onAddLocation: () => void
  onAddCommonAction: () => void
  onAddAction: (areaId: number) => void
  onRemoveLocation: (areaId: number) => void
  onRemoveAction: (areaId: number, actionId: string) => void
}

function ScheduleActionRow({
  location,
  action,
  onAddAction,
  onRemoveLocation,
  onRemoveAction,
  showLocationRemove,
  showAddAction,
}: {
  location: ScheduleFormLocation
  action?: ScheduleFormAction
  onAddAction: (areaId: number) => void
  onRemoveLocation: (areaId: number) => void
  onRemoveAction: (areaId: number, actionId: string) => void
  showLocationRemove: boolean
  showAddAction?: boolean
}) {
  return (
    <div className="create-schedule__schedule-action-row">
      <p className="create-schedule__schedule-action-location">
        {location.floorName} – {location.areaName}
      </p>

      {action ? (
        <>
          <span
            className="create-schedule__schedule-action-status"
            data-kind={action.kind}
          >
            <span className="create-schedule__schedule-action-dot" aria-hidden />
            {getActionCategoryLabel(action.kind)}
          </span>
          <span className="create-schedule__schedule-action-value">
            {formatActionLabel(action)}
          </span>
          <div className="create-schedule__schedule-action-controls">
            {showAddAction ? (
              <button
                type="button"
                className="create-schedule__schedule-inline-add"
                onClick={() => onAddAction(location.areaId)}
              >
                <Plus size={13} strokeWidth={2} aria-hidden />
                Add Action
              </button>
            ) : null}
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
            {showLocationRemove ? (
              <button
                type="button"
                className="create-schedule__remove-location"
                onClick={() => onRemoveLocation(location.areaId)}
                aria-label="Remove location"
              >
                <X size={16} />
              </button>
            ) : null}
          </div>
        </>
      ) : (
        <>
          <span className="create-schedule__schedule-action-status create-schedule__schedule-action-status--pending">
            <span className="create-schedule__schedule-action-dot" aria-hidden />
            PENDING
          </span>
          <button
            type="button"
            className="create-schedule__add-action-btn"
            onClick={() => onAddAction(location.areaId)}
          >
            <Plus size={14} strokeWidth={2} aria-hidden />
            Add Action
          </button>
          <div className="create-schedule__schedule-action-controls">
            <button
              type="button"
              className="create-schedule__remove-location"
              onClick={() => onRemoveLocation(location.areaId)}
              aria-label="Remove location"
            >
              <X size={16} />
            </button>
          </div>
        </>
      )}
    </div>
  )
}

export function ScheduleWhereWhatCard({
  locations,
  onAddLocation,
  onAddCommonAction,
  onAddAction,
  onRemoveLocation,
  onRemoveAction,
}: ScheduleWhereWhatCardProps) {
  return (
    <section className="create-area-group__card create-area-group__card--areas create-schedule__card">
      <div className="create-area-group__card-head">
        <div className="create-area-group__card-intro">
          <h2 className="create-area-group__card-title">Where &amp; What</h2>
          <p className="create-area-group__card-subtitle">
            Choose locations and define what should happen.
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
          <p className="create-area-group__empty-title">No locations added yet</p>
          <p className="create-area-group__empty-text">
            Click <strong>+ Add Location</strong> to choose a floor and select the rooms or areas to
            include in this schedule.
          </p>
        </div>
      ) : (
        <div className="create-schedule__location-list">
          {locations.flatMap((location) => {
            if (location.actions.length === 0) {
              return (
                <ScheduleActionRow
                  key={`${location.areaId}-pending`}
                  location={location}
                  onAddAction={onAddAction}
                  onRemoveLocation={onRemoveLocation}
                  onRemoveAction={onRemoveAction}
                  showLocationRemove={false}
                />
              )
            }

            return location.actions.map((action, index) => (
              <ScheduleActionRow
                key={action.id}
                location={location}
                action={action}
                onAddAction={onAddAction}
                onRemoveLocation={onRemoveLocation}
                onRemoveAction={onRemoveAction}
                showLocationRemove={index === location.actions.length - 1}
                showAddAction={index === location.actions.length - 1}
              />
            ))
          })}
        </div>
      )}
    </section>
  )
}
