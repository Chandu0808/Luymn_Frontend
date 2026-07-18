import { useEffect, type ReactNode } from "react"
import { useNavigate } from "react-router-dom"
import { usePermissions } from "../../contexts/AuthProfileContext"

interface RequirePermissionProps {
  allowed: boolean
  redirectTo: string
  children: ReactNode
}

export function RequirePermission({ allowed, redirectTo, children }: RequirePermissionProps) {
  const navigate = useNavigate()
  const { isProfileReady } = usePermissions()

  useEffect(() => {
    if (!isProfileReady) return
    if (!allowed) {
      navigate(redirectTo, { replace: true })
    }
  }, [allowed, isProfileReady, navigate, redirectTo])

  if (!isProfileReady || !allowed) return null
  return children
}
