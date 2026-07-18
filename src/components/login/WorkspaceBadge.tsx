import { loginTokens } from "../../styles/loginTokens"

interface WorkspaceBadgeProps {
  label: string
}

export function WorkspaceBadge({ label }: WorkspaceBadgeProps) {
  const { colors } = loginTokens

  return (
    <div
      className="inline-flex max-w-full flex-wrap items-center rounded-full px-3 py-2 text-xs backdrop-blur-sm sm:px-4 sm:text-sm"
      style={{
        backgroundColor: colors.badgeBg,
        border: `1px solid ${colors.badgeBorder}`,
      }}
    >
      <span className="font-medium" style={{ color: colors.badgeLabel }}>
        Workspace:
      </span>
      <span className="ml-1.5 font-medium" style={{ color: colors.badgeValue }}>
        {label}
      </span>
    </div>
  )
}
