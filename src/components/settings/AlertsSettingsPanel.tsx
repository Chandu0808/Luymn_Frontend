import { useCallback, useEffect, useMemo, useState } from "react"
import {
  fetchAlertsDisplayStatus,
  updateAlertDisplay,
  type AlertDisplayToggle,
  type AlertType,
} from "../../api/alertsSettings"
import { usePermissions } from "../../contexts/AuthProfileContext"
import { isSuperadmin } from "../../lib/permissions"

export function AlertsSettingsPanel() {
  const { role } = usePermissions()
  const [toggles, setToggles] = useState<AlertDisplayToggle[]>([])
  const [isLoading, setIsLoading] = useState(true)
  const [errorMessage, setErrorMessage] = useState<string | null>(null)
  const [updatingType, setUpdatingType] = useState<AlertType | null>(null)

  const loadToggles = useCallback(async (showLoading = true) => {
    if (showLoading) setIsLoading(true)
    setErrorMessage(null)
    try {
      const nextToggles = await fetchAlertsDisplayStatus()
      setToggles(nextToggles)
    } catch (error) {
      setToggles([])
      setErrorMessage(error instanceof Error ? error.message : "Failed to load alert settings")
    } finally {
      if (showLoading) setIsLoading(false)
    }
  }, [])

  useEffect(() => {
    if (!isSuperadmin(role)) return
    void loadToggles()
  }, [loadToggles, role])

  const togglesByType = useMemo(() => {
    return new Map(
      toggles.map((toggle) => [
        String(toggle.alert_type).trim().toLowerCase(),
        Boolean(toggle.display),
      ]),
    )
  }, [toggles])

  const handleToggle = async (alertType: AlertType) => {
    if (updatingType) return

    const currentDisplay = togglesByType.get(alertType.toLowerCase()) ?? true
    const desiredDisplay = !currentDisplay

    setUpdatingType(alertType)
    setErrorMessage(null)

    try {
      await updateAlertDisplay(alertType, desiredDisplay)
      await loadToggles(false)
    } catch (error) {
      setErrorMessage(error instanceof Error ? error.message : "Failed to update alert visibility")
    } finally {
      setUpdatingType(null)
    }
  }

  if (!isSuperadmin(role)) {
    return null
  }

  return (
    <section className="settings-alerts">
      <div className="settings-alerts__header">
        <h2 className="settings-about__title">Alerts</h2>
        <p className="settings-about__description">
          Control which alert types are shown across the workspace.
        </p>
      </div>

      {errorMessage ? <p className="settings-about__error">{errorMessage}</p> : null}

      {isLoading ? (
        <p className="settings-floor__status">Loading alert settings...</p>
      ) : (
        <ul className="settings-alerts__list">
          {toggles.map((toggle) => {
            const alertType = String(toggle.alert_type) as AlertType
            const isChecked = togglesByType.get(alertType.toLowerCase()) ?? true
            const isUpdating = updatingType === alertType

            return (
              <li key={alertType} className="settings-alerts__row">
                <span className="settings-alerts__label">{alertType}</span>
                <label className="settings-alerts__toggle">
                  <input
                    type="checkbox"
                    className="settings-alerts__toggle-input"
                    checked={isChecked}
                    disabled={isUpdating}
                    onChange={() => void handleToggle(alertType)}
                    aria-label={`${alertType} visibility`}
                  />
                  <span className="settings-alerts__toggle-track" />
                </label>
              </li>
            )
          })}
        </ul>
      )}
    </section>
  )
}
