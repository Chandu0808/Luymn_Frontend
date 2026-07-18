import { useEffect, useMemo, useState } from "react"
import { useLocation, useNavigate } from "react-router-dom"
import { usePermissions } from "../contexts/AuthProfileContext"
import { deleteQuickControl } from "../api/quickControls"
import {
  countQuickControlsByFilter,
  fetchQuickControlsPageList,
  matchesQuickControlFilter,
  runQuickControlTrigger,
} from "../lib/quickControlList"
import type { QuickControlFilterCategory, QuickControlListItem } from "../types/quickControl"
import { DeleteQuickControlDialog } from "../components/quickControls/DeleteQuickControlDialog"
import {
  QuickControlFeedbackToast,
  type QuickControlToastKind,
} from "../components/quickControls/QuickControlFeedbackToast"
import { QuickControlsGrid } from "../components/quickControls/QuickControlsGrid"
import { QuickControlsPageHeader } from "../components/quickControls/QuickControlsPageHeader"
import { TriggerQuickControlDialog } from "../components/quickControls/TriggerQuickControlDialog"

const SUCCESS_TOAST_MS = 5000

export function QuickControlsPage() {
  const navigate = useNavigate()
  const location = useLocation()
  const { canCreateQuickControl, canEditQuickControl, canTriggerQuickControl } = usePermissions()
  const [controls, setControls] = useState<QuickControlListItem[]>([])
  const [isLoading, setIsLoading] = useState(true)
  const [filter, setFilter] = useState<QuickControlFilterCategory>("all")
  const [triggeringId, setTriggeringId] = useState<number | null>(null)
  const [toastKind, setToastKind] = useState<QuickControlToastKind | null>(null)
  const [reloadKey, setReloadKey] = useState(0)
  const [error, setError] = useState<string | null>(null)
  const [controlToDelete, setControlToDelete] = useState<QuickControlListItem | null>(null)
  const [controlToTrigger, setControlToTrigger] = useState<QuickControlListItem | null>(null)
  const [isDeleting, setIsDeleting] = useState(false)
  const [deleteError, setDeleteError] = useState<string | null>(null)

  useEffect(() => {
    const state = location.state as {
      quickControlSaved?: boolean
      quickControlUpdated?: boolean
      quickControlDuplicated?: boolean
      quickControlTriggered?: boolean
    } | null

    if (state?.quickControlSaved) {
      setToastKind("created")
      setReloadKey((key) => key + 1)
    } else if (state?.quickControlUpdated) {
      setToastKind("updated")
      setReloadKey((key) => key + 1)
    } else if (state?.quickControlDuplicated) {
      setToastKind("duplicated")
      setReloadKey((key) => key + 1)
    } else if (state?.quickControlTriggered) {
      setToastKind("triggered")
      setReloadKey((key) => key + 1)
    }

    if (
      state?.quickControlSaved ||
      state?.quickControlUpdated ||
      state?.quickControlDuplicated ||
      state?.quickControlTriggered
    ) {
      navigate(location.pathname, { replace: true, state: null })
    }
  }, [location.pathname, location.state, navigate])

  useEffect(() => {
    if (!toastKind) return undefined
    const timer = window.setTimeout(() => setToastKind(null), SUCCESS_TOAST_MS)
    return () => window.clearTimeout(timer)
  }, [toastKind])

  useEffect(() => {
    let cancelled = false

    setIsLoading(true)
    fetchQuickControlsPageList()
      .then((data) => {
        if (!cancelled) setControls(data)
      })
      .catch(() => {
        if (!cancelled) setControls([])
      })
      .finally(() => {
        if (!cancelled) setIsLoading(false)
      })

    return () => {
      cancelled = true
    }
  }, [reloadKey])

  const filteredControls = useMemo(
    () => controls.filter((item) => matchesQuickControlFilter(item, filter)),
    [controls, filter],
  )

  const lightCount = useMemo(
    () => countQuickControlsByFilter(controls, "light"),
    [controls],
  )
  const occupancyCount = useMemo(
    () => countQuickControlsByFilter(controls, "occupancy"),
    [controls],
  )

  const handleEdit = (controlId: number) => {
    navigate(`/quick-controls/edit/${controlId}`)
  }

  const handleDuplicate = (controlId: number) => {
    // Copy edits the same card (rename to "Copy of …") — does not create a new control.
    navigate(`/quick-controls/edit/${controlId}?copy=1`)
  }

  const handleDeleteRequest = (controlId: number) => {
    const item = controls.find((control) => control.id === controlId)
    if (!item) return
    setDeleteError(null)
    setControlToDelete(item)
  }

  const handleDeleteConfirm = async () => {
    if (!controlToDelete) return

    setIsDeleting(true)
    setDeleteError(null)
    try {
      await deleteQuickControl(controlToDelete.id)
      setControlToDelete(null)
      setToastKind("deleted")
      setReloadKey((key) => key + 1)
    } catch (deleteErr) {
      setDeleteError(deleteErr instanceof Error ? deleteErr.message : "Failed to delete quick control")
    } finally {
      setIsDeleting(false)
    }
  }

  const handleTriggerRequest = (controlId: number) => {
    const item = controls.find((control) => control.id === controlId)
    if (!item) return
    setError(null)
    setControlToTrigger(item)
  }

  const handleTriggerConfirm = async () => {
    if (!controlToTrigger) return

    setTriggeringId(controlToTrigger.id)
    setError(null)
    try {
      await runQuickControlTrigger(controlToTrigger.id)
      setControlToTrigger(null)
      setToastKind("triggered")
      setReloadKey((key) => key + 1)
    } catch (triggerError) {
      setError(triggerError instanceof Error ? triggerError.message : "Failed to trigger quick control")
    } finally {
      setTriggeringId(null)
    }
  }

  return (
    <div className="quick-controls-page">
      <QuickControlsPageHeader
        totalCount={controls.length}
        filter={filter}
        onFilterChange={setFilter}
        lightCount={lightCount}
        occupancyCount={occupancyCount}
        canCreate={canCreateQuickControl}
      />

      {error ? <p className="quick-controls-page__error">{error}</p> : null}
      {deleteError ? <p className="quick-controls-page__error">{deleteError}</p> : null}

      {isLoading ? (
        <p className="quick-controls-page__loading">Loading quick controls…</p>
      ) : (
        <QuickControlsGrid
          items={filteredControls}
          triggeringId={triggeringId}
          onCreateNew={() => navigate("/quick-controls/new")}
          onTrigger={handleTriggerRequest}
          onEdit={handleEdit}
          onDuplicate={handleDuplicate}
          onDelete={handleDeleteRequest}
          allowCreate={canCreateQuickControl}
          allowEdit={canEditQuickControl}
          allowTrigger={canTriggerQuickControl}
        />
      )}

      <QuickControlFeedbackToast
        open={toastKind != null}
        kind={toastKind ?? "created"}
        onClose={() => setToastKind(null)}
      />

      <DeleteQuickControlDialog
        open={controlToDelete != null}
        controlName={controlToDelete?.name ?? ""}
        isDeleting={isDeleting}
        onClose={() => {
          if (!isDeleting) setControlToDelete(null)
        }}
        onConfirm={handleDeleteConfirm}
      />

      <TriggerQuickControlDialog
        open={controlToTrigger != null}
        isTriggering={triggeringId != null}
        onClose={() => {
          if (triggeringId == null) setControlToTrigger(null)
        }}
        onConfirm={handleTriggerConfirm}
      />
    </div>
  )
}
