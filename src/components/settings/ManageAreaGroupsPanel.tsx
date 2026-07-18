import {
  Check,
  Copy,
  Eye,
  MoreHorizontal,
  Pencil,
  Plus,
  Trash2,
  X,
} from "lucide-react"
import { useEffect, useMemo, useState } from "react"
import { createPortal } from "react-dom"
import {
  createAreaGroup,
  deleteAreaGroup,
  fetchAreaGroupDetails,
  fetchAreaGroupsForSettings,
  updateAreaGroup,
  type AreaGroupDetails,
  type AreaGroupSummary,
} from "../../api/areaGroups"
import { usePermissions } from "../../contexts/AuthProfileContext"
import { getCrudToast, type ActionToastContent } from "../../lib/actionMessages"
import { ActionSuccessToast } from "../feedback/ActionSuccessToast"
import { SelectFloorDialog } from "../floorplan/SelectFloorDialog"
import type { FloorAreaOption, FloorOption } from "../../types/floor"

type GroupType = "user" | "special"
type EditorMode = "create" | "edit" | "duplicate"

interface AreaGroupLocationSelection {
  floorId: number
  floorName: string
  areas: FloorAreaOption[]
}

interface EditorState {
  mode: EditorMode
  groupId: number | null
  groupName: string
  groupType: GroupType
  selectedLocations: AreaGroupLocationSelection[]
}

const AREA_GROUP_ENTITY = "Area Group"

function groupAreasByFloor(areas: AreaGroupDetails["areas"]): AreaGroupLocationSelection[] {
  const grouped = new Map<number, AreaGroupLocationSelection>()

  for (const area of areas) {
    const existing = grouped.get(area.floorId)
    const areaItem = { id: area.id, name: area.name }
    if (existing) {
      existing.areas.push(areaItem)
      continue
    }
    grouped.set(area.floorId, {
      floorId: area.floorId,
      floorName: area.floorName,
      areas: [areaItem],
    })
  }

  return [...grouped.values()]
    .map((location) => ({
      ...location,
      areas: [...location.areas].sort((a, b) => a.name.localeCompare(b.name)),
    }))
    .sort((a, b) => a.floorName.localeCompare(b.floorName))
}

function getGroupAreaCount(group: AreaGroupSummary | AreaGroupDetails | null): number {
  if (!group) return 0
  return group.areas.length
}

function getGroupFloorCount(group: AreaGroupSummary | AreaGroupDetails | null): number {
  if (!group) return 0
  return new Set(group.areas.map((area) => area.floorId)).size
}

function SettingsAreaGroupConfirmDialog({
  open,
  title,
  message,
  details,
  confirmLabel,
  destructive = false,
  pending = false,
  onClose,
  onConfirm,
}: {
  open: boolean
  title: string
  message: string
  details?: string[]
  confirmLabel: string
  destructive?: boolean
  pending?: boolean
  onClose: () => void
  onConfirm: () => void
}) {
  if (!open) return null

  return createPortal(
    <div className="floor-dialog__backdrop" role="presentation" onClick={onClose}>
      <div
        className="floor-dialog settings-area-groups__confirm"
        role="dialog"
        aria-modal="true"
        aria-labelledby="settings-area-groups-confirm-title"
        onClick={(event) => event.stopPropagation()}
      >
        <div className="settings-area-groups__confirm-header">
          <h2 id="settings-area-groups-confirm-title" className="floor-dialog__title">
            {title}
          </h2>
          <button
            type="button"
            className="processor-dialog__close"
            onClick={onClose}
            aria-label="Close"
            disabled={pending}
          >
            <X size={18} strokeWidth={2} />
          </button>
        </div>
        <p className="floor-dialog__message">{message}</p>
        {details?.length ? (
          <div className="settings-area-groups__confirm-details">
            {details.map((detail) => (
              <p key={detail}>{detail}</p>
            ))}
          </div>
        ) : null}
        <div className="floor-dialog__footer">
          <button type="button" className="floor-dialog__cancel" onClick={onClose} disabled={pending}>
            Cancel
          </button>
          <button
            type="button"
            className={
              destructive ? "settings-area-groups__danger-btn" : "floor-dialog__confirm"
            }
            onClick={onConfirm}
            disabled={pending}
          >
            {pending ? "Please wait..." : confirmLabel}
          </button>
        </div>
      </div>
    </div>,
    document.body,
  )
}

