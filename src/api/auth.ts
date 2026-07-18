import { getApiBaseUrl } from "./config"
import { getStoredToken } from "../lib/authSession"
import type { LoginResponse, UserProfileResponse } from "../types/auth"

interface ApiErrorBody {
  detail?: string | { msg: string }[]
}

function parseApiError(body: ApiErrorBody, fallback: string): string {
  const { detail } = body
  if (typeof detail === "string") return detail
  if (Array.isArray(detail) && detail.length > 0) {
    return detail.map((item) => item.msg).join(", ")
  }
  return fallback
}

export async function login(username: string, password: string): Promise<LoginResponse> {
  let response: Response
  try {
    response = await fetch(`${getApiBaseUrl()}/auth/login`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ username, password }),
    })
  } catch {
    throw new Error(
      "Cannot reach the API server. Start PostgreSQL, then run the backend on port 8000.",
    )
  }

  if (!response.ok) {
    const body = (await response.json().catch(() => ({}))) as ApiErrorBody
    throw new Error(parseApiError(body, "Invalid credentials"))
  }

  return response.json() as Promise<LoginResponse>
}

export async function changePassword(
  currentPassword: string,
  newPassword: string,
): Promise<{ status: string; message: string }> {
  const token = getStoredToken()
  if (!token) {
    throw new Error("Not authenticated")
  }

  let response: Response
  try {
    response = await fetch(`${getApiBaseUrl()}/auth/change_password`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify({
        current_password: currentPassword,
        new_password: newPassword,
      }),
    })
  } catch {
    throw new Error("Cannot reach the API server.")
  }

  if (!response.ok) {
    const body = (await response.json().catch(() => ({}))) as ApiErrorBody
    throw new Error(parseApiError(body, "Failed to change password"))
  }

  return response.json() as Promise<{ status: string; message: string }>
}

export async function fetchUserProfile(signal?: AbortSignal): Promise<UserProfileResponse> {
  const token = getStoredToken()
  if (!token) {
    throw new Error("Not authenticated")
  }

  let response: Response
  try {
    response = await fetch(`${getApiBaseUrl()}/auth/me`, {
      headers: { Authorization: `Bearer ${token}` },
      signal,
    })
  } catch {
    throw new Error("Cannot reach the API server.")
  }

  if (!response.ok) {
    const body = (await response.json().catch(() => ({}))) as ApiErrorBody
    throw new Error(parseApiError(body, "Failed to load user profile"))
  }

  return response.json() as Promise<UserProfileResponse>
}
