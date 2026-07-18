export type ThemeBackgroundMode = "gradient" | "image" | "solid"
export type ThemeSurfaceStyle = "balanced" | "soft-glass" | "solid"

export interface ThemeDraft {
  backgroundMode: ThemeBackgroundMode
  gradientId: string
  imageId: string
  /** Absolute URL for CSS `url(...)` when backgroundMode is image */
  imageUrl?: string
  /** Backend relative path e.g. `/background_image/shore.jpg` */
  imagePath?: string
  solidColor: string
  accentColor: string
  surfaceStyle: ThemeSurfaceStyle
}

export const THEME_STORAGE_KEY = "lumyn-theme-panel"

export const gradientOptions = [
  {
    id: "prism",
    label: "Prism",
    helper: "The prismatic gradient is the Lumyn signature.",
    background:
      "radial-gradient(circle at 68% 18%, #a6e1ff 0%, transparent 42%), radial-gradient(circle at 18% 82%, #f099f0 0%, transparent 40%), radial-gradient(circle at 96% 88%, #ffd6b8 0%, transparent 38%), #f7f9fc",
  },
  {
    id: "dawn",
    label: "Dawn",
    helper: "Warm sunrise tones for a soft workspace glow.",
    background:
      "radial-gradient(circle at 20% 80%, #ffb38a 0%, transparent 45%), radial-gradient(circle at 80% 20%, #ffe8b8 0%, transparent 40%), radial-gradient(circle at 70% 70%, #ffd0a8 0%, transparent 35%), #fff8f1",
  },
  {
    id: "calm",
    label: "Calm",
    helper: "Mint and sky tones for a cooler, quieter feel.",
    background:
      "radial-gradient(circle at 25% 75%, #9fe8d0 0%, transparent 45%), radial-gradient(circle at 75% 25%, #b8e4ff 0%, transparent 40%), radial-gradient(circle at 60% 80%, #c8f5e8 0%, transparent 35%), #f4fbfa",
  },
  {
    id: "soft",
    label: "Soft",
    helper: "Lavender haze with a light, airy base.",
    background:
      "radial-gradient(circle at 30% 70%, #e0d4ff 0%, transparent 45%), radial-gradient(circle at 80% 30%, #f0e9ff 0%, transparent 40%), #faf8ff",
  },
  {
    id: "cool",
    label: "Cool",
    helper: "Clean sky blue for a crisp workspace.",
    background:
      "radial-gradient(circle at 70% 20%, #9fd4ff 0%, transparent 42%), radial-gradient(circle at 20% 80%, #d6ecff 0%, transparent 40%), #f5f9ff",
  },
] as const

const GRADIENT_IDS = new Set(gradientOptions.map((option) => option.id))

export const imageOptions = [
  {
    id: "mist",
    label: "Mist",
    background:
      "linear-gradient(135deg, rgba(244,244,245,0.8), rgba(212,212,216,0.9)), radial-gradient(circle at 20% 20%, rgba(255,255,255,0.9), transparent 45%)",
  },
  {
    id: "shore",
    label: "Shore",
    background:
      "linear-gradient(180deg, rgba(217,234,255,0.55), rgba(221,245,255,0.2)), linear-gradient(135deg, #8cc7f7 0%, #f8e1b5 52%, #d6eef5 100%)",
  },
  {
    id: "cloud",
    label: "Cloud",
    background:
      "linear-gradient(135deg, rgba(243,244,246,0.9), rgba(229,231,235,0.92)), radial-gradient(circle at 65% 30%, rgba(255,255,255,0.95), transparent 30%)",
  },
] as const

export const accentColors = [
  "#F59E0B",
  "#4FB0B0",
  "#5B8DEF",
  "#8B5CF6",
  "#EC4899",
] as const

export const surfaceStyleOptions = [
  {
    id: "balanced",
    label: "Balanced",
    description: "Mix of clarity and depth",
  },
  {
    id: "soft-glass",
    label: "Soft glass",
    description: "More transparency",
  },
  {
    id: "solid",
    label: "Solid",
    description: "Minimal transparency",
  },
] as const satisfies readonly { id: ThemeSurfaceStyle; label: string; description: string }[]

export const defaultThemeDraft: ThemeDraft = {
  backgroundMode: "gradient",
  gradientId: "prism",
  imageId: "shore.jpg",
  imagePath: "/background_image/shore.jpg",
  solidColor: "#5B8DEF",
  accentColor: "#4FB0B0",
  surfaceStyle: "soft-glass",
}

export function buildImageBackground(url: string): string {
  return `url("${url}") center center / cover no-repeat`
}

function resolveBackground(theme: ThemeDraft): string {
  if (theme.backgroundMode === "gradient") {
    return (
      gradientOptions.find((option) => option.id === theme.gradientId)?.background ??
      gradientOptions[0].background
    )
  }
  if (theme.backgroundMode === "image") {
    if (theme.imageUrl) {
      return buildImageBackground(theme.imageUrl)
    }
    return (
      imageOptions.find((option) => option.id === theme.imageId)?.background ??
      imageOptions[0].background
    )
  }
  return theme.solidColor
}

