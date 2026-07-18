import type { CSSProperties } from "react"
import { loginPhotoTokens } from "../../../styles/loginPhotoTokens"
import aivaraLogo from "../../../assets/aivara-logo-built-by.png"
import lutronLogo from "../../../assets/lutron-logo.png"

export function BrandFooterPhoto() {
  const { colors, typography } = loginPhotoTokens

  const footerTextStyle = {
    fontFamily: "Inter, sans-serif",
    fontSize: typography.footerLabelSize,
    fontWeight: typography.footerLabelWeight,
    lineHeight: 1.2,
    letterSpacing: "0.02em",
    color: colors.footerText,
  }

  const aivaraLogoStyle: CSSProperties = {
    height: "20px",
    width: "auto",
    maxWidth: "100px",
    objectFit: "contain",
    mixBlendMode: "screen",
  }

  const logoStyle: CSSProperties = {
    height: "18px",
    width: "auto",
    maxWidth: "90px",
    objectFit: "contain",
  }

  return (
    <div
      className="mt-6 flex w-full items-stretch pt-5 sm:mt-8 sm:pt-6"
      style={{ borderTop: `1px solid ${colors.footerDivider}` }}
    >
      <div
        className="flex flex-1 flex-col items-center justify-center"
        style={{ gap: loginPhotoTokens.spacing.footerGap }}
      >
        <span style={footerTextStyle}>Built by</span>
        <img src={aivaraLogo} alt="Aivara" style={aivaraLogoStyle} />
      </div>

      <div
        className="mx-3 w-px shrink-0 self-stretch"
        style={{ backgroundColor: colors.footerDivider }}
      />

      <div
        className="flex flex-1 flex-col items-center justify-center"
        style={{ gap: loginPhotoTokens.spacing.footerGap }}
      >
        <span style={footerTextStyle}>Powered by</span>
        <img src={lutronLogo} alt="Lutron" style={logoStyle} />
      </div>
    </div>
  )
}
