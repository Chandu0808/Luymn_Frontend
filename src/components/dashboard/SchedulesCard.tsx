import { useEffect, useState } from "react"
import { useNavigate } from "react-router-dom"
import { fetchSchedules } from "../../api/schedules"
import type { ScheduleItem } from "../../types/schedule"

const INITIAL_VISIBLE_COUNT = 4

export function SchedulesCard({
  schedules: externalSchedules,
  isLoading: externalLoading,
}: {
  schedules?: ScheduleItem[]
  isLoading?: boolean
} = {}) {
  const navigate = useNavigate()
  const [schedules, setSchedules] = useState<ScheduleItem[]>([])
  const [isLoading, setIsLoading] = useState(true)
  const useExternalData = externalSchedules !== undefined

  useEffect(() => {
    if (useExternalData) return

    let cancelled = false

    setIsLoading(true)
    fetchSchedules()
      .then((data) => {
        if (!cancelled) {
          setSchedules(data)
        }
      })
      .catch(() => {
        if (!cancelled) {
          setSchedules([])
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

  const resolvedSchedules = useExternalData ? externalSchedules : schedules
  const resolvedLoading = useExternalData ? (externalLoading ?? false) : isLoading
  const hasMore = resolvedSchedules.length > INITIAL_VISIBLE_COUNT
  const visibleSchedules = resolvedSchedules.slice(0, INITIAL_VISIBLE_COUNT)

  return (
    <div className="schedules-card dashboard-card">
      <div className="dashboard-panel-header">
        <button
          type="button"
          className="dashboard-panel-header__title-wrap--clickable"
          onClick={() => navigate("/schedules")}
        >
          <h2 className="dashboard-panel-header__title">
            <span className="dashboard-panel-header__dot" aria-hidden="true" />
            Schedules
          </h2>
        </button>
        {hasMore && (
          <button
            type="button"
            className="dashboard-panel-header__action"
            onClick={() => navigate("/schedules")}
          >
            View all &gt;
          </button>
        )}
      </div>

      <div className="schedules-card__list">
        {resolvedLoading && (
          <p className="schedules-card__item-desc px-1 py-2">Loading schedules...</p>
        )}

        {!resolvedLoading && visibleSchedules.length === 0 && (
          <p className="schedules-card__item-desc px-1 py-2">No schedules found</p>
        )}

        {!resolvedLoading &&
          visibleSchedules.map((item) => (
            <div key={item.id} className="schedules-card__item">
              <div className="schedules-card__item-row">
                <div className="min-w-0 flex-1">
                  <p className="schedules-card__item-title">{item.title}</p>
                  <p className="schedules-card__item-desc">{item.description}</p>
                </div>
                <span className="schedules-card__item-time">{item.time}</span>
              </div>
            </div>
          ))}
      </div>
    </div>
  )
}
