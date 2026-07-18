import { useState } from "react"
import { useNavigate } from "react-router-dom"
import { fetchUserProfile, login } from "../api/auth"
import { mergeUserProfileIntoSession, saveAuthSession } from "../lib/authSession"
import type { LoginFormData } from "../types/auth"

export function useLoginSubmit() {
  const navigate = useNavigate()
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [loginError, setLoginError] = useState<string | null>(null)

  const submitLogin = async (data: LoginFormData) => {
    setIsSubmitting(true)
    setLoginError(null)

    try {
      const result = await login(data.userName.trim(), data.password)
      saveAuthSession(result)
      try {
        const profile = await fetchUserProfile()
        mergeUserProfileIntoSession(profile)
      } catch {
        // Continue with login response if profile fetch fails.
      }
      if (result.change_password) {
        navigate("/change-password", { replace: true })
      } else {
        navigate("/dashboard", { replace: true })
      }
    } catch (error) {
      setLoginError(error instanceof Error ? error.message : "Login failed")
    } finally {
      setIsSubmitting(false)
    }
  }

  return { isSubmitting, loginError, submitLogin }
}
