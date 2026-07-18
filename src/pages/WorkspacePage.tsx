import { Building2, ExternalLink, MapPinned, Ruler, Wrench } from "lucide-react"
import { useEffect, useMemo, useState } from "react"
import { useNavigate, useLocation } from "react-router-dom"
import lumynLogo from "../assets/lumyn-logo.png"
import {
  extractInstalledSolutions,
  fetchClientWorkspaceContent,
  fetchLutronWorkspaceContent,
  fetchProjectWorkspaceContent,
  getWorkspaceAssetUrl,
  type ClientWorkspaceApiResponse,
  type LutronWorkspaceApiResponse,
  type ProjectWorkspaceApiResponse,
} from "../api/workspaceContent"

type WorkspaceTab = "lumyn" | "lutron" | "client" | "project"

const WORKSPACE_TABS: Array<{ id: WorkspaceTab; label: string }> = [
  { id: "lumyn", label: "Lumyn" },
  { id: "lutron", label: "Lutron" },
  { id: "client", label: "Client" },
  { id: "project", label: "Project" },
]

function sanitizeWorkspaceHtml(text: string): string {
  const trimmed = text.trim()
  if (!trimmed) return ""

  if (trimmed.includes("<")) {
    if (typeof window === "undefined") return trimmed

    const parser = new window.DOMParser()
    const document = parser.parseFromString(trimmed, "text/html")

    document.querySelectorAll("img, picture, video, audio, iframe, figure, svg").forEach((node) => {
      node.remove()
    })

    document.querySelectorAll<HTMLElement>("*").forEach((element) => {
      element.removeAttribute("style")
      element.removeAttribute("class")
      element.removeAttribute("width")
      element.removeAttribute("height")
    })

    return document.body.innerHTML.trim()
  }

  return trimmed
    .split(/\n{2,}/)
    .map((paragraph) => paragraph.trim())
    .filter(Boolean)
    .map((paragraph) => `<p>${paragraph.replace(/\n/g, "<br />")}</p>`)
    .join("")
}

function extractFirstLink(html: string): string | null {
  if (!html.includes("<") || typeof window === "undefined") return null

  const parser = new window.DOMParser()
  const document = parser.parseFromString(html, "text/html")
  const anchor = document.querySelector("a[href]")
  const href = anchor?.getAttribute("href")?.trim()
  return href || null
}

function getDisplayValue(value?: string | number | null): string {
  if (typeof value === "number") return String(value)
  if (typeof value === "string" && value.trim()) return value.trim()
  return "Not configured"
}

