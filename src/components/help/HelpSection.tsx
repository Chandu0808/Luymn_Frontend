import { useState, type ReactNode } from "react"
import { ChevronDown, Download } from "lucide-react"

interface HelpDownloadAction {
  label: string
  fileKey: string
}

interface HelpSectionProps {
  icon: ReactNode
  title: string
  summary: string
  body: string
  downloads: HelpDownloadAction[]
  fileMap: Map<string, number>
  onDownload: (fileKey: string) => void
  isDownloadingKey: string | null
}

export function HelpSection({
  icon,
  title,
  summary,
  body,
  downloads,
  fileMap,
  onDownload,
  isDownloadingKey,
}: HelpSectionProps) {
  const [open, setOpen] = useState(false)

  return (
    <section className={`help-section${open ? " help-section--open" : ""}`}>
      <button
        type="button"
        className="help-section__trigger"
        onClick={() => setOpen((previous) => !previous)}
        aria-expanded={open}
      >
        <span className="help-section__icon" aria-hidden>
          {icon}
        </span>
        <span className="help-section__intro">
          <span className="help-section__title">{title}</span>
          <span className="help-section__summary">{summary}</span>
        </span>
        <ChevronDown
          size={18}
          strokeWidth={2}
          className="help-section__chevron"
          aria-hidden
        />
      </button>

      {open ? (
        <div className="help-section__body">
          <p className="help-section__body-text">{body}</p>
          <div className="help-section__actions">
            {downloads.map((download) => {
              const hasFile = fileMap.has(download.fileKey)
              const isLoading = isDownloadingKey === download.fileKey
              return (
                <button
                  key={download.fileKey}
                  type="button"
                  className="help-section__download-btn"
                  disabled={!hasFile || isLoading}
                  onClick={() => onDownload(download.fileKey)}
                >
                  <Download size={15} strokeWidth={2} aria-hidden />
                  {isLoading ? "Downloading..." : download.label}
                </button>
              )
            })}
          </div>
        </div>
      ) : null}
    </section>
  )
}
