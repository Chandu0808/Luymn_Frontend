import { useWorkspaceBranding } from "../../../hooks/useWorkspaceBranding"

interface ClientWorkspaceLogoProps {
  className?: string
}

export function ClientWorkspaceLogo({ className }: ClientWorkspaceLogoProps) {
  const { logoUrl, logoAlt, logoInitials, logoFailed, setLogoFailed } =
    useWorkspaceBranding()

  if (logoUrl && !logoFailed) {
    return (
      <img
        src={logoUrl}
        alt={logoAlt}
        className={className ?? "h-7 w-auto sm:h-[34px]"}
        style={{ maxWidth: "140px", objectFit: "contain" }}
        draggable={false}
        onError={() => setLogoFailed(true)}
      />
    )
  }

  return (
    <span
      className={
        className ??
        "inline-flex h-7 min-w-[2rem] items-center justify-center rounded-md bg-white/15 px-2 text-sm font-semibold text-white sm:h-[34px] sm:min-w-[2.25rem] sm:text-base"
      }
      aria-label={logoAlt}
    >
      {logoInitials}
    </span>
  )
}
