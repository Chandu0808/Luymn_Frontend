import { authGet, authPost } from "./client"
import { getStoredToken } from "../lib/authSession"
import { getApiBaseUrl } from "./config"

export interface ThemeBackgroundImage {
  id: string
  label: string
  path: string
  url: string
  selected: boolean
}

export interface ThemeBackgroundImagesResponse {
  status: string
  selected: string
  selected_path: string
  background_images: ThemeBackgroundImage[]
}

export interface ThemeResponse {
  status: string
  background_image: string
  ui_theme_colors: {
    background: string
    content: string
    button: string
  }
  heatmap_colors: {
    light: string
    occupancy: string
    energy: string
  }
}

export async function fetchThemeBackgroundImages(): Promise<ThemeBackgroundImagesResponse> {
  return authGet<ThemeBackgroundImagesResponse>("/theme/background_images")
}

export async function fetchTheme(): Promise<ThemeResponse> {
  return authGet<ThemeResponse>("/theme/")
}

export async function selectThemeBackgroundImage(path: string): Promise<{
  status: string
  background_image: string
  path: string
}> {
  return authPost("/theme/background/select", { path })
}

export async function uploadThemeBackgroundImage(file: File): Promise<{
  status: string
  background_image: string
}> {
  const token = getStoredToken()
  if (!token) {
    throw new Error("Not authenticated")
  }

  const formData = new FormData()
  formData.append("file", file)

  const response = await fetch(`${getApiBaseUrl()}/theme/background`, {
    method: "POST",
    headers: { Authorization: `Bearer ${token}` },
    body: formData,
  })

  if (!response.ok) {
    let detail = `Upload failed (${response.status})`
    try {
      const body = (await response.json()) as { detail?: string | { msg?: string }[] }
      if (typeof body.detail === "string") {
        detail = body.detail
      } else if (Array.isArray(body.detail) && body.detail[0]?.msg) {
        detail = body.detail[0].msg
      }
    } catch {
      // ignore non-JSON error bodies
    }
    throw new Error(detail)
  }

  return response.json() as Promise<{ status: string; background_image: string }>
}

export async function updateApplicationThemeColors(payload: {
  background?: string
  content?: string
  button?: string
}): Promise<{ status: string }> {
  return authPost("/theme/application", payload)
}

/** Same-origin URL so Vite can proxy `/background_image/*` to the API. */
export function themeBackgroundPublicUrl(pathOrUrl: string): string {
  const raw = pathOrUrl.trim()
  if (!raw) return ""
  if (raw.startsWith("/background_image/")) {
    return `${getApiBaseUrl().replace(/\/$/, "")}${raw}`
  }
  const marker = "/background_image/"
  const idx = raw.indexOf(marker)
  if (idx >= 0) {
    return `${getApiBaseUrl().replace(/\/$/, "")}${raw.slice(idx)}`
  }
  return raw
}
