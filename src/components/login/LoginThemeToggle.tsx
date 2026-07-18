import { useLocation, useNavigate } from "react-router-dom"

function SunIcon() {
  return (
    <svg
      width="20"
      height="20"
      viewBox="0 0 24 24"
      fill="none"
      aria-hidden="true"
    >
      <circle cx="12" cy="12" r="4.25" stroke="currentColor" strokeWidth="2" />
      <path
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="round"
        d="M12 2.5v2.75M12 18.75V21.5M4.22 4.22l1.94 1.94M17.84 17.84l1.94 1.94M2.5 12h2.75M18.75 12H21.5M4.22 19.78l1.94-1.94M17.84 6.16l1.94-1.94"
      />
    </svg>
  )
}

function MoonIcon() {
  return (
    <svg
      width="20"
      height="20"
      viewBox="0 0 24 24"
      fill="none"
      aria-hidden="true"
    >
      <path
        d="M20 14.5A8.5 8.5 0 0 1 9.5 4 7.25 7.25 0 1 0 20 14.5Z"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinejoin="round"
      />
    </svg>
  )
}

export function LoginThemeToggle() {
  const location = useLocation()
  const navigate = useNavigate()
  const isDark = location.pathname === "/login-1"

  const handleToggle = () => {
    navigate(isDark ? "/login" : "/login-1")
  }

  return (
    <button
      type="button"
      onClick={handleToggle}
      className={
        isDark
          ? "fixed right-4 top-4 z-50 flex h-10 w-10 items-center justify-center rounded-full border border-white/35 bg-white/15 text-white shadow-[0_4px_20px_rgba(0,0,0,0.18)] backdrop-blur-md transition-all hover:bg-white/25 hover:shadow-[0_6px_24px_rgba(0,0,0,0.22)] active:scale-95 sm:right-6 sm:top-6 lg:right-8 lg:top-8"
          : "fixed right-4 top-4 z-50 flex h-10 w-10 items-center justify-center rounded-full border border-white/80 bg-white/75 text-[#1A1A1A] shadow-[0_4px_16px_rgba(15,23,42,0.08)] backdrop-blur-md transition-all hover:bg-white hover:shadow-[0_6px_20px_rgba(15,23,42,0.12)] active:scale-95 sm:right-6 sm:top-6 lg:right-8 lg:top-8"
      }
      aria-label={isDark ? "Switch to light login" : "Switch to dark login"}
      title={isDark ? "Light mode" : "Dark mode"}
    >
      {isDark ? <SunIcon /> : <MoonIcon />}
    </button>
  )
}
