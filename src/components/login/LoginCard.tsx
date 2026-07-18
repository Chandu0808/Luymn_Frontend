import { useState } from "react"
import { useForm } from "react-hook-form"
import { useLocation } from "react-router-dom"
import { Eye, EyeOff } from "lucide-react"
import type { LoginFormData } from "../../types/auth"
import { useLoginSubmit } from "../../hooks/useLoginSubmit"
import { loginTokens } from "../../styles/loginTokens"
import { LumynLogo } from "./LumynLogo"
import { BrandFooter } from "./BrandFooter"

export function LoginCard() {
  const [showPassword, setShowPassword] = useState(false)
  const { isSubmitting, loginError, submitLogin } = useLoginSubmit()
  const location = useLocation()
  const passwordChanged = Boolean(
    (location.state as { passwordChanged?: boolean } | null)?.passwordChanged,
  )

  const {
    register,
    handleSubmit,
    watch,
    formState: { errors },
  } = useForm<LoginFormData>({
    defaultValues: {
      userName: "",
      password: "",
    },
  })

  const userName = watch("userName")
  const password = watch("password")
  const isFormValid = userName.trim().length > 0 && password.trim().length > 0

  const onSubmit = async (data: LoginFormData) => {
    await submitLogin(data)
  }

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

      <form
        onSubmit={handleSubmit(onSubmit)}
        style={{ display: "flex", flexDirection: "column", gap: spacing.fieldGap }}
        noValidate
      >
        <div>
          <label htmlFor="userName" className="mb-1.5 block" style={labelStyle}>
            User name
          </label>
          <input
            id="userName"
            type="text"
            placeholder="Enter your user name"
            autoComplete="username"
            className="w-full border bg-white outline-none transition-colors placeholder:text-[#9CA3AF] focus:ring-2 focus:ring-gray-100"
            style={inputStyle}
            {...register("userName", {
              required: "User name is required",
              // No email pattern needed for user name; simple required validation
            })}
          />
          {errors.userName && (
            <p className="mt-1.5 text-xs text-red-500">{errors.userName.message}</p>
          )}
        </div>

        <div>
          <label htmlFor="password" className="mb-1.5 block" style={labelStyle}>
            Password
          </label>
          <div className="relative">
            <input
              id="password"
              type={showPassword ? "text" : "password"}
              autoComplete="current-password"
              className="w-full border bg-white pr-11 outline-none transition-colors focus:ring-2 focus:ring-gray-100"
              style={inputStyle}
              {...register("password", {
                required: "Password is required",
                minLength: {
                  value: 6,
                  message: "Password must be at least 6 characters",
                },
              })}
            />
            <button
              type="button"
              onClick={() => setShowPassword((prev) => !prev)}
              className="absolute right-4 top-1/2 -translate-y-1/2 rounded p-1 transition-colors"
              style={{ color: colors.label }}
              aria-label={showPassword ? "Hide password" : "Show password"}
            >
              {showPassword ? <EyeOff size={16} /> : <Eye size={16} />}
            </button>
          </div>
          {errors.password && (
            <p className="mt-1.5 text-xs text-red-500">
              {errors.password.message}
            </p>
          )}
        </div>

        {passwordChanged && (
          <p className="rounded-md bg-emerald-50 px-3 py-2 text-xs text-emerald-700" role="status">
            Password updated successfully. Sign in with your new password.
          </p>
        )}

        {loginError && (
          <p className="text-xs text-red-500" role="alert">
            {loginError}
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
          {isSubmitting ? "Logging in..." : "Log in"}
        </button>
      </form>

      <BrandFooter />
    </div>
  )
}
