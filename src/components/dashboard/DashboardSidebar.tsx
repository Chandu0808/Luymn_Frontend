import {
  Activity,
  Building2,
  CalendarDays,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  HelpCircle,
  KeyRound,
  LayoutDashboard,
  LogOut,
  Map,
  Settings,
  X,
  Zap,
} from "lucide-react"
import { useEffect, useRef, useState } from "react"
import { createPortal } from "react-dom"
import { useNavigate, useLocation } from "react-router-dom"
import lumynLogo from "../../assets/lumyn-logo.png"
import { clearAuthSession, getStoredSession, updateStoredSession } from "../../lib/authSession"
import { changePassword } from "../../api/auth"
import { prefetchRoutePath } from "../../lib/routePrefetch"
import { dashboardTokens } from "../../styles/dashboardTokens"

const mainNavItems = [
  { label: "Dashboard", icon: LayoutDashboard, path: "/dashboard" },
  { label: "Floor Plan", icon: Map, path: "/floor-plan" },
  { label: "Schedules", icon: CalendarDays, path: "/schedules" },
  { label: "Quick Controls", icon: Zap, path: "/quick-controls" },
  { label: "Activity Report", icon: Activity, path: "/activity-report" },
] as const

const bottomNavItems = [
  { label: "Settings", icon: Settings, path: "/settings" },
  { label: "Help", icon: HelpCircle, path: "/help" },
] as const

interface DashboardSidebarProps {
  collapsed: boolean
  onToggle: () => void
  mobileOpen?: boolean
  isMobileLayout?: boolean
  onNavigate?: () => void
}

function getInitials(name: string): string {
  return name
    .split(" ")
    .map((part) => part[0])
    .join("")
    .slice(0, 2)
    .toUpperCase()
}

function formatRole(role: string): string {
  if (role === "Superadmin") return "Super Admin"
  return role
}

function ResetPasswordDialog({
  open,
  currentPassword,
  newPassword,
  confirmPassword,
  errorMessage,
  pending,
  onCurrentPasswordChange,
  onNewPasswordChange,
  onConfirmPasswordChange,
  onClose,
  onSubmit,
}: {
  open: boolean
  currentPassword: string
  newPassword: string
  confirmPassword: string
  errorMessage: string | null
  pending: boolean
  onCurrentPasswordChange: (value: string) => void
  onNewPasswordChange: (value: string) => void
  onConfirmPasswordChange: (value: string) => void
  onClose: () => void
  onSubmit: () => void
}) {
  if (!open) return null

  return createPortal(
    <div className="floor-dialog__backdrop" role="presentation" onClick={onClose}>
      <div
        className="floor-dialog dashboard-sidebar__password-dialog"
        role="dialog"
        aria-modal="true"
        aria-labelledby="dashboard-sidebar-password-title"
        onClick={(event) => event.stopPropagation()}
      >
        <div className="dashboard-sidebar__password-header">
          <h2 id="dashboard-sidebar-password-title" className="floor-dialog__title">
            Reset Password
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
          Update your account password using your current password and a new secure password.
        </p>

        <div className="dashboard-sidebar__password-fields">
          <label className="dashboard-sidebar__password-field">
            <span className="dashboard-sidebar__password-label">Current Password</span>
            <input
              type="password"
              className="dashboard-sidebar__password-input"
              value={currentPassword}
              onChange={(event) => onCurrentPasswordChange(event.target.value)}
              disabled={pending}
            />
          </label>

          <label className="dashboard-sidebar__password-field">
            <span className="dashboard-sidebar__password-label">New Password</span>
            <input
              type="password"
              className="dashboard-sidebar__password-input"
              value={newPassword}
              onChange={(event) => onNewPasswordChange(event.target.value)}
              disabled={pending}
            />
          </label>

          <label className="dashboard-sidebar__password-field">
            <span className="dashboard-sidebar__password-label">Confirm New Password</span>
            <input
              type="password"
              className="dashboard-sidebar__password-input"
              value={confirmPassword}
              onChange={(event) => onConfirmPasswordChange(event.target.value)}
              disabled={pending}
            />
          </label>
        </div>

        {errorMessage ? <p className="dashboard-sidebar__password-error">{errorMessage}</p> : null}

        <div className="floor-dialog__footer">
          <button type="button" className="floor-dialog__cancel" onClick={onClose} disabled={pending}>
            Cancel
          </button>
          <button type="button" className="floor-dialog__confirm" onClick={onSubmit} disabled={pending}>
            {pending ? "Saving..." : "Save Password"}
          </button>
        </div>
      </div>
    </div>,
    document.body,
  )
}

