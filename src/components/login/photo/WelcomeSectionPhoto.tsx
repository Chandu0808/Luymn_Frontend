import { loginPhotoTokens } from "../../../styles/loginPhotoTokens"

export function WelcomeSectionPhoto() {
  const { colors, typography } = loginPhotoTokens

  return (
    <div className="w-full text-left">
      <h1
        className="text-[1.75rem] leading-tight sm:text-[2rem] md:text-[2.25rem] xl:text-[40px] xl:whitespace-nowrap"
        style={{
          fontFamily: "Inter, sans-serif",
          fontWeight: typography.headingWeight,
          lineHeight: typography.headingLineHeight,
          letterSpacing: typography.headingLetterSpacing,
          color: colors.heading,
        }}
      >
        Welcome to your{" "}
        <span style={{ color: colors.headingAccent }}>Lumyn</span> workspace
      </h1>
      <p
        className="mt-3 max-w-[600px] text-sm font-normal sm:mt-4 sm:text-[0.9375rem] md:text-sm"
        style={{
          color: colors.subtitle,
          lineHeight: typography.subtitleLineHeight,
        }}
      >
        Monitor energy, optimise performance, and manage operations across your
        facilities.
      </p>
    </div>
  )
}
