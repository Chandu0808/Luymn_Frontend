import { useEffect, useMemo, useRef, useState } from "react"
import { Check, Circle, Image as ImageIcon, Layers3, Upload } from "lucide-react"
import {
  fetchThemeBackgroundImages,
  selectThemeBackgroundImage,
  themeBackgroundPublicUrl,
  updateApplicationThemeColors,
  uploadThemeBackgroundImage,
  type ThemeBackgroundImage,
} from "../../api/theme"
import {
  accentColors,
  buildAccentButtonGradient,
  buildImageBackground,
  defaultThemeDraft,
  gradientOptions,
  imageOptions,
  persistAndApplyTheme,
  readStoredThemeDraft,
  resolveSurfaceGlass,
  surfaceStyleOptions,
  type ThemeDraft,
} from "../../lib/theme"

const PRESET_IMAGE_ORDER = ["shore.jpg", "mist.jpg", "coast.jpg"]

function sortBackgroundImages(images: ThemeBackgroundImage[]): ThemeBackgroundImage[] {
  return [...images].sort((a, b) => {
    const aIndex = PRESET_IMAGE_ORDER.indexOf(a.id)
    const bIndex = PRESET_IMAGE_ORDER.indexOf(b.id)
    if (aIndex === -1 && bIndex === -1) return a.label.localeCompare(b.label)
    if (aIndex === -1) return 1
    if (bIndex === -1) return -1
    return aIndex - bIndex
  })
}

function resolveImageUrl(image: ThemeBackgroundImage): string {
  return themeBackgroundPublicUrl(image.path || image.url)
}

