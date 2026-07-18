import { useEffect, useRef, useState } from "react"
import {
  AlignCenter,
  AlignLeft,
  AlignRight,
  Bold,
  Check,
  Italic,
  Link2,
  List,
  ListOrdered,
  Plus,
  RemoveFormatting,
  Underline,
  Upload,
} from "lucide-react"
import ReactQuill from "react-quill-new"
import "react-quill-new/dist/quill.snow.css"
import {
  extractInstalledSolutions,
  fetchClientWorkspaceContent,
  fetchLutronWorkspaceContent,
  fetchProjectWorkspaceContent,
  getUploadedFileLabel,
  saveClientWorkspaceContent,
  saveLutronWorkspaceContent,
  saveProjectWorkspaceContent,
} from "../../api/workspaceContent"
import { syncWorkspaceBrandingCache } from "../../lib/workspaceBrandingCache"
import { ABOUT_WORKSPACE_TABS, type AboutWorkspaceTab } from "../../types/settings"

type ClientUploadField = "workspaceImage" | "companyLogo" | "faviconLogo"

const editorFormats = [
  "header",
  "bold",
  "italic",
  "underline",
  "align",
  "list",
  "link",
] as const

const editorModules = {
  toolbar: false,
}

const initialDescriptions: Record<AboutWorkspaceTab, string> = {
  lumyn: "",
  lutron: "",
  client: "",
  project: "",
}

