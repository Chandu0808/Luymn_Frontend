import { ChevronDown, Pencil, Plus, Search, X } from "lucide-react"
import { useEffect, useMemo, useRef, useState } from "react"
import { createPortal } from "react-dom"
import { fetchFloorOptions } from "../../api/floors"
import {
  createWorkspaceUser,
  deleteWorkspaceUser,
  fetchWorkspaceUsers,
  updateWorkspaceUser,
  type FloorPermission,
  type UserRole,
  type WorkspaceUser,
} from "../../api/users"
import { ActionSuccessToast } from "../feedback/ActionSuccessToast"
import { getStoredSession } from "../../lib/authSession"
import { getCrudToast, type ActionToastContent } from "../../lib/actionMessages"
import {
  canCreateRole,
  canManageUser,
} from "../../lib/permissions"
import type { FloorOption } from "../../types/floor"

type DialogMode = "add" | "edit"

interface UserFormState {
  name: string
  email: string
  password: string
  role: UserRole | ""
  floorIds: number[]
  permission: FloorPermission | ""
}

const ROLE_OPTIONS: UserRole[] = ["Superadmin", "Admin", "Operator"]

const PERMISSION_OPTIONS: Array<{ value: FloorPermission; label: string }> = [
  { value: "monitor", label: "Monitoring Only" },
  { value: "monitor_control", label: "Monitoring & Control" },
  { value: "monitor_control_edit", label: "Monitoring, Edit & Control" },
]

const EMPTY_FORM: UserFormState = {
  name: "",
  email: "",
  password: "",
  role: "",
  floorIds: [],
  permission: "",
}

function formatRoleLabel(role: UserRole): string {
  if (role === "Superadmin") return "Super Admin"
  return role
}

function formatPermissionLabel(permission: FloorPermission): string {
  return PERMISSION_OPTIONS.find((option) => option.value === permission)?.label ?? permission
}

function getCreatableRoles(actorRole: string): UserRole[] {
  return ROLE_OPTIONS.filter((role) => canCreateRole(actorRole, role))
}

function formatFloorLabel(floorIds: number[], floors: FloorOption[]): string {
  if (floorIds.length === 0) return "Select a floor"
  if (floorIds.length === 1) {
    const floor = floors.find((item) => item.id === floorIds[0])
    return floor?.name ?? `Floor ${floorIds[0]}`
  }

  const names = floorIds
    .map((id) => floors.find((item) => item.id === id)?.name ?? `Floor ${id}`)
    .sort((a, b) => a.localeCompare(b, undefined, { numeric: true }))

  if (names.length <= 2) return names.join(", ")
  return `${names[0]} - ${names[names.length - 1]}`
}

function formatAssignedFloors(user: WorkspaceUser): string {
  if (user.role === "Superadmin") {
    return "All Floors - Monitor, Control & Edit"
  }
  if (user.role === "Admin") {
    return "All Floors - Monitor & Control"
  }

  const permissions = user.user_permissions ?? []
  if (permissions.length === 0) return "Not configured"

  const grouped = new Map<FloorPermission, string[]>()
  for (const permission of permissions) {
    const label = permission.floor_name?.trim() || `Floor ${permission.floor_id}`
    const bucket = grouped.get(permission.permission_type) ?? []
    bucket.push(label)
    grouped.set(permission.permission_type, bucket)
  }

  return [...grouped.entries()]
    .map(([permissionType, floorNames]) => {
      const floorsText =
        floorNames.length === 1
          ? floorNames[0]
          : floorNames.length === 2
            ? `${floorNames[0]}, ${floorNames[1]}`
            : `Floors ${floorNames[0]} - ${floorNames[floorNames.length - 1]}`
      return `${floorsText} - ${formatPermissionLabel(permissionType)}`
    })
    .join(" · ")
}

function buildFormFromUser(user: WorkspaceUser): UserFormState {
  const permissions = user.user_permissions ?? []
  const floorIds = permissions.map((permission) => permission.floor_id)
  const uniquePermissions = new Set(permissions.map((permission) => permission.permission_type))

  return {
    name: user.name,
    email: user.email,
    password: "",
    role: user.role,
    floorIds,
    permission:
      uniquePermissions.size === 1
        ? (permissions[0]?.permission_type ?? "")
        : permissions[0]?.permission_type ?? "",
  }
}

