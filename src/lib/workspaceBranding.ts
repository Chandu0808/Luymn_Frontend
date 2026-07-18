import { getWorkspaceAssetUrl } from "../api/workspaceContent"
import { readWorkspaceBrandingCache } from "./workspaceBrandingCache"

export interface WorkspaceBrandingDisplay {
  label: string
  logoUrl: string | null
  logoAlt: string
  logoInitials: string
}

export function getWorkspaceInitials(value: string): string {
  return value
    .split(/\s+/)
    .map((part) => part[0] ?? "")
    .join("")
    .slice(0, 2)
    .toUpperCase()
}

/** Site/building portion from project names like "Amazon - BLR 37 Sattva". */
export function extractProjectSiteName(projectName: string): string {
  const trimmed = projectName.trim()
  if (!trimmed) return ""

  const separatorMatch = trimmed.match(/^(.+?)\s[-–·]\s+(.+)$/)
  if (separatorMatch) {
    return separatorMatch[2].trim()
  }

  return trimmed
}

export function buildWorkspaceLabel(
  clientName?: string | null,
  projectName?: string | null,
): string {
  const client = clientName?.trim()
  const project = projectName?.trim()

  if (client && project) {
    const site = extractProjectSiteName(project)
    if (site && site.toLowerCase() !== client.toLowerCase()) {
      return `${client} · ${site}`
    }
    return client
  }

  if (client) return client
  if (project) return extractProjectSiteName(project) || project
  return "Workspace"
}

export function resolveWorkspaceBranding(input: {
  clientName?: string | null
  projectName?: string | null
  logoImage?: string | null
}): WorkspaceBrandingDisplay {
  const clientName = input.clientName?.trim() || ""
  const projectName = input.projectName?.trim() || ""
  const logoAlt = clientName || projectName || "Workspace"

  return {
    label: buildWorkspaceLabel(clientName, projectName),
    logoUrl: getWorkspaceAssetUrl(input.logoImage ?? undefined),
    logoAlt,
    logoInitials: getWorkspaceInitials(logoAlt),
  }
}

export function resolveWorkspaceBrandingFromCache(): WorkspaceBrandingDisplay {
  const cached = readWorkspaceBrandingCache()
  if (!cached) {
    return resolveWorkspaceBranding({})
  }
  return resolveWorkspaceBranding(cached)
}
