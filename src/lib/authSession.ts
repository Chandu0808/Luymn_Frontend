import type { AuthSession, LoginResponse, UserProfileResponse } from "../types/auth"

const TOKEN_KEY = "access_token"
const SESSION_KEY = "auth_session"

export function saveAuthSession(response: LoginResponse): void {
  localStorage.setItem(TOKEN_KEY, response.access_token)
  const session: AuthSession = {
    name: response.name,
    role: response.role,
    change_password: response.change_password,
  }
  localStorage.setItem(SESSION_KEY, JSON.stringify(session))
}

export function mergeUserProfileIntoSession(profile: UserProfileResponse): void {
  updateStoredSession({
    name: profile.name,
    role: profile.role,
    change_password: profile.change_password,
    floors: profile.floors ?? [],
  })
}

export function getStoredToken(): string | null {
  return localStorage.getItem(TOKEN_KEY)
}

export function isAuthenticated(): boolean {
  return getStoredToken() !== null
}

export function getStoredSession(): AuthSession | null {
  const raw = localStorage.getItem(SESSION_KEY)
  if (!raw) return null

  try {
    return JSON.parse(raw) as AuthSession
  } catch {
    return null
  }
}

export function updateStoredSession(patch: Partial<AuthSession>): void {
  const current = getStoredSession()
  if (!current) return
  const next: AuthSession = {
    ...current,
    ...patch,
  }
  localStorage.setItem(SESSION_KEY, JSON.stringify(next))
}

export function clearAuthSession(): void {
  localStorage.removeItem(TOKEN_KEY)
  localStorage.removeItem(SESSION_KEY)
}
