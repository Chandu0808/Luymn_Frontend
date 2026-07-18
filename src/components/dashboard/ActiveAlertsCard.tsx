import { useEffect, useState } from "react"
import { fetchActiveAlerts } from "../../api/alerts"
import { useDashboardTab } from "../../contexts/DashboardTabContext"
import type { AlertItem } from "../../types/alert"

const INITIAL_VISIBLE_COUNT = 5

type ActiveAlertsCardProps = {
  embedded?: boolean
  alerts?: AlertItem[]
  isLoading?: boolean
}

export function ActiveAlertsCard({
  embedded = false,
  alerts: externalAlerts,
  isLoading: externalLoading,
}: ActiveAlertsCardProps) {
  const { setActiveTab } = useDashboardTab()
  const [alerts, setAlerts] = useState<AlertItem[]>([])
  const [isLoading, setIsLoading] = useState(true)
  const useExternalData = externalAlerts !== undefined

  useEffect(() => {
    if (useExternalData) return

    let cancelled = false

    setIsLoading(true)
    fetchActiveAlerts()
      .then((data) => {
        if (!cancelled) {
          setAlerts(data)
        }
      })
      .catch(() => {
        if (!cancelled) {
          setAlerts([])
        }
      })
      .finally(() => {
        if (!cancelled) {
          setIsLoading(false)
        }
      })

    return () => {
      cancelled = true
    }
  }, [useExternalData])

  const resolvedAlerts = useExternalData ? externalAlerts : alerts
  const resolvedLoading = useExternalData ? (externalLoading ?? false) : isLoading
  const visibleAlerts = resolvedAlerts.slice(0, INITIAL_VISIBLE_COUNT)

  function goToAlertsTab() {
    if (embedded) {
      setActiveTab("Alerts")
    }
  }

  return (
    <section
      className={`active-alerts-section${embedded ? " active-alerts-section--embedded" : ""}`}
    >
      <div className="dashboard-panel-header">
        <div
          className={embedded ? "dashboard-panel-header__title-wrap--clickable" : undefined}
          onClick={embedded ? goToAlertsTab : undefined}
          onKeyDown={
            embedded
              ? (event) => {
                  if (event.key === "Enter" || event.key === " ") {
                    event.preventDefault()
                    goToAlertsTab()
                  }
                }
              : undefined
          }
          role={embedded ? "button" : undefined}
          tabIndex={embedded ? 0 : undefined}
        >
          <h2 className="dashboard-panel-header__title">
            <span className="dashboard-panel-header__dot" aria-hidden="true" />
            Active Alerts
          </h2>
        </div>
        {resolvedAlerts.length > 0 && (
          <button
            type="button"
            className="dashboard-panel-header__action"
            onClick={goToAlertsTab}
          >
            {`View all · ${resolvedAlerts.length} >`}
          </button>
        )}
      </div>

      <div
        className={`active-alerts-section__box${embedded ? " active-alerts-section__box--clickable" : ""}`}
        onClick={embedded ? goToAlertsTab : undefined}
        onKeyDown={
          embedded
            ? (event) => {
                if (event.key === "Enter" || event.key === " ") {
                  event.preventDefault()
                  goToAlertsTab()
                }
              }
            : undefined
        }
        role={embedded ? "button" : undefined}
        tabIndex={embedded ? 0 : undefined}
      >
        <div className="active-alerts-section__list">
          {resolvedLoading && (
            <p className="active-alerts-section__location px-1 py-2">Loading alerts...</p>
          )}

          {!resolvedLoading && visibleAlerts.length === 0 && (
            <p className="active-alerts-section__location px-1 py-2">No active alerts</p>
          )}

          {!resolvedLoading &&
            visibleAlerts.map((alert, index) => (
              <div key={alert.id}>
                <div className="active-alerts-section__item">
                  <div className="min-w-0 flex-1">
                    <p className="active-alerts-section__title">{alert.title}</p>
                    <p className="active-alerts-section__location">{alert.location}</p>
                  </div>
                  <span className="active-alerts-section__time">{alert.timeAgo}</span>
                </div>
                {index < visibleAlerts.length - 1 && (
                  <div className="active-alerts-section__divider" />
                )}
              </div>
            ))}
        </div>
      </div>
    </section>
  )
}
