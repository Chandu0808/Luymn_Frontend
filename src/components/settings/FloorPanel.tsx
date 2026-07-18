import { useEffect, useState } from "react"
import { LayoutGrid, Pencil, Plus, SquareDashed, Trash2 } from "lucide-react"
import { useLocation, useNavigate } from "react-router-dom"
import { usePermissions } from "../../contexts/AuthProfileContext"
import {
  deleteFloor,
  fetchSettingsFloors,
  type SettingsFloorRow,
} from "../../api/floors"
import { ActionSuccessToast } from "../feedback/ActionSuccessToast"
import { getCrudToast, type ActionToastContent } from "../../lib/actionMessages"
import { getSettingsSectionPath } from "../../lib/settingsRoute"
import { DeleteFloorDialog } from "./DeleteFloorDialog"

interface SettingsLocationState {
  section?: string
  actionToast?: ActionToastContent
}

export function FloorPanel() {
  const navigate = useNavigate()
  const location = useLocation()
  const { canManageFloors } = usePermissions()
  const [floors, setFloors] = useState<SettingsFloorRow[]>([])
  const [isLoading, setIsLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [floorToDelete, setFloorToDelete] = useState<SettingsFloorRow | null>(null)
  const [isDeleting, setIsDeleting] = useState(false)
  const [deleteError, setDeleteError] = useState<string | null>(null)
  const [toast, setToast] = useState<ActionToastContent | null>(null)

  const loadFloors = async () => {
    setIsLoading(true)
    setError(null)
    try {
      const result = await fetchSettingsFloors()
      setFloors(result)
    } catch (loadError) {
      setFloors([])
      setError(loadError instanceof Error ? loadError.message : "Failed to load floors")
    } finally {
      setIsLoading(false)
    }
  }

  useEffect(() => {
    loadFloors()
  }, [])

  useEffect(() => {
    const state = location.state as SettingsLocationState | null
    if (!state?.actionToast) return

    setToast(state.actionToast)
    navigate(getSettingsSectionPath("floor"), {
      replace: true,
      state: { actionToast: state.actionToast },
    })
  }, [location.state, navigate])

  const handleEdit = (floor: SettingsFloorRow) => {
    navigate(`/settings/floor/${floor.id}/edit`)
  }

  const handleCorrectCoordinates = (floor: SettingsFloorRow) => {
    navigate(`/settings/floor/${floor.id}/correct-coordinates`)
  }

  const handleAreaCalculation = (floor: SettingsFloorRow) => {
    navigate(`/settings/floor/${floor.id}/area-calculation`)
  }

  const handleDeleteRequest = (floor: SettingsFloorRow) => {
    setDeleteError(null)
    setFloorToDelete(floor)
  }

  const handleDeleteConfirm = async () => {
    if (!floorToDelete) return

    setIsDeleting(true)
    setDeleteError(null)
    try {
      await deleteFloor(floorToDelete.id)
      setFloorToDelete(null)
      await loadFloors()
      setToast(getCrudToast("Floor", "deleted"))
    } catch (deleteErr) {
      setDeleteError(deleteErr instanceof Error ? deleteErr.message : "Failed to delete floor")
    } finally {
      setIsDeleting(false)
    }
  }

  return (
    <>
      <div className="settings-floor">
        <div className="settings-floor__header">
          <div>
            <h2 className="settings-floor__title">Floor</h2>
            <p className="settings-floor__description">
              Manage floor layouts and processor assignments.
            </p>
          </div>
          {canManageFloors ? (
            <button
              type="button"
              className="settings-floor__create"
              onClick={() => navigate("/settings/floor/new")}
            >
              <Plus size={16} strokeWidth={2.5} />
              Create Floor
            </button>
          ) : null}
        </div>

        <div className="settings-floor__table-wrap">
          {isLoading ? (
            <p className="settings-floor__status">Loading floors...</p>
          ) : error ? (
            <p className="settings-floor__status settings-floor__status--error">{error}</p>
          ) : floors.length === 0 ? (
            <p className="settings-floor__status">No floors yet. Click Create Floor to add one.</p>
          ) : (
            <table className="settings-floor__table">
              <thead>
                <tr>
                  <th scope="col">Floor</th>
                  <th scope="col">Processor</th>
                  <th scope="col">Action</th>
                </tr>
              </thead>
              <tbody>
                {floors.map((floor) => (
                  <tr key={floor.id}>
                    <td className="settings-floor__name">{floor.name}</td>
                    <td>
                      {floor.processorId ? (
                        <span className="settings-floor__processor-badge">{floor.processorLabel}</span>
                      ) : (
                        <span className="settings-floor__processor-empty">—</span>
                      )}
                    </td>
                    <td>
                      {canManageFloors ? (
                        <div className="settings-floor__actions">
                          <button
                            type="button"
                            className="settings-floor__action-btn"
                            aria-label={`Edit ${floor.name}`}
                            onClick={() => handleEdit(floor)}
                          >
                            <Pencil size={15} strokeWidth={1.75} />
                          </button>
                          <button
                            type="button"
                            className="settings-floor__action-btn settings-floor__action-btn--danger"
                            aria-label={`Delete ${floor.name}`}
                            onClick={() => handleDeleteRequest(floor)}
                          >
                            <Trash2 size={15} strokeWidth={1.75} />
                          </button>
                          <button
                            type="button"
                            className="settings-floor__action-btn"
                            aria-label={`Correct coordinates for ${floor.name}`}
                            onClick={() => handleCorrectCoordinates(floor)}
                          >
                            <SquareDashed size={15} strokeWidth={1.75} />
                          </button>
                          <button
                            type="button"
                            className="settings-floor__action-btn"
                            aria-label={`Area calculation for ${floor.name}`}
                            onClick={() => handleAreaCalculation(floor)}
                          >
                            <LayoutGrid size={15} strokeWidth={1.75} />
                          </button>
                        </div>
                      ) : (
                        <span className="settings-floor__processor-empty">—</span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>

        {deleteError ? (
          <p className="settings-floor__status settings-floor__status--error">{deleteError}</p>
        ) : null}
      </div>

      <DeleteFloorDialog
        open={floorToDelete !== null}
        floorName={floorToDelete?.name ?? ""}
        isDeleting={isDeleting}
        onClose={() => {
          if (!isDeleting) setFloorToDelete(null)
        }}
        onConfirm={handleDeleteConfirm}
      />

      <ActionSuccessToast toast={toast} onClose={() => setToast(null)} />
    </>
  )
}