export function DashboardSidebar({
  collapsed,
  onToggle,
  mobileOpen = true,
  isMobileLayout = false,
  onNavigate,
}: DashboardSidebarProps) {
  const navigate = useNavigate()
  const location = useLocation()
  const sidebarRef = useRef<HTMLElement | null>(null)
  const profileRef = useRef<HTMLDivElement | null>(null)
  const session = getStoredSession()
  const userName = session?.name ?? "User"
  const userRole = formatRole(session?.role ?? "Operator")
  const [profileMenuOpen, setProfileMenuOpen] = useState(false)
  const [passwordDialogOpen, setPasswordDialogOpen] = useState(false)
  const [currentPassword, setCurrentPassword] = useState("")
  const [newPassword, setNewPassword] = useState("")
  const [confirmPassword, setConfirmPassword] = useState("")
  const [passwordError, setPasswordError] = useState<string | null>(null)
  const [isChangingPassword, setIsChangingPassword] = useState(false)
  const { colors } = dashboardTokens
  const sidebarWidth = collapsed
    ? dashboardTokens.layout.sidebarCollapsedWidth
    : dashboardTokens.layout.sidebarWidth
  const isDrawerHidden = isMobileLayout && !mobileOpen

  useEffect(() => {
    function handlePointerDown(event: MouseEvent) {
      if (profileRef.current && !profileRef.current.contains(event.target as Node)) {
        setProfileMenuOpen(false)
      }
    }

    document.addEventListener("mousedown", handlePointerDown)
    return () => document.removeEventListener("mousedown", handlePointerDown)
  }, [])

  useEffect(() => {
    if (!isDrawerHidden) return
    const active = document.activeElement
    if (active instanceof HTMLElement && sidebarRef.current?.contains(active)) {
      active.blur()
    }
  }, [isDrawerHidden])

  const handleLogout = () => {
    clearAuthSession()
    onNavigate?.()
    navigate("/login", { replace: true })
  }

  const resetPasswordState = () => {
    setPasswordDialogOpen(false)
    setCurrentPassword("")
    setNewPassword("")
    setConfirmPassword("")
    setPasswordError(null)
  }

  const closePasswordDialog = () => {
    if (isChangingPassword) return
    resetPasswordState()
  }

  const handleOpenWorkspace = () => {
    setProfileMenuOpen(false)
    onNavigate?.()
    navigate("/workspace")
  }

  const handleOpenResetPassword = () => {
    setProfileMenuOpen(false)
    setPasswordError(null)
    setPasswordDialogOpen(true)
  }

  const handlePasswordSubmit = async () => {
    if (!currentPassword.trim()) {
      setPasswordError("Current password is required.")
      return
    }
    if (!newPassword.trim()) {
      setPasswordError("New password is required.")
      return
    }
    if (newPassword.trim().length < 8) {
      setPasswordError("New password must be at least 8 characters.")
      return
    }
    if (newPassword !== confirmPassword) {
      setPasswordError("New password and confirm password must match.")
      return
    }

    setIsChangingPassword(true)
    setPasswordError(null)

    try {
      await changePassword(currentPassword, newPassword)
      updateStoredSession({ change_password: false })
      resetPasswordState()
    } catch (error) {
      setPasswordError(error instanceof Error ? error.message : "Failed to change password")
    } finally {
      setIsChangingPassword(false)
    }
  }

  const isNavActive = (path: string | null) => {
    if (!path) return false
    return location.pathname === path || location.pathname.startsWith(`${path}/`)
  }

  const handleNavClick = (path: string | null) => {
    if (!path) return
    navigate(path)
    onNavigate?.()
  }

  const handleNavPrefetch = (path: string | null) => {
    if (path) prefetchRoutePath(path)
  }

  const getNavActiveStyle = (active: boolean) => {
    if (!active) {
      return {
        backgroundColor: "transparent",
        color: colors.navText,
        fontWeight: 500 as const,
      }
    }

    if (location.pathname.startsWith("/settings")) {
      return {
        backgroundColor: "rgba(255, 255, 255, 0.88)",
        color: "#111827",
        fontWeight: 600 as const,
      }
    }

    if (location.pathname.startsWith("/floor-plan")) {
      return {
        backgroundColor: "rgba(255, 255, 255, 0.88)",
        color: "#111827",
        fontWeight: 600 as const,
      }
    }

    if (location.pathname.startsWith("/schedules")) {
      return {
        backgroundColor: "rgba(255, 255, 255, 0.88)",
        color: "#111827",
        fontWeight: 600 as const,
      }
    }

    if (location.pathname.startsWith("/quick-controls")) {
      return {
        backgroundColor: "rgba(255, 255, 255, 0.88)",
        color: "#111827",
        fontWeight: 600 as const,
      }
    }

    if (location.pathname.startsWith("/activity-report")) {
      return {
        backgroundColor: "rgba(255, 255, 255, 0.88)",
        color: "#111827",
        fontWeight: 600 as const,
      }
    }

    if (location.pathname.startsWith("/help")) {
      return {
        backgroundColor: "rgba(255, 255, 255, 0.88)",
        color: "#111827",
        fontWeight: 600 as const,
      }
    }

    return {
      backgroundColor: colors.navActiveBg,
      color: colors.navActiveText,
      fontWeight: 600 as const,
    }
  }

  const handleKeyDown = (e: React.KeyboardEvent<HTMLElement>) => {
    const allNavItems = [...mainNavItems, ...bottomNavItems]
    const activeIndex = allNavItems.findIndex((item) => isNavActive(item.path))
    if (activeIndex === -1) return

    if (e.key === "ArrowRight" && allNavItems[activeIndex]?.path === "/settings") {
      const settingsNav = document.querySelector(".settings-nav")
      if (settingsNav) {
        const activeButton = settingsNav.querySelector('button[data-active="true"]') as HTMLButtonElement | undefined
        if (activeButton) {
          activeButton.focus()
          e.preventDefault()
          return
        }
      }
    }

    let nextIndex = activeIndex
    if (e.key === "ArrowDown") {
      nextIndex = (activeIndex + 1) % allNavItems.length
    } else if (e.key === "ArrowUp") {
      nextIndex = (activeIndex - 1 + allNavItems.length) % allNavItems.length
    } else {
      return
    }

    e.preventDefault()
    const nextItem = allNavItems[nextIndex]
    navigate(nextItem.path)
    onNavigate?.()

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
    <aside
      ref={sidebarRef}
      className={`dashboard-sidebar${collapsed ? " dashboard-sidebar--collapsed" : ""}${mobileOpen ? " dashboard-sidebar--mobile-open" : ""}`}
      style={{ width: sidebarWidth }}
      inert={isDrawerHidden ? true : undefined}
    >
      <button
        type="button"
        className="dashboard-sidebar__toggle"
        onClick={onToggle}
        aria-label={collapsed ? "Expand sidebar" : "Collapse sidebar"}
        aria-expanded={!collapsed}
      >
        {collapsed ? <ChevronRight size={14} strokeWidth={2} /> : <ChevronLeft size={14} strokeWidth={2} />}
      </button>

      <div className="dashboard-sidebar__brand flex items-center gap-2 px-6 pb-6 pt-8">
        <img src={lumynLogo} alt="Lumyn" width={28} height={28} className="shrink-0 object-contain" />
        <span
          className="dashboard-sidebar__brand-text text-lg font-semibold"
          style={{ color: colors.heading, fontFamily: "Inter, sans-serif" }}
        >
          Lumyn
        </span>
      </div>

      <nav
        className="dashboard-sidebar__nav flex min-h-0 flex-1 flex-col gap-1 overflow-y-auto px-4"
        onKeyDown={handleKeyDown}
      >
        {mainNavItems.map(({ label, icon: Icon, path }) => {
          const active = isNavActive(path)
          return (
            <button
              key={label}
              type="button"
              title={collapsed ? label : undefined}
              onMouseEnter={() => handleNavPrefetch(path)}
              onFocus={() => handleNavPrefetch(path)}
              onClick={() => handleNavClick(path)}
              className="dashboard-sidebar__nav-item flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-left text-sm transition-colors"
              style={getNavActiveStyle(active)}
            >
              <Icon size={18} strokeWidth={active ? 2.2 : 1.8} className="shrink-0" />
              <span className="dashboard-sidebar__nav-label flex-1">{label}</span>
              {active && !collapsed && <ChevronRight size={16} className="dashboard-sidebar__nav-chevron" />}
            </button>
          )
        })}

        {bottomNavItems.map(({ label, icon: Icon, path }) => {
          const active = isNavActive(path)
          return (
            <button
              key={label}
              type="button"
              title={collapsed ? label : undefined}
              onMouseEnter={() => handleNavPrefetch(path)}
              onFocus={() => handleNavPrefetch(path)}
              onClick={() => handleNavClick(path)}
              className="dashboard-sidebar__nav-item flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-left text-sm transition-colors"
              style={getNavActiveStyle(active)}
            >
              <Icon size={18} strokeWidth={active ? 2.2 : 1.8} className="shrink-0" />
              <span className="dashboard-sidebar__nav-label flex-1">{label}</span>
              {active && !collapsed && <ChevronRight size={16} className="dashboard-sidebar__nav-chevron" />}
            </button>
          )
        })}
      </nav>

      <div
        ref={profileRef}
        className="dashboard-sidebar__user mx-4 mb-6 mt-auto flex shrink-0 items-center gap-3 rounded-2xl px-3 py-3"
        style={{ backgroundColor: "rgba(255, 255, 255, 0.55)" }}
      >
        <button
          type="button"
          onClick={() => setProfileMenuOpen((previous) => !previous)}
          className="dashboard-sidebar__profile-trigger"
          aria-haspopup="menu"
          aria-expanded={profileMenuOpen}
          aria-label="Open profile menu"
        >
          <div
            className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full text-sm font-semibold text-white"
            style={{ backgroundColor: "#2563EB" }}
          >
            {getInitials(userName)}
          </div>
          <div className="dashboard-sidebar__user-info min-w-0 flex-1">
            <p className="truncate text-sm font-semibold" style={{ color: colors.heading }}>
              {userName}
            </p>
            <p className="truncate text-xs" style={{ color: colors.subtitle }}>
              {userRole}
            </p>
          </div>
          {!collapsed ? <ChevronDown size={16} className="dashboard-sidebar__profile-chevron" /> : null}
        </button>

        {profileMenuOpen ? (
          <div className="dashboard-sidebar__profile-menu" role="menu" aria-label="Profile menu">
            <button
              type="button"
              className="dashboard-sidebar__profile-item"
              onClick={handleOpenWorkspace}
              role="menuitem"
            >
              <Building2 size={16} />
              <span>Workspace</span>
            </button>
            <button
              type="button"
              className="dashboard-sidebar__profile-item"
              onClick={handleOpenResetPassword}
              role="menuitem"
            >
              <KeyRound size={16} />
              <span>Reset Password</span>
            </button>
            <button
              type="button"
              className="dashboard-sidebar__profile-item dashboard-sidebar__profile-item--danger"
              onClick={handleLogout}
              role="menuitem"
            >
              <LogOut size={16} />
              <span>Logout</span>
            </button>
          </div>
        ) : null}
      </div>

      <ResetPasswordDialog
        open={passwordDialogOpen}
        currentPassword={currentPassword}
        newPassword={newPassword}
        confirmPassword={confirmPassword}
        errorMessage={passwordError}
        pending={isChangingPassword}
        onCurrentPasswordChange={setCurrentPassword}
        onNewPasswordChange={setNewPassword}
        onConfirmPasswordChange={setConfirmPassword}
        onClose={closePasswordDialog}
        onSubmit={handlePasswordSubmit}
      />
    </aside>
  )
}
