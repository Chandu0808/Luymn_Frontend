import { useEffect, useState } from "react"
import { Outlet, useLocation } from "react-router-dom"
import { AuthProfileProvider } from "../../contexts/AuthProfileContext"
import { DashboardTabProvider, useDashboardTab } from "../../contexts/DashboardTabContext"
import { useIsMobileLayout } from "../../hooks/useIsMobileLayout"
import { dashboardTokens } from "../../styles/dashboardTokens"
import { DashboardFooter } from "./DashboardFooter"
import { DashboardHeader } from "./DashboardHeader"
import { DashboardSidebar } from "./DashboardSidebar"

function DashboardLayoutFrame() {
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false)
  const [mobileNavOpen, setMobileNavOpen] = useState(false)
  const { activeTab, setActiveTab } = useDashboardTab()
  const location = useLocation()
  const isMobileLayout = useIsMobileLayout()
  const isSettingsPage = location.pathname.startsWith("/settings")

  useEffect(() => {
    setMobileNavOpen(false)
  }, [location.pathname, location.search])

  // Global page scroll support via ArrowUp/ArrowDown/PageUp/PageDown
  useEffect(() => {
    const handleGlobalKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null
      if (
        target &&
        (target.tagName === "INPUT" ||
          target.tagName === "TEXTAREA" ||
          target.isContentEditable)
      ) {
        return
      }

      if (
        target &&
        (target.closest("[role='dialog']") ||
          target.closest(".floor-dialog") ||
          target.closest(".dashboard-sidebar") ||
          target.closest(".dashboard-top-bar__tabs") ||
          target.closest(".settings-nav") ||
          target.closest(".floor-plan-map__viewport"))
      ) {
        return
      }

      const scrollable = document.querySelector(".dashboard-shell__content") as HTMLElement | null
      if (!scrollable) return

      const SCROLL_STEP = 50
      const PAGE_SCROLL_STEP = scrollable.clientHeight * 0.8

      if (e.key === "ArrowDown") {
        scrollable.scrollTop += SCROLL_STEP
        e.preventDefault()
      } else if (e.key === "ArrowUp") {
        scrollable.scrollTop -= SCROLL_STEP
        e.preventDefault()
      } else if (e.key === "PageDown") {
        scrollable.scrollTop += PAGE_SCROLL_STEP
        e.preventDefault()
      } else if (e.key === "PageUp") {
        scrollable.scrollTop -= PAGE_SCROLL_STEP
        e.preventDefault()
      }
    }

    window.addEventListener("keydown", handleGlobalKeyDown, { capture: true })
    return () => {
      window.removeEventListener("keydown", handleGlobalKeyDown, { capture: true })
    }
  }, [])

  useEffect(() => {
    if (!isMobileLayout) setMobileNavOpen(false)
  }, [isMobileLayout])

  useEffect(() => {
    if (!isMobileLayout || !mobileNavOpen) return
    const previousOverflow = document.body.style.overflow
    document.body.style.overflow = "hidden"
    return () => {
      document.body.style.overflow = previousOverflow
    }
  }, [isMobileLayout, mobileNavOpen])

  const mainMarginLeft = isMobileLayout
    ? 0
    : sidebarCollapsed
      ? dashboardTokens.layout.sidebarCollapsedWidth
      : dashboardTokens.layout.sidebarWidth

  return (
    <div
      className={`dashboard-layout lumyn-bg${isMobileLayout ? " dashboard-layout--mobile" : ""}`}
      data-mobile-nav={mobileNavOpen ? "open" : "closed"}
    >
      {isMobileLayout && mobileNavOpen ? (
        <button
          type="button"
          className="dashboard-mobile-nav-backdrop"
          aria-label="Close navigation"
          onClick={() => setMobileNavOpen(false)}
        />
      ) : null}

      <DashboardSidebar
        collapsed={isMobileLayout ? false : sidebarCollapsed}
        onToggle={() => {
          if (isMobileLayout) {
            setMobileNavOpen((open) => !open)
            return
          }
          setSidebarCollapsed((prev) => !prev)
        }}
        mobileOpen={isMobileLayout ? mobileNavOpen : true}
        isMobileLayout={isMobileLayout}
        onNavigate={() => setMobileNavOpen(false)}
      />

      <main
        className="dashboard-main"
        style={{ marginLeft: mainMarginLeft }}
      >
        <div className={`dashboard-shell${isSettingsPage ? " dashboard-shell--settings" : ""}`}>
          <div className="dashboard-shell__header">
            <DashboardHeader
              activeTab={activeTab}
              onTabChange={setActiveTab}
              onOpenMobileNav={
                isMobileLayout ? () => setMobileNavOpen(true) : undefined
              }
            />
          </div>
          <div
            className={`dashboard-shell__content${isSettingsPage ? " dashboard-shell__content--settings" : ""}`}
          >
            <Outlet />
            <DashboardFooter />
          </div>
        </div>
      </main>
    </div>
  )
}

export function DashboardLayout() {
  return (
    <AuthProfileProvider>
      <DashboardTabProvider>
        <DashboardLayoutFrame />
      </DashboardTabProvider>
    </AuthProfileProvider>
  )
}
