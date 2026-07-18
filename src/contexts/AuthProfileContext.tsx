import {
  createContext,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from "react"
import { fetchUserProfile } from "../api/auth"
import { getStoredSession, mergeUserProfileIntoSession } from "../lib/authSession"
import {
  canCreateQuickControl,
  canCreateSchedule,
  canEditQuickControl,
  canEditSchedule,
  canManageAreaGroups,
  canManageFloors,
  canManageSpecialAreaGroups,
  canManageUser,
  canTriggerQuickControl,
  canTriggerSchedule,
  canUploadHelpFiles,
  canViewSettingsSection,
  getDefaultSettingsSection,
  getVisibleSettingsSections,
  normalizeRole,
} from "../lib/permissions"
import type { AuthSession, UserRole } from "../types/auth"
import type { SettingsSection } from "../types/settings"

export interface PermissionContextValue {
  session: AuthSession | null
  role: UserRole | ""
  isProfileReady: boolean
  canViewSettingsSection: (section: SettingsSection) => boolean
  visibleSettingsSections: SettingsSection[]
  defaultSettingsSection: SettingsSection
  canCreateSchedule: boolean
  canEditSchedule: boolean
  canTriggerSchedule: boolean
  canCreateQuickControl: boolean
  canEditQuickControl: boolean
  canTriggerQuickControl: boolean
  canManageAreaGroups: boolean
  canManageSpecialAreaGroups: boolean
  canManageFloors: boolean
  canUploadHelpFiles: boolean
  canManageUser: (targetRole: UserRole) => boolean
}

function buildPermissionValue(session: AuthSession | null, isProfileReady: boolean): PermissionContextValue {
  const role = normalizeRole(session?.role ?? "")

  return {
    session,
    role,
    isProfileReady,
    canViewSettingsSection: (section) => canViewSettingsSection(role, section),
    visibleSettingsSections: getVisibleSettingsSections(role),
    defaultSettingsSection: getDefaultSettingsSection(role),
    canCreateSchedule: canCreateSchedule(session),
    canEditSchedule: canEditSchedule(session),
    canTriggerSchedule: canTriggerSchedule(session),
    canCreateQuickControl: canCreateQuickControl(session),
    canEditQuickControl: canEditQuickControl(session),
    canTriggerQuickControl: canTriggerQuickControl(session),
    canManageAreaGroups: canManageAreaGroups(session),
    canManageSpecialAreaGroups: canManageSpecialAreaGroups(session),
    canManageFloors: canManageFloors(session),
    canUploadHelpFiles: canUploadHelpFiles(session),
    canManageUser: (targetRole) => canManageUser(role, targetRole),
  }
}

const AuthProfileContext = createContext<PermissionContextValue | null>(null)

export function AuthProfileProvider({ children }: { children: ReactNode }) {
  const [session, setSession] = useState<AuthSession | null>(() => getStoredSession())
  const [isProfileReady, setIsProfileReady] = useState(() => getStoredSession() !== null)

  useEffect(() => {
    let cancelled = false
    const controller = new AbortController()
    const timeoutId = window.setTimeout(() => controller.abort(), 10_000)

    async function loadProfile() {
      try {
        const profile = await fetchUserProfile(controller.signal)
        if (cancelled) return
        mergeUserProfileIntoSession(profile)
        setSession(getStoredSession())
      } catch {
        if (!cancelled) {
          setSession(getStoredSession())
        }
      } finally {
        window.clearTimeout(timeoutId)
        if (!cancelled) {
          setIsProfileReady(true)
        }
      }
    }

    void loadProfile()

    return () => {
      cancelled = true
      controller.abort()
      window.clearTimeout(timeoutId)
    }
  }, [])

  const value = useMemo(
    () => buildPermissionValue(session, isProfileReady),
    [session, isProfileReady],
  )

  return <AuthProfileContext.Provider value={value}>{children}</AuthProfileContext.Provider>
}

export function usePermissions(): PermissionContextValue {
  const context = useContext(AuthProfileContext)
  if (context) return context
  return buildPermissionValue(getStoredSession(), true)
}
