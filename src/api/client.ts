import { getStoredToken } from "../lib/authSession"
import { getApiBaseUrl } from "./config"

type QueryParamValue = string | number | (string | number)[]

export async function authGet<T>(
  path: string,
  params?: Record<string, QueryParamValue>,
): Promise<T> {
  const token = getStoredToken()
  if (!token) {
    throw new Error("Not authenticated")
  }

  let query = ""
  if (params) {
    const searchParams = new URLSearchParams()
    for (const [key, value] of Object.entries(params)) {
      if (Array.isArray(value)) {
        value.forEach((item) => searchParams.append(key, String(item)))
      } else {
        searchParams.append(key, String(value))
      }
    }
    query = `?${searchParams.toString()}`
  }

  const response = await fetch(`${getApiBaseUrl()}${path}${query}`, {
    headers: { Authorization: `Bearer ${token}` },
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

  return response.json() as Promise<T>
}

export async function authPost<T>(
  path: string,
  body?: unknown,
  params?: Record<string, QueryParamValue>,
): Promise<T> {
  const token = getStoredToken()
  if (!token) {
    throw new Error("Not authenticated")
  }

  let query = ""
  if (params) {
    const searchParams = new URLSearchParams()
    for (const [key, value] of Object.entries(params)) {
      if (Array.isArray(value)) {
        value.forEach((item) => searchParams.append(key, String(item)))
      } else {
        searchParams.append(key, String(value))
      }
    }
    query = `?${searchParams.toString()}`
  }

  const headers: Record<string, string> = { Authorization: `Bearer ${token}` }
  let payload: string | undefined
  if (body !== undefined) {
    headers["Content-Type"] = "application/json"
    payload = JSON.stringify(body)
  }

  const response = await fetch(`${getApiBaseUrl()}${path}${query}`, {
    method: "POST",
    headers,
    body: payload,
  })

  if (!response.ok) {
    let detail = `Request failed (${response.status})`
    try {
      const errorBody = (await response.json()) as { detail?: string | { msg?: string }[] }
      if (typeof errorBody.detail === "string") {
        detail = errorBody.detail
      } else if (Array.isArray(errorBody.detail) && errorBody.detail[0]?.msg) {
        detail = errorBody.detail[0].msg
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

export async function authPatch<T>(
  path: string,
  body?: unknown,
  params?: Record<string, QueryParamValue>,
): Promise<T> {
  const token = getStoredToken()
  if (!token) {
    throw new Error("Not authenticated")
  }

  let query = ""
  if (params) {
    const searchParams = new URLSearchParams()
    for (const [key, value] of Object.entries(params)) {
      if (Array.isArray(value)) {
        value.forEach((item) => searchParams.append(key, String(item)))
      } else {
        searchParams.append(key, String(value))
      }
    }
    query = `?${searchParams.toString()}`
  }

  const headers: Record<string, string> = { Authorization: `Bearer ${token}` }
  let payload: string | undefined
  if (body !== undefined) {
    headers["Content-Type"] = "application/json"
    payload = JSON.stringify(body)
  }

  const response = await fetch(`${getApiBaseUrl()}${path}${query}`, {
    method: "PATCH",
    headers,
    body: payload,
  })

  if (!response.ok) {
    let detail = `Request failed (${response.status})`
    try {
      const errorBody = (await response.json()) as { detail?: string | { msg?: string }[] }
      if (typeof errorBody.detail === "string") {
        detail = errorBody.detail
      } else if (Array.isArray(errorBody.detail) && errorBody.detail[0]?.msg) {
        detail = errorBody.detail[0].msg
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

export async function authPut<T>(path: string, body?: unknown): Promise<T> {
  const token = getStoredToken()
  if (!token) {
    throw new Error("Not authenticated")
  }

  const headers: Record<string, string> = { Authorization: `Bearer ${token}` }
  let payload: string | undefined
  if (body !== undefined) {
    headers["Content-Type"] = "application/json"
    payload = JSON.stringify(body)
  }

  const response = await fetch(`${getApiBaseUrl()}${path}`, {
    method: "PUT",
    headers,
    body: payload,
  })

  if (!response.ok) {
    let detail = `Request failed (${response.status})`
    try {
      const errorBody = (await response.json()) as {
        detail?: string | { msg?: string }[]
        message?: string
      }
      if (typeof errorBody.detail === "string") {
        detail = errorBody.detail
      } else if (Array.isArray(errorBody.detail) && errorBody.detail[0]?.msg) {
        detail = errorBody.detail[0].msg
      } else if (errorBody.message) {
        detail = errorBody.message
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

export async function authDelete(path: string): Promise<void> {
  const token = getStoredToken()
  if (!token) {
    throw new Error("Not authenticated")
  }

  const response = await fetch(`${getApiBaseUrl()}${path}`, {
    method: "DELETE",
    headers: { Authorization: `Bearer ${token}` },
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
}
