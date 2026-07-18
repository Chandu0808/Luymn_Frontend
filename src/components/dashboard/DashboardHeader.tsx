import { useEffect, useState } from "react"
import { CalendarDays, ChevronDown, Menu } from "lucide-react"
import { useWorkspaceBranding } from "../../hooks/useWorkspaceBranding"
import {
  prefetchDashboardEnergyTab,
  prefetchDashboardSpaceTab,
} from "../../lib/routePrefetch"
import { DASHBOARD_TABS, type DashboardTab } from "../../types/dashboard"

interface DashboardHeaderProps {
  activeTab: DashboardTab | null
  onTabChange: (tab: DashboardTab) => void
  onOpenMobileNav?: () => void
}

function formatHeaderDate(date: Date): string {
  return date.toLocaleDateString("en-US", {
    weekday: "long",
    month: "short",
    day: "numeric",
  })
}

function formatTime(date: Date): string {
  return date.toLocaleTimeString("en-GB", {
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
    hour12: false,
  })
}

export function DashboardHeader({
  activeTab,
  onTabChange,
  onOpenMobileNav,
}: DashboardHeaderProps) {
  const [now, setNow] = useState(() => new Date())
  const { label, logoUrl, logoAlt, logoInitials, logoFailed, setLogoFailed } =
    useWorkspaceBranding()

  useEffect(() => {
    const timer = window.setInterval(() => setNow(new Date()), 1000)
    return () => window.clearInterval(timer)
  }, [])

  const handleTabPrefetch = (tab: DashboardTab) => {
    if (tab === "Energy") prefetchDashboardEnergyTab()
    if (tab === "Space Utilisation") prefetchDashboardSpaceTab()
  }

  const handleKeyDown = (e: React.KeyboardEvent<HTMLElement>) => {
    if (!activeTab) return
    const currentIndex = DASHBOARD_TABS.indexOf(activeTab)
    if (currentIndex === -1) return

    let nextIndex = currentIndex
    if (e.key === "ArrowRight") {
      nextIndex = (currentIndex + 1) % DASHBOARD_TABS.length
    } else if (e.key === "ArrowLeft") {
      nextIndex = (currentIndex - 1 + DASHBOARD_TABS.length) % DASHBOARD_TABS.length
    } else {
      return
    }

    e.preventDefault()
    const nextTab = DASHBOARD_TABS[nextIndex]
    onTabChange(nextTab)

    // Focus the newly selected tab button after DOM updates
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
    <header className="dashboard-top-bar">
      <div className="dashboard-top-bar__shell">
        <div className="dashboard-top-bar__leading">
          {onOpenMobileNav ? (
            <button
              type="button"
              className="dashboard-top-bar__menu-btn"
              onClick={onOpenMobileNav}
              aria-label="Open navigation"
            >
              <Menu size={18} strokeWidth={2} />
            </button>
          ) : null}
          <button type="button" className="dashboard-top-bar__workspace">
            <span className="dashboard-top-bar__amazon-icon">
              {logoUrl && !logoFailed ? (
                <img
                  src={logoUrl}
                  alt={logoAlt}
                  className="dashboard-top-bar__amazon-logo"
                  onError={() => setLogoFailed(true)}
                />
              ) : (
                <span className="dashboard-top-bar__workspace-mark">{logoInitials}</span>
              )}
            </span>
            <span className="dashboard-top-bar__workspace-text">{label}</span>
            <ChevronDown className="dashboard-top-bar__chevron" size={14} strokeWidth={2} />
          </button>
        </div>

        <nav
          className="dashboard-top-bar__tabs"
          role="tablist"
          aria-label="Dashboard sections"
          onKeyDown={handleKeyDown}
        >
          {DASHBOARD_TABS.map((tab) => {
            const isActive = activeTab !== null && tab === activeTab
            return (
              <button
                key={tab}
                type="button"
                role="tab"
                aria-selected={isActive}
                onMouseEnter={() => handleTabPrefetch(tab)}
                onFocus={() => handleTabPrefetch(tab)}
                onClick={() => onTabChange(tab)}
                className="dashboard-top-bar__tab"
                data-active={isActive}
                aria-current={isActive ? "page" : undefined}
              >
                {tab}
              </button>
            )
          })}
        </nav>

        <div className="dashboard-top-bar__status">
          <div className="dashboard-top-bar__status-pill dashboard-top-bar__date">
            <CalendarDays size={14} strokeWidth={1.75} className="dashboard-top-bar__date-icon" />
            <span>{formatHeaderDate(now)}</span>
          </div>
          <div className="dashboard-top-bar__status-pill dashboard-top-bar__live">
            <span className="dashboard-top-bar__live-dot" />
            <span>LIVE</span>
            <span className="dashboard-top-bar__live-time">{formatTime(now)}</span>
          </div>
        </div>
      </div>
      <div className="dashboard-top-bar__gradient-line" aria-hidden="true" />
    </header>
  )
}
