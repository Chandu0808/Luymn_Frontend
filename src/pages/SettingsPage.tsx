import { useEffect, useMemo } from "react"
import { useLocation, useNavigate } from "react-router-dom"
import { usePermissions } from "../contexts/AuthProfileContext"
import { getSettingsFloorEditorMode } from "../lib/settingsFloorRoute"
import {
  getSettingsSectionPath,
  parseSettingsSectionFromPath,
} from "../lib/settingsRoute"
import { SettingsPageHeader } from "../components/settings/SettingsPageHeader"
import { SettingsPanel } from "../components/settings/SettingsPanel"
import { PageContentSkeleton } from "../components/dashboard/PageContentSkeleton"
import type { SettingsSection } from "../types/settings"

function resolveActiveSection(
  pathname: string,
  locationState: unknown,
  defaultSection: SettingsSection,
  canView: (section: SettingsSection) => boolean,
): SettingsSection {
  if (getSettingsFloorEditorMode(pathname)) return "floor"

  const fromPath = parseSettingsSectionFromPath(pathname)
  if (fromPath && canView(fromPath)) return fromPath

  const fromState = (locationState as { section?: SettingsSection } | null)?.section
  if (fromState && canView(fromState)) return fromState

  return canView(defaultSection) ? defaultSection : defaultSection
}

export function SettingsPage() {
  const location = useLocation()
  const navigate = useNavigate()
  const {
    canViewSettingsSection,
    canManageFloors,
    defaultSettingsSection,
    isProfileReady,
  } = usePermissions()
  const floorEditorMode = getSettingsFloorEditorMode(location.pathname)
  const isFloorEditor = floorEditorMode !== null

  const activeSection = useMemo(() => {
    if (!isProfileReady) return defaultSettingsSection
    return resolveActiveSection(
      location.pathname,
      location.state,
      defaultSettingsSection,
      canViewSettingsSection,
    )
  }, [
    canViewSettingsSection,
    defaultSettingsSection,
    isProfileReady,
    location.pathname,
    location.state,
  ])

  useEffect(() => {
    if (!isProfileReady) return

    if (isFloorEditor && !canManageFloors) {
      navigate(getSettingsSectionPath(defaultSettingsSection), { replace: true })
      return
    }

    if (getSettingsFloorEditorMode(location.pathname)) return

    const sectionFromPath = parseSettingsSectionFromPath(location.pathname)
    if (sectionFromPath && canViewSettingsSection(sectionFromPath)) return

    const normalized = location.pathname.replace(/\/+$/, "")
    if (normalized === "/settings") {
      navigate(getSettingsSectionPath(defaultSettingsSection), {
        replace: true,
        state: location.state,
      })
      return
    }

    if (!canViewSettingsSection(activeSection)) {
      navigate(getSettingsSectionPath(defaultSettingsSection), { replace: true })
    }
  }, [
    activeSection,
    canManageFloors,
    canViewSettingsSection,
    defaultSettingsSection,
    isFloorEditor,
    isProfileReady,
    location.pathname,
    location.state,
    navigate,
  ])

  const handleSectionChange = (section: SettingsSection) => {
    if (!canViewSettingsSection(section)) return
    navigate(getSettingsSectionPath(section))
  }

  if (!isProfileReady) {
    return (
      <div className="settings-page">
        <PageContentSkeleton />
      </div>
    )
  }

  return (
    <div className="settings-page">
      {!isFloorEditor && <SettingsPageHeader />}
      <SettingsPanel
        activeSection={activeSection}
        onSectionChange={handleSectionChange}
        floorEditorMode={floorEditorMode}
      />
    </div>
  )
}