export function AboutWorkspacePanel() {
  const editorRef = useRef<ReactQuill | null>(null)
  const [activeTab, setActiveTab] = useState<AboutWorkspaceTab>("lumyn")
  const [descriptions, setDescriptions] =
    useState<Record<AboutWorkspaceTab, string>>(initialDescriptions)
  const [isSaving, setIsSaving] = useState(false)
  const [statusMessage, setStatusMessage] = useState<string | null>(null)
  const [errorMessage, setErrorMessage] = useState<string | null>(null)
  const [clientName, setClientName] = useState("Amazon")
  const [clientIndustry, setClientIndustry] = useState("Technology & E-commerce")
  const [clientUploads, setClientUploads] = useState<Record<ClientUploadField, string>>({
    workspaceImage: "",
    companyLogo: "",
    faviconLogo: "",
  })
  const [clientFiles, setClientFiles] = useState<Record<ClientUploadField, File | null>>({
    workspaceImage: null,
    companyLogo: null,
    faviconLogo: null,
  })
  const [projectName, setProjectName] = useState("Amazon - BLR 37 Sattva")
  const [buildingName, setBuildingName] = useState("BLR 37 Sattva")
  const [projectLocation, setProjectLocation] = useState("Bengaluru, Karnataka, India")
  const [projectAddress, setProjectAddress] = useState("4JCE+G9F, Virupak Nagar, Bengaluru")
  const [projectAreaSize, setProjectAreaSize] = useState("45,000 sq ft")
  const [installedSolutionInput, setInstalledSolutionInput] = useState("")
  const [installedSolutions, setInstalledSolutions] = useState<string[]>([])

  useEffect(() => {
    let cancelled = false

    async function loadWorkspaceContent() {
      try {
        const [lutronContent, clientContent, projectContent] = await Promise.all([
          fetchLutronWorkspaceContent(),
          fetchClientWorkspaceContent(),
          fetchProjectWorkspaceContent(),
        ])

        if (cancelled) return

        if (lutronContent) {
          setDescriptions((previous) => ({
            ...previous,
            lutron: lutronContent.description ?? "",
          }))
        }

        if (clientContent) {
          setClientName(clientContent.name ?? "Amazon")
          setDescriptions((previous) => ({
            ...previous,
            client: clientContent.description ?? "",
          }))
          setClientUploads((previous) => ({
            ...previous,
            workspaceImage: getUploadedFileLabel(clientContent.background_image) || "",
            companyLogo: getUploadedFileLabel(clientContent.logo_image) || "",
            faviconLogo: previous.faviconLogo ?? "",
          }))
        }

        if (projectContent) {
          setProjectName(projectContent.name ?? "Amazon - BLR 37 Sattva")
          setDescriptions((previous) => ({
            ...previous,
            project: projectContent.description ?? "",
          }))
          setProjectLocation(projectContent.location_link ?? "Bengaluru, Karnataka, India")
          setProjectAddress(projectContent.address ?? "4JCE+G9F, Virupak Nagar, Bengaluru")
          setProjectAreaSize(String(projectContent.overall_area_size ?? "45,000 sq ft"))
          setInstalledSolutions(extractInstalledSolutions(projectContent.installed_solutions))
        }

        syncWorkspaceBrandingCache({
          clientName: clientContent?.name,
          projectName: projectContent?.name,
          logoImage: clientContent?.logo_image,
        })
      } catch (error) {
        if (!cancelled) {
          setErrorMessage(
            error instanceof Error ? error.message : "Failed to load workspace content",
          )
        }
      }
    }

    void loadWorkspaceContent()

    return () => {
      cancelled = true
    }
  }, [])

  function updateDescription(tab: AboutWorkspaceTab, value: string) {
    setDescriptions((previous) => ({ ...previous, [tab]: value ?? "" }))
  }

  function handleClientUpload(field: ClientUploadField, file: File | null) {
    setClientFiles((previous) => ({
      ...previous,
      [field]: file,
    }))
    setClientUploads((previous) => ({
      ...previous,
      [field]: file?.name ?? "",
    }))
  }

  function handleAddInstalledSolution() {
    const trimmed = installedSolutionInput.trim()
    if (!trimmed) return
    setInstalledSolutions((previous) => [...previous, trimmed])
    setInstalledSolutionInput("")
  }

  function getEditor() {
    const editor = editorRef.current?.getEditor()
    if (!editor) return null
    editor.focus()
    return editor
  }

  function toggleInlineFormat(format: "bold" | "italic" | "underline") {
    const editor = getEditor()
    if (!editor) return
    const range = editor.getSelection(true)
    const formats = editor.getFormat(range)
    editor.format(format, !formats[format], "user")
  }

  function applyHeader(level: 1 | 2 | 3 | false) {
    const editor = getEditor()
    if (!editor) return
    editor.format("header", level || false, "user")
  }

  function applyAlignment(align: "center" | "right" | false) {
    const editor = getEditor()
    if (!editor) return
    editor.format("align", align || false, "user")
  }

  function toggleList(list: "bullet" | "ordered") {
    const editor = getEditor()
    if (!editor) return
    const range = editor.getSelection(true)
    const formats = editor.getFormat(range)
    editor.format("list", formats.list === list ? false : list, "user")
  }

  function insertLink() {
    const editor = getEditor()
    if (!editor) return
    const range = editor.getSelection(true)
    const formats = editor.getFormat(range)
    const currentLink = typeof formats.link === "string" ? formats.link : "https://"
    const url = window.prompt("Enter link URL", currentLink)
    if (url === null) return
    const trimmed = url.trim()

    if (!trimmed) {
      editor.format("link", false, "user")
      return
    }

    if (range.length === 0) {
      editor.insertText(range.index, trimmed, "link", trimmed, "user")
      editor.setSelection(range.index + trimmed.length, 0, "silent")
      return
    }

    editor.format("link", trimmed, "user")
  }

  function clearFormatting() {
    const editor = getEditor()
    if (!editor) return
    const range = editor.getSelection(true)
    if (range.length > 0) {
      editor.removeFormat(range.index, range.length, "user")
    }
    editor.format("header", false, "user")
    editor.format("align", false, "user")
    editor.format("list", false, "user")
    editor.format("bold", false, "user")
    editor.format("italic", false, "user")
    editor.format("underline", false, "user")
    editor.format("link", false, "user")
  }

  async function handleSave() {
    if (activeTab === "lumyn") {
      setStatusMessage(null)
      setErrorMessage(null)
      return
    }

    setIsSaving(true)
    setStatusMessage(null)
    setErrorMessage(null)

    try {
      if (activeTab === "lutron") {
        const response = await saveLutronWorkspaceContent({
          description: descriptions.lutron,
        })
        setDescriptions((previous) => ({
          ...previous,
          lutron: response.description ?? previous.lutron,
        }))
      } else if (activeTab === "client") {
        const response = await saveClientWorkspaceContent({
          name: clientName,
          description: descriptions.client,
          backgroundImageFile: clientFiles.workspaceImage,
          companyLogoFile: clientFiles.companyLogo,
        })
        setClientName(response.name ?? clientName)
        setDescriptions((previous) => ({
          ...previous,
          client: response.description ?? previous.client,
        }))
        setClientUploads((previous) => ({
          ...previous,
          workspaceImage:
            getUploadedFileLabel(response.background_image) || previous.workspaceImage,
          companyLogo: getUploadedFileLabel(response.logo_image) || previous.companyLogo,
        }))
        setClientFiles((previous) => ({
          ...previous,
          workspaceImage: null,
          companyLogo: null,
        }))
        syncWorkspaceBrandingCache({
          clientName: response.name ?? clientName,
          logoImage: response.logo_image,
        })
      } else if (activeTab === "project") {
        const response = await saveProjectWorkspaceContent({
          name: projectName,
          description: descriptions.project,
          address: projectAddress,
          locationLink: projectLocation,
          overallAreaSize: projectAreaSize,
          installedSolutions,
        })
        setProjectName(response.name ?? projectName)
        setDescriptions((previous) => ({
          ...previous,
          project: response.description ?? previous.project,
        }))
        setProjectLocation(response.location_link ?? projectLocation)
        setProjectAddress(response.address ?? projectAddress)
        setProjectAreaSize(String(response.overall_area_size ?? projectAreaSize))
        setInstalledSolutions(extractInstalledSolutions(response.installed_solutions))
        syncWorkspaceBrandingCache({
          projectName: response.name ?? projectName,
        })
      }

      setStatusMessage("Saved successfully.")
    } catch (error) {
      setErrorMessage(error instanceof Error ? error.message : "Failed to save workspace content")
    } finally {
      setIsSaving(false)
    }
  }

  function renderEditor(
    label: string,
    value: string,
    onChange: (value: string) => void,
    ariaLabel: string,
  ) {
    return (
      <div className="settings-about__editor">
        <span className="settings-about__editor-label">{label}</span>
        <div className="settings-about__editor-box">
          <div className="settings-about__toolbar" role="toolbar" aria-label="Text formatting">
            <button
              type="button"
              className="settings-about__toolbar-btn"
              aria-label="Bold"
              onClick={() => toggleInlineFormat("bold")}
            >
              <Bold size={14} />
            </button>
            <button
              type="button"
              className="settings-about__toolbar-btn"
              aria-label="Italic"
              onClick={() => toggleInlineFormat("italic")}
            >
              <Italic size={14} />
            </button>
            <button
              type="button"
              className="settings-about__toolbar-btn"
              aria-label="Underline"
              onClick={() => toggleInlineFormat("underline")}
            >
              <Underline size={14} />
            </button>
            <span className="settings-about__toolbar-divider" aria-hidden="true" />
            <button
              type="button"
              className="settings-about__toolbar-btn settings-about__toolbar-btn--text"
              onClick={() => applyHeader(1)}
            >
              H1
            </button>
            <button
              type="button"
              className="settings-about__toolbar-btn settings-about__toolbar-btn--text"
              onClick={() => applyHeader(2)}
            >
              H2
            </button>
            <button
              type="button"
              className="settings-about__toolbar-btn settings-about__toolbar-btn--text"
              onClick={() => applyHeader(3)}
            >
              H3
            </button>
            <button
              type="button"
              className="settings-about__toolbar-btn settings-about__toolbar-btn--text"
              onClick={() => applyHeader(false)}
            >
              P
            </button>
            <span className="settings-about__toolbar-divider" aria-hidden="true" />
            <button
              type="button"
              className="settings-about__toolbar-btn"
              aria-label="Align left"
              onClick={() => applyAlignment(false)}
            >
              <AlignLeft size={14} />
            </button>
            <button
              type="button"
              className="settings-about__toolbar-btn"
              aria-label="Align center"
              onClick={() => applyAlignment("center")}
            >
              <AlignCenter size={14} />
            </button>
            <button
              type="button"
              className="settings-about__toolbar-btn"
              aria-label="Align right"
              onClick={() => applyAlignment("right")}
            >
              <AlignRight size={14} />
            </button>
            <span className="settings-about__toolbar-divider" aria-hidden="true" />
            <button
              type="button"
              className="settings-about__toolbar-btn"
              aria-label="Bullet list"
              onClick={() => toggleList("bullet")}
            >
              <List size={14} />
            </button>
            <button
              type="button"
              className="settings-about__toolbar-btn"
              aria-label="Numbered list"
              onClick={() => toggleList("ordered")}
            >
              <ListOrdered size={14} />
            </button>
            <button
              type="button"
              className="settings-about__toolbar-btn"
              aria-label="Insert link"
              onClick={insertLink}
            >
              <Link2 size={14} />
            </button>
            <button
              type="button"
              className="settings-about__toolbar-btn"
              aria-label="Clear formatting"
              onClick={clearFormatting}
            >
              <RemoveFormatting size={14} />
            </button>
          </div>
          <ReactQuill
            ref={editorRef}
            className="settings-about__quill"
            theme="snow"
            modules={editorModules}
            formats={[...editorFormats]}
            value={value ?? ""}
            onChange={onChange}
            placeholder="Start typing your content here.."
            aria-label={ariaLabel}
          />
        </div>
      </div>
    )
  }

  function renderUploadCard(
    title: string,
    helperText: string,
    field: ClientUploadField,
    currentFileName: string,
  ) {
    const fileLabel = currentFileName ?? ""
    return (
      <label className="settings-about__upload-card">
        <span className="settings-about__field-label">{title}</span>
        {/* Keep file inputs uncontrolled (no value prop) for the component lifetime. */}
        <input
          key={field}
          type="file"
          className="settings-about__upload-input"
          accept="image/*"
          onChange={(event) => handleClientUpload(field, event.target.files?.[0] ?? null)}
        />
        <span className="settings-about__upload-box">
          <span className="settings-about__upload-icon">
            <Upload size={14} />
          </span>
          <span className="settings-about__upload-copy">
            <span className="settings-about__upload-title">Upload logo</span>
            <span className="settings-about__upload-help">
              {fileLabel || helperText}
            </span>
          </span>
        </span>
      </label>
    )
  }

  function renderActiveTabContent() {
    if (activeTab === "client") {
      return (
        <div className="settings-about__pane">
          <div className="settings-about__grid settings-about__grid--two">
            <label className="settings-about__field">
              <span className="settings-about__field-label">Client name</span>
              <input
                type="text"
                className="settings-about__input"
                value={clientName ?? ""}
                onChange={(event) => setClientName(event.target.value)}
              />
            </label>
            <label className="settings-about__field">
              <span className="settings-about__field-label">Industry</span>
              <input
                type="text"
                className="settings-about__input"
                value={clientIndustry ?? ""}
                onChange={(event) => setClientIndustry(event.target.value)}
              />
            </label>
          </div>

          {renderEditor("About", descriptions.client, (value) => updateDescription("client", value), "Client about")}

          <div className="settings-about__upload-grid">
            {renderUploadCard("Upload image", "PNG, JPG or SVG up to 5MB", "workspaceImage", clientUploads.workspaceImage)}
            {renderUploadCard("Company logo", "Used in top navigation and branding", "companyLogo", clientUploads.companyLogo)}
            {renderUploadCard("Company favicon logo", "Used in browser tabs and shortcuts", "faviconLogo", clientUploads.faviconLogo)}
          </div>
        </div>
      )
    }

    if (activeTab === "project") {
      return (
        <div className="settings-about__pane">
          <div className="settings-about__grid settings-about__grid--two">
            <label className="settings-about__field">
              <span className="settings-about__field-label">Project name</span>
              <input
                type="text"
                className="settings-about__input"
                value={projectName ?? ""}
                onChange={(event) => setProjectName(event.target.value)}
              />
            </label>
            <label className="settings-about__field">
              <span className="settings-about__field-label">Building name</span>
              <input
                type="text"
                className="settings-about__input"
                value={buildingName ?? ""}
                onChange={(event) => setBuildingName(event.target.value)}
              />
            </label>
          </div>

          {renderEditor(
            "Description",
            descriptions.project,
            (value) => updateDescription("project", value),
            "Project description",
          )}

          <div className="settings-about__grid settings-about__grid--project">
            <label className="settings-about__field">
              <span className="settings-about__field-label">Location</span>
              <input
                type="text"
                className="settings-about__input"
                value={projectLocation ?? ""}
                onChange={(event) => setProjectLocation(event.target.value)}
              />
            </label>
            <label className="settings-about__field">
              <span className="settings-about__field-label">Address</span>
              <input
                type="text"
                className="settings-about__input"
                value={projectAddress ?? ""}
                onChange={(event) => setProjectAddress(event.target.value)}
              />
            </label>
            <label className="settings-about__field">
              <span className="settings-about__field-label">Area size</span>
              <input
                type="text"
                className="settings-about__input"
                value={projectAreaSize ?? ""}
                onChange={(event) => setProjectAreaSize(event.target.value)}
              />
            </label>
          </div>

          <div className="settings-about__field settings-about__field--solution">
            <span className="settings-about__field-label">Installed solution</span>
            <div className="settings-about__solution-row">
              <input
                type="text"
                className="settings-about__input"
                placeholder="Enter solution name"
                value={installedSolutionInput ?? ""}
                onChange={(event) => setInstalledSolutionInput(event.target.value)}
              />
              <button
                type="button"
                className="settings-about__solution-add"
                onClick={handleAddInstalledSolution}
              >
                <Plus size={14} strokeWidth={2.5} />
                Add
              </button>
            </div>
            {installedSolutions.length > 0 ? (
              <div className="settings-about__solution-list">
                {installedSolutions.map((solution) => (
                  <span key={solution} className="settings-about__solution-chip">
                    {solution}
                  </span>
                ))}
              </div>
            ) : null}
          </div>
        </div>
      )
    }

    return renderEditor(
      "Description",
      descriptions[activeTab],
      (value) => updateDescription(activeTab, value),
      `${activeTab} description`,
    )
  }

  return (
    <div className="settings-about">
      <div className="settings-about__header">
        <div>
          <h2 className="settings-about__title">About Workspace</h2>
          <p className="settings-about__description">
            Customise what appears on the workspace screen — your system provider, client, and
            project details.
          </p>
        </div>
        <button
          type="button"
          className="settings-about__save"
          onClick={() => {
            void handleSave()
          }}
          disabled={isSaving}
        >
          <Check size={16} strokeWidth={2.5} />
          {isSaving ? "Saving..." : "Save"}
        </button>
      </div>

      {statusMessage ? <p className="settings-about__status">{statusMessage}</p> : null}
      {errorMessage ? <p className="settings-about__error">{errorMessage}</p> : null}

      <div className="settings-about__tabs" role="tablist" aria-label="Workspace branding tabs">
        {ABOUT_WORKSPACE_TABS.map((tab) => (
          <button
            key={tab.id}
            type="button"
            role="tab"
            aria-selected={activeTab === tab.id}
            className="settings-about__tab"
            data-active={activeTab === tab.id}
            onClick={() => {
              setActiveTab(tab.id)
              setStatusMessage(null)
              setErrorMessage(null)
            }}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {renderActiveTabContent()}
    </div>
  )
}
