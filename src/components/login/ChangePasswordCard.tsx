import { useState } from "react"
import { useNavigate } from "react-router-dom"
import { Eye, EyeOff } from "lucide-react"
import { changePassword } from "../../api/auth"
import { clearAuthSession } from "../../lib/authSession"
import { loginTokens } from "../../styles/loginTokens"
import { LumynLogo } from "./LumynLogo"
import { BrandFooter } from "./BrandFooter"

export function ChangePasswordCard() {
  const navigate = useNavigate()
  const [currentPassword, setCurrentPassword] = useState("")
  const [newPassword, setNewPassword] = useState("")
  const [confirmPassword, setConfirmPassword] = useState("")
  const [showCurrentPassword, setShowCurrentPassword] = useState(false)
  const [showNewPassword, setShowNewPassword] = useState(false)
  const [showConfirmPassword, setShowConfirmPassword] = useState(false)
  const [errorMessage, setErrorMessage] = useState<string | null>(null)
  const [isSubmitting, setIsSubmitting] = useState(false)

  const { colors, card, spacing, input, button, typography } = loginTokens

  const labelStyle = {
    fontFamily: "Inter, sans-serif",
    fontSize: typography.labelSize,
    fontWeight: typography.labelWeight,
    letterSpacing: typography.labelLetterSpacing,
    textTransform: "uppercase" as const,
    color: colors.label,
  }

  const inputStyle = {
    height: input.height,
    borderRadius: input.borderRadius,
    paddingLeft: input.paddingX,
    paddingRight: input.paddingX,
    fontFamily: "Inter, sans-serif",
    fontSize: typography.inputSize,
    fontWeight: typography.inputWeight,
    color: colors.inputText,
    borderColor: colors.inputBorder,
  }

  const isFormValid =
    currentPassword.trim().length > 0 &&
    newPassword.trim().length >= 8 &&
    confirmPassword.trim().length > 0

  const handleSubmit = async (event: React.FormEvent) => {
    event.preventDefault()
    setErrorMessage(null)

    if (!currentPassword.trim()) {
      setErrorMessage("Current password is required.")
      return
    }
    if (newPassword.trim().length < 8) {
      setErrorMessage("New password must be at least 8 characters.")
      return
    }
    if (newPassword !== confirmPassword) {
      setErrorMessage("New password and confirm password must match.")
      return
    }
    if (newPassword === currentPassword) {
      setErrorMessage("New password must be different from your current password.")
      return
    }

    setIsSubmitting(true)

    try {
      await changePassword(currentPassword, newPassword)
      clearAuthSession()
      navigate("/login", { replace: true, state: { passwordChanged: true } })
    } catch (error) {
      setErrorMessage(error instanceof Error ? error.message : "Failed to change password")
    } finally {
      setIsSubmitting(false)
    }
  }

  return (
    <div
      className="login-card w-full shrink-0 p-6 sm:p-8 lg:p-10"
      style={{
        maxWidth: card.width,
        borderRadius: card.borderRadius,
        backgroundColor: colors.cardBg,
        boxShadow: card.shadow,
      }}
    >
      <div className="mb-6 flex items-center justify-center sm:mb-8">
        <LumynLogo size={36} />
      </div>

      <div className="mb-6 text-center sm:mb-8">
        <h1
          className="mb-2"
          style={{
            fontFamily: "Inter, sans-serif",
            fontSize: "1.25rem",
            fontWeight: 600,
            color: colors.inputText,
          }}
        >
          Set your new password
        </h1>
        <p
          style={{
            fontFamily: "Inter, sans-serif",
            fontSize: "0.875rem",
            color: colors.label,
            lineHeight: 1.5,
          }}
        >
          You must change your password before continuing.
        </p>
      </div>

      <form
        onSubmit={handleSubmit}
        style={{ display: "flex", flexDirection: "column", gap: spacing.fieldGap }}
        noValidate
      >
        <div>
          <label htmlFor="current-password" className="mb-1.5 block" style={labelStyle}>
            Current password
          </label>
          <div className="relative">
            <input
              id="current-password"
              type={showCurrentPassword ? "text" : "password"}
              autoComplete="current-password"
              className="w-full border bg-white pr-11 outline-none transition-colors focus:ring-2 focus:ring-gray-100"
              style={inputStyle}
              value={currentPassword}
              onChange={(event) => setCurrentPassword(event.target.value)}
              disabled={isSubmitting}
            />
            <button
              type="button"
              onClick={() => setShowCurrentPassword((prev) => !prev)}
              className="absolute right-4 top-1/2 -translate-y-1/2 rounded p-1 transition-colors"
              style={{ color: colors.label }}
              aria-label={showCurrentPassword ? "Hide password" : "Show password"}
              disabled={isSubmitting}
            >
              {showCurrentPassword ? <EyeOff size={16} /> : <Eye size={16} />}
            </button>
          </div>
        </div>

        <div>
          <label htmlFor="new-password" className="mb-1.5 block" style={labelStyle}>
            New password
          </label>
          <div className="relative">
            <input
              id="new-password"
              type={showNewPassword ? "text" : "password"}
              autoComplete="new-password"
              className="w-full border bg-white pr-11 outline-none transition-colors focus:ring-2 focus:ring-gray-100"
              style={inputStyle}
              value={newPassword}
              onChange={(event) => setNewPassword(event.target.value)}
              disabled={isSubmitting}
            />
            <button
              type="button"
              onClick={() => setShowNewPassword((prev) => !prev)}
              className="absolute right-4 top-1/2 -translate-y-1/2 rounded p-1 transition-colors"
              style={{ color: colors.label }}
              aria-label={showNewPassword ? "Hide password" : "Show password"}
              disabled={isSubmitting}
            >
              {showNewPassword ? <EyeOff size={16} /> : <Eye size={16} />}
            </button>
          </div>
        </div>

        <div>
          <label htmlFor="confirm-password" className="mb-1.5 block" style={labelStyle}>
            Confirm new password
          </label>
          <div className="relative">
            <input
              id="confirm-password"
              type={showConfirmPassword ? "text" : "password"}
              autoComplete="new-password"
              className="w-full border bg-white pr-11 outline-none transition-colors focus:ring-2 focus:ring-gray-100"
              style={inputStyle}
              value={confirmPassword}
              onChange={(event) => setConfirmPassword(event.target.value)}
              disabled={isSubmitting}
            />
            <button
              type="button"
              onClick={() => setShowConfirmPassword((prev) => !prev)}
              className="absolute right-4 top-1/2 -translate-y-1/2 rounded p-1 transition-colors"
              style={{ color: colors.label }}
              aria-label={showConfirmPassword ? "Hide password" : "Show password"}
              disabled={isSubmitting}
            >
              {showConfirmPassword ? <EyeOff size={16} /> : <Eye size={16} />}
            </button>
          </div>
        </div>

        {errorMessage && (
          <p className="text-xs text-red-500" role="alert">
            {errorMessage}
          </p>
        )}

        <button
          type="submit"
          disabled={!isFormValid || isSubmitting}
          className="w-full border transition-all enabled:active:scale-[0.99] disabled:cursor-not-allowed disabled:opacity-60"
          style={{
            height: button.height,
            borderRadius: button.borderRadius,
            fontFamily: "Inter, sans-serif",
            fontSize: typography.buttonSize,
            fontWeight: typography.buttonWeight,
            backgroundColor: colors.buttonBg,
            borderColor: colors.buttonBorder,
            color: colors.buttonText,
          }}
          onMouseEnter={(e) => {
            if (isFormValid && !isSubmitting) {
              e.currentTarget.style.backgroundColor = colors.buttonBgHover
            }
          }}
          onMouseLeave={(e) => {
            e.currentTarget.style.backgroundColor = colors.buttonBg
          }}
        >
          {isSubmitting ? "Updating..." : "Update password"}
        </button>
      </form>

      <BrandFooter />
    </div>
  )
}
