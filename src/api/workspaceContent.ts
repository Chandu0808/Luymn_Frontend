import { getStoredToken } from "../lib/authSession"
import { authGet } from "./client"
import { getApiBaseUrl } from "./config"

export interface ClientWorkspaceApiResponse {
  name?: string
  description?: string
  background_image?: string
  logo_image?: string
}

export interface LutronWorkspaceApiResponse {
  description?: string
  background_image?: string
}

export interface ProjectWorkspaceApiResponse {
  name?: string
  description?: string
  address?: string
  location_link?: string
  overall_area_size?: string | number
  installed_solutions?: Array<{ solution?: string }> | string[]
}

async function authFormRequest<T>(path: string, formData: FormData): Promise<T> {
  const token = getStoredToken()
  if (!token) {
    throw new Error("Not authenticated")
  }

  const response = await fetch(`${getApiBaseUrl()}${path}`, {
    method: "POST",
    headers: { Authorization: `Bearer ${token}` },
    body: formData,
  })

  if (!response.ok) {
    let detail = `Request failed (${response.status})`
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

  const text = await response.text()
  if (!text) return undefined as T
  return JSON.parse(text) as T
}

function normaliseOptionalText(value: string): string | null {
  const trimmed = value.trim()
  return trimmed ? trimmed : null
}

function toFileLabel(path?: string): string {
  if (!path) return ""
  const segments = path.split("/")
  return segments[segments.length - 1] ?? ""
}

export async function fetchLutronWorkspaceContent(): Promise<LutronWorkspaceApiResponse | null> {
  try {
    return await authGet<LutronWorkspaceApiResponse>("/home/lutron")
  } catch (error) {
    if (error instanceof Error && error.message.includes("(404)")) {
      return null
    }
    throw error
  }
}

export async function fetchClientWorkspaceContent(): Promise<ClientWorkspaceApiResponse | null> {
  try {
    return await authGet<ClientWorkspaceApiResponse>("/home/client")
  } catch (error) {
    if (error instanceof Error && error.message.includes("(404)")) {
      return null
    }
    throw error
  }
}

export async function fetchProjectWorkspaceContent(): Promise<ProjectWorkspaceApiResponse | null> {
  try {
    return await authGet<ProjectWorkspaceApiResponse>("/home/project")
  } catch (error) {
    if (error instanceof Error && error.message.includes("(404)")) {
      return null
    }
    throw error
  }
}

export async function saveLutronWorkspaceContent(input: {
  description: string
}): Promise<LutronWorkspaceApiResponse> {
  const formData = new FormData()
  const description = normaliseOptionalText(input.description)
  if (description) {
    formData.append("description", description)
  }
  return authFormRequest<LutronWorkspaceApiResponse>("/home/lutron", formData)
}

export async function saveClientWorkspaceContent(input: {
  name: string
  description: string
  backgroundImageFile?: File | null
  companyLogoFile?: File | null
}): Promise<ClientWorkspaceApiResponse> {
  const formData = new FormData()
  const name = normaliseOptionalText(input.name)
  const description = normaliseOptionalText(input.description)

  if (name) {
    formData.append("name", name)
  }
  if (description) {
    formData.append("description", description)
  }
  if (input.backgroundImageFile) {
    formData.append("background_image", input.backgroundImageFile)
  }
  if (input.companyLogoFile) {
    formData.append("logo_image", input.companyLogoFile)
  }

  return authFormRequest<ClientWorkspaceApiResponse>("/home/client", formData)
}

export async function saveProjectWorkspaceContent(input: {
  name: string
  description: string
  address: string
  locationLink: string
  overallAreaSize: string
  installedSolutions: string[]
}): Promise<ProjectWorkspaceApiResponse> {
  const formData = new FormData()
  const name = normaliseOptionalText(input.name)
  const description = normaliseOptionalText(input.description)
  const address = normaliseOptionalText(input.address)
  const locationLink = normaliseOptionalText(input.locationLink)
  const overallAreaSize = normaliseOptionalText(input.overallAreaSize)

  if (name) {
    formData.append("name", name)
  }
  if (description) {
    formData.append("description", description)
  }
  if (address) {
    formData.append("address", address)
  }
  if (locationLink) {
    formData.append("location_link", locationLink)
  }
  if (overallAreaSize) {
    formData.append("overall_area_size", overallAreaSize)
  }
  if (input.installedSolutions.length > 0) {
    formData.append("installed_solutions", input.installedSolutions.join(", "))
  }

  return authFormRequest<ProjectWorkspaceApiResponse>("/home/project", formData)
}

export function extractInstalledSolutions(
  value?: Array<{ solution?: string }> | string[],
): string[] {
  if (!value) return []
  return value
    .map((item) => {
      if (typeof item === "string") return item.trim()
      return item.solution?.trim() ?? ""
    })
    .filter(Boolean)
}

export function getUploadedFileLabel(path?: string): string {
  return toFileLabel(path)
}

export function getWorkspaceAssetUrl(path?: string): string | null {
  if (!path) return null
  if (path.startsWith("http")) return path
  const baseUrl = getApiBaseUrl().replace(/\/$/, "")
  const normalisedPath = path.startsWith("/") ? path : `/${path}`
  return `${baseUrl}${normalisedPath}`
}
