import { ChevronDown, FileText, UploadCloud } from "lucide-react"
import { useEffect, useMemo, useRef, useState } from "react"
import { fetchHelpFiles, uploadHelpFile, type HelpFileRecord } from "../../api/help"
import { usePermissions } from "../../contexts/AuthProfileContext"
import { ActionSuccessToast } from "../feedback/ActionSuccessToast"
import type { ActionToastContent } from "../../lib/actionMessages"
type HelpDocumentType = "Troubleshooting Guide" | "User Manual" | "Project Information"
type HelpProjectSubcategory =
  | "Scope"
  | "BOQ / Bill of Quantities"
  | "Floor Layout"
  | "Escalation Matrix"

const DOCUMENT_TYPES: HelpDocumentType[] = [
  "Troubleshooting Guide",
  "User Manual",
  "Project Information",
]
const PROJECT_SUBCATEGORIES: HelpProjectSubcategory[] = [
  "Scope",
  "BOQ / Bill of Quantities",
  "Floor Layout",
  "Escalation Matrix",
]

function buildHelpKey(
  documentType: HelpDocumentType,
  subcategory: HelpProjectSubcategory,
): string {
  return documentType === "Project Information"
    ? `Project Information/${subcategory}`
    : documentType
}

function formatHelpDisplayLabel(helpKey: string): string {
  const trimmed = helpKey.trim()
  if (!trimmed) return "Help document"

  if (trimmed.includes("/")) {
    return trimmed.split("/").pop()?.trim() || trimmed
  }

  return trimmed
}

function formatHelpDisplayFilename(helpKey: string): string {
  return `${formatHelpDisplayLabel(helpKey)}.pdf`
}

function describeStoredFile(name: string): string {
  return `${formatHelpDisplayLabel(name)} PDF uploaded to workspace help.`
}

function isPdfFile(file: File): boolean {
  const type = file.type.toLowerCase()
  return type === "application/pdf" || file.name.toLowerCase().endsWith(".pdf")
}

function buildFileNameFromUrl(url: string): string {
  try {
    const parsed = new URL(url)
    const rawName = parsed.pathname.split("/").pop()?.trim() || "help-file.pdf"
    return rawName.toLowerCase().endsWith(".pdf") ? rawName : `${rawName}.pdf`
  } catch {
    return "help-file.pdf"
  }
}

function HelpSettingsSelect<T extends string>({
  label,
  value,
  options,
  disabled,
  onChange,
}: {
  label: string
  value: T
  options: readonly T[]
  disabled: boolean
  onChange: (next: T) => void
}) {
  const containerRef = useRef<HTMLDivElement | null>(null)
  const [open, setOpen] = useState(false)

  useEffect(() => {
    if (!open) return undefined

    function handlePointerDown(event: MouseEvent) {
      if (containerRef.current && !containerRef.current.contains(event.target as Node)) {
        setOpen(false)
      }
    }

    document.addEventListener("mousedown", handlePointerDown)
    return () => document.removeEventListener("mousedown", handlePointerDown)
  }, [open])

  return (
    <label className="settings-help__field">
      <span className="settings-help__label">{label}</span>
      <div ref={containerRef} className="settings-help__selectbox">
        <button
          type="button"
          className="settings-help__trigger"
          data-open={open}
          onClick={() => {
            if (disabled) return
            setOpen((previous) => !previous)
          }}
          aria-haspopup="listbox"
          aria-expanded={open}
          disabled={disabled}
        >
          <span className="settings-help__trigger-value">{value}</span>
          <ChevronDown size={14} strokeWidth={2} className="settings-help__trigger-chevron" />
        </button>

        {open ? (
          <div className="settings-help__menu" role="listbox" aria-label={label}>
            {options.map((option) => {
              const selected = option === value
              return (
                <button
                  key={option}
                  type="button"
                  role="option"
                  aria-selected={selected}
                  className="settings-help__option"
                  data-selected={selected}
                  onClick={() => {
                    onChange(option)
                    setOpen(false)
                  }}
                >
                  {option}
                </button>
              )
            })}
          </div>
        ) : null}
      </div>
    </label>
  )
}

