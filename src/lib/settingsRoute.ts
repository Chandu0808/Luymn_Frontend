import { getSettingsFloorEditorMode } from "./settingsFloorRoute"
import type { SettingsSection } from "../types/settings"

const SETTINGS_SECTION_SLUGS: SettingsSection[] = [
  "about-workspace",
  "theme",
  "rename-widget",
  "manage-area-groups",
  "area-size-load",
  "email-server",
  "users",
  "floor",
  "alerts",
  "processors",
  "maintenance",
  "fofp",
  "help",
]

const SECTION_SLUG_SET = new Set<string>(SETTINGS_SECTION_SLUGS)

export function getSettingsSectionPath(section: SettingsSection): string {
  return `/settings/${section}`
}

export function parseSettingsSectionFromPath(pathname: string): SettingsSection | null {
  if (getSettingsFloorEditorMode(pathname)) return null

  const normalized = pathname.replace(/\/+$/, "")
  if (normalized === "/settings") return null

  const prefix = "/settings/"
  if (!normalized.startsWith(prefix)) return null

  const remainder = normalized.slice(prefix.length)
  const firstSegment = remainder.split("/")[0]

  if (firstSegment === "floor") {
    return remainder === "floor" ? "floor" : null
  }

  if (SECTION_SLUG_SET.has(firstSegment)) {
    return firstSegment as SettingsSection
  }

  return null
}

/** True for browser page URLs under /settings (not backend API paths like /settings/alerts_display_status). */
export function isSettingsSpaNavigationPath(pathname: string): boolean {
  const normalized = pathname.replace(/\/+$/, "")
  if (normalized === "/settings") return true
  if (getSettingsFloorEditorMode(normalized)) return true
  if (normalized === "/settings/floor") return true
  return parseSettingsSectionFromPath(normalized) !== null
}
