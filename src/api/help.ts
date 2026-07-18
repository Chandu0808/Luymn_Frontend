import { getStoredToken } from "../lib/authSession"
import { authGet } from "./client"
import { getApiBaseUrl } from "./config"

export interface HelpFileRecord {
  id: number
  name: string
  file_path: string
}

interface HelpUploadApiResponse {
  status: string
  message: string
  data?: HelpFileRecord
}

export async function fetchHelpFiles(): Promise<HelpFileRecord[]> {
  return authGet<HelpFileRecord[]>("/help/list")
}

export async function downloadHelpFileById(
  fileId: number,
  downloadName?: string,
): Promise<void> {
  const token = getStoredToken()
  if (!token) {
    throw new Error("Not authenticated")
  }

  const response = await fetch(`${getApiBaseUrl()}/help/download/${fileId}`, {
    headers: { Authorization: `Bearer ${token}` },
  })

  if (!response.ok) {
    let detail = `Download failed (${response.status})`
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

  const blob = await response.blob()
  const disposition = response.headers.get("Content-Disposition") ?? ""
  const filenameMatch = disposition.match(/filename="?([^";]+)"?/)
  const filename = downloadName ?? filenameMatch?.[1] ?? "help-file.pdf"

  const objectUrl = URL.createObjectURL(blob)
  const anchor = document.createElement("a")
  anchor.href = objectUrl
  anchor.download = filename
  document.body.appendChild(anchor)
  anchor.click()
  anchor.remove()
  URL.revokeObjectURL(objectUrl)
}

export async function uploadHelpFile(
  name: string,
  file: File,
): Promise<HelpUploadApiResponse> {
  const token = getStoredToken()
  if (!token) {
    throw new Error("Not authenticated")
  }

  const formData = new FormData()
  formData.append("name", name)
  formData.append("file", file)

  const response = await fetch(`${getApiBaseUrl()}/help/upload`, {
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

  const data = (await response.json()) as HelpUploadApiResponse
  if (data.status === "failed") {
    throw new Error(data.message || "Upload failed")
  }

  return data
}

/** Map help section keys to uploaded file ids (trimmed exact name match). */
export function mapHelpFilesByName(records: HelpFileRecord[]): Map<string, number> {
  const next = new Map<string, number>()
  for (const record of records) {
    next.set(record.name.trim(), record.id)
  }
  return next
}