export function HelpSettingsPanel() {
  const { canUploadHelpFiles } = usePermissions()
  const fileInputRef = useRef<HTMLInputElement | null>(null)
  const [records, setRecords] = useState<HelpFileRecord[]>([])
  const [selectedDocumentType, setSelectedDocumentType] =
    useState<HelpDocumentType>("Troubleshooting Guide")
  const [selectedSubcategory, setSelectedSubcategory] =
    useState<HelpProjectSubcategory>("Scope")
  const [selectedFile, setSelectedFile] = useState<File | null>(null)
  const [fileUrl, setFileUrl] = useState("")
  const [isLoading, setIsLoading] = useState(true)
  const [isUploading, setIsUploading] = useState(false)
  const [errorMessage, setErrorMessage] = useState<string | null>(null)
  const [toast, setToast] = useState<ActionToastContent | null>(null)

  useEffect(() => {
    let cancelled = false

    async function load() {
      setIsLoading(true)
      setErrorMessage(null)

      try {
        const nextRecords = await fetchHelpFiles()
        if (cancelled) return
        setRecords(nextRecords)
      } catch (error) {
        if (cancelled) return
        setErrorMessage(error instanceof Error ? error.message : "Failed to load help files")
      } finally {
        if (!cancelled) setIsLoading(false)
      }
    }

    void load()
    return () => {
      cancelled = true
    }
  }, [])

  const selectedHelpKey = useMemo(
    () => buildHelpKey(selectedDocumentType, selectedSubcategory),
    [selectedDocumentType, selectedSubcategory],
  )

  const currentRecord = useMemo(
    () => records.find((record) => record.name.trim() === selectedHelpKey) ?? null,
    [records, selectedHelpKey],
  )

  const shouldShowUploadedRecord = currentRecord != null

  function handleChooseFileClick() {
    fileInputRef.current?.click()
  }

  function handleFileSelection(file: File | null) {
    if (!file) return
    if (!isPdfFile(file)) {
      setErrorMessage("Only PDF files are supported for help documents.")
      return
    }
    setSelectedFile(file)
    setFileUrl("")
    setErrorMessage(null)
  }

  async function buildUploadFile(): Promise<File | null> {
    if (selectedFile) return selectedFile

    const trimmedUrl = fileUrl.trim()
    if (!trimmedUrl) return null

    let parsedUrl: URL
    try {
      parsedUrl = new URL(trimmedUrl)
    } catch {
      throw new Error("Enter a valid file URL.")
    }

    const response = await fetch(parsedUrl.toString())
    if (!response.ok) {
      throw new Error(`Unable to fetch file from URL (${response.status}).`)
    }

    const contentType = response.headers.get("content-type")?.toLowerCase() ?? ""
    const blob = await response.blob()
    const filename = buildFileNameFromUrl(parsedUrl.toString())
    const fileFromUrl = new File([blob], filename, {
      type: blob.type || contentType || "application/pdf",
    })

    if (!isPdfFile(fileFromUrl) && !contentType.includes("pdf")) {
      throw new Error("The pasted URL must point to a PDF file.")
    }

    return fileFromUrl
  }

  async function handleUpload() {
    const hasFile = selectedFile != null
    const hasUrl = fileUrl.trim() !== ""
    if (!hasFile && !hasUrl) {
      setErrorMessage("Select a PDF file or paste a file URL to upload.")
      return
    }

    setIsUploading(true)
    setErrorMessage(null)

    try {
      const uploadFile = await buildUploadFile()
      if (!uploadFile) {
        setErrorMessage("Select a PDF file or paste a file URL to upload.")
        return
      }

      const result = await uploadHelpFile(selectedHelpKey, uploadFile)
      if (result.data) {
        setRecords((previous) => {
          const next = previous.filter((record) => record.name.trim() !== result.data?.name.trim())
          return [...next, result.data]
        })
      }
      setSelectedFile(null)
      setFileUrl("")
      if (fileInputRef.current) {
        fileInputRef.current.value = ""
      }
      setToast({
        title: "Help File Uploaded Successfully!",
        message: result.message || "The help document is now available in the workspace.",
      })
    } catch (error) {
      setErrorMessage(error instanceof Error ? error.message : "Failed to upload help file")
    } finally {
      setIsUploading(false)
    }
  }

  return (
    <>
      <section className="settings-help">
        <div className="settings-help__card">
          <div className="settings-help__header">
            <div>
              <h2 className="settings-about__title">Help</h2>
              <p className="settings-about__description">
                Upload and manage the documents available to everyone in this workspace.
              </p>
            </div>
          </div>

          {errorMessage ? <p className="settings-about__error">{errorMessage}</p> : null}
          {isLoading ? <p className="settings-floor__status">Loading help files...</p> : null}

          {canUploadHelpFiles ? (
            <>
              <div className="settings-help__form-grid">
            <HelpSettingsSelect
              label="Document Type"
              value={selectedDocumentType}
              options={DOCUMENT_TYPES}
              disabled={isLoading || isUploading}
              onChange={(next) => {
                setSelectedDocumentType(next)
                setSelectedFile(null)
                setErrorMessage(null)
              }}
            />

            {selectedDocumentType === "Project Information" ? (
              <HelpSettingsSelect
                label="Subcategory"
                value={selectedSubcategory}
                options={PROJECT_SUBCATEGORIES}
                disabled={isLoading || isUploading}
                onChange={(next) => {
                  setSelectedSubcategory(next)
                  setSelectedFile(null)
                  setErrorMessage(null)
                }}
              />
            ) : (
              <div className="settings-help__field settings-help__field--ghost" aria-hidden />
            )}
          </div>

          {shouldShowUploadedRecord ? (
            <div className="settings-help__uploaded-file">
              <div className="settings-help__uploaded-icon" aria-hidden>
                <FileText size={16} strokeWidth={1.9} />
              </div>
              <div className="settings-help__uploaded-copy">
                <p className="settings-help__uploaded-name">
                  {formatHelpDisplayFilename(currentRecord.name)}
                </p>
                <p className="settings-help__uploaded-meta">{describeStoredFile(currentRecord.name)}</p>
              </div>
              <span className="settings-help__uploaded-badge">Uploaded</span>
            </div>
          ) : null}

          <div
            className="settings-help__dropzone"
            role="button"
            tabIndex={0}
            onClick={handleChooseFileClick}
            onKeyDown={(event) => {
              if (event.key === "Enter" || event.key === " ") {
                event.preventDefault()
                handleChooseFileClick()
              }
            }}
          >
            <input
              ref={fileInputRef}
              type="file"
              accept=".pdf,application/pdf"
              className="settings-help__file-input"
              onChange={(event) => handleFileSelection(event.target.files?.[0] ?? null)}
              disabled={isLoading || isUploading}
            />
            <div className="settings-help__dropzone-icon" aria-hidden>
              <UploadCloud size={20} strokeWidth={1.9} />
            </div>
            <p className="settings-help__dropzone-title">
              {selectedFile ? selectedFile.name : "Select a PDF to upload"}
            </p>
            <p className="settings-help__dropzone-text">
              {selectedFile ? "Ready to upload to the selected help section." : "Drag and drop here or click to browse. PDF only."}
            </p>
          </div>

          <div className="settings-help__footer">
            <input
              type="url"
              className="settings-help__url-input"
              value={fileUrl}
              onChange={(event) => {
                setFileUrl(event.target.value)
                setSelectedFile(null)
                setErrorMessage(null)
              }}
              placeholder="or paste a file URL"
              disabled={isLoading || isUploading}
            />
            <button
              type="button"
              className="settings-help__upload-btn"
              onClick={handleUpload}
              disabled={isLoading || isUploading || (!selectedFile && fileUrl.trim() === "")}
            >
              {isUploading ? "Uploading..." : "Upload"}
            </button>
          </div>
            </>
          ) : (
            <p className="settings-floor__status settings-floor__status--muted">
              Help file uploads are restricted to Super Admin users.
            </p>
          )}
        </div>
      </section>

      <ActionSuccessToast toast={toast} onClose={() => setToast(null)} />
    </>
  )
}
