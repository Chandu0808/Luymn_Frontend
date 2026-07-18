import { useEffect, useState } from "react"
import {
  fetchClientWorkspaceContent,
  fetchProjectWorkspaceContent,
} from "../api/workspaceContent"
import { getStoredToken } from "../lib/authSession"
import {
  resolveWorkspaceBranding,
  resolveWorkspaceBrandingFromCache,
} from "../lib/workspaceBranding"
import { syncWorkspaceBrandingCache } from "../lib/workspaceBrandingCache"

export function useWorkspaceBranding() {
  const [branding, setBranding] = useState(resolveWorkspaceBrandingFromCache)
  const [logoFailed, setLogoFailed] = useState(false)

  useEffect(() => {
    let cancelled = false

    async function loadBranding() {
      if (!getStoredToken()) return

      const [clientResult, projectResult] = await Promise.allSettled([
        fetchClientWorkspaceContent(),
        fetchProjectWorkspaceContent(),
      ])

      if (cancelled) return

      const client = clientResult.status === "fulfilled" ? clientResult.value : null
      const project = projectResult.status === "fulfilled" ? projectResult.value : null

      syncWorkspaceBrandingCache({
        clientName: client?.name,
        projectName: project?.name,
        logoImage: client?.logo_image,
      })

      setBranding(
        resolveWorkspaceBranding({
          clientName: client?.name,
          projectName: project?.name,
          logoImage: client?.logo_image,
        }),
      )
      setLogoFailed(false)
    }

    void loadBranding()

    return () => {
      cancelled = true
    }
  }, [])

  return {
    label: branding.label,
    logoUrl: branding.logoUrl,
    logoAlt: branding.logoAlt,
    logoInitials: branding.logoInitials,
    logoFailed,
    setLogoFailed,
  }
}