function UsersSelect<T extends string>({
  label,
  value,
  options,
  placeholder,
  disabled,
  onChange,
}: {
  label: string
  value: T | ""
  options: Array<{ value: T; label: string }>
  placeholder: string
  disabled?: boolean
  onChange: (next: T) => void
}) {
  const containerRef = useRef<HTMLDivElement | null>(null)
  const [open, setOpen] = useState(false)
  const selectedLabel = options.find((option) => option.value === value)?.label ?? placeholder

  useEffect(() => {
    if (!open) return undefined

    function handlePointerDown(event: MouseEvent) {
      if (containerRef.current && !containerRef.current.contains(event.target as Node)) {
        setOpen(false)
      }
    }

    document.addEventListener("mousedown", handlePointerDown)
    return () => document.removeEventListener("mousedown", handlePointerDown)
  }, [open])

  return (
    <label className="settings-users__field">
      <span className="settings-users__label">{label}</span>
      <div className="settings-users__selectbox" ref={containerRef}>
        <button
          type="button"
          className="settings-users__trigger"
          data-open={open}
          disabled={disabled}
          onClick={() => setOpen((previous) => !previous)}
        >
          <span className="settings-users__trigger-value">{selectedLabel}</span>
          <ChevronDown size={14} strokeWidth={2} className="settings-users__trigger-chevron" />
        </button>
        {open ? (
          <div className="settings-users__menu" role="listbox">
            {options.map((option) => (
              <button
                key={option.value}
                type="button"
                role="option"
                className="settings-users__option"
                data-selected={value === option.value}
                onClick={() => {
                  onChange(option.value)
                  setOpen(false)
                }}
              >
                {option.label}
              </button>
            ))}
          </div>
        ) : null}
      </div>
    </label>
  )
}

function UsersFloorMultiSelect({
  floors,
  selectedFloorIds,
  disabled,
  onChange,
}: {
  floors: FloorOption[]
  selectedFloorIds: number[]
  disabled?: boolean
  onChange: (next: number[]) => void
}) {
  const containerRef = useRef<HTMLDivElement | null>(null)
  const [open, setOpen] = useState(false)

  useEffect(() => {
    if (!open) return undefined

    function handlePointerDown(event: MouseEvent) {
      if (containerRef.current && !containerRef.current.contains(event.target as Node)) {
        setOpen(false)
      }
    }

    document.addEventListener("mousedown", handlePointerDown)
    return () => document.removeEventListener("mousedown", handlePointerDown)
  }, [open])

  function toggleFloor(floorId: number) {
    if (selectedFloorIds.includes(floorId)) {
      onChange(selectedFloorIds.filter((id) => id !== floorId))
      return
    }
    onChange([...selectedFloorIds, floorId].sort((a, b) => a - b))
  }

  return (
    <label className="settings-users__field">
      <span className="settings-users__label">Floor</span>
      <div className="settings-users__selectbox" ref={containerRef}>
        <button
          type="button"
          className="settings-users__trigger"
          data-open={open}
          disabled={disabled}
          onClick={() => setOpen((previous) => !previous)}
        >
          <span className="settings-users__trigger-value">
            {formatFloorLabel(selectedFloorIds, floors)}
          </span>
          <ChevronDown size={14} strokeWidth={2} className="settings-users__trigger-chevron" />
        </button>
        {open ? (
          <div className="settings-users__menu settings-users__menu--floors" role="listbox">
            {floors.map((floor) => {
              const checked = selectedFloorIds.includes(floor.id)
              return (
                <button
                  key={floor.id}
                  type="button"
                  role="option"
                  className="settings-users__floor-option"
                  data-selected={checked}
                  onClick={() => toggleFloor(floor.id)}
                >
                  <span className="settings-users__floor-check" data-checked={checked} aria-hidden />
                  <span>{floor.name}</span>
                </button>
              )
            })}
          </div>
        ) : null}
      </div>
    </label>
  )
}

