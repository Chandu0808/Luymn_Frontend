import type { AuthSession, FloorPermission, UserRole } from "../types/auth"
import type { SettingsSection } from "../types/settings"

export const PERMISSION_LEVEL: Record<FloorPermission, number> = {
  monitor: 1,
  monitor_control: 2,
  monitor_control_edit: 3,
}

const SETTINGS_SECTION_ROLES: Record<SettingsSection, UserRole[]> = {
  "about-workspace": ["Superadmin", "Admin"],
  theme: ["Superadmin", "Admin"],
  "rename-widget": ["Superadmin"],
  "manage-area-groups": ["Superadmin", "Admin", "Operator"],
  "area-size-load": ["Superadmin", "Admin", "Operator"],
  "email-server": ["Superadmin", "Admin"],
  users: ["Superadmin", "Admin", "Operator"],
  floor: ["Superadmin"],
  alerts: ["Superadmin"],
  processors: ["Superadmin"],
  maintenance: ["Superadmin"],
  fofp: ["Superadmin"],
  help: ["Superadmin"],
}

export function normalizeRole(value: string): UserRole | "" {
  const trimmed = value.trim().toLowerCase()
  if (trimmed === "superadmin" || trimmed === "super admin") return "Superadmin"
  if (trimmed === "admin") return "Admin"
  if (trimmed === "operator") return "Operator"
  return ""
}

export function isSuperadmin(role: string): boolean {
  return normalizeRole(role) === "Superadmin"
}

export function isAdminOrAbove(role: string): boolean {
  const normalized = normalizeRole(role)
  return normalized === "Superadmin" || normalized === "Admin"
}

export function getMaxOperatorLevel(floors: AuthSession["floors"]): number {
  if (!floors?.length) return 0
  return Math.max(...floors.map((floor) => PERMISSION_LEVEL[floor.floor_permission] ?? 0))
}

export function meetsMinLevel(session: AuthSession | null, minLevel: number): boolean {
  if (!session) return false
  const role = normalizeRole(session.role)
  if (role === "Superadmin" || role === "Admin") return true
  if (role !== "Operator") return false
  return getMaxOperatorLevel(session.floors) >= minLevel
}

export function canViewSettingsSection(role: string, section: SettingsSection): boolean {
  const normalized = normalizeRole(role)
  if (!normalized) return false
  return SETTINGS_SECTION_ROLES[section].includes(normalized)
}

export function getDefaultSettingsSection(role: string): SettingsSection {
  const normalized = normalizeRole(role)
  if (normalized === "Operator") return "manage-area-groups"
  return "about-workspace"
}

export function getVisibleSettingsSections(role: string): SettingsSection[] {
  return (Object.keys(SETTINGS_SECTION_ROLES) as SettingsSection[]).filter((section) =>
    canViewSettingsSection(role, section),
  )
}

export function canCreateRole(actorRole: string, targetRole: UserRole): boolean {
  const actor = normalizeRole(actorRole)
  if (actor === "Superadmin") return targetRole === "Admin" || targetRole === "Operator"
  if (actor === "Admin") return targetRole === "Operator"
  return false
}

export function canManageUser(actorRole: string, targetRole: UserRole): boolean {
  const actor = normalizeRole(actorRole)
  if (actor === "Operator") return false
  if (actor === "Superadmin") return true
  if (actor === "Admin") return targetRole === "Operator"
  return false
}

export function canEditContent(session: AuthSession | null): boolean {
  return meetsMinLevel(session, 3)
}

export function canControlContent(session: AuthSession | null): boolean {
  return meetsMinLevel(session, 2)
}

export function canManageFloors(session: AuthSession | null): boolean {
  return isSuperadmin(session?.role ?? "")
}

export function canUploadHelpFiles(session: AuthSession | null): boolean {
  return isSuperadmin(session?.role ?? "")
}

export function canCreateSchedule(session: AuthSession | null): boolean {
  return canEditContent(session)
}

export function canEditSchedule(session: AuthSession | null): boolean {
  return canEditContent(session)
}

export function canTriggerSchedule(session: AuthSession | null): boolean {
  return canControlContent(session)
}

export function canCreateQuickControl(session: AuthSession | null): boolean {
  return canEditContent(session)
}

export function canEditQuickControl(session: AuthSession | null): boolean {
  return canEditContent(session)
}

export function canTriggerQuickControl(session: AuthSession | null): boolean {
  return canControlContent(session)
}

export function canManageAreaGroups(session: AuthSession | null): boolean {
  return canEditContent(session)
}

export function canManageSpecialAreaGroups(session: AuthSession | null): boolean {
  return isSuperadmin(session?.role ?? "")
}
