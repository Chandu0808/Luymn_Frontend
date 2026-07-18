const CACHE_KEY = "lutron_workspace_branding"

export interface WorkspaceBrandingCache {
  clientName?: string
  projectName?: string
  logoImage?: string
}

export function readWorkspaceBrandingCache(): WorkspaceBrandingCache | null {
  try {
    const raw = localStorage.getItem(CACHE_KEY)
    if (!raw) return null
    return JSON.parse(raw) as WorkspaceBrandingCache
  } catch {
    return null
  }
}

export function writeWorkspaceBrandingCache(data: WorkspaceBrandingCache): void {
  try {
    localStorage.setItem(CACHE_KEY, JSON.stringify(data))
  } catch {
    // ignore quota / private browsing errors
  }
}

export function syncWorkspaceBrandingCache(input: {
  clientName?: string | null
  projectName?: string | null
  logoImage?: string | null
}): void {
  const cached = readWorkspaceBrandingCache() ?? {}
  writeWorkspaceBrandingCache({
    clientName: input.clientName?.trim() || cached.clientName,
    projectName: input.projectName?.trim() || cached.projectName,
    logoImage: input.logoImage ?? cached.logoImage,
  })
}