function UserFormDialog({
  open,
  mode,
  form,
  floors,
  creatableRoles,
  pending,
  errorMessage,
  onClose,
  onChange,
  onSubmit,
}: {
  open: boolean
  mode: DialogMode
  form: UserFormState
  floors: FloorOption[]
  creatableRoles: UserRole[]
  pending: boolean
  errorMessage: string | null
  onClose: () => void
  onChange: (patch: Partial<UserFormState>) => void
  onSubmit: () => void
}) {
  if (!open) return null

  const showAccessFields = form.role === "Operator"
  const roleOptions = (mode === "edit" && form.role ? [form.role] : creatableRoles).map((role) => ({
    value: role,
    label: formatRoleLabel(role),
  }))

  return createPortal(
    <div className="floor-dialog__backdrop" role="presentation" onClick={onClose}>
      <div
        className="floor-dialog settings-users__dialog"
        role="dialog"
        aria-modal="true"
        aria-labelledby="settings-users-dialog-title"
        onClick={(event) => event.stopPropagation()}
      >
        <div className="settings-users__dialog-header">
          <h2 id="settings-users-dialog-title" className="floor-dialog__title">
            {mode === "add" ? "Add New User" : "Edit User"}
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

        <div className="settings-users__dialog-grid">
          <label className="settings-users__field">
            <span className="settings-users__label">Full Name *</span>
            <input
              type="text"
              className="settings-users__input"
              value={form.name}
              onChange={(event) => onChange({ name: event.target.value })}
              disabled={pending}
            />
          </label>

          <label className="settings-users__field">
            <span className="settings-users__label">Email *</span>
            <input
              type="email"
              className="settings-users__input"
              value={form.email}
              onChange={(event) => onChange({ email: event.target.value })}
              disabled={pending}
            />
          </label>

          <label className="settings-users__field">
            <span className="settings-users__label">
              Password {mode === "add" ? "*" : ""}
            </span>
            <input
              type="password"
              className="settings-users__input"
              value={form.password}
              onChange={(event) => onChange({ password: event.target.value })}
              disabled={pending}
              placeholder={mode === "edit" ? "Leave blank to keep current password" : ""}
            />
          </label>

          <UsersSelect
            label="Role *"
            value={form.role}
            options={roleOptions}
            placeholder="Select role"
            disabled={pending || mode === "edit"}
            onChange={(role) =>
              onChange({
                role,
                floorIds: role === "Operator" ? form.floorIds : [],
                permission: role === "Operator" ? form.permission : "",
              })
            }
          />
        </div>

        {showAccessFields ? (
          <div className="settings-users__access">
            <span className="settings-users__access-title">Add Access</span>
            <div className="settings-users__dialog-grid settings-users__dialog-grid--access">
              <UsersFloorMultiSelect
                floors={floors}
                selectedFloorIds={form.floorIds}
                disabled={pending}
                onChange={(floorIds) => onChange({ floorIds })}
              />
              <UsersSelect
                label="Permission"
                value={form.permission}
                options={PERMISSION_OPTIONS}
                placeholder="Select access permission"
                disabled={pending}
                onChange={(permission) => onChange({ permission })}
              />
            </div>
          </div>
        ) : null}

        {errorMessage ? <p className="settings-users__error">{errorMessage}</p> : null}

        <div className="floor-dialog__footer">
          <button type="button" className="floor-dialog__cancel" onClick={onClose} disabled={pending}>
            Cancel
          </button>
          <button type="button" className="floor-dialog__confirm" onClick={onSubmit} disabled={pending}>
            {pending ? "Please wait..." : mode === "add" ? "Add User" : "Save Changes"}
          </button>
        </div>
      </div>
    </div>,
    document.body,
  )
}

function DeleteUserDialog({
  open,
  userName,
  pending,
  onClose,
  onConfirm,
}: {
  open: boolean
  userName: string
  pending: boolean
  onClose: () => void
  onConfirm: () => void
}) {
  if (!open) return null

  return createPortal(
    <div className="floor-dialog__backdrop" role="presentation" onClick={onClose}>
      <div
        className="floor-dialog settings-users__dialog settings-users__dialog--delete"
        role="dialog"
        aria-modal="true"
        aria-labelledby="settings-users-delete-title"
        onClick={(event) => event.stopPropagation()}
      >
        <div className="settings-users__dialog-header">
          <h2 id="settings-users-delete-title" className="floor-dialog__title">
            Delete User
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
        <p className="floor-dialog__message floor-dialog__message--left">
          Are you sure you want to delete <strong>{userName}</strong>? This user will lose access to
          the workspace immediately.
        </p>
        <div className="floor-dialog__footer">
          <button type="button" className="floor-dialog__cancel" onClick={onClose} disabled={pending}>
            Cancel
          </button>
          <button type="button" className="floor-dialog__confirm" onClick={onConfirm} disabled={pending}>
            {pending ? "Deleting..." : "Delete User"}
          </button>
        </div>
      </div>
    </div>,
    document.body,
  )
}

