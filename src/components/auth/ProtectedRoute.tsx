import type { ReactNode } from "react"
import { Navigate } from "react-router-dom"
import { getStoredSession, isAuthenticated } from "../../lib/authSession"

interface ProtectedRouteProps {
  children: ReactNode
}

export function ProtectedRoute({ children }: ProtectedRouteProps) {
  if (!isAuthenticated()) {
    return <Navigate to="/login" replace />
  }

  const session = getStoredSession()
  if (session?.change_password) {
    return <Navigate to="/change-password" replace />
  }

  return children
}