export function ThemePanel() {
  const [draft, setDraft] = useState<ThemeDraft>(() => readStoredThemeDraft())
  const [applied, setApplied] = useState<ThemeDraft>(() => readStoredThemeDraft())
  const [backendImages, setBackendImages] = useState<ThemeBackgroundImage[]>([])
  const [imagesLoading, setImagesLoading] = useState(false)
  const [imagesError, setImagesError] = useState<string | null>(null)
  const [applyError, setApplyError] = useState<string | null>(null)
  const [applying, setApplying] = useState(false)
  const [uploading, setUploading] = useState(false)
  const [uploadError, setUploadError] = useState<string | null>(null)
  const fileInputRef = useRef<HTMLInputElement>(null)

  useEffect(() => {
    const stored = readStoredThemeDraft()
    setDraft(stored)
    setApplied(stored)
  }, [])

  async function loadBackgroundImages(preferredPath?: string) {
    setImagesLoading(true)
    setImagesError(null)
    try {
      const response = await fetchThemeBackgroundImages()
      const images = sortBackgroundImages(response.background_images ?? [])
      setBackendImages(images)

      setDraft((previous) => {
        let matched =
          (preferredPath
            ? images.find((image) => image.path === preferredPath) ||
              images.find((image) => image.id === preferredPath.split("/").pop())
            : undefined) ||
          images.find((image) => image.id === previous.imageId) ||
          images.find((image) => image.path === previous.imagePath)

        if (!matched && previous.imageId && !previous.imageId.includes(".")) {
          matched = images.find((image) =>
            image.id.toLowerCase().startsWith(previous.imageId.toLowerCase()),
          )
        }

        if (!matched) {
          matched =
            images.find((image) => image.selected) ||
            images.find((image) => image.id === "shore.jpg") ||
            images[0]
        }

        if (!matched) return previous

        return {
          ...previous,
          imageId: matched.id,
          imagePath: matched.path,
          imageUrl: resolveImageUrl(matched),
        }
      })
    } catch (error) {
      setImagesError(error instanceof Error ? error.message : "Failed to load background images")
    } finally {
      setImagesLoading(false)
    }
  }

  useEffect(() => {
    void loadBackgroundImages()
  }, [])

  const gradientBackground =
    gradientOptions.find((option) => option.id === draft.gradientId)?.background ??
    gradientOptions[0].background

  const fallbackImageBackground =
    imageOptions.find((option) => option.id === draft.imageId)?.background ??
    imageOptions[0].background

  const imageBackground = draft.imageUrl
    ? buildImageBackground(draft.imageUrl)
    : fallbackImageBackground

  const previewBackground =
    draft.backgroundMode === "gradient"
      ? gradientBackground
      : draft.backgroundMode === "image"
        ? imageBackground
        : draft.solidColor

  const previewSurfaceClass = `settings-theme__preview-surface settings-theme__preview-surface--${draft.surfaceStyle}`
  const previewGlass = resolveSurfaceGlass(draft.surfaceStyle)
  const isDirty = JSON.stringify(draft) !== JSON.stringify(applied)
  const accentButtonGradient = buildAccentButtonGradient(draft.accentColor)

  const selectableImages = useMemo(() => {
    if (backendImages.length > 0) return backendImages
    return []
  }, [backendImages])

  function updateDraft(patch: Partial<ThemeDraft>) {
    setDraft((previous) => ({ ...previous, ...patch }))
  }

  async function applyTheme() {
    setApplying(true)
    setApplyError(null)
    try {
      if (draft.backgroundMode === "image" && draft.imagePath) {
        await selectThemeBackgroundImage(draft.imagePath)
      }

      await updateApplicationThemeColors({
        ...(draft.backgroundMode === "solid" ? { background: draft.solidColor } : {}),
        button: draft.accentColor,
      })

      persistAndApplyTheme(draft)
      setApplied(draft)
    } catch (error) {
      // Keep local theme working even if backend sync fails
      persistAndApplyTheme(draft)
      setApplied(draft)
      setApplyError(error instanceof Error ? error.message : "Failed to sync theme with server")
    } finally {
      setApplying(false)
    }
  }

  async function handleBackgroundUpload(file: File | null) {
    if (!file) return
    setUploading(true)
    setUploadError(null)
    setImagesError(null)
    try {
      const result = await uploadThemeBackgroundImage(file)
      const uploadedPath = result.background_image.startsWith("/")
        ? result.background_image
        : `/${result.background_image.replace(/^\//, "")}`
      const normalizedPath = uploadedPath.includes("/background_image/")
        ? uploadedPath.slice(uploadedPath.indexOf("/background_image/"))
        : uploadedPath.startsWith("background_image/")
          ? `/${uploadedPath}`
          : uploadedPath

      await loadBackgroundImages(normalizedPath)
      updateDraft({
        backgroundMode: "image",
        imageId: normalizedPath.split("/").pop() ?? normalizedPath,
        imagePath: normalizedPath,
        imageUrl: themeBackgroundPublicUrl(normalizedPath),
      })
    } catch (error) {
      setUploadError(error instanceof Error ? error.message : "Failed to upload background image")
    } finally {
      setUploading(false)
      if (fileInputRef.current) fileInputRef.current.value = ""
    }
  }

  async function resetTheme() {
    setApplyError(null)
    persistAndApplyTheme(defaultThemeDraft)
    setDraft(defaultThemeDraft)
    setApplied(defaultThemeDraft)
    try {
      await updateApplicationThemeColors({
        button: defaultThemeDraft.accentColor,
      })
    } catch {
      // Local reset still applied
    }
  }

  return (
    <section className="settings-theme">
      <div className="settings-theme__header">
        <div>
          <h2 className="settings-about__title">Theme</h2>
          <p className="settings-about__description">
            Personalise the look and feel of your workspace.
          </p>
        </div>
        <div className="settings-theme__header-actions">
          <button type="button" className="settings-theme__ghost-btn" onClick={() => void resetTheme()}>
            Reset to default
          </button>
          <button
            type="button"
            className="settings-about__save settings-theme__apply-btn"
            onClick={() => void applyTheme()}
            disabled={!isDirty || applying}
            style={{ background: accentButtonGradient }}
          >
            <Check size={16} strokeWidth={2.5} />
            {applying ? "Applying…" : "Apply Theme"}
          </button>
        </div>
      </div>

      {applyError ? <p className="settings-about__error">{applyError}</p> : null}

      <div className="settings-theme__layout">
        <div className="settings-theme__controls">
          <section className="settings-theme__section">
            <div className="settings-theme__section-label">Behind the glass (background)</div>
            <div className="settings-theme__mode-row">
              <button
                type="button"
                className="settings-theme__mode-card"
                data-active={draft.backgroundMode === "gradient"}
                onClick={() => updateDraft({ backgroundMode: "gradient" })}
              >
                <Circle size={14} strokeWidth={1.8} />
                <span>Gradient</span>
              </button>
              <button
                type="button"
                className="settings-theme__mode-card"
                data-active={draft.backgroundMode === "image"}
                onClick={() => updateDraft({ backgroundMode: "image" })}
              >
                <ImageIcon size={14} strokeWidth={1.8} />
                <span>Image</span>
              </button>
              <button
                type="button"
                className="settings-theme__mode-card"
                data-active={draft.backgroundMode === "solid"}
                onClick={() => updateDraft({ backgroundMode: "solid" })}
              >
                <Layers3 size={14} strokeWidth={1.8} />
                <span>Solid</span>
              </button>
            </div>
          </section>

          {draft.backgroundMode === "gradient" ? (
            <section className="settings-theme__section">
              <div className="settings-theme__section-label">Gradient palette</div>
              <div className="settings-theme__swatch-row">
                {gradientOptions.map((option) => (
                  <button
                    key={option.id}
                    type="button"
                    className="settings-theme__swatch-card"
                    data-active={draft.gradientId === option.id}
                    onClick={() => updateDraft({ gradientId: option.id })}
                  >
                    <span
                      className="settings-theme__swatch-fill"
                      style={{ background: option.background }}
                    />
                    <span className="settings-theme__swatch-label">{option.label}</span>
                  </button>
                ))}
              </div>
              <p className="settings-theme__helper-text">
                {gradientOptions.find((option) => option.id === draft.gradientId)?.helper ??
                  "Use gradient presets that fit Lumyn's soft glass aesthetic."}
              </p>
            </section>
          ) : null}

          {draft.backgroundMode === "image" ? (
            <section className="settings-theme__section">
              <div className="settings-theme__section-label">Background images</div>
              {imagesLoading ? (
                <p className="settings-theme__helper-text">Loading background images…</p>
              ) : null}
              {imagesError ? <p className="settings-about__error">{imagesError}</p> : null}
              {uploadError ? <p className="settings-about__error">{uploadError}</p> : null}
              {!imagesLoading && selectableImages.length === 0 && !imagesError ? (
                <p className="settings-theme__helper-text">
                  No background images found yet. Upload one to get started.
                </p>
              ) : null}
              <div className="settings-theme__image-row">
                {selectableImages.map((option) => (
                  <button
                    key={option.id}
                    type="button"
                    className="settings-theme__image-thumb"
                    data-active={draft.imageId === option.id}
                    onClick={() =>
                      updateDraft({
                        imageId: option.id,
                        imagePath: option.path,
                        imageUrl: resolveImageUrl(option),
                      })
                    }
                    style={{
                      backgroundImage: `url("${resolveImageUrl(option)}")`,
                      backgroundSize: "cover",
                      backgroundPosition: "center",
                    }}
                    aria-label={option.label}
                    title={option.label}
                  />
                ))}
                <label className="settings-theme__image-upload">
                  <input
                    ref={fileInputRef}
                    type="file"
                    accept="image/png,image/jpeg,image/jpg,image/webp,image/gif"
                    className="settings-theme__image-upload-input"
                    disabled={uploading}
                    onChange={(event) => {
                      const file = event.target.files?.[0] ?? null
                      void handleBackgroundUpload(file)
                    }}
                  />
                  <Upload size={16} strokeWidth={2} />
                  <span>{uploading ? "Uploading…" : "Upload"}</span>
                </label>
              </div>
              <p className="settings-theme__helper-text">
                Upload a photo or choose one from the server library, then click Apply Theme.
              </p>
            </section>
          ) : null}

          {draft.backgroundMode === "solid" ? (
            <section className="settings-theme__section">
              <div className="settings-theme__section-label">Solid colour</div>
              <div className="settings-theme__solid-row">
                {accentColors.map((color) => (
                  <button
                    key={color}
                    type="button"
                    className="settings-theme__accent-dot"
                    data-active={draft.solidColor === color}
                    onClick={() => updateDraft({ solidColor: color })}
                    style={{ backgroundColor: color }}
                    aria-label={`Solid color ${color}`}
                  />
                ))}
              </div>
              <p className="settings-theme__helper-text">
                Solid colour is saved as the application background colour.
              </p>
            </section>
          ) : null}

          <section className="settings-theme__section">
            <div className="settings-theme__section-label">Accent colour</div>
            <div className="settings-theme__accent-row">
              {accentColors.map((color) => (
                <button
                  key={color}
                  type="button"
                  className="settings-theme__accent-dot"
                  data-active={draft.accentColor === color}
                  onClick={() => updateDraft({ accentColor: color })}
                  style={{ backgroundColor: color }}
                  aria-label={`Accent color ${color}`}
                />
              ))}
            </div>
            <p className="settings-theme__helper-text">
              Used for primary buttons, active states, and highlights.
            </p>
          </section>

          <section className="settings-theme__section">
            <div className="settings-theme__section-label">Surface style</div>
            <div className="settings-theme__surface-row">
              {surfaceStyleOptions.map((option) => (
                <button
                  key={option.id}
                  type="button"
                  className="settings-theme__surface-card"
                  data-active={draft.surfaceStyle === option.id}
                  onClick={() => updateDraft({ surfaceStyle: option.id })}
                >
                  <span className="settings-theme__surface-title">{option.label}</span>
                  <span className="settings-theme__surface-help">{option.description}</span>
                </button>
              ))}
            </div>
            <p className="settings-theme__helper-text">
              Controls how frosted the glass cards look over the background. Click Apply Theme to
              update the whole workspace.
            </p>
          </section>
        </div>

        <div className="settings-theme__preview-panel">
          <div className="settings-theme__preview-label">Live preview</div>
          <div className="settings-theme__preview-frame" style={{ background: previewBackground }}>
            <div
              className={previewSurfaceClass}
              style={{
                background: previewGlass.background,
                borderColor: previewGlass.border,
                backdropFilter:
                  previewGlass.blur === "0px" ? "none" : `blur(${previewGlass.blur}) saturate(125%)`,
                WebkitBackdropFilter:
                  previewGlass.blur === "0px" ? "none" : `blur(${previewGlass.blur}) saturate(125%)`,
              }}
            >
              <div className="settings-theme__preview-header">
                <span className="settings-theme__preview-brand">
                  Lumyn · Workspace Controls &amp; Preferences
                </span>
                <span className="settings-theme__preview-date">LIVE 11:47</span>
              </div>
              <div className="settings-theme__preview-metrics">
                <div className="settings-theme__preview-metric">
                  <span
                    className="settings-theme__preview-ring"
                    style={{ borderColor: draft.accentColor }}
                  />
                  <span>40%</span>
                </div>
                <div className="settings-theme__preview-metric">
                  <span className="settings-theme__preview-ring" style={{ borderColor: "#9ca3af" }} />
                  <span>30%</span>
                </div>
                <div className="settings-theme__preview-metric">
                  <span className="settings-theme__preview-ring" style={{ borderColor: "#a855f7" }} />
                  <span>50%</span>
                </div>
              </div>
              <div className="settings-theme__preview-card" />
              <div
                className="settings-theme__preview-button"
                style={{ background: accentButtonGradient }}
              >
                Apply
              </div>
            </div>
          </div>
          <p className="settings-theme__preview-caption">
            Preview how glass cards sit over the background for the selected surface style.
          </p>
        </div>
      </div>
    </section>
  )
}