export function UsersPanel() {
  const session = getStoredSession()
  const actorRole = session?.role ?? "Operator"
  const creatableRoles = useMemo(() => getCreatableRoles(actorRole), [actorRole])

  const [users, setUsers] = useState<WorkspaceUser[]>([])
  const [floors, setFloors] = useState<FloorOption[]>([])
  const [searchQuery, setSearchQuery] = useState("")
  const [isLoading, setIsLoading] = useState(true)
  const [loadError, setLoadError] = useState<string | null>(null)
  const [dialogMode, setDialogMode] = useState<DialogMode | null>(null)
  const [editingUser, setEditingUser] = useState<WorkspaceUser | null>(null)
  const [form, setForm] = useState<UserFormState>(EMPTY_FORM)
  const [formError, setFormError] = useState<string | null>(null)
  const [isSaving, setIsSaving] = useState(false)
  const [deleteTarget, setDeleteTarget] = useState<WorkspaceUser | null>(null)
  const [isDeleting, setIsDeleting] = useState(false)
  const [toast, setToast] = useState<ActionToastContent | null>(null)

  useEffect(() => {
    let cancelled = false

    async function loadUsersPanel() {
      setIsLoading(true)
      setLoadError(null)

      try {
        const [usersResult, floorsResult] = await Promise.allSettled([
          fetchWorkspaceUsers(),
          fetchFloorOptions(),
        ])

        if (cancelled) return

        if (usersResult.status === "fulfilled") {
          setUsers(usersResult.value)
        } else {
          setLoadError(
            usersResult.reason instanceof Error
              ? usersResult.reason.message
              : "Failed to load users",
          )
        }

        if (floorsResult.status === "fulfilled") {
          setFloors(floorsResult.value)
        }
      } catch (error) {
        if (!cancelled) {
          setLoadError(error instanceof Error ? error.message : "Failed to load users")
        }
      } finally {
        if (!cancelled) setIsLoading(false)
      }
    }

    void loadUsersPanel()

    return () => {
      cancelled = true
    }
  }, [])

  const filteredUsers = useMemo(() => {
    const query = searchQuery.trim().toLowerCase()
    if (!query) return users

    return users.filter((user) => {
      const assigned = formatAssignedFloors(user).toLowerCase()
      return (
        user.name.toLowerCase().includes(query) ||
        user.email.toLowerCase().includes(query) ||
        formatRoleLabel(user.role).toLowerCase().includes(query) ||
        assigned.includes(query)
      )
    })
  }, [searchQuery, users])

  function openAddDialog() {
    setDialogMode("add")
    setEditingUser(null)
    setForm({
      ...EMPTY_FORM,
      role: creatableRoles[0] ?? "",
    })
    setFormError(null)
  }

  function openEditDialog(user: WorkspaceUser) {
    setDialogMode("edit")
    setEditingUser(user)
    setForm(buildFormFromUser(user))
    setFormError(null)
  }

  function closeFormDialog() {
    if (isSaving) return
    setDialogMode(null)
    setEditingUser(null)
    setForm(EMPTY_FORM)
    setFormError(null)
  }

  function validateForm(): string | null {
    if (!form.name.trim()) return "Full name is required."
    if (!form.email.trim()) return "Email is required."
    if (dialogMode === "add" && !form.password.trim()) return "Password is required."
    if (!form.role) return "Role is required."
    if (form.role === "Operator") {
      if (form.floorIds.length === 0) return "Select at least one floor for Operator users."
      if (!form.permission) return "Select an access permission for Operator users."
    }
    return null
  }

  async function reloadUsers() {
    const nextUsers = await fetchWorkspaceUsers()
    setUsers(nextUsers)
  }

  async function handleSaveUser() {
    const validationError = validateForm()
    if (validationError) {
      setFormError(validationError)
      return
    }

    setIsSaving(true)
    setFormError(null)

    try {
      const floorPayload =
        form.role === "Operator" && form.permission
          ? form.floorIds.map((floorId) => ({
              floor_id: floorId,
              floor_permission: form.permission as FloorPermission,
            }))
          : undefined

      if (dialogMode === "add") {
        await createWorkspaceUser({
          name: form.name.trim(),
          email: form.email.trim(),
          password: form.password,
          role: form.role as UserRole,
          floor: floorPayload,
        })
        await reloadUsers()
        setToast(getCrudToast("User", "created"))
      } else if (editingUser) {
        await updateWorkspaceUser(editingUser.id, {
          name: form.name.trim(),
          email: form.email.trim(),
          password: form.password.trim() ? form.password : undefined,
          floor: floorPayload,
        })
        await reloadUsers()
        setToast(getCrudToast("User", "updated"))
      }

      closeFormDialog()
    } catch (error) {
      setFormError(error instanceof Error ? error.message : "Failed to save user")
    } finally {
      setIsSaving(false)
    }
  }

  async function handleDeleteUser() {
    if (!deleteTarget) return

    setIsDeleting(true)
    try {
      await deleteWorkspaceUser(deleteTarget.id)
      await reloadUsers()
      setToast(getCrudToast("User", "deleted"))
      setDeleteTarget(null)
    } catch (error) {
      setLoadError(error instanceof Error ? error.message : "Failed to delete user")
      setDeleteTarget(null)
    } finally {
      setIsDeleting(false)
    }
  }

  return (
    <div className="settings-users">
      <div className="settings-users__header">
        <div>
          <h2 className="settings-users__title">Users</h2>
          <p className="settings-users__description">
            Manage who can access this workspace and what they can do.
          </p>
        </div>
        {creatableRoles.length > 0 ? (
          <button type="button" className="settings-users__add-btn" onClick={openAddDialog}>
            <Plus size={14} strokeWidth={2.5} />
            Add User
          </button>
        ) : null}
      </div>

      {loadError ? <p className="settings-users__error">{loadError}</p> : null}

      <div className="settings-users__toolbar">
        <span className="settings-users__count">Total Users - {users.length}</span>
        <label className="settings-users__search">
          <Search size={14} strokeWidth={2} className="settings-users__search-icon" />
          <input
            type="search"
            className="settings-users__search-input"
            placeholder="Search users, roles, or floors..."
            value={searchQuery}
            onChange={(event) => setSearchQuery(event.target.value)}
          />
        </label>
      </div>

      <div className="settings-users__table-wrap">
        <table className="settings-users__table">
          <thead>
            <tr>
              <th>Name</th>
              <th>Role</th>
              <th>Assigned Floors</th>
              <th>Actions</th>
            </tr>
          </thead>
          <tbody>
            {isLoading ? (
              <tr>
                <td colSpan={4} className="settings-users__empty-row">
                  Loading users...
                </td>
              </tr>
            ) : filteredUsers.length === 0 ? (
              <tr>
                <td colSpan={4} className="settings-users__empty-row">
                  No users found.
                </td>
              </tr>
            ) : (
              filteredUsers.map((user) => {
                const canManage = canManageUser(actorRole, user.role)
                return (
                  <tr key={user.id}>
                    <td>
                      <div className="settings-users__name-cell">
                        <strong>{user.name}</strong>
                        <span>{user.email}</span>
                      </div>
                    </td>
                    <td>{formatRoleLabel(user.role)}</td>
                    <td>{formatAssignedFloors(user)}</td>
                    <td>
                      <div className="settings-users__actions">
                        <button
                          type="button"
                          className="settings-users__action-btn"
                          aria-label={`Edit ${user.name}`}
                          disabled={!canManage}
                          onClick={() => openEditDialog(user)}
                        >
                          <Pencil size={14} strokeWidth={2} />
                        </button>
                        <button
                          type="button"
                          className="settings-users__action-btn settings-users__action-btn--danger"
                          aria-label={`Delete ${user.name}`}
                          disabled={!canManage}
                          onClick={() => setDeleteTarget(user)}
                        >
                          <X size={14} strokeWidth={2.5} />
                        </button>
                      </div>
                    </td>
                  </tr>
                )
              })
            )}
          </tbody>
        </table>
      </div>

      <UserFormDialog
        open={dialogMode !== null}
        mode={dialogMode ?? "add"}
        form={form}
        floors={floors}
        creatableRoles={creatableRoles}
        pending={isSaving}
        errorMessage={formError}
        onClose={closeFormDialog}
        onChange={(patch) => setForm((previous) => ({ ...previous, ...patch }))}
        onSubmit={() => {
          void handleSaveUser()
        }}
      />

      <DeleteUserDialog
        open={deleteTarget !== null}
        userName={deleteTarget?.name ?? ""}
        pending={isDeleting}
        onClose={() => {
          if (!isDeleting) setDeleteTarget(null)
        }}
        onConfirm={() => {
          void handleDeleteUser()
        }}
      />

      <ActionSuccessToast toast={toast} onClose={() => setToast(null)} />
    </div>
  )
}
