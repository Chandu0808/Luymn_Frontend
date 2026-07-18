import type { SettingsSection } from "../../types/settings"
import { AlertsSettingsPanel } from "./AlertsSettingsPanel"
import { AboutWorkspacePanel } from "./AboutWorkspacePanel"
import { AreaSizeLoadPanel } from "./AreaSizeLoadPanel"
import { AreaCalculationPanel } from "./AreaCalculationPanel"
import { CorrectCoordinatePanel } from "./CorrectCoordinatePanel"
import { CreateFloorPanel } from "./CreateFloorPanel"
import { EmailServerPanel } from "./EmailServerPanel"
import { EditFloorPanel } from "./EditFloorPanel"
import { FloorPanel } from "./FloorPanel"
import { HelpSettingsPanel } from "./HelpSettingsPanel"
import { MaintenanceSettingsPanel } from "./MaintenanceSettingsPanel"
import { ManageAreaGroupsPanel } from "./ManageAreaGroupsPanel"
import { FofpSettingsPanel } from "./FofpSettingsPanel"
import { ProcessorsPanel } from "./ProcessorsPanel"
import { RenameWidgetPanel } from "./RenameWidgetPanel"
import { SettingsNav } from "./SettingsNav"
import { ThemePanel } from "./ThemePanel"
import { UsersPanel } from "./UsersPanel"

interface SettingsPanelProps {
  activeSection: SettingsSection
  onSectionChange: (section: SettingsSection) => void
  floorEditorMode?: "create" | "edit" | "correct-coordinates" | "area-calculation" | null
}

function SettingsSectionContent({ section }: { section: SettingsSection }) {
  switch (section) {
    case "about-workspace":
      return <AboutWorkspacePanel />
    case "theme":
      return <ThemePanel />
    case "rename-widget":
      return <RenameWidgetPanel />
    case "manage-area-groups":
      return <ManageAreaGroupsPanel />
    case "area-size-load":
      return <AreaSizeLoadPanel />
    case "email-server":
      return <EmailServerPanel />
    case "users":
      return <UsersPanel />
    case "floor":
      return <FloorPanel />
    case "alerts":
      return <AlertsSettingsPanel />
    case "processors":
      return <ProcessorsPanel />
    case "maintenance":
      return <MaintenanceSettingsPanel />
    case "fofp":
      return <FofpSettingsPanel />
    case "help":
      return <HelpSettingsPanel />
    default:
      return <AboutWorkspacePanel />
  }
}

export function SettingsPanel({
  activeSection,
  onSectionChange,
  floorEditorMode = null,
}: SettingsPanelProps) {
  return (
    <div className="settings-panel">
      <div className="settings-panel__nav-card">
        <SettingsNav activeSection={activeSection} onSectionChange={onSectionChange} />
      </div>
      <div className="settings-panel__content-card">
        {floorEditorMode === "create" ? (
          <CreateFloorPanel />
        ) : floorEditorMode === "edit" ? (
          <EditFloorPanel />
        ) : floorEditorMode === "correct-coordinates" ? (
          <CorrectCoordinatePanel />
        ) : floorEditorMode === "area-calculation" ? (
          <AreaCalculationPanel />
        ) : (
          <SettingsSectionContent section={activeSection} />
        )}
      </div>
    </div>
  )
}