export function resolveSurfaceGlass(surfaceStyle: ThemeSurfaceStyle): {
  background: string
  border: string
  blur: string
} {
  if (surfaceStyle === "solid") {
    return {
      background: "rgba(255, 255, 255, 0.94)",
      border: "rgba(229, 231, 235, 0.95)",
      blur: "0px",
    }
  }
  if (surfaceStyle === "balanced") {
    return {
      background: "rgba(255, 255, 255, 0.72)",
      border: "rgba(255, 255, 255, 0.78)",
      blur: "16px",
    }
  }
  return {
    background: "rgba(255, 255, 255, 0.58)",
    border: "rgba(255, 255, 255, 0.72)",
    blur: "20px",
  }
}

function resolveGlass(surfaceStyle: ThemeSurfaceStyle): {
  background: string
  border: string
  blur: string
} {
  return resolveSurfaceGlass(surfaceStyle)
}

function darkenHex(hex: string, amount = 0.12): string {
  const normalized = hex.replace("#", "")
  if (normalized.length !== 6) return hex
  const value = Number.parseInt(normalized, 16)
  if (Number.isNaN(value)) return hex
  const r = Math.max(0, Math.round(((value >> 16) & 255) * (1 - amount)))
  const g = Math.max(0, Math.round(((value >> 8) & 255) * (1 - amount)))
  const b = Math.max(0, Math.round((value & 255) * (1 - amount)))
  return `#${[r, g, b].map((channel) => channel.toString(16).padStart(2, "0")).join("")}`
}

/** Second stop for accent CTA gradients (matched to Theme Figma live-preview). */
const ACCENT_BUTTON_GRADIENT_ENDS: Record<string, string> = {
  // Orange → burnt terracotta (not hot pink)
  "#F59E0B": "#D2675C",
  // Teal → brighter turquoise (same family, not sky blue)
  "#4FB0B0": "#72B9B5",
  // Blue/indigo → cyan-teal (not purple)
  "#5B8DEF": "#1E89B3",
  "#8B5CF6": "#EC4899",
  "#EC4899": "#F59E0B",
}

export function resolveAccentButtonEnd(accent: string): string {
  const base = (accent || defaultThemeDraft.accentColor).toUpperCase()
  return ACCENT_BUTTON_GRADIENT_ENDS[base] ?? "#FB7185"
}

/** Dual-tone button gradient from the selected accent colour. */
export function buildAccentButtonGradient(accent: string): string {
  const base = (accent || defaultThemeDraft.accentColor).toUpperCase()
  return `linear-gradient(90deg, ${base} 0%, ${resolveAccentButtonEnd(base)} 100%)`
}

export function readStoredThemeDraft(): ThemeDraft {
  if (typeof window === "undefined") return defaultThemeDraft

  try {
    const raw = window.localStorage.getItem(THEME_STORAGE_KEY)
    if (!raw) return defaultThemeDraft
    const parsed = JSON.parse(raw) as Partial<ThemeDraft>
    return {
      backgroundMode:
        parsed.backgroundMode === "gradient" ||
        parsed.backgroundMode === "image" ||
        parsed.backgroundMode === "solid"
          ? parsed.backgroundMode
          : defaultThemeDraft.backgroundMode,
      gradientId:
        typeof parsed.gradientId === "string" &&
        GRADIENT_IDS.has(parsed.gradientId as (typeof gradientOptions)[number]["id"])
          ? parsed.gradientId
          : defaultThemeDraft.gradientId,
      imageId: typeof parsed.imageId === "string" ? parsed.imageId : defaultThemeDraft.imageId,
      imageUrl: typeof parsed.imageUrl === "string" ? parsed.imageUrl : undefined,
      imagePath: typeof parsed.imagePath === "string" ? parsed.imagePath : undefined,
      solidColor:
        typeof parsed.solidColor === "string" ? parsed.solidColor : defaultThemeDraft.solidColor,
      accentColor:
        typeof parsed.accentColor === "string"
          ? parsed.accentColor
          : defaultThemeDraft.accentColor,
      surfaceStyle:
        parsed.surfaceStyle === "balanced" ||
        parsed.surfaceStyle === "soft-glass" ||
        parsed.surfaceStyle === "solid"
          ? parsed.surfaceStyle
          : defaultThemeDraft.surfaceStyle,
    }
  } catch {
    return defaultThemeDraft
  }
}

export function applyThemeToDocument(theme: ThemeDraft): void {
  if (typeof document === "undefined") return

  const root = document.documentElement
  const glass = resolveGlass(theme.surfaceStyle)
  const accent = theme.accentColor || defaultThemeDraft.accentColor

  root.style.setProperty("--lumyn-bg", resolveBackground(theme))
  root.style.setProperty("--lumyn-accent", accent)
  root.style.setProperty("--lumyn-accent-hover", darkenHex(accent))
  root.style.setProperty("--lumyn-accent-end", resolveAccentButtonEnd(accent))
  root.style.setProperty("--lumyn-accent-button", buildAccentButtonGradient(accent))
  root.style.setProperty("--lumyn-glass-bg", glass.background)
  root.style.setProperty("--lumyn-glass-border", glass.border)
  root.style.setProperty("--lumyn-glass-blur", glass.blur)
}

export function persistAndApplyTheme(theme: ThemeDraft): void {
  if (typeof window !== "undefined") {
    window.localStorage.setItem(THEME_STORAGE_KEY, JSON.stringify(theme))
  }
  applyThemeToDocument(theme)
}

export function applyStoredTheme(): void {
  applyThemeToDocument(readStoredThemeDraft())
}