function AreaGroupQuickViewDrawer({
  open,
  group,
  loading,
  onClose,
  onEdit,
  onDuplicate,
  onDelete,
  allowManage = true,
}: {
  open: boolean
  group: AreaGroupDetails | null
  loading: boolean
  onClose: () => void
  onEdit: () => void
  onDuplicate: () => void
  onDelete: () => void
  allowManage?: boolean
}) {
  if (!open) return null

  const floorCount = getGroupFloorCount(group)
  const areaCount = getGroupAreaCount(group)

  return createPortal(
    <div className="settings-area-groups__drawer-backdrop" role="presentation" onClick={onClose}>
      <aside
        className="settings-area-groups__drawer"
        role="dialog"
        aria-modal="true"
        aria-labelledby="settings-area-groups-drawer-title"
        onClick={(event) => event.stopPropagation()}
      >
        <div className="settings-area-groups__drawer-header">
          <div>
            <p className="settings-area-groups__drawer-label">Area Group</p>
            <h2 id="settings-area-groups-drawer-title" className="settings-area-groups__drawer-title">
              {group?.name ?? "Loading..."}
            </h2>
            <p className="settings-area-groups__drawer-meta">
              {floorCount} Floor · {areaCount} Areas
            </p>
          </div>
          <button
            type="button"
            className="processor-dialog__close"
            onClick={onClose}
            aria-label="Close"
          >
            <X size={18} strokeWidth={2} />
          </button>
        </div>

        <div className="settings-area-groups__drawer-body">
          <p className="settings-area-groups__drawer-section-title">Areas</p>
          {loading ? (
            <p className="settings-floor__status">Loading areas...</p>
          ) : !group || group.areas.length === 0 ? (
            <p className="settings-floor__status settings-floor__status--muted">No areas added.</p>
          ) : (
            <div className="settings-area-groups__drawer-list">
              {group.areas.map((area) => (
                <div key={`${area.floorId}-${area.id}`} className="settings-area-groups__drawer-item">
                  <span className="settings-area-groups__drawer-floor">{area.floorName}</span>
                  <span className="settings-area-groups__drawer-area">{area.name}</span>
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="settings-area-groups__drawer-footer">
          {allowManage ? (
            <>
              <button
                type="button"
                className="settings-area-groups__drawer-delete"
                onClick={onDelete}
                disabled={!group}
              >
                Delete
              </button>
              <button
                type="button"
                className="settings-area-groups__drawer-secondary"
                onClick={onDuplicate}
                disabled={!group}
              >
                Duplicate
              </button>
              <button
                type="button"
                className="settings-area-groups__drawer-primary"
                onClick={onEdit}
                disabled={!group}
              >
                Edit
              </button>
            </>
          ) : null}
        </div>
      </aside>
    </div>,
    document.body,
  )
}

export function ManageAreaGroupsPanel() {
  const { canManageAreaGroups, canManageSpecialAreaGroups } = usePermissions()

  function canManageGroupType(type: GroupType): boolean {
    if (!canManageAreaGroups) return false
    if (type === "special") return canManageSpecialAreaGroups
    return true
  }

  const [specialGroups, setSpecialGroups] = useState<AreaGroupSummary[]>([])
  const [userGroups, setUserGroups] = useState<AreaGroupSummary[]>([])
  const [isLoading, setIsLoading] = useState(true)
  const [isPending, setIsPending] = useState(false)
  const [isPreparingEditor, setIsPreparingEditor] = useState(false)
  const [errorMessage, setErrorMessage] = useState<string | null>(null)
  const [toast, setToast] = useState<ActionToastContent | null>(null)
  const [selectedSpecialGroupId, setSelectedSpecialGroupId] = useState<number | null>(null)
  const [selectedUserGroupId, setSelectedUserGroupId] = useState<number | null>(null)
  const [menuGroupId, setMenuGroupId] = useState<number | null>(null)
  const [quickViewGroupId, setQuickViewGroupId] = useState<number | null>(null)
  const [quickViewGroup, setQuickViewGroup] = useState<AreaGroupDetails | null>(null)
  const [quickViewLoading, setQuickViewLoading] = useState(false)
  const [editorState, setEditorState] = useState<EditorState | null>(null)
  const [isFloorDialogOpen, setIsFloorDialogOpen] = useState(false)
  const [saveConfirmOpen, setSaveConfirmOpen] = useState(false)
  const [deleteTarget, setDeleteTarget] = useState<AreaGroupSummary | AreaGroupDetails | null>(null)

  useEffect(() => {
    void loadGroups()
  }, [])

  async function loadGroups(preferredGroupId?: number) {
    setIsLoading(true)
    setErrorMessage(null)
    try {
      const result = await fetchAreaGroupsForSettings()
      setSpecialGroups(result.specialGroups)
      setUserGroups(result.userGroups)

      setSelectedSpecialGroupId((previous) => {
        const available = result.specialGroups.map((group) => group.id)
        if (preferredGroupId && available.includes(preferredGroupId)) return preferredGroupId
        if (previous && available.includes(previous)) return previous
        return available[0] ?? null
      })

      setSelectedUserGroupId((previous) => {
        const available = result.userGroups.map((group) => group.id)
        if (preferredGroupId && available.includes(preferredGroupId)) return preferredGroupId
        if (previous && available.includes(previous)) return previous
        return available[0] ?? null
      })
    } catch (error) {
      setErrorMessage(error instanceof Error ? error.message : "Failed to load area groups")
    } finally {
      setIsLoading(false)
    }
  }

  const editorAreaCount = useMemo(() => {
    if (!editorState) return 0
    return new Set(
      editorState.selectedLocations.flatMap((location) => location.areas.map((area) => area.id)),
    ).size
  }, [editorState])

  const editorFloorCount = useMemo(() => {
    if (!editorState) return 0
    return new Set(editorState.selectedLocations.map((location) => location.floorId)).size
  }, [editorState])

  const canSaveEditor = useMemo(() => {
    if (!editorState) return false
    return editorState.groupName.trim().length > 0 && editorAreaCount > 0
  }, [editorAreaCount, editorState])

  async function openQuickView(groupId: number) {
    setQuickViewGroupId(groupId)
    setQuickViewLoading(true)
    setQuickViewGroup(null)
    setMenuGroupId(null)
    try {
      const details = await fetchAreaGroupDetails(groupId)
      setQuickViewGroup(details)
    } catch (error) {
      setErrorMessage(error instanceof Error ? error.message : "Failed to load area group")
      setQuickViewGroupId(null)
    } finally {
      setQuickViewLoading(false)
    }
  }

  async function openEditorForGroup(groupId: number, mode: Exclude<EditorMode, "create">) {
    setIsPreparingEditor(true)
    setErrorMessage(null)
    setQuickViewGroupId(null)
    setQuickViewGroup(null)
    setMenuGroupId(null)

    try {
      const details = await fetchAreaGroupDetails(groupId)
      setEditorState({
        mode,
        groupId: mode === "edit" ? groupId : null,
        groupName: mode === "duplicate" ? `${details.name} Copy` : details.name,
        groupType: details.special ? "special" : "user",
        selectedLocations: groupAreasByFloor(details.areas),
      })
    } catch (error) {
      setErrorMessage(error instanceof Error ? error.message : "Failed to load area group")
    } finally {
      setIsPreparingEditor(false)
    }
  }

  function openCreateEditor(groupType: GroupType) {
    setMenuGroupId(null)
    setQuickViewGroupId(null)
    setQuickViewGroup(null)
    setEditorState({
      mode: "create",
      groupId: null,
      groupName: "",
      groupType,
      selectedLocations: [],
    })
  }

  function updateEditor(patch: Partial<EditorState>) {
    setEditorState((previous) => (previous ? { ...previous, ...patch } : previous))
  }

  function handleLocationsAdded(floor: FloorOption, areas: FloorAreaOption[]) {
    setIsFloorDialogOpen(false)
    setEditorState((previous) => {
      if (!previous) return previous
      const next = [...previous.selectedLocations]
      const existingIndex = next.findIndex((location) => location.floorId === floor.id)

      if (existingIndex >= 0) {
        const merged = new Map(next[existingIndex].areas.map((area) => [area.id, area]))
        for (const area of areas) {
          merged.set(area.id, area)
        }
        next[existingIndex] = {
          ...next[existingIndex],
          areas: [...merged.values()].sort((a, b) => a.name.localeCompare(b.name)),
        }
      } else {
        next.push({
          floorId: floor.id,
          floorName: floor.name,
          areas: [...areas].sort((a, b) => a.name.localeCompare(b.name)),
        })
      }

      return {
        ...previous,
        selectedLocations: next.sort((a, b) => a.floorName.localeCompare(b.floorName)),
      }
    })
  }

  function removeAreaFromEditor(floorId: number, areaId: number) {
    setEditorState((previous) => {
      if (!previous) return previous
      return {
        ...previous,
        selectedLocations: previous.selectedLocations
          .map((location) =>
            location.floorId === floorId
              ? { ...location, areas: location.areas.filter((area) => area.id !== areaId) }
              : location,
          )
          .filter((location) => location.areas.length > 0),
      }
    })
  }

  async function handleConfirmSave() {
    if (!editorState) return

    setIsPending(true)
    setErrorMessage(null)
    try {
      const payload = {
        name: editorState.groupName.trim(),
        special: editorState.groupType === "special",
        floors: editorState.selectedLocations.map((location) => ({
          floorId: location.floorId,
          areaIds: location.areas.map((area) => area.id),
        })),
      }

      if (editorState.mode === "edit" && editorState.groupId != null) {
        await updateAreaGroup({
          groupId: editorState.groupId,
          ...payload,
        })
        await loadGroups(editorState.groupId)
        await openQuickView(editorState.groupId)
        setToast(getCrudToast(AREA_GROUP_ENTITY, "updated"))
      } else {
        const created = await createAreaGroup(payload)
        await loadGroups(created.groupId)
        await openQuickView(created.groupId)
        setToast(
          getCrudToast(
            AREA_GROUP_ENTITY,
            editorState.mode === "duplicate" ? "duplicated" : "created",
          ),
        )
      }

      setEditorState(null)
      setSaveConfirmOpen(false)
    } catch (error) {
      setErrorMessage(error instanceof Error ? error.message : "Failed to save area group")
    } finally {
      setIsPending(false)
    }
  }

  async function handleConfirmDelete() {
    if (!deleteTarget) return
    setIsPending(true)
    setErrorMessage(null)
    try {
      await deleteAreaGroup(deleteTarget.id)
      await loadGroups()
      setQuickViewGroupId((previous) => (previous === deleteTarget.id ? null : previous))
      setQuickViewGroup((previous) => (previous?.id === deleteTarget.id ? null : previous))
      setDeleteTarget(null)
      setToast(getCrudToast(AREA_GROUP_ENTITY, "deleted"))
    } catch (error) {
      setErrorMessage(error instanceof Error ? error.message : "Failed to delete area group")
    } finally {
      setIsPending(false)
    }
  }

  function renderGroupChips(groups: AreaGroupSummary[], type: GroupType) {
    const selectedId = type === "special" ? selectedSpecialGroupId : selectedUserGroupId
    if (groups.length === 0) {
      return (
        <p className="settings-area-groups__empty-copy">
          No {type === "special" ? "special" : "user"} groups yet. Click &quot;Create New&quot; to
          build one.
        </p>
      )
    }

    return (
      <div className="settings-area-groups__chips">
        {groups.map((group) => {
          const isSelected = selectedId === group.id
          return (
            <div key={group.id} className="settings-area-groups__chip-wrap">
              <button
                type="button"
                className="settings-area-groups__chip"
                data-active={isSelected}
                onClick={() => {
                  if (type === "special") setSelectedSpecialGroupId(group.id)
                  else setSelectedUserGroupId(group.id)
                }}
              >
                <span className="settings-area-groups__chip-label">{group.name}</span>
                <span className="settings-area-groups__chip-count">{group.areas.length}</span>
              </button>
              {canManageGroupType(type) ? (
                <button
                  type="button"
                  className="settings-area-groups__chip-menu-btn"
                  onClick={(event) => {
                    event.stopPropagation()
                    setMenuGroupId((previous) => (previous === group.id ? null : group.id))
                    if (type === "special") setSelectedSpecialGroupId(group.id)
                    else setSelectedUserGroupId(group.id)
                  }}
                  aria-label={`Open actions for ${group.name}`}
                >
                  <MoreHorizontal size={14} strokeWidth={2} />
                </button>
              ) : null}

              {canManageGroupType(type) && menuGroupId === group.id ? (
                <div className="settings-area-groups__menu">
                  <button type="button" className="settings-area-groups__menu-item" onClick={() => openEditorForGroup(group.id, "edit")}>
                    <Pencil size={14} strokeWidth={1.9} />
                    Edit
                  </button>
                  <button
                    type="button"
                    className="settings-area-groups__menu-item"
                    onClick={() => openEditorForGroup(group.id, "duplicate")}
                  >
                    <Copy size={14} strokeWidth={1.9} />
                    Duplicate
                  </button>
                  <button
                    type="button"
                    className="settings-area-groups__menu-item settings-area-groups__menu-item--danger"
                    onClick={() => {
                      setDeleteTarget(group)
                      setMenuGroupId(null)
                    }}
                  >
                    <Trash2 size={14} strokeWidth={1.9} />
                    Delete
                  </button>
                </div>
              ) : null}
            </div>
          )
        })}
      </div>
    )
  }

  function renderGroupSection(
    title: string,
    type: GroupType,
    groups: AreaGroupSummary[],
    quickViewId: number | null,
  ) {
    return (
      <section className="settings-area-groups__section">
        <div className="settings-area-groups__section-head">
          <div>
            <h3 className="settings-area-groups__section-title">{title}</h3>
          </div>
          <div className="settings-area-groups__section-actions">
            {quickViewId ? (
              <button
                type="button"
                className="settings-area-groups__secondary-btn"
                onClick={() => void openQuickView(quickViewId)}
              >
                <Eye size={14} strokeWidth={2} />
                {/* Quick View */}
              </button>
            ) : null}
            {canManageGroupType(type) ? (
              <button
                type="button"
                className="settings-area-groups__primary-btn"
                onClick={() => openCreateEditor(type)}
              >
                <Plus size={14} strokeWidth={2.2} />
                Create New
              </button>
            ) : null}
          </div>
        </div>
        {renderGroupChips(groups, type)}
      </section>
    )
  }

  if (editorState) {
    const title =
      editorState.mode === "edit"
        ? "Edit Area Group"
        : editorState.mode === "duplicate"
          ? "Duplicate Area Group"
          : "Create Area Group"

    return (
      <>
        <section className="settings-area-groups-editor">
          <nav className="create-area-group__breadcrumb" aria-label="Breadcrumb">
            <span className="create-area-group__breadcrumb-link">Settings</span>
            <span className="create-area-group__breadcrumb-sep">/</span>
            <span className="create-area-group__breadcrumb-current">Area Group</span>
          </nav>

          <div className="create-area-group__title-row">
            <div className="create-area-group__intro">
              <h1 className="create-area-group__title">{title}</h1>
              <p className="create-area-group__subtitle">
                Group multiple areas for shared lighting control and scenes management.
              </p>
            </div>

            <div className="create-area-group__actions">
              <button
                type="button"
                className="create-area-group__cancel"
                onClick={() => setEditorState(null)}
                disabled={isPending}
              >
                Cancel
              </button>
              <button
                type="button"
                className="create-area-group__save"
                disabled={!canSaveEditor || isPending || isPreparingEditor}
                onClick={() => setSaveConfirmOpen(true)}
              >
                <Check size={16} strokeWidth={2.5} />
                Save Area Group
              </button>
            </div>
          </div>

          {errorMessage ? <p className="settings-about__error">{errorMessage}</p> : null}

          <div className="create-area-group__grid">
            <section className="create-area-group__card">
              <div className="create-area-group__card-intro">
                <h2 className="create-area-group__card-title">Group Details</h2>
                <p className="create-area-group__card-subtitle">
                  Name and identity of this area group.
                </p>
              </div>

              <label className="create-area-group__field">
                <span className="create-area-group__label">Area group name *</span>
                <input
                  type="text"
                  className="create-area-group__input"
                  value={editorState.groupName}
                  onChange={(event) => updateEditor({ groupName: event.target.value })}
                  placeholder="Passages"
                />
              </label>

              <div className="create-area-group__field">
                <span className="create-area-group__label">Group type *</span>
                <div className="create-area-group__segmented" role="group" aria-label="Group type">
                  <button
                    type="button"
                    className="create-area-group__segment"
                    data-active={editorState.groupType === "user"}
                    onClick={() => updateEditor({ groupType: "user" })}
                  >
                    User
                  </button>
                  {canManageSpecialAreaGroups ? (
                    <button
                      type="button"
                      className="create-area-group__segment"
                      data-active={editorState.groupType === "special"}
                      onClick={() => updateEditor({ groupType: "special" })}
                    >
                      Special
                    </button>
                  ) : null}
                </div>
              </div>

              <div className="create-area-group__summary">
                <h3 className="create-area-group__summary-title">Group Summary</h3>
                <p className="create-area-group__summary-subtitle">
                  Overview of the areas currently included in this group.
                </p>
                <div className="create-area-group__summary-box">
                  <p>
                    Floors included in this group <strong>{editorFloorCount} Floor</strong>
                  </p>
                  <p>
                    Areas currently added <strong>{editorAreaCount} Areas</strong>
                  </p>
                </div>
              </div>
            </section>

            <section className="create-area-group__card create-area-group__card--areas">
              <div className="create-area-group__card-head">
                <div className="create-area-group__card-intro">
                  <h2 className="create-area-group__card-title">Selected Areas</h2>
                  <p className="create-area-group__card-subtitle">
                    Pick which areas belong to this group across all floors.
                  </p>
                </div>
                <button
                  type="button"
                  className="create-area-group__add-location"
                  onClick={() => setIsFloorDialogOpen(true)}
                >
                  <Plus size={16} strokeWidth={2.5} />
                  Add Location
                </button>
              </div>

              {editorState.selectedLocations.length === 0 ? (
                <div className="create-area-group__empty">
                  <p className="create-area-group__empty-title">No areas added yet</p>
                  <p className="create-area-group__empty-text">
                    Click <strong>+ Add Location</strong> to choose a floor and include areas in
                    this group.
                  </p>
                </div>
              ) : (
                <div className="create-area-group__selected-list">
                  {editorState.selectedLocations.map((location) => (
                    <div key={location.floorId} className="create-area-group__selected-floor">
                      <h3 className="create-area-group__selected-floor-title">{location.floorName}</h3>
                      <ul className="create-area-group__selected-areas">
                        {location.areas.map((area) => (
                          <li key={area.id} className="create-area-group__selected-area">
                            <span>{area.name}</span>
                            <button
                              type="button"
                              className="create-area-group__remove-area"
                              onClick={() => removeAreaFromEditor(location.floorId, area.id)}
                              aria-label={`Remove ${area.name}`}
                            >
                              <X size={14} strokeWidth={2} />
                            </button>
                          </li>
                        ))}
                      </ul>
                    </div>
                  ))}
                </div>
              )}
            </section>
          </div>
        </section>

        <SelectFloorDialog
          open={isFloorDialogOpen}
          onClose={() => setIsFloorDialogOpen(false)}
          onAdd={handleLocationsAdded}
        />

        <SettingsAreaGroupConfirmDialog
          open={saveConfirmOpen}
          title={editorState.mode === "edit" ? "Save Area Group Changes" : "Save Area Group"}
          message={
            editorState.mode === "edit"
              ? "Are you sure you want to make changes to this area group with the selected floors and areas."
              : "Are you sure you want to save this area group with the selected floors and areas."
          }
          details={[`Floors Included ${editorFloorCount}`, `Areas Added ${editorAreaCount}`]}
          confirmLabel={editorState.mode === "edit" ? "Save Changes" : "Save Area Group"}
          pending={isPending}
          onClose={() => setSaveConfirmOpen(false)}
          onConfirm={handleConfirmSave}
        />

        <ActionSuccessToast toast={toast} onClose={() => setToast(null)} />
      </>
    )
  }

  return (
    <>
      <section className="settings-area-groups" onClick={() => setMenuGroupId(null)}>
        <div className="settings-area-groups__header">
          <div>
            <h2 className="settings-about__title">Manage Area Groups</h2>
            <p className="settings-about__description">
              Group areas with identical controls and apply scenes to them together. Special groups
              are system-defined; user groups are yours to build.
            </p>
          </div>
        </div>

        {errorMessage ? <p className="settings-about__error">{errorMessage}</p> : null}
        {isPreparingEditor ? <p className="settings-floor__status">Preparing editor...</p> : null}

        {isLoading ? (
          <p className="settings-floor__status">Loading area groups...</p>
        ) : (
          <div className="settings-area-groups__content">
            {renderGroupSection(
              "Special Area Groups",
              "special",
              specialGroups,
              selectedSpecialGroupId,
            )}
            {renderGroupSection("User Area Groups", "user", userGroups, selectedUserGroupId)}
          </div>
        )}
      </section>

      <AreaGroupQuickViewDrawer
        open={quickViewGroupId != null}
        group={quickViewGroup}
        loading={quickViewLoading}
        allowManage={
          quickViewGroup?.special ? canManageSpecialAreaGroups : canManageAreaGroups
        }
        onClose={() => {
          setQuickViewGroupId(null)
          setQuickViewGroup(null)
        }}
        onEdit={() => {
          if (quickViewGroupId != null) void openEditorForGroup(quickViewGroupId, "edit")
        }}
        onDuplicate={() => {
          if (quickViewGroupId != null) void openEditorForGroup(quickViewGroupId, "duplicate")
        }}
        onDelete={() => {
          if (quickViewGroup) {
            setDeleteTarget(quickViewGroup)
            setQuickViewGroupId(null)
          }
        }}
      />

      <SettingsAreaGroupConfirmDialog
        open={deleteTarget != null}
        title="Delete Area Group"
        message="Remove this area group? This area group will be permanently removed."
        confirmLabel="Confirm"
        destructive
        pending={isPending}
        onClose={() => setDeleteTarget(null)}
        onConfirm={handleConfirmDelete}
      />

      <ActionSuccessToast toast={toast} onClose={() => setToast(null)} />
    </>
  )
}
