import {
  Bell,
  Circle,
  Cpu,
  Grid3x3,
  HelpCircle,
  Home,
  Layers,
  List,
  Lock,
  Mail,
  MapPin,
  Wrench,
  Users,
  type LucideIcon,
} from "lucide-react"
import { usePermissions } from "../../contexts/AuthProfileContext"
import { SETTINGS_NAV_ITEMS, type SettingsNavItem, type SettingsSection } from "../../types/settings"

const SECTION_ICONS: Record<SettingsSection, LucideIcon> = {
  "about-workspace": Home,
  theme: Circle,
  "rename-widget": Grid3x3,
  "manage-area-groups": Users,
  "area-size-load": List,
  "email-server": Mail,
  users: Users,
  floor: Layers,
  alerts: Bell,
  processors: Cpu,
  maintenance: Wrench,
  fofp: MapPin,
  help: HelpCircle,
}

interface SettingsNavProps {
  activeSection: SettingsSection
  onSectionChange: (section: SettingsSection) => void
}

function NavButton({
  item,
  isActive,
  onSelect,
}: {
  item: SettingsNavItem
  isActive: boolean
  onSelect: () => void
}) {
  const Icon = SECTION_ICONS[item.id]

  return (
    <button
      type="button"
      className="settings-nav__item"
      data-active={isActive}
      onClick={onSelect}
      aria-current={isActive ? "page" : undefined}
    >
      <Icon size={16} strokeWidth={1.75} className="settings-nav__icon" />
      <span className="settings-nav__label">{item.label}</span>
      {item.locked && <Lock size={14} strokeWidth={1.75} className="settings-nav__lock" />}
    </button>
  )
}

export function SettingsNav({ activeSection, onSectionChange }: SettingsNavProps) {
  const { canViewSettingsSection } = usePermissions()
  const visibleItems = SETTINGS_NAV_ITEMS.filter((item) => canViewSettingsSection(item.id))

  const handleKeyDown = (e: React.KeyboardEvent<HTMLElement>) => {
    const currentIndex = visibleItems.findIndex((item) => item.id === activeSection)
    if (currentIndex === -1) return

    if (e.key === "ArrowLeft") {
      const sidebarButtons = Array.from(document.querySelectorAll(".dashboard-sidebar__nav-item"))
      const settingsButton = sidebarButtons.find(
        (btn) => btn.textContent?.includes("Settings") || btn.getAttribute("title") === "Settings"
      ) as HTMLButtonElement | undefined
      if (settingsButton) {
        settingsButton.focus()
        e.preventDefault()
        return
      }
    }

    let nextIndex = currentIndex
    if (e.key === "ArrowDown") {
      nextIndex = (currentIndex + 1) % visibleItems.length
    } else if (e.key === "ArrowUp") {
      nextIndex = (currentIndex - 1 + visibleItems.length) % visibleItems.length
    } else {
      return
    }

    e.preventDefault()
    const nextItem = visibleItems[nextIndex]
    onSectionChange(nextItem.id)

    // Focus the newly selected button after DOM updates
    const currentTarget = e.currentTarget
    setTimeout(() => {
      const buttons = currentTarget.querySelectorAll("button")
      const nextButton = buttons[nextIndex] as HTMLButtonElement | undefined
      if (nextButton) {
        nextButton.focus()
      }
    }, 50)
  }

  return (
    <nav className="settings-nav" aria-label="Settings sections" onKeyDown={handleKeyDown}>
      {visibleItems.map((item) => (
        <NavButton
          key={item.id}
          item={item}
          isActive={activeSection === item.id}
          onSelect={() => onSectionChange(item.id)}
        />
      ))}
    </nav>
  )
}
