import type { ReactNode } from "react"
import { Navigate } from "react-router-dom"
import { getStoredSession, isAuthenticated } from "../../lib/authSession"

interface ChangePasswordRouteProps {
  children: ReactNode
}

export function ChangePasswordRoute({ children }: ChangePasswordRouteProps) {
  if (!isAuthenticated()) {
    return <Navigate to="/login" replace />
  }

  const session = getStoredSession()
  if (!session?.change_password) {
    return <Navigate to="/dashboard" replace />
  }

  return children
}
