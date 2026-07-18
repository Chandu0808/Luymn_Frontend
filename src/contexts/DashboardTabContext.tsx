import { createContext, useCallback, useContext, type ReactNode } from "react"
import { useLocation, useNavigate } from "react-router-dom"
import {
  getDashboardPathFromTab,
  getDashboardTabFromPath,
  type DashboardTab,
} from "../types/dashboard"

interface DashboardTabContextValue {
  activeTab: DashboardTab | null
  setActiveTab: (tab: DashboardTab) => void
}

const DashboardTabContext = createContext<DashboardTabContextValue | null>(null)

export function DashboardTabProvider({ children }: { children: ReactNode }) {
  const location = useLocation()
  const navigate = useNavigate()
  const activeTab = getDashboardTabFromPath(location.pathname)

  const setActiveTab = useCallback(
    (tab: DashboardTab) => {
      const nextPath = getDashboardPathFromTab(tab)
      if (location.pathname !== nextPath) {
        navigate(nextPath)
      }
    },
    [location.pathname, navigate],
  )

  return (
    <DashboardTabContext.Provider value={{ activeTab, setActiveTab }}>
      {children}
    </DashboardTabContext.Provider>
  )
}

export function useDashboardTab(): DashboardTabContextValue {
  const context = useContext(DashboardTabContext)
  if (!context) {
    throw new Error("useDashboardTab must be used within DashboardTabProvider")
  }
  return context
}
