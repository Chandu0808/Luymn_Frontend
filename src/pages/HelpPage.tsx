import { useEffect, useMemo, useState } from "react"
import { BookOpen, FolderOpen, Wrench } from "lucide-react"
import { downloadHelpFileById, fetchHelpFiles, mapHelpFilesByName } from "../api/help"
import { HelpSection } from "../components/help/HelpSection"

const HELP_SECTIONS = [
  {
    id: "troubleshooting",
    title: "Troubleshooting Guide",
    summary:
      "Step-by-step solutions for common issues, system diagnostics, and quick fixes for technical problems.",
    body: "Access detailed troubleshooting steps, error code references, and resolution procedures.",
    icon: <Wrench size={18} strokeWidth={1.8} />,
    downloads: [{ label: "Download PDF", fileKey: "Troubleshooting Guide" }],
  },
  {
    id: "user-manual",
    title: "User Manual",
    summary:
      "Comprehensive documentation on system usage, features, and best practices for optimal operation.",
    body: "Complete walkthrough of all system features, configuration options, and user settings.",
    icon: <BookOpen size={18} strokeWidth={1.8} />,
    downloads: [{ label: "Download PDF", fileKey: "User Manual" }],
  },
  {
    id: "project-information",
    title: "Project Information",
    summary: "Essential project details and information.",
    body: "Project scope, technical specifications and contact information.",
    icon: <FolderOpen size={18} strokeWidth={1.8} />,
    downloads: [
      { label: "Download Scope", fileKey: "Project Information/Scope" },
      { label: "Download BOQ", fileKey: "Project Information/BOQ" },
      { label: "Download Floor Layout", fileKey: "Project Information/Floor Layout" },
      { label: "Escalation Matrix", fileKey: "Project Information/Escalation Matrix" },
    ],
  },
] as const

export function HelpPage() {
  const [fileMap, setFileMap] = useState<Map<string, number>>(() => new Map())
  const [downloadingKey, setDownloadingKey] = useState<string | null>(null)
  const [loadError, setLoadError] = useState<string | null>(null)

  useEffect(() => {
    let cancelled = false
    fetchHelpFiles()
      .then((records) => {
        if (cancelled) return
        setFileMap(mapHelpFilesByName(records))
      })
      .catch((error) => {
        if (!cancelled) {
          setLoadError(error instanceof Error ? error.message : "Failed to load help files")
        }
      })
    return () => {
      cancelled = true
    }
  }, [])

  const availableCount = useMemo(() => fileMap.size, [fileMap])

  const handleDownload = async (fileKey: string) => {
    const fileId = fileMap.get(fileKey)
    if (fileId == null) return

    setDownloadingKey(fileKey)
    setLoadError(null)
    try {
      const label = fileKey.split("/").pop() ?? "help-file"
      await downloadHelpFileById(fileId, `${label}.pdf`)
    } catch (error) {
      setLoadError(error instanceof Error ? error.message : "Download failed")
    } finally {
      setDownloadingKey(null)
    }
  }

  return (
    <div className="help-page">
      <div className="help-page__card">
        <header className="help-page__header">
          <h1 className="help-page__title">
            <span className="help-page__title-main">Help</span>
            <span className="help-page__title-sep"> – </span>
            <span className="help-page__title-sub">Find Your Way Around Lumyn</span>
          </h1>
          <p className="help-page__subtitle">
            Access documentation, guides, and project resources
          </p>
        </header>

        {loadError ? <p className="help-page__error">{loadError}</p> : null}
        {availableCount === 0 && !loadError ? (
          <p className="help-page__notice">
            Help documents will appear here once uploaded by your administrator.
          </p>
        ) : null}

        <div className="help-page__sections">
          {HELP_SECTIONS.map((section) => (
            <HelpSection
              key={section.id}
              icon={section.icon}
              title={section.title}
              summary={section.summary}
              body={section.body}
              downloads={[...section.downloads]}
              fileMap={fileMap}
              onDownload={handleDownload}
              isDownloadingKey={downloadingKey}
            />
          ))}
        </div>
      </div>
    </div>
  )
}