function getExternalHref(value?: string | null): string | null {
  if (!value) return null
  const trimmed = value.trim()
  if (!trimmed) return null
  if (/^https?:\/\//i.test(trimmed)) return trimmed
  if (/^www\./i.test(trimmed)) return `https://${trimmed}`
  return null
}

function formatAreaSize(value?: string | number | null): string {
  if (typeof value === "number") {
    return value.toLocaleString("en-US")
  }
  if (typeof value === "string" && value.trim()) {
    return value.trim()
  }
  return "Not configured"
}

function getInitialsLabel(value: string): string {
  return value
    .split(/\s+/)
    .map((part) => part[0] ?? "")
    .join("")
    .slice(0, 2)
    .toUpperCase()
}

function WorkspaceVisualImage({
  src,
  alt,
  className,
  onError,
}: {
  src: string
  alt: string
  className: string
  onError: () => void
}) {
  return <img src={src} alt={alt} className={className} onError={onError} />
}

function WorkspaceBrandMark({
  src,
  label,
  failed,
  onError,
}: {
  src: string | null
  label: string
  failed: boolean
  onError: () => void
}) {
  if (src && !failed) {
    return (
      <div className="workspace-page__brand-mark">
        <WorkspaceVisualImage
          src={src}
          alt={label}
          className="workspace-page__brand-mark-image"
          onError={onError}
        />
      </div>
    )
  }

  return <div className="workspace-page__brand-mark workspace-page__brand-mark--fallback">{label}</div>
}

export function WorkspacePage() {
  const navigate = useNavigate()
  const location = useLocation()
  const [activeTab, setActiveTab] = useState<WorkspaceTab>("lumyn")
  const [lutronContent, setLutronContent] = useState<LutronWorkspaceApiResponse | null>(null)
  const [clientContent, setClientContent] = useState<ClientWorkspaceApiResponse | null>(null)
  const [projectContent, setProjectContent] = useState<ProjectWorkspaceApiResponse | null>(null)
  const [isLoading, setIsLoading] = useState(true)
  const [errorMessage, setErrorMessage] = useState<string | null>(null)
  const [lutronImageFailed, setLutronImageFailed] = useState(false)
  const [clientImageFailed, setClientImageFailed] = useState(false)
  const [clientLogoFailed, setClientLogoFailed] = useState(false)

  useEffect(() => {
    let cancelled = false

    async function loadWorkspace() {
      setIsLoading(true)
      setErrorMessage(null)

      try {
        const [lutronResult, clientResult, projectResult] = await Promise.allSettled([
          fetchLutronWorkspaceContent(),
          fetchClientWorkspaceContent(),
          fetchProjectWorkspaceContent(),
        ])

        if (cancelled) return
        setLutronContent(lutronResult.status === "fulfilled" ? lutronResult.value : null)
        setClientContent(clientResult.status === "fulfilled" ? clientResult.value : null)
        setProjectContent(projectResult.status === "fulfilled" ? projectResult.value : null)

        const failedSections = [
          lutronResult.status === "rejected" ? "Lutron" : null,
          clientResult.status === "rejected" ? "Client" : null,
          projectResult.status === "rejected" ? "Project" : null,
        ].filter(Boolean)

        if (failedSections.length > 0) {
          setErrorMessage(`Some workspace sections could not be loaded: ${failedSections.join(", ")}.`)
        }
      } catch {
        if (cancelled) return
        setErrorMessage("Failed to load workspace content.")
      } finally {
        if (!cancelled) setIsLoading(false)
      }
    }

    void loadWorkspace()

    return () => {
      cancelled = true
    }
  }, [location.pathname])

  const installedSolutions = useMemo(
    () => extractInstalledSolutions(projectContent?.installed_solutions),
    [projectContent],
  )

  const clientImageUrl = getWorkspaceAssetUrl(clientContent?.background_image)
  const clientLogoUrl = getWorkspaceAssetUrl(clientContent?.logo_image)
  const lutronImageUrl = getWorkspaceAssetUrl(lutronContent?.background_image)

  useEffect(() => {
    setLutronImageFailed(false)
  }, [lutronImageUrl])

  useEffect(() => {
    setClientImageFailed(false)
  }, [clientImageUrl])

  useEffect(() => {
    setClientLogoFailed(false)
  }, [clientLogoUrl])

  function renderLumynVisual() {
    return (
      <div className="workspace-page__visual workspace-page__visual--lumyn" aria-hidden>
        <div className="workspace-page__lumyn-laptop">
          <div className="workspace-page__lumyn-screen">
            <img src={lumynLogo} alt="" className="workspace-page__lumyn-logo" />
            <div className="workspace-page__lumyn-widgets">
              <span className="workspace-page__lumyn-widget workspace-page__lumyn-widget--wide" />
              <span className="workspace-page__lumyn-widget" />
              <span className="workspace-page__lumyn-widget" />
              <span className="workspace-page__lumyn-widget workspace-page__lumyn-widget--wide" />
            </div>
          </div>
          <div className="workspace-page__lumyn-base" />
        </div>
      </div>
    )
  }

  function renderRichText(html: string) {
    if (!html) {
      return <p className="workspace-page__empty">Not configured</p>
    }

    return (
      <div
        className="workspace-page__rich-text"
        dangerouslySetInnerHTML={{ __html: html }}
      />
    )
  }

  function renderClientPane() {
    const title = clientContent?.name?.trim() || "Client"
    const html = sanitizeWorkspaceHtml(clientContent?.description ?? "")
    const clientInitials = getInitialsLabel(title)

    return (
      <div className="workspace-page__pane-card workspace-page__pane-card--client">
        <div className="workspace-page__client-main">
          <div className="workspace-page__client-heading">
            <WorkspaceBrandMark
              src={clientLogoUrl}
              label={clientInitials}
              failed={clientLogoFailed}
              onError={() => setClientLogoFailed(true)}
            />
            <div className="workspace-page__client-heading-text">
              <h2 className="workspace-page__pane-title">{title}</h2>
            </div>
          </div>

          <div className="workspace-page__client-rich-text">{renderRichText(html)}</div>
        </div>

        <div className="workspace-page__visual workspace-page__client-visual">
          {clientImageUrl && !clientImageFailed ? (
            <WorkspaceVisualImage
              src={clientImageUrl}
              alt={title}
              className="workspace-page__image"
              onError={() => setClientImageFailed(true)}
            />
          ) : (
            <div className="workspace-page__placeholder">No workspace image uploaded</div>
          )}
        </div>
      </div>
    )
  }

  function renderLutronPane() {
    const rawDescription = lutronContent?.description ?? ""
    const html = sanitizeWorkspaceHtml(rawDescription)
    const websiteLink = extractFirstLink(rawDescription)

    return (
      <div className="workspace-page__pane-card workspace-page__pane-card--lutron">
        <div className="workspace-page__lutron-main">
          <h2 className="workspace-page__pane-title">Lutron</h2>
          {websiteLink ? (
            <a
              href={getExternalHref(websiteLink) ?? websiteLink}
              target="_blank"
              rel="noreferrer"
              className="workspace-page__lutron-link"
            >
              {websiteLink}
            </a>
          ) : null}
          <div className="workspace-page__lutron-rich-text">{renderRichText(html)}</div>
        </div>

        <div className="workspace-page__visual workspace-page__lutron-visual">
          {lutronImageUrl && !lutronImageFailed ? (
            <WorkspaceVisualImage
              src={lutronImageUrl}
              alt="Lutron"
              className="workspace-page__image"
              onError={() => setLutronImageFailed(true)}
            />
          ) : (
            <div className="workspace-page__placeholder">No workspace image uploaded</div>
          )}
        </div>
      </div>
    )
  }

  function renderProjectPane() {
    const title = projectContent?.name?.trim() || "Project"
    const html = sanitizeWorkspaceHtml(projectContent?.description ?? "")
    const mapHref = getExternalHref(projectContent?.location_link)
    const areaValue = formatAreaSize(projectContent?.overall_area_size)

    return (
      <div className="workspace-page__pane-card workspace-page__pane-card--project">
        <div className="workspace-page__project-shell">
          <div className="workspace-page__project-top">
            <div className="workspace-page__project-main">
              <div className="workspace-page__project-heading">
                <h2 className="workspace-page__pane-title">{title}</h2>
                {clientContent?.name?.trim() ? (
                  <p className="workspace-page__project-meta">
                    <Building2 size={14} strokeWidth={1.9} />
                    <span>{clientContent.name.trim()}</span>
                  </p>
                ) : null}
              </div>

              <div className="workspace-page__project-about">
                <span className="workspace-page__project-label">About</span>
                <div className="workspace-page__project-rich-text">{renderRichText(html)}</div>
              </div>
            </div>

            <div className="workspace-page__project-side">
              <div className="workspace-page__project-item">
                <div className="workspace-page__project-item-label">
                  <MapPinned size={15} strokeWidth={1.9} />
                  <span>Location</span>
                </div>
                <strong className="workspace-page__project-value">
                  {getDisplayValue(projectContent?.address)}
                </strong>
                <button
                  type="button"
                  className="workspace-page__project-action"
                  onClick={() => {
                    if (mapHref) {
                      window.open(mapHref, "_blank", "noopener,noreferrer")
                    }
                  }}
                  disabled={!mapHref}
                >
                  <ExternalLink size={14} strokeWidth={1.9} />
                  <span>View on Map</span>
                </button>
              </div>

              <div className="workspace-page__project-item">
                <div className="workspace-page__project-item-label">
                  <Ruler size={15} strokeWidth={1.9} />
                  <span>Area</span>
                </div>
                <div className="workspace-page__project-area">{areaValue}</div>
                <button
                  type="button"
                  className="workspace-page__project-action workspace-page__project-action--secondary"
                  onClick={() => navigate("/floor-plan")}
                >
                  <span>View Floor Plan</span>
                </button>
              </div>
            </div>
          </div>

          <div className="workspace-page__project-solutions">
            <div className="workspace-page__project-item-label">
              <Wrench size={15} strokeWidth={1.9} />
              <span>Installed Solutions</span>
            </div>
            <div className="workspace-page__project-solutions-grid">
              {installedSolutions.length > 0 ? (
                installedSolutions.map((solution) => (
                  <div key={solution} className="workspace-page__project-solution">
                    {solution}
                  </div>
                ))
              ) : (
                <strong className="workspace-page__project-value">Not configured</strong>
              )}
            </div>
          </div>
        </div>
      </div>
    )
  }

  function renderActivePane() {
    if (activeTab === "lumyn") {
      return (
        <div className="workspace-page__pane-card">
          <div className="workspace-page__copy">
            <h2 className="workspace-page__pane-title">Lumyn</h2>
            <p className="workspace-page__empty">
              Lumyn workspace content is not saved through Settings. Configure Lutron, Client, and
              Project in Settings to display saved workspace data here.
            </p>
          </div>
          {renderLumynVisual()}
        </div>
      )
    }
    if (activeTab === "lutron") return renderLutronPane()
    if (activeTab === "client") return renderClientPane()
    return renderProjectPane()
  }

  return (
    <div className="workspace-page">
      <div className="workspace-page__header">
        <h1 className="workspace-page__title">
          <span className="workspace-page__title-main">About Workspace</span>
          <span className="workspace-page__title-sep"> — </span>
          <span className="workspace-page__title-sub">People, Place &amp; Platform</span>
        </h1>
        <p className="workspace-page__subtitle">
          Everything about this workspace — client, project, and platform information in one place.
        </p>
      </div>

      {errorMessage ? <p className="workspace-page__error">{errorMessage}</p> : null}
      {isLoading ? <p className="workspace-page__status">Loading workspace content...</p> : null}

      <div className="workspace-page__tabs" role="tablist" aria-label="Workspace tabs">
        {WORKSPACE_TABS.map((tab) => (
          <button
            key={tab.id}
            type="button"
            role="tab"
            className="workspace-page__tab"
            data-active={activeTab === tab.id}
            aria-selected={activeTab === tab.id}
            onClick={() => setActiveTab(tab.id)}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {renderActivePane()}
    </div>
  )
}
